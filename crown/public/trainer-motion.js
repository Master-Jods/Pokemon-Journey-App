import * as T from 'three'

const xAxis=new T.Vector3(1,0,0)
const zAxis=new T.Vector3(0,0,1)
const {clamp,lerp}=T.MathUtils
const pitch=angle=>new T.Quaternion().setFromAxisAngle(xAxis,angle)

function bodyFrame(humanoid,hipRest,armRest,pose) {
  const frame={
    hips:{position:hipRest.clone().add(new T.Vector3(pose.sway??0,pose.height,0))},
    spine:{quaternion:new T.Quaternion().setFromEuler(new T.Euler(-pose.lean,pose.twist??0,0))},
  }
  for(const [index,side] of ['left','right'].entries()){
    const knee=humanoid[side+'LowerLeg']
    const foot=humanoid[side+'Foot']
    const [forward,lift,toe]=pose.feet[index]
    const upperLength=Math.abs(knee.position.y)
    const lowerLength=Math.abs(foot.position.y)
    const y=upperLength+lowerLength+pose.height-lift
    const length=clamp(Math.hypot(y,forward),.15,upperLength+lowerLength-.012)
    const bend=Math.acos(clamp((upperLength**2+lowerLength**2-length**2)/(2*upperLength*lowerLength),-1,1))
    const hipAngle=Math.atan2(forward,y)+Math.acos(clamp((upperLength**2+length**2-lowerLength**2)/(2*upperLength*length),-1,1))
    const kneeAngle=bend-Math.PI
    frame[side+'UpperLeg']={quaternion:pitch(hipAngle)}
    frame[side+'LowerLeg']={quaternion:pitch(kneeAngle)}
    frame[side+'Foot']={quaternion:pitch(toe-hipAngle-kneeAngle)}
    const sideSign=side==='left'?-1:1
    const shoulder=armRest[side].clone().multiply(
      new T.Quaternion().setFromAxisAngle(zAxis,sideSign*(pose.armSpread?.[index]??0)),
    )
    frame[side+'UpperArm']={quaternion:pitch(pose.arms[index]).multiply(shoulder)}
    const elbowAxis=xAxis.clone().applyQuaternion(shoulder.clone().invert())
    frame[side+'LowerArm']={quaternion:new T.Quaternion().setFromAxisAngle(elbowAxis,pose.elbows[index])}
    frame[side+'Hand']={quaternion:new T.Quaternion().setFromAxisAngle(elbowAxis,pose.wrists?.[index]??0)}
  }
  return frame
}

export function fieldMotion(humanoid, fallback) {
  const hips=humanoid.hips.position.clone()
  const arms=Object.fromEntries(['left','right'].map(side=>[
    side,new T.Quaternion().setFromAxisAngle(zAxis,side==='left'?1.33:-1.33),
  ]))
  function clip(name,duration,poses) {
    const frames=poses.map(pose=>bodyFrame(humanoid,hips,arms,pose))
    const times=frames.map((_,index)=>index*duration/(frames.length-1))
    const tracks=fallback.flatMap(({destination,rest,target})=>{
      const rotations=frames.flatMap(frame=>(frame[target]?.quaternion??rest).toArray())
      return [new T.QuaternionKeyframeTrack(destination.name+'.quaternion',times,rotations)]
    })
    tracks.push(new T.VectorKeyframeTrack(humanoid.hips.name+'.position',times,
      frames.flatMap(frame=>frame.hips.position.toArray())))
    return new T.AnimationClip(name,duration,tracks)
  }
  function stride(sprint) {
    return Array.from({length:33},(_,index)=>{
      const cycle=index/32
      const stance=sprint?.42:.48
      const sweep=sprint?.47:.37
      const feet=[cycle,(cycle+.5)%1].map(raw=>{
        const phase=raw%1
        if(phase<stance) return [lerp(sweep,-sweep,phase/stance),0,lerp(-.18,.27,phase/stance)]
        const swing=(phase-stance)/(1-stance)
        const arc=Math.sin(Math.PI*swing)
        return [lerp(-sweep,sweep,swing*swing*(3-2*swing)),arc*(sprint?.30:.24),lerp(.27,-.18,swing)]
      })
      const angle=cycle*Math.PI*2
      const counter=Math.cos(angle)
      // Let the elbow and wrist follow the shoulder instead of swinging as one piece.
      const elbow=Math.cos(angle-.27)
      const wrist=Math.cos(angle-.49)
      const reach=sprint?.91:.72
      const spread=sprint?.18:.14
      return {feet,height:-.08+.036*Math.sin(cycle*4*Math.PI),sway:.021*counter,
        lean:sprint?.23:.14,twist:.13*counter,
        arms:[.04-reach*counter,.04+reach*counter],
        armSpread:[spread+.09*Math.max(0,counter),spread+.09*Math.max(0,-counter)],
        elbows:[.90-.24*elbow,.90+.24*elbow],
        wrists:[.11*wrist,-.11*wrist]}
    })
  }
  const jump=[
    {feet:[[.31,.035,-.19],[-.25,.02,.34]],height:-.10,lean:.21,arms:[-.49,.45],elbows:[.76,.97]},
    {feet:[[.36,.18,-.08],[-.26,.06,.33]],height:-.054,lean:.13,arms:[-.32,.56],elbows:[.76,.96]},
    {feet:[[.33,.29,-.07],[-.14,.16,.20]],height:-.034,lean:.12,arms:[-.22,.45],elbows:[.8,.93]},
    {feet:[[.26,.21,-.07],[-.02,.14,.10]],height:-.063,lean:.14,arms:[.03,.38],elbows:[.74,.88]},
    {feet:[[.19,.02,-.1],[-.09,.02,.04]],height:-.07,lean:.2,arms:[.16,.27],elbows:[.56,.66]},
  ]
  const land=[
    jump.at(-1),
    {feet:[[.16,0,0],[-.12,0,0]],height:-.17,lean:.31,arms:[.21,.23],elbows:[.72,.7]},
    {feet:[[.10,0,0],[-.04,0,0]],height:-.096,lean:.17,arms:[.08,.14],elbows:[.42,.5]},
    {feet:[[.03,0,0],[-.03,0,0]],height:-.033,lean:.025,arms:[.02,.03],elbows:[.21,.23]},
  ]
  return {
    run:clip('trainer-run',.70,stride(false)),
    sprint:clip('trainer-sprint',.62,stride(true)),
    air:clip('trainer-air',.59,jump),
    land:clip('trainer-land',.23,land),
  }
}
