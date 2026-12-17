import { captureOdds } from './event-rules.js'
import { winterAudio } from './winter-audio.js'
import { KTX2Loader } from '/vendor/loaders/KTX2Loader.js'
import * as T from '/vendor/three.module.js'
import { mergeGeometries } from '/vendor/utils/BufferGeometryUtils.js'
import { liquidSurface, snowfall, waterfall, windMaterial } from './winter-water.js'
import { placeModel, regionModels, trainerRig } from './region-models.js'

import { createPokemonCharacter, setPokemonTextureLoader } from './pokemon-pipeline/pokemonCharacter.js'
import { canTarget, distance, encodeInput, fixedStep, gifts, iceHeight, lakeCenter, lakeEdge, lakeLead, lakeShore, moveExplorer, regionAt, regionById, replayMovement, rescue, scenery, signs, solidScenery, stream, supply, terrainHeight, trailSegments, treePlantings } from './region.js'

const bindings = { KeyW:1, ArrowUp:1, KeyS:2, ArrowDown:2, KeyA:4, ArrowLeft:4, KeyD:8, ArrowRight:8, ShiftLeft:16, ShiftRight:16, Space:32, AltLeft:128 }
const ballKeys = { Digit1:'pokeball', Digit2:'greatball', Digit3:'ultraball' }
const aimArrows = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const touch = { forward:1, back:2, left:4, right:8, sprint:16, jump:32 }
const damp = (a,b,k,dt) => T.MathUtils.lerp(a,b,1-Math.exp(-k*dt))

