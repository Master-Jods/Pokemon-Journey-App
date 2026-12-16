import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createEvent, stationNames } from './state.mjs'
import { openLocalStore } from './local-store.mjs'
import { verifyShowdownReplay } from './showdown-replay.mjs'
import { openSupabase } from './supabase.mjs'

let event = createEvent()
let persistence, revision = 0, writeQueue = Promise.resolve()
const updates = new Set()
function enqueue(operation) {
  const result=writeQueue.then(operation)
  writeQueue=result.catch(()=>{})
  return result
}
function notify() {
  for(const connection of updates) connection.write('event: revision\ndata: changed\n\n')
}
function commit(operation) {
  return enqueue(async ()=>{
    const before=event.view().version
    const rollback=persistence ? event.snapshot() : null
    let value
    try { value=operation(event) }
    catch(error) {
      if(rollback) event=createEvent({snapshot:rollback})
      throw error
    }
    if(event.view().version===before) return value
    if(persistence) {
      try { revision=await persistence.save(revision,event.snapshot()) }
      catch(error) {
        try {
          const current=await persistence.load()
          event=createEvent({snapshot:current.revision>revision && current.payload ? current.payload : rollback})
          revision=current.revision
        } catch {
          event=createEvent({snapshot:rollback})
        }
        throw error
      }
    }
    notify()
    return value
  })
}
const sessions = new Map()
const limits = new Map()
const adminKey = process.env.CROWN_ADMIN_KEY ?? 'local-host'
const terminalStations = stationNames.filter(s => !['trainer', 'admin', 'leaderboard'].includes(s))
const startsAt = process.env.CROWN_EVENT_START ? Date.parse(process.env.CROWN_EVENT_START) : NaN
const application = process.env.CROWN_APP || ''
if(application && !stationNames.includes(application)) throw new Error('Invalid CROWN_APP scope.')
const hostScopes=JSON.parse(process.env.CROWN_APP_HOSTS||'{}')
if(Object.values(hostScopes).some(scope=>!stationNames.includes(scope))) throw new Error('Invalid host application scope.')
const stationTitles = { trainer:'Trainer',exploration:'Exploration Terminal',pokemart:'PokéMart Terminal',intelligence:'Intelligence Terminal',
  pokesocial:'PokéSocial Terminal',missions:'Mission Terminal',arena:'Winter Arena Terminal',admin:'Admin Dashboard',leaderboard:'Public Leaderboard' }
const port = Number(process.env.CROWN_PORT ?? process.env.PORT ?? 4173)
const host = process.env.CROWN_HOST ?? '127.0.0.1'
const contentTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webmanifest':'application/manifest+json' }

function stateView(actor) {
  const view=event.view(actor)
  if(actor?.station==='admin') view.storage=process.env.CROWN_DB_PATH?'SQLite':persistence?'Supabase':'Memory'
  if(actor?.station==='admin') view.stationMonitoring=terminalStations.map(station=>({
    station, online:[...sessions.values()].filter(session=>session.station===station&&session.expires>Date.now()).length,
  }))
  return view
}

function json(response, code, payload) {
  response.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(payload))
}
async function body(request) {
  let data = ''
  for await (const chunk of request) {
    data += chunk
    if (data.length > 16000) throw new Error('Request is too large.')
  }
  return JSON.parse(data || '{}')
}
function drop(token) {
  sessions.delete(token)
}

function signIn(data, scope) {
  if (data.station !== 'admin' || (scope && scope !== 'admin')) throw new Error('Use your group identifier at participant stations.')
  if (data.pin !== adminKey) throw new Error('Invalid host access code.')
  return { id: 'admin', station: 'admin' }
}

function groupNumber(value) {
  const match = /^Group\s*#\s*([1-9][0-9]*)$/i.exec(String(value ?? '').trim())
  const id = Number(match?.[1])
  if (!Number.isSafeInteger(id)) throw new Error('Enter your group identifier, for example Group#1.')
  return id
}

const sessionLifetime = 4 * 60 * 60 * 1000
const idleLifetime = 30 * 60 * 1000

