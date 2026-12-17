import { places } from './world.js'

export const fixedStep = 1 / 30
export const zoneCenters = {
  village: [0, 0], woods: [0, -13], lake: [0, -32], glacier: [0, -51],
  workshop: [-17, -13], sanctuary: [0, -72], cavern: [16, -49], meadow: [-15, 1],
}
export const trailSegments=[
  [0,10,0,-80], [0,-13,-18.5,-13], [0,-48,17,-49], [0,0,-17,1],
]
export const regions = places.map(place => {
  const [x,z] = zoneCenters[place.id]
  return { ...place, mapX: place.x, mapY: place.y, x, z, radius: 8.8 }
})
export const regionById = Object.fromEntries(regions.map(region => [region.id, region]))
export const stream = { near: -22, far: -28, halfWidth: 2.5 }
export const bounds = { left: -27, right: 27, near: 10, far: -84 }
export const scenery = [
  { x:-5,z:1,r:2.5,kind:'cabin' }, { x:6,z:-2,r:2.5,kind:'cabin' },
  { x:-20,z:-14,r:2.4,kind:'cabin' }, { x:4,z:-10,r:.7,kind:'pine' },
  { x:-4,z:-16,r:.75,kind:'pine' }, { x:5,z:-19,r:1.05,kind:'rock' },
  { x:-6,z:-36,r:1.38,kind:'rock' }, { x:-4.7,z:-30.8,r:1.8,kind:'chalet' }, { x:4.8,z:-40,r:1.12,kind:'crystal' },
  { x:-4,z:-48,r:1.3,kind:'rock' }, { x:17,z:-53,r:2.5,kind:'cave' },
  { x:-3,z:-70,r:1.2,kind:'crystal' }, { x:4,z:-73,r:1.2,kind:'crystal' },
]
export const gifts = [
  { id:'wood-gift-4',x:-4.2,z:-17.5 }, { id:'wood-gift-5',x:-6.8,z:-17.5 },
  { id:'wood-gift-1',x:-2,z:-9 }, { id:'wood-gift-2',x:2.7,z:-14.5 }, { id:'wood-gift-3',x:-5.5,z:-17.5 },
]
export const rescue = { id:'lost-delibird',x:-15,z:-17 }
export const supply = { id:'lake-cache',x:3,z:-32 }
export const signs = regions.map(zone => ({ id:'sign-'+zone.id,x:zone.x-2,z:zone.z+2,zone:zone.id }))
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)

export function regionAt(position) {
  let result = null, nearest = Infinity
  for (const zone of regions) {
    const gap = distance(position,zone)
    if (gap < zone.radius && gap < nearest) { result=zone; nearest=gap }
  }
  return result
}
export function encounterAt(zone, index) {
  const candidates=[[1.4,-3.4],[-2,-3.4],[3,2],[-3,2],[0,3]]
  for(let i=0;i<candidates.length;i++){
    const [dx,dz]=candidates[(index+i)%candidates.length]
    const x=zone.x+dx,z=zone.z+dz
    if(!blocked(x,z)&&regionAt({x,z})?.id===zone.id) return { id:zone.id+'-'+index,x,z }
  }
  return null
}

export function winterWeather(place, timestamp) {
  const cycle = Math.floor(timestamp / 480000) % 4
  if (cycle === 3 && ['glacier','cavern','sanctuary'].includes(place.id)) return 'Snowstorm'
  if (cycle === 1 || ['glacier','sanctuary'].includes(place.id)) return 'Heavy snowfall'
  if (cycle === 0 && ['village','lake','meadow'].includes(place.id)) return 'Clear winter'
  return 'Light snowfall'
}

export function spawnExplorer(zoneId) {
  const {x,z} = regionById[zoneId] ?? regionById.village
  return { x,z,y:terrainHeight(x,z),vy:0,vx:0,vz:0,yaw:0,speed:0,stance:'idle',grounded:true,landed:false,jumpHeld:false }
}

