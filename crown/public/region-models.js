import * as T from 'three'
import { GLTFLoader } from '/vendor/loaders/GLTFLoader.js'
import { KTX2Loader } from '/vendor/loaders/KTX2Loader.js'
import { MeshoptDecoder } from '/vendor/libs/meshopt_decoder.module.js'
import { clone } from '/vendor/utils/SkeletonUtils.js'
import { terrainHeight } from './region.js'

const woodland=['lantern','rocks-medium','present-a-cube','present-b-round','bench','reindeer','candy-cane-red','snow-pile']
const loader=new GLTFLoader()
let library

export async function regionModels(renderer) {
  if(!library) {
    const textures=new KTX2Loader().setTranscoderPath('/vendor/libs/basis/').setWorkerLimit(2).detectSupport(renderer)
    loader.setKTX2Loader(textures).setMeshoptDecoder(MeshoptDecoder)
    const names=['winter-ranger','winter-field-trainer','trainer-field-pack','scots-pine','scots-pine-near','snow-spruce','snow-spruce-near','snow-boulder','christmas-market-chalet','red-cottage',...woodland]
    library=Promise.all(names.map(async name=>[name,await loader.loadAsync(`/models/${name}.glb`)]))
      .then(entries=>{
        const packed=Object.fromEntries(entries)
        const base=packed.lantern.scene.getObjectByProperty('isMesh',true)?.material
        if(!base?.map) throw new Error('Kenney winter texture atlas did not load.')
        for(const name of [...woodland]) packed[name].scene.traverse(node=>{
          if(node.isMesh&&node.material.name==='colormap') node.material=base
        })
        const cottage=packed['red-cottage'].scene.getObjectByProperty('isMesh',true)
        cottage.material.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 roofPosition; varying vec3 roofNormal;\n'+shader.vertexShader
            .replace('#include <begin_vertex>',`#include <begin_vertex>
              roofPosition=(modelMatrix*vec4(position,1.)).xyz;
              roofNormal=normalize(mat3(modelMatrix)*normal);`)
          shader.fragmentShader='varying vec3 roofPosition; varying vec3 roofNormal;\n'+shader.fragmentShader
            .replace('#include <color_fragment>',`#include <color_fragment>
              float edge=roofPosition.y+.065*sin(roofPosition.x*11.)*cos(roofPosition.z*9.);
              float snow=smoothstep(2.03,2.22,edge)*smoothstep(.36,.58,roofNormal.y);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.89,.96),snow*.92);`)
        }
        return packed
      }).catch(error=>{library=null;throw error}).finally(()=>textures.dispose())
  }
  return library
}

export function normalizedAsset(source,height) {
  const rig=clone(source.scene)
  const wrapper=new T.Group()
  const bounds=new T.Box3().setFromObject(rig)
  const center=bounds.getCenter(new T.Vector3())
  rig.position.x-=center.x
  rig.position.z-=center.z
  rig.position.y-=bounds.min.y
  wrapper.add(rig)
  const rawHeight=bounds.max.y-bounds.min.y
  wrapper.scale.setScalar(height/Math.max(.001,rawHeight))
  return {wrapper,rig}
}

