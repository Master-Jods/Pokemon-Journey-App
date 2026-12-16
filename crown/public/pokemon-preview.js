import * as T from 'three'
import { OrbitControls } from '/vendor/controls/OrbitControls.js'
import { regionModels, trainerRig } from './region-models.js'

const canvas=document.querySelector('canvas')
const output=document.querySelector('#diagnostics')
const select=document.querySelector('#motion')
const speed=document.querySelector('#speed')
const pause=document.querySelector('#pause')
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
renderer.toneMapping=T.ACESFilmicToneMapping
const scene=new T.Scene()
scene.background=new T.Color('#496c83')
const camera=new T.PerspectiveCamera(43,1,.05,35)
camera.position.set(2.7,1.7,-3.9)
const controls=new OrbitControls(camera,canvas)
controls.target.set(0,.98,0)
scene.add(new T.HemisphereLight(0xe9f5ff,0x66546a,2.25))
const key=new T.DirectionalLight(0xffd49a,2.3)
key.position.set(-2,5,-4)
scene.add(key,new T.GridHelper(12,24,0xccb487,0x7390a4))

try {
  const actor=trainerRig(await regionModels(renderer))
  scene.add(actor.model)
  for(const name of Object.keys(actor.motions)) select.add(new Option(name,name))
  let playing=true,last=performance.now()
  pause.onclick=()=>{playing=!playing;pause.textContent=playing?'Pause':'Play'}
  function render(now){
    const dt=Math.min(.06,(now-last)/1000)
    last=now
    if(playing) actor.update(dt*Number(speed.value),select.value,{walk:2.05,backward:2.05,run:3.7,sprint:5.5}[select.value]??0)
    if(canvas.width!==Math.round(canvas.clientWidth*renderer.getPixelRatio()) ||
       canvas.height!==Math.round(canvas.clientHeight*renderer.getPixelRatio())){
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
      camera.aspect=canvas.clientWidth/canvas.clientHeight
      camera.updateProjectionMatrix()
    }
    controls.update()
    renderer.render(scene,camera)
    output.textContent=JSON.stringify(actor.diagnostics(),null,2)
    requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
}catch(error){
  output.textContent=error.message
  console.error(error)
}