function blocked(x,z) {
  return x < bounds.left || x > bounds.right || z < bounds.far || z > bounds.near ||
    (z < stream.near && z > stream.far && Math.abs(x) > stream.halfWidth-.24) ||
    lakeOpenWater(x,z) || solidScenery.some(item=>Math.hypot(item.x-x,item.z-z)<item.r+.24)
}
export const lakeLead={x:10,z:-35,rx:2.75,rz:2.1}
export function lakeOpenWater(x,z) {
  return ((x-lakeLead.x)/lakeLead.rx)**2+((z-lakeLead.z)/lakeLead.rz)**2<1
}
export const lakeCenter = {x:7.8,z:-35.9}
export function lakeShore(angle) {
  return 1 + .12*Math.sin(3*angle+.4) + .09*Math.cos(5*angle-1) + .05*Math.sin(8*angle)
}
export function lakeEdge(x,z) {
  const dx=(x-lakeCenter.x)/7.25,dz=(z-lakeCenter.z)/7.1
  return Math.hypot(dx,dz)-lakeShore(Math.atan2(dz,dx))
}
export const iceHeight=-.17
export const treePlantings=[
  {x:-3.2,z:-4.2,height:4.9,lit:true,index:0},
  {x:3.8,z:-8.4,height:3.8,lit:false,index:1},
  ...Array.from({length:61},(_,i)=>{
    return {z:9-(i*41%97),x:(i%2?1:-1)*(5.5+(i*37%113)/6),height:2.45+i%6*.57,lit:false,index:i}
  }).filter(({x,z})=>!(z<stream.near&&z>stream.far)&&!scenery.some(o=>Math.hypot(o.x-x,o.z-z)<3.6)&&lakeEdge(x,z)>.13),
  ...Array.from({length:24},(_,i)=>{
    const theta=i*Math.PI*(3-Math.sqrt(5)),radius=1.36+(i%3)*.11
    return {x:lakeCenter.x+Math.cos(theta)*7.25*radius,z:lakeCenter.z+Math.sin(theta)*7.1*radius,
      height:4.2+(i%7)*.39,lit:false,index:i,lakeshore:true}
  }).filter(({x,z})=>z<=-28.2&&Math.abs(x)>=3&&!scenery.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+1)),
]
export const solidScenery=[...scenery,...treePlantings.map(tree=>({x:tree.x,z:tree.z,r:.23,kind:'pine'}))]

export function terrainHeight(x,z) {
  if (z < stream.near && z > stream.far) return .16
  const ridge=Math.max(0,Math.min(4.5,(-z-37)*.15))
  const hills=.34*Math.sin(x*.3+z*.16)*Math.cos(z*.24)+.18*Math.sin(x*.94-z*.4)
  const outskirts=Math.max(0,Math.abs(x)-3)*(.055+.026*Math.cos(z*.34))
  const shoulder=1.28*Math.exp(-((x+11)**2/20+(z+39)**2/92))
    +1.42*Math.exp(-((x-17)**2/32+(z+39)**2/115))
  const ground=ridge+hills+outskirts+shoulder
  if(z>-26||z<-48) return ground
  const edge=lakeEdge(x,z)
  if(edge<=0)return iceHeight
  const blend=Math.min(1, edge*3)
  return iceHeight+(Math.max(.03,ground)-iceHeight)*blend*blend*(3-2*blend)
}

