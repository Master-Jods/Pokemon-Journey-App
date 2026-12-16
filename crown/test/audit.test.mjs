import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle, Dex, Teams } from '@pkmn/sim'
import { championshipRanks, roundRobin } from '../tournament.mjs'
import { buildLineup, FORMAT } from '../teams.mjs'
import { createEvent } from '../state.mjs'

test('round robin produces one pairing per opponent and no group plays twice per round', () => {
  for (const size of [3, 5, 6]) {
    const ids = Array.from({length:size}, (_, index) => index+1)
    const pairs = roundRobin(ids)
    assert.equal(pairs.length,size*(size-1)/2)
    assert.equal(new Set(pairs.map(pair=>pair.groups.toSorted().join('-'))).size,pairs.length)
    for (const round of Map.groupBy(pairs,pair=>pair.round).values()) {
      const participants=round.flatMap(match=>match.groups)
      assert.equal(new Set(participants).size,participants.length)
    }
  }
  assert.equal(Math.max(...roundRobin([1,2,3,4,5,6]).map(match=>match.round)),5)
})

test('championship uses official wins, then head-to-head and verified differential', () => {
  const entries=[
    {id:1,battleWins:2,missionPoints:0,points:0},
    {id:2,battleWins:1,missionPoints:1,points:100},
    {id:3,battleWins:1,missionPoints:999,points:2000},
    {id:4,battleWins:0,missionPoints:999,points:2000},
  ]
  const matches=[{status:'complete',groups:[2,3],winner:2,knockouts:{2:3,3:2}}]
  const ranked=championshipRanks(entries,matches)
  assert.deepEqual(ranked.map(row=>row.id),[1,2,3,4])
  assert.equal(ranked[1].headToHead,1)
  assert.equal(ranked[1].differential,1)
  assert.deepEqual(championshipRanks([{id:2,points:0,missionPoints:0,battleWins:0},{id:1,points:0,missionPoints:0,battleWins:0}],[]).map(row=>row.rank),[1,1])
})

test('the Showdown simulator preserves imported levels and disables prohibited mechanics', () => {
  const roster=['Lapras','Delibird','Dragonite'].map((species,i)=>({species,id:String(i),level:[6,25,50][i]}))
  const team=Teams.import(buildLineup('Winter test',roster).text)
  const format=Dex.formats.get(FORMAT,true)
  const rules=Dex.formats.getRuleTable(format)
  assert.equal(rules.adjustLevel,null)
  assert.equal(rules.maxLevel,50)
  for (const rule of ['terastalclause','dynamaxclause','-tag:allitems']) assert.ok(rules.has(rule))
  const battle=new Battle({format})
  try {
    battle.setPlayer('p1',{name:'Test One',team:Teams.pack(team)})
    battle.setPlayer('p2',{name:'Test Two',team:Teams.pack(team)})
    assert.deepEqual(battle.p1.pokemon.map(pokemon=>pokemon.level),[6,25,50])
    assert.deepEqual(battle.p2.pokemon.map(pokemon=>pokemon.level),[6,25,50])
    battle.makeChoices('team 123','team 123')
    battle.makeChoices('move 1','move 1')
    assert.ok(battle.turn>=1)
  } finally { battle.destroy() }
})

test('group credential and start resources survive restore without regranting', () => {
  const event=createEvent({assetPool:new Map()})
  const host={id:'host',station:'admin'}
  event.registerEventGroup(1,'826419')
  const group={id:'shop',station:'pokemart',group:1}
  event.act(group,'buy',{cart:{pokeball:1},prices:{pokeball:100}},'audit-checkout')
  const copy=createEvent({snapshot:event.snapshot(),assetPool:new Map()})
  assert.equal(copy.verifyEventGroup(1,'826419'),true)
  assert.equal(copy.verifyEventGroup(1,'999999'),false)
  assert.equal(copy.view(group).group.coins,1900)
  copy.registerEventGroup(1,'826419')
  assert.equal(copy.view(group).group.coins,1900)
  assert.equal(copy.view(host).groupCredentials,undefined)
  assert.equal(copy.view(host).credentialGroups[0],1)
})

test('public Showdown replay checks the registered players and canonicalizes the reference', async () => {
  const {verifyShowdownReplay}=await import('../showdown-replay.mjs')
  const match={groups:[1,2],rosters:{1:{username:'Snow Scout'},2:{username:'Ice Trainer'}}}
  const reference='https://replay.pokemonshowdown.com/gen9nationaldex-123456789.json'
  const mock=async url=>{
    assert.equal(url,reference)
    return new Response(JSON.stringify({players:['Ice Trainer','Snow Scout'],log:'|turn|1\n|win|Snow Scout\n'}))
  }
  const result=await verifyShowdownReplay({reference,winner:1},match,mock)
  assert.equal(result.reference,reference.slice(0,-5))
  await assert.rejects(verifyShowdownReplay({reference,winner:2},match,mock),/winner does not match/)
  await assert.rejects(verifyShowdownReplay({reference,winner:1},{...match,rosters:{...match.rosters,2:{username:'Wrong Trainer'}}},mock),/players do not match/)
})
