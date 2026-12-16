const replayOrigin='https://replay.pokemonshowdown.com'
const normalize=name=>String(name??'').toLowerCase().replace(/[^a-z0-9]/g,'')

export async function verifyShowdownReplay(data, match, fetchReplay=fetch) {
  const reference=typeof data.reference==='string' ? data.reference.trim() : ''
  const url=URL.canParse(reference) ? new URL(reference) : null
  if (url?.hostname!=='replay.pokemonshowdown.com') return data
  const id=url.pathname.match(/^\/([a-z0-9-]+)(?:\.json)?$/)?.[1]
  if (url.origin!==replayOrigin || url.username || url.password || !id || !match?.rosters) {
    throw new Error('Use a public Showdown replay for the scheduled match.')
  }
  const response=await fetchReplay(replayOrigin+'/'+id+'.json',{redirect:'error',signal:AbortSignal.timeout(8000)})
  if (!response.ok) throw new Error('The public Showdown replay could not be retrieved.')
  const replay=await response.json()
  const registered=match.groups.map(group=>normalize(match.rosters[group]?.username)).sort()
  const players=Array.isArray(replay.players) ? replay.players.map(normalize).sort() : []
  if (!registered.every(Boolean) || players.length!==2 || players.some((name,index)=>name!==registered[index])) {
    throw new Error('The replay players do not match the registered usernames.')
  }
  const winner=String(replay.log??'').match(/^\|win\|([^\r\n]+)$/m)?.[1]
  if (!winner || normalize(winner)!==normalize(match.rosters[data.winner]?.username)) {
    throw new Error('The declared winner does not match the Showdown replay.')
  }
  return {...data,reference:replayOrigin+'/'+id}
}
