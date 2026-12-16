export function roundRobin(groups) {
  const ring = groups.slice()
  if (ring.length % 2) ring.push(null)
  const pairs = []
  for (let round=1; round<ring.length; round++) {
    for (let index=0; index<ring.length/2; index++) {
      const first=ring[index], second=ring[ring.length-1-index]
      if (first !== null && second !== null) pairs.push({round, groups:[first,second]})
    }
    ring.splice(1,0,ring.pop())
  }
  return pairs
}

export function championshipRanks(rows, matches) {
  const complete=matches.filter(match=>match.status==='complete')
  const hasDifferential=complete.length>0 && complete.every(match=>match.knockouts)
  const wins=Map.groupBy(rows,row=>row.battleWins)
  for(const row of rows) {
    const tied=new Set(wins.get(row.battleWins).map(group=>group.id))
    row.headToHead=complete.filter(match=>match.winner===row.id&&match.groups.every(id=>tied.has(id))).length
    row.differential=hasDifferential ? complete.reduce((total,match)=>{
      const other=match.groups.find(id=>id!==row.id)
      return match.groups.includes(row.id) ? total+match.knockouts[row.id]-match.knockouts[other] : total
    },0) : null
  }
  const compare=(a,b)=>b.battleWins-a.battleWins||b.headToHead-a.headToHead||
    (b.differential??0)-(a.differential??0)||b.missionPoints-a.missionPoints||b.points-a.points
  rows.sort(compare)
  for(const [index,row] of rows.entries()) row.rank=index && compare(row,rows[index-1])===0 ? rows[index-1].rank : index+1
  return rows
}
