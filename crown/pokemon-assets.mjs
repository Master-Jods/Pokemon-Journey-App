import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registry } from './public/pokemon-pipeline/registry.js'
import { Dex } from '@pkmn/sim'
import { isEligibleSpecies } from './teams.mjs'
import { places } from './public/world.js'

const maxModelBytes = 32 * 1024 * 1024

async function readRemoteModel(path, expectedBytes, fetchModel) {
  const response = await fetchModel(path, {
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok || !response.body) throw new Error('Model API HTTP ' + response.status)
  const reader = response.body.getReader()
  const chunks = []
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > expectedBytes) throw new Error('Model API response exceeded registered size')
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
  return Buffer.concat(chunks, bytes)
}

async function validateModel(entry, candidate, fetchModel) {
  if (!candidate) throw new Error('No 3D model registered for this exact form')
  const { model, path, clips } = candidate
  const local = /^\/models\/[a-z0-9-]+\.glb$/.test(path)
  const url = URL.canParse(path) ? new URL(path) : null
  const remote = url?.protocol === 'https:' && !url.username && !url.password && !url.hash
  if (candidate.representation !== 'gltf' || candidate.speciesId !== entry.speciesId ||
      candidate.form !== entry.form || candidate.name !== entry.name ||
      !model || (!local && !remote)) throw new Error('Invalid exact 3D model record')
  if (!Number.isInteger(model.bytes) || model.bytes < 20 || model.bytes > maxModelBytes ||
      !/^[0-9a-f]{40}$/.test(model.gitBlobSha1)) throw new Error('Invalid model integrity metadata')
  const prototype = remote && model.permissionStatus === 'prototype-acknowledged'
  if (remote && !prototype && !model.renderVerified) throw new Error('Model render verification is pending')
  let data
  try {
    data = local ? readFileSync(new URL('./public'+path,import.meta.url)) : await readRemoteModel(path, model.bytes, fetchModel)
  } catch(error) {
    if(error.code==='ENOENT') throw new Error('Local GLB missing at '+path)
    throw error
  }
  const hash = createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
  if (data.length !== model.bytes || hash !== model.gitBlobSha1 ||
      data.toString('ascii',0,4) !== 'glTF' || data.readUInt32LE(4) !== 2 ||
      data.readUInt32LE(8) !== data.length || data.readUInt32LE(16) !== 0x4e4f534a) throw new Error('GLB integrity check failed')
  const gltf = JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
  if (!gltf.meshes?.some(mesh=>mesh.primitives.some(p=>Number.isInteger(p.attributes.POSITION))) ||
      !gltf.images?.length || [...(gltf.buffers??[]),...gltf.images].some(resource=>resource.uri)) throw new Error('Expected a textured, self-contained 3D mesh')
  for (const name of Object.values(clips)) {
    const native=gltf.animations?.find(clip=>clip.name===name)
    if (!native?.channels?.length) throw new Error('Missing native animation '+name)
  }
  if (![candidate.scale,candidate.groundOffset,candidate.facingCorrection].every(Number.isFinite) ||
      candidate.scale<.1 || candidate.scale>12) throw new Error('Invalid world transform')
  if(!prototype && !model.renderVerified) throw new Error('Model render verification is pending')
  return clips.run ? 'animated-3d' : 'limited-3d'
}

export async function validatePokemonAssets(catalog = registry, fetchModel = fetch) {
  return Promise.all(catalog.entries.map(async entry => {
    const habitat=places.find(place=>place.id===entry.habitat||place.dex===entry.id)
    const species=Dex.species.get(entry.form)
    const identity={id:entry.id,speciesId:entry.speciesId,form:entry.form,name:species.name,
      habitat:habitat?.id,type:species.types.join(' / '),rarity:entry.rarity}
    try {
      if(!habitat) throw new Error('No exploration habitat configured for this form')
      if(!isEligibleSpecies(entry.form)) throw new Error('Species or form is ineligible under Crown rules')
      return {...identity,status:await validateModel(entry,catalog.models.find(model=>model.id===entry.id),fetchModel)}
    } catch (error) {
      return {...identity,status:'unavailable',reason:error.message}
    }
  }))
}

export const explorationAssets = new Map((await validatePokemonAssets()).filter(row=>row.status!=='unavailable').map(row=>[row.id,row]))