export function encounterSpawn(player,hidden,dex) {
  const yaw=player.yaw
  const radii=dex===131?[4.4,3.8,5,3.2]:[3.5,3,4.2,2.65]
  for(const radius of radii) {
    for(const offset of [-.22,.22,0,-.46,.46,1,-1,1.7,-1.7,Math.PI]) {
      const angle=yaw+offset
      const x=player.x-Math.sin(angle)*radius,z=player.z-Math.cos(angle)*radius
      const y=terrainHeight(x,z)
      if (blocked(x,z)||Math.abs(y-player.y)>.92||distance({x,z},hidden)>6.6)continue
      const clearance=dex===131?1.15:.72
      const clear=Array.from({length:8},(_,i)=>i*Math.PI/4).every(theta=>{
        const px=x+Math.cos(theta)*clearance,pz=z+Math.sin(theta)*clearance
        return !blocked(px,pz)&&Math.abs(terrainHeight(px,pz)-y)<.42
      })
      if(clear)return {x,y,z}
    }
  }
  return null
}

// Fixed-step camera-relative movement and acceleration adapted from the Wednesday on-foot controller.
export function moveExplorer(player, mask, turn = 0) {
  player.yaw = Math.atan2(Math.sin(player.yaw + turn),Math.cos(player.yaw + turn))
  const mx = Number(Boolean(mask & 8)) - Number(Boolean(mask & 4))
  const mz = Number(Boolean(mask & 1)) - Number(Boolean(mask & 2))
  const magnitude=Math.hypot(mx,mz)
  const aiming=Boolean(mask&64)
  player.stance = !magnitude ? 'idle' : aiming || mask&128 ? 'walk' : mask&16 ? 'sprint' : 'run'
  const cap={idle:0,walk:2.05,run:3.7,sprint:5.5}[player.stance] / Math.max(1,magnitude)
  const s=Math.sin(player.yaw), c=Math.cos(player.yaw)
  const tx=(-s*mz+c*mx)*cap,tz=(-c*mz-s*mx)*cap
  const ex=tx-player.vx,ez=tz-player.vz
  const acceleration = magnitude ? 20 : 26
  const ratio=Math.min(1,acceleration*fixedStep/Math.max(Number.EPSILON,Math.hypot(ex,ez)))
  player.vx+=ex*ratio; player.vz+=ez*ratio
  const nx=player.x+player.vx*fixedStep,nz=player.z+player.vz*fixedStep
  let travel=0
  if (!blocked(nx,player.z)) { travel+=Math.abs(nx-player.x)**2; player.x=nx } else player.vx=0
  if (!blocked(player.x,nz)) { travel+=Math.abs(nz-player.z)**2; player.z=nz } else player.vz=0
  const jumping=Boolean(mask&32)
  const ground=terrainHeight(player.x,player.z)
  if (jumping && !player.jumpHeld && player.grounded) { player.vy=5.6; player.grounded=false }
  const wasGrounded=player.grounded
  if (player.grounded && ground >= player.y-.22) player.y=ground
  else {
    player.vy-=17*fixedStep
    player.y+=player.vy*fixedStep
    if (player.y<=ground) {player.y=ground;player.vy=0;player.grounded=true}
    else player.grounded=false
  }
  player.landed=!wasGrounded && player.grounded
  player.jumpHeld=jumping
  player.speed=Math.sqrt(travel)/fixedStep
}

export const encodeInput = (mask, turnUnits) => mask.toString(16).padStart(2,'0')+(turnUnits+128).toString(16).padStart(2,'0')
export function replayMovement(start, trace, visit) {
  if (typeof trace !== 'string' || trace.length>960 || trace.length%4 || !/^[0-9a-f]*$/.test(trace)) return null
  const player={...start}
  for(let i=0;i<trace.length;i+=4) {
    const turn=Number.parseInt(trace.slice(i+2,i+4),16)-128
    if (Math.abs(turn)>32) return null
    moveExplorer(player,Number.parseInt(trace.slice(i,i+2),16),turn*.004)
    if (visit?.(player)===false) break
  }
  return player
}

export function canTarget(player,target) {
  if (distance(player,target)<1.25 || distance(player,target)>9 || !player.grounded) return false
  const yaw=Math.atan2(player.x-target.x,player.z-target.z)
  const delta=yaw-player.yaw
  return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=.55
}
