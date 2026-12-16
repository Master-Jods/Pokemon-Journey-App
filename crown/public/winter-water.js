import * as T from 'three'

export function liquidSurface(scene,width,depth,x,y,z) {
  const uniforms={
    time:{value:0}, gust:{value:.3}, reflection:{value:1}, shore:{value:depth/2},
    center:{value:new T.Vector2(x,z)}, disturbance:{value:new T.Vector3(0,0,-10)},
  }
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 surface;
      void main(){
        surface=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 surface;
      uniform float time,gust,reflection,shore;
      uniform vec2 center;
      uniform vec3 disturbance;
      void main(){
        vec2 p=surface.xz;
        float a=dot(p,vec2(3.1,1.7))-time*3.9;
        float b=dot(p,vec2(-2.1,4.9))-time*2.7;
        float c=dot(p,vec2(7.3,-5.8))-time*5.2;
        float rippleDistance=length(p-disturbance.xy);
        float rippleAge=max(0.,time-disturbance.z);
        float ripple=sin((rippleDistance-rippleAge*1.9)*28.)
          *exp(-pow((rippleDistance-rippleAge*1.9)*4.,2.))*exp(-rippleAge*2.8);
        vec2 slope=(vec2(3.1,1.7)*cos(a)*.027+vec2(-2.1,4.9)*cos(b)*.016
          +vec2(7.3,-5.8)*cos(c)*.008)*(1.+gust)+vec2(ripple*.11);
        vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 ray=normalize(cameraPosition-surface);
        float fresnel=.035+.965*pow(1.-max(0.,dot(normal,ray)),4.);
        float bank=max(0.,shore-abs(p.y-center.y));
        float shallow=exp(-bank*1.45);
        vec3 deep=mix(vec3(.025,.16,.29),vec3(.12,.51,.56),shallow);
        float foam=(1.-smoothstep(.01,.22,abs(bank-.13+sin(a+b)*.085)))
          *smoothstep(.18,.85,.5+.5*sin(a*.7+b));
        vec3 sky=mix(vec3(.49,.67,.84),vec3(.97,.66,.43),pow(max(0.,ray.z),4.)*.58);
        float glint=pow(max(0.,dot(normal,normalize(ray+normalize(vec3(-.5,.65,.43))))),42.);
        vec3 color=mix(deep,sky,clamp(fresnel*(.46+reflection*.34),0.,.83));
        color+=vec3(1.,.76,.51)*glint*(.14+reflection*.24);
        color=mix(color,vec3(.75,.94,.97),foam*.7);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const geometry=new T.PlaneGeometry(width,depth)
  geometry.rotateX(-Math.PI/2)
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.userData.authored=true
  scene.add(mesh)
  return {mesh,uniforms,dispose(){geometry.dispose();material.dispose()}}
}

export function windMaterial(material, height, treeBase, nodeMatrix, gust, time) {
  const foliage=material.clone()
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.winterGust=gust
    shader.uniforms.winterTime=time
    shader.uniforms.treeNode={value:nodeMatrix}
    shader.uniforms.treeBase={value:treeBase}
    shader.vertexShader='uniform float winterGust; uniform float winterTime; uniform mat4 treeNode; uniform float treeBase;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 trunk=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        float crown=smoothstep(.18,.91,clamp(((treeNode*vec4(position,1.)).y-treeBase)/${height.toFixed(4)},0.,1.));
        float phase=dot(trunk.xz,vec2(.51,.37));
        transformed.x+=crown*winterGust*(.012*sin(winterTime*1.7+phase)+.008*sin(winterTime*3.1+phase*1.7));
        transformed.z+=crown*winterGust*.011*sin(winterTime*2.1+phase);
      `)
  }
  foliage.customProgramCacheKey=()=>`winter-wind-${height}-${treeBase}`
  return foliage
}

export function snowfall(geometry,time,gust,density) {
  return new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{time,gust,density},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,gust,density;
      varying float opacity;
      void main(){
        float seed=fract(sin(dot(position,vec3(15.71,85.53,24.12)))*43758.5);
        vec3 p=position;
        p.y=mod(p.y-time*(.62+1.05*seed),8.5);
        p.x=mod(p.x+23.5+time*(.13+gust*.34)+sin(time+seed*50.)*.27,47.)-23.5;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((23.+seed*32.)/max(3.,-view.z),1.,5.3);
        opacity=density*smoothstep(.35,3.,-view.z)*(1.-smoothstep(17.,45.,-view.z));
      }
    `,
    fragmentShader:`
      varying float opacity;
      void main(){
        float shape=1.-smoothstep(.15,.49,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.91,.97,1.,shape*opacity);
      }
    `
  }))
}

export function waterfall(scene,time,gust,x,y,z,height) {
  const material=new T.ShaderMaterial({
    uniforms:{time,gust},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      uniform float time,gust;
      varying vec2 falls;
      void main(){
        falls=uv;
        vec3 p=position;
        p.z+=sin(uv.y*12.+time*3.+uv.x*19.)*.06;
        p.x+=gust*(1.-uv.y)*.12;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform float time;
      varying vec2 falls;
      void main(){
        float band=sin(falls.x*51.+sin(falls.y*14.+time*4.)*.75);
        float scan=sin(falls.y*30.+time*8.+band)+sin(falls.y*17.+time*5.);
        float stream=smoothstep(-.65,.85,band*.53+scan*.43);
        float edge=smoothstep(0.,.16,falls.x)*smoothstep(0.,.16,1.-falls.x);
        float bottom=1.-smoothstep(0.,.24,falls.y);
        vec3 color=mix(vec3(.13,.46,.62),vec3(.72,.93,.97),stream*.77+bottom*.18);
        gl_FragColor=vec4(color,edge*(.52+.4*stream)*smoothstep(0.,.05,falls.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1.85,height,9,18),material)
  mesh.position.set(x,y+height*.5,z)
  mesh.rotation.y=.75
  mesh.userData.authored=true
  scene.add(mesh)
  const particles=new T.BufferGeometry()
  const points=new Float32Array(54*3)
  for(let i=0;i<points.length;i+=3){
    points[i]=(i*13%97)/96-.5
    points[i+1]=(i*29%97)/96
    points[i+2]=(i*47%97)/96-.5
  }
  particles.setAttribute('position',new T.BufferAttribute(points,3))
  const mist=new T.Points(particles,new T.ShaderMaterial({
    uniforms:{time,gust},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,gust;
      varying float fade;
      void main(){
        float life=fract(position.y+time*(.3+abs(position.x)*.23));
        vec3 p=vec3(position.x*(2.3+life)+life*gust*.3,life*.76,position.z*(1.5+life));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(76./max(1.,-view.z),2.,18.);
        fade=sin(3.1416*life)*.42;
      }
    `,
    fragmentShader:`
      varying float fade;
      void main(){gl_FragColor=vec4(.82,.94,1.,(1.-smoothstep(.04,.5,length(gl_PointCoord-.5)))*fade);}
    `,
  }))
  mist.position.set(x,y+.04,z+.38)
  scene.add(mist)
  return {dispose(){mesh.geometry.dispose();material.dispose();particles.dispose();mist.material.dispose()}}
}
