import { Dex, Teams, TeamValidator } from '@pkmn/sim'

import { ARENA_TEAM_SIZE } from './public/event-rules.js'

export const FORMAT = `gen9nationaldex@@@Max Level = 50,Max Team Size = ${ARENA_TEAM_SIZE},-All Items,Dynamax Clause`
const defaults = {
  Pikachu: ['Static', 'Timid', ['Thunderbolt', 'Volt Switch', 'Grass Knot', 'Protect']],
  Snover: ['Snow Warning', 'Modest', ['Blizzard', 'Giga Drain', 'Ice Shard', 'Protect']],
  Lapras: ['Water Absorb', 'Modest', ['Surf', 'Ice Beam', 'Thunderbolt', 'Protect']],
  Swinub: ['Thick Fat', 'Adamant', ['Earthquake', 'Ice Shard', 'Icicle Crash', 'Protect']],
  Delibird: ['Hustle', 'Jolly', ['Triple Axel', 'Ice Shard', 'Rapid Spin', 'Protect']],
  'Vulpix-Alola': ['Snow Warning', 'Timid', ['Blizzard', 'Aurora Veil', 'Freeze-Dry', 'Protect']],
  Snorunt: ['Inner Focus', 'Timid', ['Ice Beam', 'Shadow Ball', 'Icy Wind', 'Protect']],
  Stantler: ['Intimidate', 'Jolly', ['Double-Edge', 'Earthquake', 'Megahorn', 'Protect']],
}
const stats = ['hp','atk','def','spa','spd','spe']
const pseudoSpecies = new Set(['Dragonite','Tyranitar','Salamence','Metagross','Garchomp',
  'Hydreigon','Goodra','Kommo-o','Dragapult','Baxcalibur'])