export async function launchRegion(canvas, initial, { checkpoint, onFrame, onNotice, onOverlay }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:"high-performance" })
  let assets
  try {assets=await regionModels(renderer)} catch(error) {renderer.dispose();throw error}
  if(!canvas.isConnected) {renderer.dispose();return null}
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.03
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.setSize(canvas.width,canvas.height,false)
  const scene = new T.Scene()
  const sky=new T.Mesh(new T.SphereGeometry(115,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{zenith:{value:new T.Color('#436bba')},horizon:{value:new T.Color('#c3deef')},apricot:{value:new T.Color('#ffceaa')}},
    vertexShader:`varying vec3 skyDir;
      void main(){skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 skyDir;uniform vec3 zenith,horizon,apricot;
      void main(){
        vec3 dir=normalize(skyDir);
        float up=max(0.,dir.y);
        vec3 skyColor=mix(horizon,zenith,smoothstep(0.,.87,up));
        float glow=max(0.,dot(dir,normalize(vec3(-.75,.17,-.62))));
        skyColor=mix(skyColor,apricot,pow(glow,7.)*.57);
        float wisps=sin(dir.x*32.+dir.y*47.)*.28+sin(dir.z*47.-dir.y*64.)*.18;
        float clouds=smoothstep(.15,.31,wisps)*smoothstep(.07,.2,up)*(1.-smoothstep(.2,.44,up));
        skyColor=mix(skyColor,vec3(.72,.81,.93),clouds*.22);
        gl_FragColor=vec4(skyColor,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-100
  scene.add(sky)
  scene.fog = new T.FogExp2('#b0cce4',.013)
  const camera = new T.PerspectiveCamera(63,canvas.width/canvas.height,.06,170)
  scene.add(new T.HemisphereLight(0xc3dcff,0x486383,1.55))
  const sun = new T.DirectionalLight(0xffd9a1,2.7)
  sun.position.set(-13,22,10)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  renderer.shadowMap.enabled=true
  sun.shadow.camera.left=-12;sun.shadow.camera.right=12
  sun.shadow.camera.top=12;sun.shadow.camera.bottom=-12
  sun.shadow.normalBias=.035
  sun.shadow.bias=-.0001
  scene.add(sun.target)
  const plazaLight=new T.PointLight('#ffd092',8,8,2)
  plazaLight.position.set(-2.8,2,-3.8)
  scene.add(plazaLight)
  scene.add(sun)

  const materials = new Map()
  function material(color) {
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.87}))
    return materials.get(color)
  }
  function mesh(parent, geometry, color, x=0,y=0,z=0) {
    const object = new T.Mesh(geometry,material(color))
    object.position.set(x,y,z)
    parent.add(object)
    return object
  }
  function box(parent,x,y,z,w,h,d,color) { return mesh(parent,new T.BoxGeometry(w,h,d),color,x,y,z) }
  function sphere(parent,x,y,z,r,color) { return mesh(parent,new T.SphereGeometry(r,14,10),color,x,y,z) }
  function group(parent,x=0,y=0,z=0) { const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g }

  // Terrain color tracks slope, path wear and distance from planted edges.
  function trailDistance(x,z) {
    return Math.min(...trailSegments.map(([ax,az,bx,bz])=>{
      const dx=bx-ax,dz=bz-az,k=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
      return Math.hypot(x-ax-k*dx,z-az-k*dz)
    }))
  }
  const snowBase=new T.Color('#e9f6ff'), driftBlue=new T.Color('#adc9de'), worn=new T.Color('#b1a493')
  const textureLoader=new T.TextureLoader()
  const groundTextures=['diff','nor-gl','rough'].map(name=>{
    const texture=textureLoader.load('/snow-'+name+'.webp')
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    return texture
  })
  groundTextures[0].colorSpace=T.SRGBColorSpace
  const snowMaterialTerrain=new T.MeshStandardMaterial({
    vertexColors:true,map:groundTextures[0],normalMap:groundTextures[1],
    normalScale:new T.Vector2(.55,.55),roughnessMap:groundTextures[2],roughness:.98,
  })
  for (const [front,back] of [[26,stream.near],[stream.far,-108]]) {
    const geometry=new T.PlaneGeometry(110,front-back,164,128)
    geometry.rotateX(-Math.PI/2)
    geometry.translate(0,0,(front+back)/2)
    const positions=geometry.attributes.position, uv=geometry.attributes.uv, colors=[]
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),z=positions.getZ(i),gap=trailDistance(x,z)
      const curl=Math.sin(x*.72+z*.59)*Math.cos(z*.66-x*.2)
      const edge=lakeEdge(x,z)
      positions.setY(i,terrainHeight(x,z)-(edge<0?.14:.014)+Math.max(0,Math.abs(x)-27)*(.33+.17*Math.sin(z*.23)))
      uv.setXY(i,x*.27,z*.27)
      const packed=1-T.MathUtils.smoothstep(gap+.25*curl,.85,2.14)
      const slope=Math.hypot(terrainHeight(x+.6,z)-terrainHeight(x-.6,z),terrainHeight(x,z+.6)-terrainHeight(x,z-.6))
      const rock=T.MathUtils.smoothstep(slope+.15*curl,.48,.88)
      const shade=snowBase.clone().lerp(driftBlue,(.15+.15*curl)*Math.min(1,gap*.32))
        .lerp(worn,packed*.83).lerp(new T.Color('#748292'),rock*.88)
      colors.push(shade.r,shade.g,shade.b)
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const terrain=new T.Mesh(geometry,snowMaterialTerrain)
    terrain.receiveShadow=true;terrain.userData.authored=true
    scene.add(terrain)
  }
  const water=liquidSurface(scene,90,6,0,-.075,(stream.near+stream.far)/2)
  const lead=liquidSurface(scene,lakeLead.rx*2,lakeLead.rz*2,lakeLead.x,iceHeight-.016,lakeLead.z)
  const windTime={value:0}, gust={value:.35}, snowDensity={value:.45}
  const treeMaterials=new Map()
  const falls=waterfall(scene,windTime,gust,-10.2,-.07,-27.3,3.3)
  placeModel(scene,assets,'snow-boulder',-10.9,-28.34,3.7,.5)
  placeModel(scene,assets,'snow-boulder',-12.4,-28.8,2.4,-.2)
  placeModel(scene,assets,'snow-boulder',-9.4,-28.7,2.2,.3)
  const lakeOutline=new T.Shape()
  for(let i=0;i<=100;i++){
    const angle=i*Math.PI/50, radius=lakeShore(angle)
    const x=Math.cos(angle)*7.25*radius,z=-Math.sin(angle)*7.1*radius
    if(i===0)lakeOutline.moveTo(x,z);else lakeOutline.lineTo(x,z)
  }
  const lakeGeometry=new T.ShapeGeometry(lakeOutline)
  lakeGeometry.rotateX(-Math.PI/2)
  lakeGeometry.translate(lakeCenter.x,iceHeight,lakeCenter.z)
  const lakeMaterial=new T.MeshStandardMaterial({color:'#72b7d2',roughness:.25,metalness:.22,emissive:'#173956',emissiveIntensity:.4})
  lakeMaterial.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 iceXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\niceXZ = position.xz;')
    shader.fragmentShader=`varying vec2 iceXZ;
      vec2 iceHash(vec2 p){return fract(sin(vec2(dot(p,vec2(19.23,88.6)),dot(p,vec2(42.8,31.6))))*43758.5);}
      float iceCrack(vec2 p){
        float a=20.0,b=20.0; vec2 cell=floor(p);
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
          vec2 q=cell+vec2(float(x),float(y));
          float d=length(q+.2+.6*iceHash(q)-p);
          if(d<a){b=a;a=d;}else if(d<b){b=d;}
        }
        return 1.0-smoothstep(.006,.03,b-a);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=iceXZ;
      vec2 leadDistance=(p-vec2(${lakeLead.x.toFixed(3)},${lakeLead.z.toFixed(3)}))/vec2(${lakeLead.rx},${lakeLead.rz});
      float iceRim=length(leadDistance);
      if (iceRim<1.) discard;
      float frost=sin(p.x*.61+p.y*.43)+sin(p.y*.94-p.x*.18)*.72;
      float sheen=pow(.5+.5*sin(p.x*1.15+p.y*.3),4.0)*.12;
      float crack=iceCrack(p*.53+vec2(sin(p.y*2.0)*.028,0.0));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.79,.89),clamp(frost*.20+sheen+crack*.34+(1.-smoothstep(1.,1.22,iceRim))*.48,0.,.78));
    `)
  }
  const lake=new T.Mesh(lakeGeometry,lakeMaterial)
  lake.userData.authored=true
  lake.receiveShadow=true
  scene.add(lake)
  for(let z=stream.near+.35;z>stream.far-.35;z-=.46) box(scene,0,.092,z,5,.13,.41,'#a36c45')
  for(const side of [-1,1]) {
    for(const z of [-21.8,-24,-26,-28.2]) box(scene,side*2.6,.57,z,.24,1.1,.26,'#66412f')
    box(scene,side*2.6,.84,-25,.13,.17,6.65,'#b17952')
  }
  const skylineMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  for(const ridge of [0,1,2]){
    const width=155+ridge*14, baseZ=-92-ridge*13
    const geometry=new T.PlaneGeometry(width,56,80,27)
    geometry.rotateX(-Math.PI/2)
    const attr=geometry.attributes.position, colors=[]
    const rock=new T.Color(['#7795ae','#90afc2','#aac6db'][ridge]), white=new T.Color('#eaf5fe')
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i), depth=attr.getZ(i)
      const ridgeLine=4.1*Math.sin(x*.11+ridge)+2.7*Math.sin(x*.23+1.4*ridge)
      const summit=(15+ridge*6+ridgeLine+10*Math.abs(Math.sin(x*.065+.5*ridge)))
      const falloff=Math.max(0,1-Math.abs(depth+6*Math.sin(x*.045))/26)
      const y=summit*falloff+Math.cos(x*.47+depth*.32)*Math.sin(depth*.42)*1.8*falloff
      attr.setXYZ(i,x,y-1.2,depth+baseZ)
      const c=rock.clone().lerp(white,T.MathUtils.smoothstep(y+Math.sin(x*.61+depth*.2)*2,8+ridge*3,20+ridge*5))
      colors.push(c.r,c.g,c.b)
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const landscape=new T.Mesh(geometry,skylineMaterial)
    landscape.userData.authored=true
    scene.add(landscape)
  }
  const groundContacts=[]
  const pines=[]
  function pine(x,z,height,lit,index=0) {
    groundContacts.push({x,z,spread:height*.35})
    const species=lit||index%4!==1?'snow-spruce':'scots-pine'
    pines.push({x,z,height,index,species})
    if(lit&&z>-7) {
      const base=terrainHeight(x,z)
      for(let i=0;i<12;i++){
        const angle=i*2.39, radius=height*(.19-i*.009), y=base+height*(.29+i*.047)
        const light=mesh(scene,new T.SphereGeometry(.048,8,6),i%3?'#ffde8e':'#bd2743',x+Math.cos(angle)*radius,y,z+Math.sin(angle)*radius)
        light.material.emissive.set(i%3?'#eda134':'#802035')
        light.material.emissiveIntensity=.7
      }
    }
  }
  for(const item of scenery) {
    const {x,z,kind}=item
    const y=terrainHeight(x,z)
    if(kind==='cabin') {
      placeModel(scene,assets,'red-cottage',x,z,x<-10?3.6:3.35,z*.23)
      groundContacts.push({x,z,spread:3.9})
    }
    if(kind==='chalet') placeModel(scene,assets,'christmas-market-chalet',x,z,3.05,.3)
    if(kind==='pine') pine(x,z,4.1,true)
    if(kind==='rock'||kind==='cave') placeModel(scene,assets,'snow-boulder',x,z,kind==='cave'?3.3:1.8,1.15,y-.22)
    if(kind==='crystal') for(let i=0;i<5;i++){
      const stone=mesh(scene,new T.OctahedronGeometry(.24+i*.1),'#58b6d9',x+(i-2)*.29,y+.36+i*.15,z+Math.sin(i)*.33)
      stone.scale.y=1.65+i*.3;stone.rotation.z=(i-2)*.15
    }
  }
  for(const {x,z,height,lit,index,lakeshore} of treePlantings) {
    pine(x,z,height,lit,index)
    if(lakeshore&&index%3===0)placeModel(scene,assets,'snow-boulder',x-.7,z+.3,1+index%4*.25,index,terrainHeight(x-.7,z+.3)-.17)
  }
  for(let i=0;i<23;i++){
    const z=5-(i*13%75),x=(i%2?1:-1)*(2.65+(i%4)*1.1)
    if(z<stream.near && z>stream.far) continue
    placeModel(scene,assets,i%3?'snow-pile':'rocks-medium',x,z,.22+i%5*.12,i*.71)
  }
  for(let z=4;z>=-76;z-=5) {
    if(z<stream.near && z>stream.far) continue
    const x=z>=-41&&z<=-31 ? -2.68 : z%2===0 ? 2.68 : -2.68
    placeModel(scene,assets,'lantern',x,z,1.44,z*.1)
  }
  placeModel(scene,assets,'bench',-3.3,-2.3,.72,.7)
  placeModel(scene,assets,'present-b-round',-3.04,-4.6,.4,.34)
  placeModel(scene,assets,'present-a-cube',-3.71,-4.32,.37,.64)
  placeModel(scene,assets,'present-a-cube',-2.62,-4.04,.31,.8)
  placeModel(scene,assets,'reindeer',-5.2,-3.7,.9,.72)
  placeModel(scene,assets,'candy-cane-red',2.6,-1.4,.94)
  placeModel(scene,assets,'candy-cane-red',2.6,-2.5,.94)
  const signResources=[]
  for(const sign of signs) {
    const y=terrainHeight(sign.x,sign.z)
    box(scene,sign.x,y+.71,sign.z,.13,1.42,.13,'#795336')
    box(scene,sign.x,y+1.32,sign.z,1.32,.39,.14,'#68462b')
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=144
    const context=canvas.getContext('2d')
    context.fillStyle='#1a453d';context.fillRect(0,0,512,144)
    context.strokeStyle='#ddba70';context.lineWidth=8;context.strokeRect(8,8,496,128)
    context.fillStyle='#fff5d5';context.textAlign='center';context.textBaseline='middle'
    context.font='bold 40px Georgia';context.fillText(regionById[sign.zone].name,256,73,462)
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    const plate=new T.PlaneGeometry(1.28,.35)
    const face=new T.MeshBasicMaterial({map:texture})
    signResources.push(texture,plate,face)
    for(const direction of [1,-1]){
      const label=new T.Mesh(plate,face)
      label.userData.authored=true
      label.position.set(sign.x,y+1.32,sign.z+direction*.075)
      if(direction===-1) label.rotation.y=Math.PI
      scene.add(label)
    }
  }
  for(const [x,z,prop,height] of [
    [3.2,-14.6,'bench',.72],[-3.7,-29.2,'bench',.72],[-3.3,-53,'rocks-medium',.85],
    [-3.2,-74,'present-a-cube',.61],[3.1,-73.6,'present-b-round',.47],[3.6,-74.5,'candy-cane-red',1],
    [-14.2,3.6,'reindeer',.93],[-16.8,-16.5,'present-a-cube',.62],[14,-46,'lantern',1.45],
  ]) placeModel(scene,assets,prop,x,z,height,.29)

  // Batch stationary scenery by material to keep the camera responsive on station laptops.
  scene.updateMatrixWorld(true)
  const batches = new Map()
  const vector = new T.Vector3()
  const normalMatrix = new T.Matrix3()
  scene.traverse(object => {
    if (!object.isMesh || object === water || object === sky || object.userData.authored) return
    const { geometry: original, material: mat } = object
    const geometry = original.index ? original.toNonIndexed() : original
    if (!batches.has(mat)) batches.set(mat,{positions:[],normals:[],objects:[]})
    const batch = batches.get(mat)
    normalMatrix.getNormalMatrix(object.matrixWorld)
    for (let index=0;index<geometry.attributes.position.count;index++) {
      vector.fromBufferAttribute(geometry.attributes.position,index).applyMatrix4(object.matrixWorld)
      batch.positions.push(vector.x,vector.y,vector.z)
      vector.fromBufferAttribute(geometry.attributes.normal,index).applyNormalMatrix(normalMatrix)
      batch.normals.push(vector.x,vector.y,vector.z)
    }
    batch.objects.push(object)
    if(geometry!==original) geometry.dispose()
  })
  for(const [mat,batch] of batches) {
    for(const object of batch.objects) {object.removeFromParent();object.geometry.dispose()}
    const merged=new T.BufferGeometry()
    merged.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3))
    merged.setAttribute('normal',new T.Float32BufferAttribute(batch.normals,3))
    const sceneryMesh=new T.Mesh(merged,mat)
    sceneryMesh.receiveShadow=true
    scene.add(sceneryMesh)
  }

  // Preserve authored UVs while batching static GLB parts by material and region.
  scene.updateMatrixWorld(true)
  const authoredBatches=new Map()
  scene.traverse(node=>{
    if(!node.isMesh||!node.userData.authored||Array.isArray(node.material)||!node.geometry.attributes.uv||!(node.geometry.attributes.position.array instanceof Float32Array))return
    const worldPosition=node.getWorldPosition(new T.Vector3())
    const cell=Math.floor(worldPosition.z/16)
    const key=`${node.material.uuid}:${cell}`
    const batch=authoredBatches.get(key)??[]
    batch.push(node)
    authoredBatches.set(key,batch)
  })
  for(const batch of authoredBatches.values()){
    if(batch.length<2) continue
    const parts=batch.map(node=> {
      const part=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone()
      part.applyMatrix4(node.matrixWorld)
      return part
    })
    const geometry=mergeGeometries(parts)
    for(const part of parts) part.dispose()
    if(!geometry) continue
    const model=new T.Mesh(geometry,batch[0].material)
    model.castShadow=true
    model.receiveShadow=true
    for(const node of batch) node.removeFromParent()
    scene.add(model)
  }
  const pineCells=[]
  for(const variant of ['scots-pine','scots-pine-near','snow-spruce','snow-spruce-near']) {
    const source=assets[variant].scene
    source.updateMatrixWorld(true)
    const size=new T.Box3().setFromObject(source),height=size.max.y-size.min.y
    for(let cell=-6;cell<=0;cell++) {
      const trees=pines.filter(tree=>Math.floor(tree.z/16)===cell&&tree.species===variant.replace('-near',''))
      if(!trees.length)continue
      const batch=new T.Group()
      scene.add(batch)
      source.traverse(node=>{
        if(!node.isMesh)return
        if(!treeMaterials.has(node)) treeMaterials.set(node,windMaterial(node.material,height,size.min.y,node.matrixWorld.clone(),gust,windTime))
        const instances=new T.InstancedMesh(node.geometry,treeMaterials.get(node),trees.length)
        const placement=new T.Object3D()
        for(const [i,tree] of trees.entries()){
          placement.position.set(tree.x,terrainHeight(tree.x,tree.z)-size.min.y*tree.height/height,tree.z)
          placement.rotation.y=tree.index*2.39
          placement.scale.setScalar(tree.height/height)
          placement.updateMatrix()
          instances.setMatrixAt(i,placement.matrix.clone().multiply(node.matrixWorld))
        }
        instances.computeBoundingSphere()
        instances.receiveShadow=true
        instances.castShadow=variant.endsWith('-near')
        batch.add(instances)
      })
      pineCells.push({variant,batch,z:cell*16+8})
    }
  }
  const rig=trainerRig(assets)
  const root=group(scene)
  root.add(rig.model)
  rig.model.rotation.y=Math.PI
  const shade=document.createElement('canvas')
  shade.width=shade.height=64
  const shadeContext=shade.getContext('2d')
  const gradient=shadeContext.createRadialGradient(32,32,3,32,32,31)
  gradient.addColorStop(0,'#152c4e6b')
  gradient.addColorStop(1,'#152c4e00')
  shadeContext.fillStyle=gradient
  shadeContext.fillRect(0,0,64,64)
  const shadowTexture=new T.CanvasTexture(shade)
  const contactMaterial=new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,opacity:.52,polygonOffset:true,polygonOffsetFactor:-1})
  const contacts=new T.InstancedMesh(new T.PlaneGeometry(2,2),contactMaterial,groundContacts.length)
  const contact=new T.Object3D()
  contact.rotation.x=-Math.PI/2
  groundContacts.forEach(({x,z,spread},index)=>{
    contact.position.set(x+.23,terrainHeight(x,z)+.016,z-.28)
    contact.scale.set(spread,spread*.74,1)
    contact.updateMatrix()
    contacts.setMatrixAt(index,contact.matrix)
  })
  scene.add(contacts)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.4,1.4),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  const waypoint=mesh(scene,new T.OctahedronGeometry(.24),'#ffe180')
  waypoint.visible=false
  let trackedZone
  const chimney=group(scene)
  const smoke=Array.from({length:9},()=>sphere(chimney,0,0,0,.15,'#a7bbc9'))
  const pokemonTextures=new KTX2Loader().setTranscoderPath('/vendor/libs/basis/').setWorkerLimit(2).detectSupport(renderer)
  setPokemonTextureLoader(pokemonTextures)
  const wild=new Map()
  let revealPulse=null
  const revealRing=new T.Mesh(new T.RingGeometry(.62,.7,40),new T.MeshBasicMaterial({color:'#a1efff',transparent:true,depthWrite:false,side:T.DoubleSide}))
  revealRing.rotation.x=-Math.PI/2
  revealRing.visible=false
  scene.add(revealRing)
  const revealSparks=Array.from({length:18},()=>mesh(scene,new T.OctahedronGeometry(.055),'#c6f3ff'))
  for(const spark of revealSparks) spark.visible=false
  const objectiveMeshes=new Map()
  function placeProp(prop,color,label) {
    const model=group(scene,prop.x,terrainHeight(prop.x,prop.z),prop.z)
    if(label!=='rescue') {
      const present=placeModel(model,assets,label==='supply'?'present-b-round':'present-a-cube',0,0,.56,.34,0)
      present.rotation.y=color==='#c4264b'?.45:.95
    }
    const light=mesh(model,new T.OctahedronGeometry(.14),'#ffcb68',0,1.22,0)
    objectiveMeshes.set(prop.id,{model,light,prop})
  }
  for(const gift of gifts) placeProp(gift,'#c4264b','gift')
  placeProp(rescue,'#cc3247','cache')
  placeProp(supply,'#407c72','supply')
  const explorationOpen=competition=>competition.status==='running' &&
    ['exploration','preparation'].includes(competition.phase)
  function applyWorld(next) {
    if(!explorationOpen(next.competition) && explorationOpen(world.competition)){
      keys.clear()
      buttons.clear()
      trace=''
      packet=null
      accumulator=0
      turnUnits=0
      pendingInteraction=null
      effect=null
      localAction=null
      aiming=false
      player={...next.explorer.position}
      sequence=next.explorer.ticks
    }
    world=next
    const active=new Set(next.encounters.map(e=>e.id))
    for(const [id,entry] of wild) {
      if(active.has(id) || effect?.target.id===id) continue
      entry.model.removeFromParent()
      entry.actor.dispose()
      wild.delete(id)
    }
    for(const encounter of next.encounters) {
      if(wild.has(encounter.id)) continue
      const actor=createPokemonCharacter(encounter.dex)
      scene.add(actor.root)
      wild.set(encounter.id,{model:actor.root,actor,encounter})
    }
    for(const [id,entry] of objectiveMeshes) {
      const mission = id===rescue.id ? 'lost-compass' : id===supply.id ? 'lake-delivery' : 'lost-gifts'
      entry.model.visible=next.group.missions[mission]==='active' && !next.group.collectedGifts.includes(id)
    }
  }
  const orb=group(scene)
  sphere(orb,0,0,0,.115,'#f4f4f6')
  const red=mesh(orb,new T.SphereGeometry(.119,14,8,0,Math.PI*2,0,Math.PI/2),'#e53951')
  const band=mesh(orb,new T.TorusGeometry(.111,.012,6,16),'#263747')
  band.rotation.x=Math.PI/2
  orb.visible=false
  const sparkles=Array.from({length:14},()=>mesh(scene,new T.OctahedronGeometry(.075),'#ffe397'))
  for(const sparkle of sparkles) sparkle.visible=false
  const winds=new Float32Array(2700)
  for(let i=0;i<winds.length;i+=3) {
    winds[i]=(i*37%470)/10-23.5
    winds[i+1]=(i*23%85)/10
    winds[i+2]=-24+(i*17%470)/10
  }
  const flakes=new T.BufferGeometry()
  flakes.setAttribute('position',new T.BufferAttribute(winds,3))
  const snowfallCloud=snowfall(flakes,windTime,gust,snowDensity)
  snowfallCloud.frustumCulled=false
  scene.add(snowfallCloud)

  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let world=initial
  let player={...initial.explorer.position}, nonce=initial.explorer.nonce, sequence=initial.explorer.ticks
  let trace='', packet=null, sending=false, pendingInteraction=null
  let effect=null, localAction=null, landing=0, landingArmed=false, selected='pokeball', aiming=false, overlay=null, audio
  let frame, previous, accumulator=0, clock=0, done=false, cameraReady=false, lastSync=0, lastHud=-1, lastSendAttempt=0
  let gait='idle', runCameraOffset=0
  let dragPoint=null, dragged=false, pointerCaptured=false, turnUnits=0, pitch=.24, zoom=4.6, sensitivity=1, viewYaw=player.yaw
  const keys=new Set(), buttons=new Set(), target=new T.Vector3(), eye=new T.Vector3(), probe=new T.Vector3()
  const ballStart=new T.Vector3(), ballEnd=new T.Vector3(), aimDirection=new T.Vector3()
  const ballRates=captureOdds.Common
  const ballNames={pokeball:'Poké Ball',greatball:'Great Ball',ultraball:'Ultra Ball'}
  let ambience,lastFootstep=0
  const audioLevels={ambient:.75,effects:.8,music:0}
  function audioCue(good) {
    if (!audio) return
    const start=audio.currentTime
    const oscillator=audio.createOscillator(), gain=audio.createGain()
    oscillator.type='sine'
    oscillator.frequency.setValueAtTime(good?440:290,start)
    oscillator.frequency.exponentialRampToValueAtTime(good?780:160,start+.2)
    gain.gain.setValueAtTime(.043,start)
    gain.gain.exponentialRampToValueAtTime(.001,start+.35)
    oscillator.connect(gain).connect(ambience.effects)
    oscillator.start(start);oscillator.stop(start+.36)
  }
  function enableAudio() {
    if(!audio && window.AudioContext){
      audio=new AudioContext()
      ambience=winterAudio(audio)
      for(const [name,value] of Object.entries(audioLevels)) ambience.set(name,value)
    }
    if(audio?.state==='suspended') void audio.resume().catch(()=>{})
  }
  function currentTarget() {
    const ray=camera.getWorldDirection(aimDirection)
    const match=world.encounters.map(candidate=>{
      if(!wild.get(candidate.id)?.model.userData.ready || candidate.zone!==world.explorer.location || !canTarget(player,candidate)) return null
      const height=terrainHeight(candidate.x,candidate.z)+.8
      const offset=new T.Vector3(candidate.x-camera.position.x,height-camera.position.y,candidate.z-camera.position.z)
      const along=offset.dot(ray)
      const miss=offset.addScaledVector(ray,-along).length()
      return along>0 && miss<1.5 ? {candidate,miss} : null
    }).filter(Boolean).sort((a,b)=>a.miss-b.miss)
    return match[0]?.candidate ?? null
  }
  function interactable() {
    const list=[]
    for(const {model,prop} of objectiveMeshes.values()) if(model.visible) list.push({
      ...prop,label:prop.id===rescue.id?'Recover workshop compass':prop.id===supply.id?'Deliver 2 Poké Balls':'Collect Christmas gift',
    })
    for(const sign of signs) list.push({...sign,label:'Read signpost'})
    return list.filter(item=>distance(player,item)<2.2).sort((a,b)=>distance(player,a)-distance(player,b))[0]
  }
  function changeOverlay(next) {
    overlay=next===overlay?null:next
    aiming=false
    keys.clear();buttons.clear()
    if(overlay && document.pointerLockElement===canvas) document.exitPointerLock()
    onOverlay(overlay)
  }
  function throwBall() {
    if(!explorationOpen(world.competition)) return
    if (effect || localAction || overlay) return
    if (!aiming) {onNotice('Press F to aim before throwing.');return}
    const pokemon=currentTarget()
    if(!pokemon) {onNotice('Aim the reticle at a nearby wild Pokémon.');return}
    if(!world.group.inventory[selected]) {onNotice(`No ${ballNames[selected]} left. Open quick inventory.`);return}
    enableAudio()
    effect={target:pokemon,ball:selected,start:clock,result:null,sent:false}
  }
  function interact() {
    if(!explorationOpen(world.competition)) return
    if(effect || localAction || overlay) return
    const nearby=interactable()
    if(!nearby) return
    if(nearby.zone) {onNotice(`${regionById[nearby.zone].name} · ${world.weather[nearby.zone]}`);return}
    localAction={kind:'interact',id:nearby.id,since:clock,sent:false}
  }
  function setAim() {
    if (!explorationOpen(world.competition) || overlay || effect || localAction) return
    aiming=!aiming
    if(aiming) {
      pitch=.12
      dragPoint=null
      if(document.pointerLockElement===canvas) document.exitPointerLock()
    }
  }
  function keydown(event) {
    if (/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName) || event.altKey && event.code!=='AltLeft') return
    if(event.target?.matches('button') && event.code==='Space') return
    if(event.repeat && !bindings[event.code]) return
    if(ballKeys[event.code] && !overlay && !effect) {
      event.preventDefault()
      selected=ballKeys[event.code]
      return
    }
    const shortcuts={KeyE:interact,KeyM:()=>changeOverlay('map'),KeyI:()=>changeOverlay('inventory'),Tab:()=>changeOverlay('inventory'),
      Escape:()=>changeOverlay('pause'),KeyF:setAim,KeyR:throwBall}
    if (shortcuts[event.code]) {event.preventDefault();shortcuts[event.code]();return}
    if(bindings[event.code]||['KeyQ','KeyZ'].includes(event.code)) {event.preventDefault();enableAudio();keys.add(event.code)}
  }
  function keyup(event) {keys.delete(event.code)}
  function onBlur() {keys.clear();buttons.clear();dragPoint=null}
  function pointerdown(event) {
    enableAudio()
    if(event.button!==0 || (aiming && event.pointerType!=='touch')) return
    if(pointerCaptured || overlay) return
    dragPoint=[event.clientX,event.clientY]
    dragged=false
    canvas.setPointerCapture(event.pointerId)
  }
  function pointermove(event) {
    if(overlay || effect || localAction || (aiming && event.pointerType!=='touch')) return
    if(pointerCaptured) {
      turnUnits-=event.movementX*.56*sensitivity
      pitch=T.MathUtils.clamp(pitch+event.movementY*.004*sensitivity,-.32,.65)
    } else if(dragPoint) {
      const dx=event.clientX-dragPoint[0],dy=event.clientY-dragPoint[1]
      if(Math.abs(dx)+Math.abs(dy)>1) dragged=true
      turnUnits-=dx*.56*sensitivity
      pitch=T.MathUtils.clamp(pitch+dy*.004*sensitivity,-.32,.65)
      dragPoint=[event.clientX,event.clientY]
    }
  }
  function pointerup() {
    if(dragPoint&&!dragged&&!aiming&&!overlay) {
      const request=canvas.requestPointerLock?.()
      request?.catch?.(()=>{})
    }
    dragPoint=null
  }
  function pointerlock() {pointerCaptured=document.pointerLockElement===canvas}
  function menu(event){event.preventDefault()}
  function wheel(event) {event.preventDefault();zoom=T.MathUtils.clamp(zoom+Math.sign(event.deltaY)*.45,2.7,8)}
  const listeners=[
    [window,'keydown',keydown], [window,'keyup',keyup], [window,'blur',onBlur],
    [canvas,'pointerdown',pointerdown],[canvas,'pointermove',pointermove],[canvas,'pointerup',pointerup],
    [canvas,'lostpointercapture',()=>{dragPoint=null}],[canvas,'contextmenu',menu],[canvas,'wheel',wheel],
    [document,'pointerlockchange',pointerlock],
  ]
  for(const [node,event,fn] of listeners) node.addEventListener(event,fn)
  function stop() {
    if(done) return
    done=true
    pokemonTextures.dispose()
    setPokemonTextureLoader(null)
    cancelAnimationFrame(frame)
    for(const [node,event,fn] of listeners) node.removeEventListener(event,fn)
    if(document.pointerLockElement===canvas) document.exitPointerLock()
    scene.traverse(object=>{
      object.geometry?.dispose()
      if(object.isSprite||object.isPoints) object.material.dispose()
    })
    for(const entry of wild.values()) entry.actor.dispose()
    rig.dispose()
    snowMaterialTerrain.dispose()
    groundTextures.forEach(texture=>texture.dispose())
    lakeGeometry.dispose()
    lakeMaterial.dispose()
    water.dispose();lead.dispose();falls.dispose()
    for(const treeMaterial of treeMaterials.values())treeMaterial.dispose()
    sky.geometry.dispose();sky.material.dispose()
    skylineMaterial.dispose()
    for(const mat of materials.values()) mat.dispose()
    shadow.material.dispose()
    contactMaterial.dispose()
    revealRing.material.dispose()
    shadowTexture.dispose()
    resizeObserver.disconnect()
    for(const resource of signResources) resource.dispose()
    renderer.dispose()
    void audio?.close()
  }
  async function sync(now) {
    if(sending || (!packet&&!trace&&!pendingInteraction)) return
    lastSendAttempt=now
    if(!packet) {
      packet={nonce,sequence,trace,interaction:pendingInteraction}
      trace=''
      pendingInteraction=null
    }
    sending=true
    try {
      const next=await checkpoint(packet)
      if(done) return
      const ack=next.explorer
      if(ack.nonce!==nonce) throw new Error('Exploration session changed. Reconnect to continue.')
      sequence=ack.ticks
      applyWorld(next)
      if(ack.result?.kind==='blocked') {
        player={...ack.position}
        trace=''
        effect=null
        localAction=null
        aiming=false
        onNotice(ack.result.text)
      } else {
        player=replayMovement(ack.position,trace) ?? {...ack.position}
        if(ack.result?.kind==='revealed') {
          const encounter=next.encounters.find(item=>item.id===ack.result.target)
          const entry=encounter && wild.get(encounter.id)
          if(entry) void entry.actor.ready.then(ready=>{
            if(done||wild.get(encounter.id)!==entry)return
            if(!ready) {onNotice('This Pokémon’s visual asset is unavailable.');return}
            revealPulse={encounter,start:clock}
            onNotice(ack.result.text)
            enableAudio()
            audioCue(true)
          })
        }
        if(packet.interaction?.kind==='throw' && effect) effect.result=ack.result
        if(packet.interaction?.kind==='interact' && localAction) {
          if (ack.result) {onNotice(ack.result.text);audioCue(ack.result.kind!=='error')}
          localAction=null
        }
      }
      packet=null
      lastSync=now
    } catch(error) {
      if (!done) onNotice(error.message)
    } finally {sending=false}
  }
  function animateCapture() {
    if(!effect) {
      orb.visible=false
      for(const spark of sparkles) spark.visible=false
      return
    }
    const age=clock-effect.start
    const {target:encounter}=effect
    const y=terrainHeight(encounter.x,encounter.z)
    orb.visible=age>=.53
    red.material=material(effect.ball==='greatball'?'#368dff':effect.ball==='ultraball'?'#264259':'#e53951')
    if(age>=.53 && age<1.16) {
      if(!effect.released){rig.handPosition(ballStart);effect.released=true}
      ballEnd.set(encounter.x,y+.47,encounter.z)
      const progress=(age-.53)/.63
      orb.position.lerpVectors(ballStart,ballEnd,progress)
      orb.position.y+=Math.sin(progress*Math.PI)*1.05
      orb.rotation.set(progress*7,progress*9,0)
    } else {
      orb.position.set(encounter.x,y+.12,encounter.z)
      orb.rotation.set(0,0,Math.sin(age*29)*(age<2.9?.34:.05))
    }
    if(age>=1.13 && !effect.sent) {
      effect.sent=true
      pendingInteraction={kind:'throw',id:encounter.id,ball:effect.ball}
    }
    if(age>=2.9 && effect.result) {
      if(!effect.presented) {
        effect.presented=clock
        onNotice(effect.result.text)
        audioCue(effect.result.kind==='caught')
      }
      const t=clock-effect.presented
      for(const [i,spark] of sparkles.entries()) {
        spark.visible=effect.result.kind==='caught'&&t<.72
        const angle=i*Math.PI*2/sparkles.length
        spark.position.set(encounter.x+Math.cos(angle)*t*2,y+.25+Math.sin(t*3)*.74,encounter.z+Math.sin(angle)*t*2)
      }
      if(t>.9) {
        effect=null
        applyWorld(world)
        aiming=false
      }
    }
  }

  let graphics='medium',resolutionScale=1,timingClock=0,timingFrames=0
  function resize() {
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
    const pixels={low:640,medium:1080,high:1440}[graphics]*resolutionScale
    const width=Math.max(240,Math.round(Math.min(pixels,canvas.clientWidth)))
    const height=Math.max(180,Math.round(width/aspect))
    renderer.setPixelRatio(graphics==='high'?Math.min(devicePixelRatio,1.35):1)
    renderer.setSize(width,height,false)
    camera.aspect=aspect
    camera.updateProjectionMatrix()
  }
  const resizeObserver=new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  function setting(name,value) {
    if(Object.hasOwn(audioLevels,name)){audioLevels[name]=Number(value);ambience?.set(name,audioLevels[name])}
    if(name==='sensitivity') sensitivity=Number(value)||1
    if(name==='quality' && ['low','medium','high'].includes(value)) {
      graphics=value
      resolutionScale=1
      renderer.shadowMap.enabled=graphics!=='low'
      for(const surface of [water,lead]) surface.uniforms.reflection.value=graphics==='low'?.24:graphics==='medium'?.7:1
      resize()
    }
  }
  resize()
  applyWorld(initial)
  canvas.dataset.assets='ready'
  function tick(now) {
    if(document.hidden){
      previous=undefined
      frame=requestAnimationFrame(tick)
      return
    }
    const elapsed=previous===undefined?0:(now-previous)/1000
    const dt=Math.min(.11,elapsed)
    previous=now
    clock+=dt
    if(!overlay&&dt>0){
      timingClock+=elapsed;timingFrames++
      if(timingClock>=3){
        const fps=timingFrames/timingClock
        const nextScale=fps<34?Math.max(.62,resolutionScale-.13):fps>55?Math.min(1,resolutionScale+.06):resolutionScale
        if(nextScale!==resolutionScale){resolutionScale=nextScale;resize()}
        timingClock=0;timingFrames=0
      }
    }
    const competitionRunning=explorationOpen(world.competition)
    if(competitionRunning && !overlay && trace.length<920) accumulator+=dt
    let mask=0
    if(!overlay && !effect && !localAction) {
      for(const key of keys) if(!aiming || !aimArrows.includes(key)) mask|=bindings[key]??0
      for(const key of buttons) mask|=touch[key]??0
    }
    if(aiming) mask|=64
    while(accumulator>=fixedStep && trace.length<960) {
      accumulator-=fixedStep
      const left=keys.has('KeyQ')||(aiming&&keys.has('ArrowLeft'))
      const right=keys.has('KeyZ')||(aiming&&keys.has('ArrowRight'))
      if(aiming && !effect && !localAction) {
        const tilt=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'))
        pitch=T.MathUtils.clamp(pitch+tilt*fixedStep*.9,-.32,.65)
      }
      const turn=effect||localAction ? 0 : Math.round(T.MathUtils.clamp(turnUnits+(Number(left)-Number(right))*(aiming?10:15),-32,32))
      turnUnits-=Math.sign(turnUnits)*Math.min(Math.abs(turnUnits),Math.abs(turn))
      trace+=encodeInput(mask,turn)
      moveExplorer(player,mask,turn*.004)
      if(player.landed) {landing=1;landingArmed=true}
    }
    if(competitionRunning && (pendingInteraction || now-lastSync>1700) && now-lastSendAttempt>500) void sync(now)
    const facing=player.speed>.28 ? Math.atan2(-player.vx,-player.vz) : viewYaw
    const heading=aiming?player.yaw:facing
    const turn=Math.atan2(Math.sin(heading-viewYaw),Math.cos(heading-viewYaw))
    viewYaw+=turn*(1-Math.exp(-(aiming?15:11)*dt))
    const velocity=player.speed
    gait=velocity<(gait==='idle'?.3:.18)?'idle'
      :velocity>(gait==='sprint'?4.1:4.65)?'sprint'
      :velocity>(gait==='run'||gait==='sprint'?1.95:2.35)?'run':'walk'
    root.position.set(player.x,player.y,player.z)
    shadow.position.set(player.x,terrainHeight(player.x,player.z)+.009,player.z)
    shadow.material.opacity=1-Math.min(.7,(player.y-shadow.position.y)*.32)
    for (const [i,puff] of smoke.entries()) {
      const drift=(clock*.4+(i%3)*.55)%1.7
      const cabin=scenery[[0,1,2][Math.floor(i/3)]]
      puff.position.set(cabin.x+1.24+drift*.36,4.02+drift,cabin.z-.64+drift*.17)
      puff.scale.setScalar(.65+drift*.75)
      puff.visible=!reduced
    }
    if(trackedZone) {
      waypoint.position.set(trackedZone.x,terrainHeight(trackedZone.x,trackedZone.z)+3.2+Math.sin(clock*2)*.24,trackedZone.z)
      waypoint.rotation.y=clock
    }
    root.rotation.y=viewYaw
    if(landingArmed) {
      landing=Math.max(0,landing-dt*(velocity>2?7.2:4.2))
      if(!landing) landingArmed=false
    }
    const pose=!competitionRunning ? 'idle' : effect ? (effect.presented!==undefined && effect.result?.kind==='caught'?'celebrate':clock-effect.start<.89?'throw':'recovery') :
      localAction ? 'pickup' : !player.grounded ? 'air' : landingArmed ? 'land' :
      aiming ? 'aim' : gait
    rig.update(dt,pose,player.speed)
    if(localAction && clock-localAction.since>.66 && !localAction.sent) {
      localAction.sent=true
      pendingInteraction={kind:'interact',id:localAction.id}
    }
    animateCapture()
    for(const {model,encounter,actor} of wild.values()) {
      const fleeing=effect?.target.id===encounter.id && effect.result?.kind==='escaped' && effect.presented!==undefined
      const age=fleeing ? Math.max(0,clock-effect.presented) : 0
      const travel=actor.spec.clips.run?age:0
      const x=encounter.x+travel*2.3,z=encounter.z-travel*1.2
      model.position.set(x,terrainHeight(x,z),z)
      model.userData.cameraPosition=camera.position
      const active=distance(player,encounter)<35 && model.userData.ready
      if(active) actor.update(fleeing?-.48:Math.atan2(player.z-z,player.x-x),travel?'run':fleeing?'resolve':'idle',clock,dt,travel?(actor.spec.referenceSpeed||185):0,age,reduced)
      model.visible=Boolean(active && (fleeing || !(effect?.target.id===encounter.id && clock-effect.start>1.15 && effect.result?.kind!=='error')))
    }
    for(const [i,entry] of [...objectiveMeshes.values()].entries()) {
      entry.light.position.y=1.22+Math.sin(clock*2+i)*.1
      entry.light.rotation.y=clock
    }
    const zone=regionAt(player)??regionById[world.explorer.location]
    const weather=world.weather[zone.id]
    const density={ 'Clear winter':.009,'Light snowfall':.015,'Heavy snowfall':.024,Snowstorm:.044 }[weather]??.016
    scene.fog.density=damp(scene.fog.density,density,1.1,dt)
    const weatherIntensity={'Clear winter':[.16,.12,85],'Light snowfall':[.48,.36,300],
      'Heavy snowfall':[.76,.68,620],Snowstorm:[1,1.25,900]}[weather]??[.45,.35,280]
    snowDensity.value=damp(snowDensity.value,weatherIntensity[0],1.2,dt)
    gust.value=damp(gust.value,weatherIntensity[1],1.2,dt)
    if(!reduced) windTime.value=clock
    flakes.setDrawRange(0,Math.floor(weatherIntensity[2]*(graphics==='low'?.38:graphics==='medium'?.72:1)))
    snowfallCloud.position.z=player.z-12
    for(const surface of [water,lead]){
      surface.uniforms.time.value=reduced?0:clock
      surface.uniforms.gust.value=gust.value
    }
    if(player.speed>.8 && Math.abs(player.z+25)<3.5 && (player.x*player.vx)>0 && Math.abs(player.x)>2.17
      && clock-water.uniforms.disturbance.value.z>.32) water.uniforms.disturbance.value.set(player.x,player.z,clock)
    if(ambience&&clock-lastFootstep>(player.speed>4.45?.29:player.speed>2.25?.36:.53)&&player.speed>.55&&player.grounded){
      ambience.step(lakeEdge(player.x,player.z)<0)
      lastFootstep=clock
    }
    if(ambience&&clock-lastHud>.1) ambience.mix(gust.value,Math.min(Math.abs(player.z+25),Math.hypot(player.x-lakeLead.x,player.z-lakeLead.z)))
    plazaLight.intensity=7.2+.45*Math.sin(clock*3.1)+.27*Math.sin(clock*8.7)
    const s=Math.sin(player.yaw),c=Math.cos(player.yaw)
    const revealAge=revealPulse?clock-revealPulse.start:Infinity
    const revealActive=revealAge<1.65
    const revealBlend=revealActive&&!aiming&&!reduced?Math.sin(revealAge/1.65*Math.PI):0
    const shoulder=aiming?.83:.24+revealBlend*1.13
    const focusX=player.x+shoulder*c,focusZ=player.z-shoulder*s
    const boom=aiming?3.22:zoom+(player.stance==='sprint'?.45:0)
    const bob=reduced?0:Math.sin(clock*(player.stance==='sprint'?13:10))*Math.min(.018,player.speed*.004)
    target.set(focusX,player.y+1.43+bob,focusZ)
    const sideView=(!aiming&&!reduced&&competitionRunning) ? T.MathUtils.smoothstep(velocity,1.7,3.7)*.48 : 0
    runCameraOffset=damp(runCameraOffset,sideView,6,dt)
    eye.set(focusX+s*boom+c*runCameraOffset,target.y+Math.sin(pitch)*boom,focusZ+c*boom-s*runCameraOffset)
    // Shorten the boom before it crosses terrain or solid props.
    let obstruction=1
    for(let t=.1;t<=1;t+=.1) {
      probe.lerpVectors(target,eye,t)
      if(probe.y<terrainHeight(probe.x,probe.z)+.3 || solidScenery.some(o=>Math.hypot(o.x-probe.x,o.z-probe.z)<o.r+.15 && probe.y<terrainHeight(o.x,o.z)+3.5)) {obstruction=t-.09;break}
    }
    eye.lerp(target,1-obstruction)
    eye.y=Math.max(eye.y,terrainHeight(eye.x,eye.z)+.32)
    camera.position.lerp(eye,cameraReady?1-Math.exp(-13*dt):1)
    cameraReady=true
    revealRing.visible=revealActive
    for(const spark of revealSparks) spark.visible=revealActive&&!reduced
    if(revealActive){
      const {x,y,z}=revealPulse.encounter
      revealRing.position.set(x,y+.03,z)
      revealRing.scale.setScalar(.5+revealAge*1.8)
      revealRing.material.opacity=.85*(1-revealAge/1.65)
      for(const [i,spark] of revealSparks.entries()) {
        const theta=i*Math.PI*2/revealSparks.length, radius=.25+revealAge*(.5+i%4*.14)
        spark.position.set(x+Math.cos(theta)*radius,y+.23+revealAge*(1+i%3*.33),z+Math.sin(theta)*radius)
        spark.scale.setScalar(Math.max(.01,1-revealAge/1.65))
      }
    }
    const lookDistance=aiming?4:1.8
    target.x-=s*lookDistance; target.z-=c*lookDistance
    target.y-=Math.sin(pitch)*lookDistance*.75
    if(revealActive&&!aiming&&!reduced) {
      const {x,y,z}=revealPulse.encounter
      target.lerp(probe.set(x,y+.86,z),revealBlend*.70)
    }
    camera.lookAt(target)
    camera.fov=damp(camera.fov,aiming?49:player.stance==='sprint'&&!reduced?64:60,7,dt)
    camera.updateProjectionMatrix()
    if(renderer.shadowMap.enabled){
      sun.position.set(player.x-13,player.y+22,player.z+10)
      sun.target.position.set(player.x,player.y,player.z)
    }
    for(const cell of pineCells){
      const near=graphics!=='low'&&Math.abs(cell.z-player.z)<16
      cell.batch.visible=Math.abs(cell.z-player.z)<58&&near===cell.variant.endsWith('-near')
    }
    sky.position.copy(camera.position)
    renderer.render(scene,camera)
    if(clock-lastHud>.1) {
      lastHud=clock
      const pokemon=aiming?currentTarget():null
      const nearby=interactable()
      onFrame({player,zone,weather,aiming,pokemon,nearby,selected,ball:ballNames[selected],odds:captureOdds[pokemon?.rarity]?.[selected]??0,effect,
        detected:world.encounters.find(e=>distance(player,e)<10)})
    }
    frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return { stop, update(next){ if(next.explorer?.nonce===nonce) applyWorld(next) }, set(key,active){ if(active) buttons.add(key); else buttons.delete(key) },
    aiming:setAim, throwBall, interact, overlay:changeOverlay, setting, track(point){trackedZone=point;waypoint.visible=Boolean(trackedZone)}, select(ball){if(Object.hasOwn(ballRates,ball)) selected=ball} }
}