function padWinterSleeves(rig, humanoid) {
  const shapes=new Map()
  for(const side of ['left','right']) {
    const shoulder=humanoid[side+'UpperArm'], elbow=humanoid[side+'LowerArm'], hand=humanoid[side+'Hand']
    if(!shoulder||!elbow||!hand) continue
    for(const [bone,child,amount] of [[shoulder,elbow,.3],[elbow,hand,.42]]) {
      const start=bone.getWorldPosition(new T.Vector3())
      const axis=child.getWorldPosition(new T.Vector3()).sub(start).normalize()
      shapes.set(bone,{start,axis,amount})
    }
  }
  const modified=[]
  const point=new T.Vector3(), radial=new T.Vector3(), offset=new T.Vector3(), along=new T.Vector3()
  rig.traverse(mesh=>{
    if(!mesh.isSkinnedMesh) return
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes
    const sleeves=mesh.skeleton.bones.map(bone=>shapes.get(bone))
    if(!sleeves.some(Boolean)) return
    const geometry=mesh.geometry.clone()
    const output=geometry.attributes.position
    const inverse=mesh.matrixWorld.clone().invert()
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
      offset.set(0,0,0)
      for(let joint=0;joint<4;joint++){
        const sleeve=sleeves[skinIndex.getComponent(i,joint)]
        const weight=skinWeight.getComponent(i,joint)
        if(!sleeve||!weight) continue
        radial.copy(point).sub(sleeve.start)
        radial.sub(along.copy(sleeve.axis).multiplyScalar(radial.dot(sleeve.axis)))
        offset.addScaledVector(radial,weight*sleeve.amount)
      }
      point.add(offset).applyMatrix4(inverse)
      output.setXYZ(i,point.x,point.y,point.z)
    }
    geometry.computeVertexNormals()
    mesh.geometry=geometry
    modified.push(geometry)
  })
  return modified
}