const excludedTags = new Set(['Restricted Legendary','Sub-Legendary','Legendary','Mythical','Ultra Beast','Paradox'])
export function isPseudoLegendary(name) {
  return pseudoSpecies.has(Dex.species.get(name).baseSpecies)
}
export function isEligibleSpecies(name) {
  const species = Dex.species.get(name)
  const base = Dex.species.get(species.baseSpecies)
  return species.exists && species.bst <= 600 && !species.evos.length &&
    !species.battleOnly && !species.isMega && !species.isPrimal &&
    !/gmax|totem|starter/i.test(species.forme) &&
    ![...(species.tags??[]), ...(base.tags??[])].some(tag=>excludedTags.has(tag))
}
export function pokemonStats(pokemon) {
  const species = Dex.species.get(canonicalSpecies(pokemon))
  return Object.fromEntries(stats.map(stat=>{
    const value = Math.floor((2*species.baseStats[stat]+31)*pokemon.level/100)
    return [stat, stat==='hp'&&species.baseStats.hp===1?1:value+(stat==='hp'?pokemon.level+10:5)]
  }))
}
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`
export const canonicalSpecies = pokemon => pokemon.dex === 10103 ? 'Vulpix-Alola' : pokemon.species

export function getDefaultTeam(pokemon) {
  return pokemon.map(p => {
    const species = canonicalSpecies(p)
    const data=Dex.species.get(species)
    const [ability,,preferred]=defaults[species]??[data.abilities[0],'Serious',[]]
    const set={name:'',species,item:'',ability,nature:'Serious',moves:[],
      evs:{hp:1},ivs:Object.fromEntries(stats.map(stat=>[stat,31])),level:p.level}
    const learned=Object.keys(Dex.species.getLearnsetData(data.id).learnset??{})
      .map(id=>Dex.moves.get(id))
      .sort((a,b)=>Number(data.types.includes(b.type))-Number(data.types.includes(a.type))||b.basePower-a.basePower)
    const pool=[...new Set([...preferred,...learned.map(move=>move.name)])]
    for(const move of pool){
      const candidate={...set,moves:[...set.moves,move]}
      if(!TeamValidator.get(FORMAT).validateTeam([candidate])) set.moves=candidate.moves
      if(set.moves.length===4) break
    }
    return set

  })
}

export function buildLineup(name, roster, raw, edits = {}) {
  if (roster.filter(p=>isPseudoLegendary(canonicalSpecies(p))).length>1) throw new Error('A lineup can include at most one pseudo-legendary.')
  if (roster.some(p=>!isEligibleSpecies(canonicalSpecies(p)))) throw new Error('This lineup includes an ineligible Pokémon.')
  const team = raw?.trim() ? Teams.import(raw) : getDefaultTeam(roster)
  if (!team || team.length !== roster.length) throw new Error('The team text must have one set per selected Pokémon.')
  for (const [index, pokemon] of roster.entries()) {
    if (!Object.hasOwn(edits,pokemon.id)) continue
    const edit=edits[pokemon.id]
    const set=raw?.trim()
      ? team.find(member=>Dex.species.get(member.species).name===canonicalSpecies(pokemon))
      : team[index]
    if (!set) continue
    if (typeof edit?.item==='string') set.item=edit.item
    if (typeof edit?.moves==='string' && edit.moves.trim()) {
      const moves=edit.moves.split(',').map(move=>move.trim()).filter(Boolean)
      if (moves.length>4) throw new Error('A Pokémon can have up to four moves.')
      set.moves=moves
    }
  }
  const unmatched = roster.map(p => ({ id: p.id, species: canonicalSpecies(p) }))
  const ids = []
  const items = {}
  for (const set of team) {
    set.species = Dex.species.get(set.species).name
    const index = unmatched.findIndex(p => p.species === set.species)
    if (index < 0) throw new Error('Every set must match a selected, group-owned Pokémon.')
    ids.push(unmatched.splice(index, 1)[0].id)
    const owned=roster.find(p=>p.id===ids.at(-1))
    if (set.level!=null && set.level!==owned.level || owned.level<1 || owned.level>50) throw new Error('Keep each Pokémon at its current level.')
    if (set.item) throw new Error('Held items are prohibited in this event.')
    set.level=owned.level
    set.nature='Serious'
    set.evs={hp:1}
    set.ivs=Object.fromEntries(stats.map(stat=>[stat,31]))

  }
  const errors = TeamValidator.get(FORMAT).validateTeam(team)
  if (errors?.length) throw new Error(errors.join(' '))
  const text = Teams.export(team)
  const csv = [
    'TeamName,Slot,Pokemon,Nickname,Level,Ability,Nature,Item,HP_EV,ATK_EV,DEF_EV,SPA_EV,SPD_EV,SPE_EV,HP_IV,ATK_IV,DEF_IV,SPA_IV,SPD_IV,SPE_IV,Move1,Move2,Move3,Move4',
    ...team.map((set,i) => [
      name,i + 1,set.species,set.name,set.level,set.ability,set.nature,set.item,
      ...stats.map(stat => set.evs?.[stat] ?? 0),
      ...stats.map(stat => set.ivs?.[stat] ?? 31),
      ...Array.from({ length: 4 }, (_, move) => set.moves[move] ?? ''),
    ].map(csvCell).join(',')),
  ].join('\n')
  const moveTypes = [...new Set(team.flatMap(set => set.moves.flatMap(move => {
    const entry = Dex.moves.get(move)
    return entry.category === 'Status' ? [] : [entry.type]
  })))]
  const coverage = Dex.types.names().filter(target => moveTypes.some(type =>
    Dex.getImmunity(type, [target]) && Dex.getEffectiveness(type, [target]) > 0))
  const vulnerabilities = Object.fromEntries(Dex.types.names().map(type => {
    const count = team.filter(set => {
      const defense = Dex.species.get(set.species).types
      return Dex.getImmunity(type, defense) && Dex.getEffectiveness(type, defense) > 0
    }).length
    return [type,count]
  }).filter(([, count]) => count > 0).sort((a,b) => b[1] - a[1]))
  const averageBaseSpeed = Math.round(team.reduce((sum,set) => sum + Dex.species.get(set.species).baseStats.spe, 0) / team.length)
  return { name, ids, text, csv, items, analytics: { coverage, vulnerabilities, averageBaseSpeed } }
}
