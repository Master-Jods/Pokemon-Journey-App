import { Dex } from '@pkmn/sim'
import { findRoute, places } from './public/world.js'
import { captureOdds } from './public/event-rules.js'
import { canonicalSpecies, pokemonStats } from './teams.mjs'

function typesFor(pokemon) {
  return Dex.species.get(canonicalSpecies(pokemon)).types
}

const typeChart = types => Object.fromEntries(Dex.types.names().map(type=>[
  type, Dex.getImmunity(type,types) ? 2 ** Dex.getEffectiveness(type,types) : 0,
]))

export function publicScouting(groups, matches = []) {
  return groups.map(({ id, name, collection }) => {
    const types = {}
    const species = {}
    const roster = collection.map(pokemon=>{
      const data=Dex.species.get(canonicalSpecies(pokemon))
      for (const type of data.types) types[type] = (types[type] ?? 0) + 1
      species[data.name] = (species[data.name] ?? 0) + 1
      return {name:data.name,types:data.types,level:pokemon.level,baseStats:data.baseStats,stats:pokemonStats(pokemon),matchups:typeChart(data.types)}
    })
    const history=matches.filter(match=>match.status==='complete'&&match.groups.includes(id))
    return {id,name,types,species,roster,averageLevel:roster.length?roster.reduce((n,p)=>n+p.level,0)/roster.length:0,
      highestLevel:Math.max(0,...roster.map(p=>p.level)),
      wins:history.filter(match=>match.winner===id).length, losses:history.filter(match=>match.winner!==id).length}
  })
}

export function analyzeCommunityText(text){
  const lower=text.toLowerCase()
  const topic=/sighting|coordinates|spotted/.test(lower)?'Exploration':/buy|shop|stock|coin/.test(lower)?'Market':
    /battle|arena|team/.test(lower)?'Arena':'Community'
  const positive=(lower.match(/\b(thanks|helpful|great|congrats)\b/g)??[]).length
  const negative=(lower.match(/\b(stuck|failed|broken|missing)\b/g)??[]).length
  const coordinates=lower.match(/\bx\s*[:=]?\s*(-?\d+(?:\.\d+)?)\s*[,· ]*\bz\s*[:=]?\s*(-?\d+(?:\.\d+)?)/)
  return {topic,sentiment:positive===negative?'neutral':positive>negative?'positive':'negative',
    ...(coordinates?{coordinates:{x:Number(coordinates[1]),z:Number(coordinates[2])}}:{})}
}

export function recommendHabitats(rivals, own, population, sightings, market) {
  const targets = rivals.flatMap(rival => rival.collection)
  if (!targets.length) return []
  return sightings.filter(report=>report.status==='active').map(sighting=>{
    const place=places.find(entry=>entry.id===sighting.regionId)
    const types=sighting.type.split('/').map(type=>type.trim())
    const advantages=targets.flatMap(target=>{
      const chart=typeChart(typesFor(target))
      const multiplier=Math.max(...types.map(type=>chart[type]))
      return multiplier>1 ? [{species:target.species,level:target.level,multiplier}] : []
    })
    const route=findRoute(own.location,place.id)
    const balls=Object.entries(captureOdds[sighting.rarity]??{}).map(([ball,pct])=>{
      const chance=pct/100
      return {ball,chance,owned:own.inventory[ball]??0,estimatedCost:Math.ceil(market[ball].price/chance)}
    }).filter(ball=>ball.owned||market[ball.ball].stock&&market[ball.ball].price<=own.coins)
      .sort((a,b)=>Number(b.owned>0)-Number(a.owned>0)||a.estimatedCost-b.estimatedCost)
    return {id:place.id,matchups:advantages.length,observed:targets.length,advantages,energy:route.cost,
      reachable:true,available:population[place.id],sighting,ball:balls[0],estimatedCost:balls[0]?.estimatedCost??null}
  }).filter(place=>place.matchups>0).sort((a,b)=>
    b.matchups-a.matchups || a.energy-b.energy || (a.estimatedCost??Infinity)-(b.estimatedCost??Infinity))
}