export function trainerRig(assets) {
  const source=assets['winter-ranger']
  const {wrapper,rig}=normalizedAsset(assets['winter-field-trainer'],1.86)
  const sourceRig=source.scene
  const vrm=assets['winter-field-trainer'].parser.json.extensions.VRM
  const humanoid=Object.fromEntries(vrm.humanoid.humanBones.map(entry=>[
    entry.bone,rig.getObjectByName(assets['winter-field-trainer'].parser.json.nodes[entry.node].name),
  ]))
  sourceRig.updateMatrixWorld(true)
  rig.updateMatrixWorld(true)
  const sleeves=padWinterSleeves(rig,humanoid)
  const orientation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI)
  const remap=new Map()
  const sourceBones=new Map()
  const boneKey=name=>name.replace(/[^a-z0-9]/gi,'').toLowerCase()
  sourceRig.traverse(node=>{if(node.isBone)sourceBones.set(boneKey(node.name),node)})
  const names={Hips:'hips',Torso:'spine',Neck:'neck',Head:'head'}
  for(const [suffix,side] of [['L','left'],['R','right']]) {
    for(const name of ['UpperLeg','LowerLeg','Foot','UpperArm','LowerArm']) names[name+'.'+suffix]=side+name
    names['Fist.'+suffix]=side+'Hand'
  }
  for(const [original,target] of Object.entries(names)) {
    const bone=sourceBones.get(boneKey(original)), destination=humanoid[target]
    if(!bone||!destination)continue
    const axis=destination.getWorldQuaternion(new T.Quaternion()).invert()
      .multiply(orientation).multiply(bone.getWorldQuaternion(new T.Quaternion()))
    const inverseRest=bone.quaternion.clone().invert()
    const inverseAxis=axis.clone().invert()
    const rest=destination.quaternion.clone()
    if(target.endsWith('UpperArm')) {
      rest.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),target.startsWith('left')?1.16:-1.16))
    }
    remap.set(boneKey(original),{destination,axis,inverseAxis,inverseRest,rest,target})
  }
  rig.rotation.y=Math.PI
  const scarfMaterial=new T.MeshStandardMaterial({color:'#a82040',roughness:.91,side:T.DoubleSide})
  const collarPoints=Array.from({length:25},(_,i)=>{
    const theta=i*Math.PI/12
    return new T.Vector3(Math.cos(theta)*.056,-.015+Math.sin(theta*2)*.008,Math.sin(theta)*.049)
  })
  const collar=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(collarPoints),32,.019,10,true),scarfMaterial)
  const scarfTail=new T.Mesh(new T.PlaneGeometry(.062,.23,4,12),scarfMaterial)
  const fabric=scarfTail.geometry.attributes.position
  scarfTail.position.set(.023,-.112,.058)
  scarfTail.rotation.z=-.16
  humanoid.neck?.add(collar,scarfTail)

  const pack=normalizedAsset(assets['trainer-field-pack'],.35).wrapper
  pack.position.set(0,-.19,.12)
  pack.rotation.y=Math.PI
  humanoid.chest?.add(pack)
  const capMaterial=new T.MeshStandardMaterial({color:'#952a42',roughness:.93})
  const cap=new T.Mesh(new T.LatheGeometry([
    new T.Vector2(.093,.095),new T.Vector2(.105,.112),new T.Vector2(.101,.163),
    new T.Vector2(.084,.195),new T.Vector2(.04,.21),new T.Vector2(0,.217),
  ],24),capMaterial)
  cap.scale.z=.95
  const billOutline=new T.Shape()
  billOutline.moveTo(-.09,0);billOutline.quadraticCurveTo(-.11,.093,0,.101)
  billOutline.quadraticCurveTo(.11,.093,.09,0);billOutline.closePath()
  const billGeometry=new T.ExtrudeGeometry(billOutline,{depth:.012,bevelEnabled:false})
  billGeometry.rotateX(-Math.PI/2)
  const bill=new T.Mesh(billGeometry,capMaterial)
  bill.position.set(0,.1,-.074)
  humanoid.head?.add(cap,bill)

  function retarget(clip,state) {
    const tracks=clip.tracks.flatMap(track=>{
      if(track.name.endsWith('.position') && boneKey(track.name.slice(0,-9))==='hips' && humanoid.hips) {
        const rest=humanoid.hips.position
        const values=new Float32Array(track.values.length)
        for(let i=0;i<values.length;i+=3){
          values[i]=rest.x
          values[i+1]=rest.y+T.MathUtils.clamp((track.values[i+1]-track.values[1])*.75,-.055,.055)
          values[i+2]=rest.z
        }
        return [new T.VectorKeyframeTrack(humanoid.hips.name+'.position',track.times,values)]
      }
      if(!track.name.endsWith('.quaternion')) return []
      const joint=remap.get(boneKey(track.name.slice(0,-11)))
      if(!joint)return []
      const rest=joint.rest.clone()
      const side=joint.target.startsWith('left')?1:-1
      const idle=clip.name==='Idle'
      const relaxedArm=idle&&joint.target.endsWith('UpperArm')
      const relaxedElbow=idle&&joint.target.endsWith('LowerArm')
      if(relaxedArm) rest.multiply(new T.Quaternion().setFromEuler(new T.Euler(0,0,side*.08)))
      if(joint.target==='spine' && (state==='run'||state==='sprint')) {
        rest.multiply(new T.Quaternion().setFromEuler(new T.Euler(state==='sprint'?.16:.09,0,0)))
      }
      if(idle&&joint.target.endsWith('UpperLeg')) rest.multiply(new T.Quaternion().setFromEuler(new T.Euler(0,0,-side*.13)))
      const values=new Float32Array(track.values.length)
      for(let i=0;i<values.length;i+=4) {
        const delta=joint.inverseRest.clone().multiply(new T.Quaternion().fromArray(track.values,i))
        if(relaxedArm||relaxedElbow) delta.slerp(new T.Quaternion(),relaxedArm?.86:.8)
        if (['walk','backward','run','sprint'].includes(state) && joint.target.endsWith('UpperArm')) delta.slerp(new T.Quaternion(),.13)
        rest.clone().multiply(joint.axis).multiply(delta).multiply(joint.inverseAxis).normalize().toArray(values,i)
      }
      return [new T.QuaternionKeyframeTrack(joint.destination.name+'.quaternion',track.times,values)]
    })
    if(!tracks.length) throw new Error('Trainer clip has no bound humanoid tracks: '+clip.name)
    const bound=new Set(tracks.map(track=>track.name))
    const times=[0,clip.duration]
    // Partial clips need a pose for every retargeted bone during crossfades.
    for(const {destination,rest} of remap.values()){
      const name=destination.name+'.quaternion'
      if(!bound.has(name)) tracks.push(new T.QuaternionKeyframeTrack(name,times,[...rest,...rest]))
    }
    const hips=humanoid.hips
    if(hips && !bound.has(hips.name+'.position')){
      tracks.push(new T.VectorKeyframeTrack(hips.name+'.position',times,[...hips.position,...hips.position]))
    }
    return new T.AnimationClip(clip.name,clip.duration,tracks)
  }
  rig.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true}})
  const clips={idle:'Idle',walk:'Walk',backward:'Walk',run:'Run',sprint:'Run',jump:'crown-jump',
    air:'crown-air',land:'crown-land',aim:'Idle_Attacking',throw:'crown-throw',pickup:'PickUp',recovery:'Idle_Attacking',celebrate:'crown-celebrate'}
  const animationLibrary=[...source.animations]
  const namedBones=new Map()
  sourceRig.traverse(node=>{if(node.isBone)namedBones.set(node.name.replace(/[^a-z0-9]/gi,'').toLowerCase(),node)})
  const skeletalPose=(name,duration,joints)=>{
    const tracks=Object.entries(joints).flatMap(([joint,angles])=>{
      const bone=namedBones.get(joint)
      if(!bone)return []
      const times=angles.map((_,i)=>i*duration/(angles.length-1))
      const values=angles.flatMap(([x,y,z])=>bone.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z))).toArray())
      return [new T.QuaternionKeyframeTrack(bone.name+'.quaternion',times,values)]
    })
    return new T.AnimationClip(name,duration,tracks)
  }
  animationLibrary.push(
    skeletalPose('crown-jump',.19,{
      torso:[[.14,0,0],[.08,0,0]], upperlegl:[[-.28,0,0],[-.52,0,0]],
      upperlegr:[[.18,0,0],[-.25,0,0]], lowerlegl:[[.3,0,0],[.65,0,0]], lowerlegr:[[.35,0,0],[.56,0,0]],
      upperarml:[[-.19,0,0],[-.37,0,0]], upperarmr:[[.15,0,0],[-.24,0,0]],
      lowerarml:[[.32,0,0],[.52,0,0]], lowerarmr:[[.32,0,0],[.48,0,0]],
    }),
    skeletalPose('crown-air',.48,{
      torso:[[.08,0,0],[.12,0,0],[.17,0,0]],
      upperlegl:[[-.52,0,0],[-.43,0,0],[-.29,0,0]], upperlegr:[[-.25,0,0],[-.34,0,0],[-.27,0,0]],
      lowerlegl:[[.65,0,0],[.59,0,0],[.26,0,0]], lowerlegr:[[.56,0,0],[.53,0,0],[.24,0,0]],
      upperarml:[[-.37,0,0],[-.28,0,0],[-.15,0,0]], upperarmr:[[-.24,0,0],[-.21,0,0],[-.13,0,0]],
      lowerarml:[[.52,0,0],[.49,0,0],[.35,0,0]], lowerarmr:[[.48,0,0],[.44,0,0],[.31,0,0]],
    }),
    skeletalPose('crown-land',.24,{
      torso:[[.17,0,0],[.29,0,0],[0,0,0]],
      upperlegl:[[-.29,0,0],[-.52,0,0],[0,0,0]], upperlegr:[[-.27,0,0],[-.5,0,0],[0,0,0]],
      lowerlegl:[[.26,0,0],[.82,0,0],[0,0,0]], lowerlegr:[[.24,0,0],[.8,0,0],[0,0,0]],
      upperarml:[[-.15,0,0],[-.31,0,0],[0,0,0]], upperarmr:[[-.13,0,0],[-.22,0,0],[0,0,0]],
      lowerarml:[[.35,0,0],[.45,0,0],[0,0,0]], lowerarmr:[[.31,0,0],[.43,0,0],[0,0,0]],
    }),
    skeletalPose('crown-throw',.85,{upperarmr:[[0,0,0],[-1.1,-.4,.45],[-1.55,.16,-.22],[0,0,0]],
      lowerarmr:[[0,0,0],[.96,0,0],[.15,0,0],[0,0,0]],torso:[[0,0,0],[0,-.22,0],[.16,.22,0],[0,0,0]]}),
    skeletalPose('crown-celebrate',.86,{upperarmr:[[0,0,0],[-1.15,0,.4],[0,0,0]],upperarml:[[0,0,0],[-.9,0,-.35],[0,0,0]]}),
  )
  const oneshots=new Set(['jump','air','land','throw','pickup','celebrate'])
  const mixer=new T.AnimationMixer(rig)
  const actions={}
  for(const [state,clipName] of Object.entries(clips)) {
    const clip=T.AnimationClip.findByName(animationLibrary,clipName)
    if(!clip) continue
    const action=mixer.clipAction(retarget(clip,state))
    if(oneshots.has(state)){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true}
    actions[state]=action
  }
  const strides=new Set(['walk','run','sprint'])
  let current,previous,t=0,motionAge=0,fade=.22,activeState='idle'
  const hand=humanoid.rightHand
  const handPosition=new T.Vector3()
  return {
    model:wrapper,
    motions:clips,
    diagnostics(){
      return {state:activeState,clip:current?.getClip().name,seconds:current?.time,
        duration:current?.getClip().duration,tracks:current?.getClip().tracks.length,
        weights:Object.fromEntries(Object.entries(actions).filter(([,a])=>a.isRunning()).map(([name,a])=>[name,a.getEffectiveWeight()])),
        bones:{hips:humanoid.hips?.quaternion.toArray(),pelvis:humanoid.hips?.position.toArray(),leftKnee:humanoid.leftLowerLeg?.quaternion.toArray(),
          rightKnee:humanoid.rightLowerLeg?.quaternion.toArray(),rightArm:humanoid.rightUpperArm?.quaternion.toArray()}}
    },
    handPosition(output) { return hand ? hand.getWorldPosition(output) : wrapper.getWorldPosition(output).add(handPosition.set(0,1.3,0)) },
    update(dt,state,speed) {
      const next=actions[state]??actions.idle
      const priorState=activeState
      activeState=state
      motionAge+=dt
      if(current!==next){
        if(previous && previous!==current) previous.stop()
        const stridePhase=current&&strides.has(priorState)&&strides.has(state)
          ? current.time/current.getClip().duration : 0
        next.reset().setEffectiveWeight(1).play()
        next.time=stridePhase*next.getClip().duration
        fade=state==='idle'?.32:state==='aim'?.28:state==='throw'?.15:['jump','air','land'].includes(state)?.09:.23
        if(state==='backward') next.time=next.getClip().duration-.001
        if(current) next.crossFadeFrom(current,fade,false)
        previous=current
        current=next
        t=0
      }
      t+=dt
      if(t>fade && previous) { previous.stop();previous=null }
      if(state==='walk'||state==='run'||state==='sprint') next.setEffectiveTimeScale(T.MathUtils.clamp(speed/(state==='walk'?2.2:state==='run'?3.6:5.1),.67,1.38))
      else if(state==='backward') next.setEffectiveTimeScale(-T.MathUtils.clamp(speed/2.05,.65,1.4))
      else if(state==='throw') next.setEffectiveTimeScale(next.getClip().duration/.85)
      else next.setEffectiveTimeScale(1)
      mixer.update(dt)
      for(let i=0;i<fabric.count;i++){
        const fall=.115-fabric.getY(i)
        fabric.setZ(i,fall*(speed*.15+Math.sin(motionAge*5-fall*20)*.06))
      }
      fabric.needsUpdate=true
      scarfTail.geometry.computeVertexNormals()
    },
    dispose(){
      mixer.stopAllAction();mixer.uncacheRoot(rig)
      for(const geometry of sleeves) geometry.dispose()
      collar.geometry.dispose();scarfTail.geometry.dispose();scarfMaterial.dispose()
      cap.geometry.dispose();bill.geometry.dispose();capMaterial.dispose()
    },
  }
}

export function placeModel(scene,assets,name,x,z,height,heading=0,y=terrainHeight(x,z)) {
  const {wrapper}=normalizedAsset(assets[name],height)
  wrapper.position.set(x,y,z)
  wrapper.rotation.y=heading
  wrapper.traverse(node=>{if(node.isMesh){node.userData.authored=true;node.castShadow=true;node.receiveShadow=true}})
  scene.add(wrapper)
  return wrapper
}