function allowCredentialAttempt(request, key) {
  const at = Date.now()
  for (const [id, attempt] of limits) if (attempt.until <= at) limits.delete(id)
  const keys = ['ip:' + request.socket.remoteAddress, key]
  for (const id of keys) {
    const record = limits.get(id) ?? {count:0, until:at+60000}
    if (record.count >= (id.startsWith('ip:') ? 120 : 12)) {
      const error = new Error('Too many credential attempts. Try again in a minute.')
      error.status = 429
      throw error
    }
    limits.set(id, record)
  }
  return () => {
    for (const id of keys) {
      const record=limits.get(id)
      if (record) record.count++
    }
  }
}

function authorizeGroup(current, id, pin) {
  if (!current.verifyEventGroup(id,pin)) {
    const error = new Error('Invalid group identifier or PIN.')
    error.status = 401
    throw error
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost')
  const hostname=(request.headers.host??'').toLowerCase().split(':')[0]
  const scope=Object.hasOwn(hostScopes,hostname)?hostScopes[hostname]:application
  const token = request.headers.authorization?.split(' ')[1]
  let actor = sessions.get(token)
  if(scope && actor?.station!==scope) actor=undefined
  if (actor && Math.min(actor.expires,actor.idleUntil) <= Date.now()) { drop(token); actor = undefined }
  try {
    if (url.pathname === '/api/config' && request.method === 'GET') return json(response, 200, { startsAt: Number.isFinite(startsAt) ? startsAt : null })
    if (url.pathname === '/api/scout' && request.method === 'GET' && (!scope || scope==='intelligence')) {
      await writeQueue
      const profile=event.scout(groupNumber(url.searchParams.get('group')))
      return profile?json(response,200,profile):json(response,404,{error:'That group has not registered.'})
    }
    if (url.pathname === '/api/state' && request.method === 'GET') {
      await writeQueue
      return json(response, 200, stateView(actor))
    }
    if (url.pathname === '/api/updates' && request.method === 'GET') {
      if (updates.size >= 120) return json(response, 503, { error:'Live updates temporarily full.' })
      response.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
      response.write(': ready\n\n')
      updates.add(response)
      const heartbeat=setInterval(()=>response.write(': keep-alive\n\n'),20000)
      response.on('close',()=>{clearInterval(heartbeat);updates.delete(response)})
      return
    }
    if (url.pathname === '/api/group-session' && request.method === 'POST') {
      const { group, station, pin, create } = await body(request)
      if (!['trainer', 'exploration', 'intelligence', 'pokesocial', 'arena'].includes(station) ||
          (scope && station !== scope)) throw new Error('This station does not offer group registration.')
      const id = groupNumber(group)
      const failedAttempt = allowCredentialAttempt(request,'group:'+id)
      try {
        if (station==='trainer' && create===true) {
          await commit(current=>current.registerEventGroup(id,pin))
        } else {
          await writeQueue
          authorizeGroup(event,id,pin)
        }
      } catch (error) {
        failedAttempt()
        throw error
      }
      for (const [expiredToken, session] of sessions) {
        if (Math.min(session.expires,session.idleUntil) <= Date.now()) drop(expiredToken)
      }
      if (actor) drop(token)
      const newToken = randomUUID()
      const session = {
        id: 'group:' + id + ':' + (station === 'exploration' ? newToken : station),
        group: id, station, expires: Date.now() + sessionLifetime, idleUntil: Date.now() + idleLifetime,
      }
      sessions.set(newToken, session)
      return json(response, 200, { token: newToken, state: stateView(session) })
    }
    if (url.pathname === '/api/group-action' && request.method === 'POST') {
      const { group, pin, action, data, key } = await body(request)
      const station = action === 'buy' ? 'pokemart' : action === 'accept' ? 'missions' : null
      if (!station || (scope && station !== scope)) throw new Error('This action belongs to a different station.')
      const id = groupNumber(group)
      const nextActor = { id: 'group:' + id + ':' + station, group: id, station }
      const failedAttempt = allowCredentialAttempt(request,'group:'+id)
      await commit(current => {
        try { authorizeGroup(current,id,pin) }
        catch (error) { failedAttempt(); throw error }
        current.act(nextActor, action, data, key)
      })
      const updated = stateView(nextActor).group
      return json(response, 200, {
        state: stateView(),
        group: updated.name,
        coins: updated.coins,
      })
    }
    if (url.pathname === '/api/login' && request.method === 'POST') {
      const failedAttempt=allowCredentialAttempt(request,'admin:'+request.socket.remoteAddress)
      const credentials = await body(request)
      await writeQueue
      let nextActor
      try { nextActor = signIn(credentials,scope) }
      catch (error) { failedAttempt(); throw error }
      const newToken = randomUUID()
      sessions.set(newToken, { ...nextActor, expires:Date.now()+sessionLifetime, idleUntil:Date.now()+idleLifetime })
      return json(response, 200, { token: newToken, state: stateView(nextActor) })
    }
    if (url.pathname === '/api/logout' && request.method === 'POST') {
      drop(token)
      return json(response, 200, event.view())
    }
    if (url.pathname === '/api/session-activity' && request.method === 'POST') {
      if (!actor) return json(response,401,{error:'Enter your credentials again.'})
      actor.idleUntil=Date.now()+idleLifetime
      return json(response,200,{ok:true})
    }
    if (url.pathname === '/api/action' && request.method === 'POST') {
      if (!actor) return json(response, 401, { error: 'Sign in again to continue.' })
      const { action, data, key } = await body(request)
      let verifiedData=data
      if (actor.station==='admin'&&action==='record-match') {
        await writeQueue
        const match=event.view(actor).matches.find(match=>match.id===data?.id&&match.status==='scheduled')
        verifiedData=await verifyShowdownReplay(data??{},match)
      }
      await commit(current=>{
        if (!sessions.has(token)) throw new Error('Enter your credentials again.')
        current.act(actor, action, verifiedData, key)
        if (['configure-group','reset-pre-event'].includes(action)) {
          for (const [sessionToken,session] of sessions) if (session.group===Number(data.group)) drop(sessionToken)
        }
      })
      actor.idleUntil=Date.now()+idleLifetime
      return json(response, 200, stateView(actor))
    }
    const oldRoute = url.pathname.replace(/^\//, '')
    const vendor = {
      'vendor/three.module.js': 'build/three.module.min.js',
      'vendor/loaders/GLTFLoader.js': 'examples/jsm/loaders/GLTFLoader.js',
      'vendor/loaders/DRACOLoader.js': 'examples/jsm/loaders/DRACOLoader.js',
      'vendor/draco/draco_decoder.js': 'examples/jsm/libs/draco/gltf/draco_decoder.js',
      'vendor/draco/draco_decoder.wasm': 'examples/jsm/libs/draco/gltf/draco_decoder.wasm',
      'vendor/draco/draco_wasm_wrapper.js': 'examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js',
      'vendor/controls/OrbitControls.js': 'examples/jsm/controls/OrbitControls.js',
      'vendor/utils/BufferGeometryUtils.js': 'examples/jsm/utils/BufferGeometryUtils.js',
      'vendor/utils/SkeletonUtils.js': 'examples/jsm/utils/SkeletonUtils.js',
      'vendor/loaders/KTX2Loader.js': 'examples/jsm/loaders/KTX2Loader.js',
      'vendor/utils/WorkerPool.js': 'examples/jsm/utils/WorkerPool.js',
      'vendor/libs/zstddec.module.js': 'examples/jsm/libs/zstddec.module.js',
      'vendor/math/ColorSpaces.js': 'examples/jsm/math/ColorSpaces.js',
      'vendor/libs/ktx-parse.module.js': 'examples/jsm/libs/ktx-parse.module.js',
      'vendor/libs/meshopt_decoder.module.js': 'examples/jsm/libs/meshopt_decoder.module.js',
      'vendor/libs/basis/basis_transcoder.js': 'examples/jsm/libs/basis/basis_transcoder.js',
      'vendor/libs/basis/basis_transcoder.wasm': 'examples/jsm/libs/basis/basis_transcoder.wasm',
    }
    if (Object.hasOwn(vendor,oldRoute) && request.method === 'GET') {
      const module = await readFile(new URL(`../node_modules/three/${vendor[oldRoute]}`, import.meta.url))
      response.writeHead(200, { 'Content-Type': oldRoute.endsWith('.wasm')?'application/wasm':'text/javascript', 'X-Content-Type-Options': 'nosniff' })
      return response.end(module)
    }
    const stationPath=oldRoute==='' ? (scope||'trainer') : oldRoute
    if(request.method==='GET' && stationNames.includes(stationPath)) {
      if(scope && stationPath!==scope) return json(response,404,{error:'Application unavailable on this endpoint.'})
      const shell=(await readFile(new URL('./public/index.html',import.meta.url),'utf8'))
        .replace('__CROWN_STATION__',stationPath).replace('__CROWN_TITLE__',stationTitles[stationPath])
        .replace('</head>',stationPath==='trainer'?'<link rel="manifest" href="/trainer.webmanifest"></head>':'</head>')
      response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      return response.end(shell)
    }
    const path=oldRoute
    if (path.startsWith('pokemon-preview') && (process.env.CROWN_ASSET_PREVIEW !== '1' || scope || !['localhost','127.0.0.1'].includes(hostname) ||
        !['::1','127.0.0.1','::ffff:127.0.0.1'].includes(request.socket.remoteAddress))) {
      return json(response,404,{error:'Page not found.'})
    }
    if (path === 'pokemon-preview' && request.method === 'GET') {
      response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      return response.end(await readFile(new URL('./public/pokemon-preview.html',import.meta.url)))
    }
    if(path==='index.html') return json(response,404,{error:'Use an application entry point.'})
    if (request.method !== 'GET' || !/^(?:(?:arcade\/)?[a-z0-9-]+\.(?:html|js|css|webp|webmanifest)|pokemon-pipeline\/[A-Za-z]+\.js|pokemon-sprites\/(?:\d{4}\/)+[A-Za-z0-9-]+-Anim\.png|trainer-icon\.png|sprites\/\d+\.png|portraits\/\d+\.webp|models\/[a-z0-9-]+\.glb|models\/Textures\/colormap\.png)$/.test(path)) return json(response, 404, { error: 'Page not found.' })
    const content = await readFile(new URL(`./public/${path}`, import.meta.url))
    const type = contentTypes[path.slice(path.lastIndexOf('.'))]
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' })
    response.end(content)
  } catch (error) {
    json(response, error.code === 'ENOENT' ? 404 : error.status ?? 400, { error: error.code === 'ENOENT' ? 'Page not found.' : error.message })
  }
})

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const localPath=process.env.CROWN_DB_PATH
  if(localPath && (process.env.CROWN_SUPABASE_URL || process.env.CROWN_SUPABASE_SERVICE_KEY))
    throw new Error('Select one event database in the server environment.')
  const production = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true'
  persistence=localPath?await openLocalStore(localPath):openSupabase()
  if (production && (!persistence || adminKey==='local-host')) throw new Error('Production requires persistent storage and a configured host access code.')
  if(persistence) {
    const initial=await persistence.load()
    revision=initial.revision
    event=createEvent({snapshot:initial.payload,initialPhase:production ? 'registration' : 'exploration'})
    const stopWatching=persistence.watch?.(remote=>{
      if(remote<=revision) return
      void enqueue(async ()=>{
        if(remote<=revision) return
        const next=await persistence.load()
        if(next.revision<=revision) return
        revision=next.revision
        event=createEvent({snapshot:next.payload})
        notify()
      }).catch(error=>console.error(error.message))
    })
    if(stopWatching) server.on('close',stopWatching)
    if(persistence.close) server.on('close',()=>persistence.close())
  }
  server.listen(port, host, () => console.log(`Christmas Crown running at http://${host}:${port}`))
  setInterval(()=>void commit(current=>current.tickSightings()).catch(error=>console.error(error.message)),10000).unref()
  setInterval(()=>void commit(current=>current.tickMarket()).catch(error=>console.error(error.message)),120000).unref()
}
export { server }
