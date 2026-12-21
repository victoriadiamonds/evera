// One shared WebGL context. Redraw only on interaction, model change or resize.
(()=>{
 const T=window.THREE;
 if(!T?.GLTFLoader)return;
 const gl=document.createElement('canvas');
 const context=gl.getContext('webgl2',{antialias:true,alpha:true})||gl.getContext('webgl',{antialias:true,alpha:true});
 if(!context)return;
 const renderer=new T.WebGLRenderer({canvas:gl,context,alpha:true,antialias:true});
 renderer.outputEncoding=T.sRGBEncoding;
 const camera=new T.OrthographicCamera(-.0137,.0137,.0137,-.0137,.001,.25);
 camera.position.z=.09;
 const scene=new T.Scene(),loader=new T.GLTFLoader(),models=new Map();
 const local=location.protocol==='file:';
 const library=local?new Promise((ok,fail)=>{
   const script=document.createElement('script');
   script.src='local-models.js';script.onload=ok;script.onerror=fail;document.head.append(script);
 }):Promise.resolve();
 // Independent logarithmic HDR maps keep the gold gradients out of the crystal.
 const [goldMap,crystalMap]=window.everStudio.map(encoded=>{
   const data=atob(encoded);
   const pixels=new Uint8Array(data.length*4);
   for(let i=0;i<data.length;i++)pixels[i*4]=data.charCodeAt(i);
   const map=new T.DataTexture(pixels,1024,512,T.RGBAFormat);
   map.wrapS=T.RepeatWrapping;
   map.minFilter=map.magFilter=T.LinearFilter;
   map.needsUpdate=true;
   return map;
 });
 const studio=`
 uniform mat3 normalMatrix;
 uniform sampler2D panorama;
 uniform float envMapIntensity;
 vec3 studio(vec3 d){
   d=normalize(d);
   vec2 uv=vec2(.5+atan(d.x,d.z)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.14159265);
   return vec3(envMapIntensity*exp2(texture2D(panorama,uv).r*11.-7.));
 }`;
 const vertexShader=`
 varying vec3 P,N;
 void main(){
   P=position;N=normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
 // Bake a reflection studio into a filtered environment for Three's physical
 // gold BRDF. The crystal uses its own unchanged panorama and shader below.
 const width=1024,height=512,lights=new Uint8Array(width*height*4);
 const source=goldMap.image.data;
 for(let row=0;row<height;row++){
   const v=(row+.5)/height,lat=(v-.5)*Math.PI;
   const y=Math.sin(lat),radius=Math.cos(lat);
   for(let col=0;col<width;col++){
     const u=(col+.5)/width,theta=(u-.5)*Math.PI*2;
     const x=radius*Math.cos(theta),z=radius*Math.sin(theta);
     const i=(row*width+col)*4;
     const soft=2**(source[i]/255*11-7);
     // Feather the studio cards and vary their luminance across each panel.
     const windowLight=(d,w)=>Math.exp(-Math.pow(d/w,4));
     const key=windowLight(y+.24*x-.50,.21)*(.65+.35*z);
     const rim=windowLight(x+.32*z-.43,.088)*(.65-.32*y);
     const base=windowLight(y+.67,.19)*(.65+.30*x);
     const flag=windowLight(x-.24*z+.42,.14)*(.74-.26*y);
     const strip=windowLight(x-.37*y+.24,.049)*(.5+.5*z);
     const energy=(.034+.36*soft+4.6*key+2.9*rim+2.1*base+3.2*strip)*(1-.98*flag);
     const value=Math.min(255,Math.round(energy*51));
     lights[i]=value;lights[i+1]=Math.round(value*.92);lights[i+2]=Math.round(value*.78);lights[i+3]=255;
   }
 }
 const studioTexture=new T.DataTexture(lights,width,height,T.RGBAFormat);
 studioTexture.mapping=T.EquirectangularReflectionMapping;
 studioTexture.needsUpdate=true;
 const pmrem=new T.PMREMGenerator(renderer);
 const environment=pmrem.fromEquirectangular(studioTexture);
 pmrem.dispose();studioTexture.dispose();
 const metal=new T.MeshPhysicalMaterial({
   color:new T.Color(0xf5d076).convertSRGBToLinear(),
   metalness:1.0,roughness:.055,clearcoat:.2,clearcoatRoughness:.05,
   envMap:environment.texture,envMapIntensity:5.0
 });
 // Metal-only contact shading from the exported mesh. The stored visibility
 // follows each vertex as the customer turns the piece.
 metal.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float visibility;attribute float ringOffset; varying float offsetY; varying float accessible; varying vec3 localPoint;\n'+
     shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n accessible=visibility;offsetY=ringOffset;localPoint=position*1000.;');
   shader.fragmentShader='varying float offsetY; varying float accessible; varying vec3 localPoint; uniform mat3 normalMatrix;\n'+
     shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       // Slight crown across the side wall, fading to zero before the shoulders.
       vec2 radial=localPoint.xy+vec2(0.,offsetY);
       float span=length(radial);
       float wall=step(.01,offsetY)*smoothstep(.84,.99,abs((normal*normalMatrix).z));
       wall*=1.-smoothstep(.12,.68,radial.y/max(span,.001));
       float bend=clamp((span-9.08)/.8,-1.,1.);
       normal=normalize(normal+normalMatrix*vec3(radial/max(span,.001),0.)*wall*bend*.19);
     `).replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
       vec3 metalEnergy=outgoingLight*mix(.10,1.,pow(accessible,2.35));
       // A reflection ray from the inside wall can meet the opposite rim.
       vec3 ray=reflect(vec3(0.,0.,-1.),normal)*normalMatrix;
       vec2 center=localPoint.xy+vec2(0.,offsetY);
       float radius=length(center);
       float along=-dot(center,ray.xy);
       float distanceAcross=2.*along/max(.0001,dot(ray.xy,ray.xy));
       float opposite=abs(localPoint.z+distanceAcross*ray.z);
       float inside=smoothstep(7.6,8.2,radius)*(1.-smoothstep(8.48,9.1,radius));
       float reflected=step(.01,offsetY)*inside*smoothstep(1.,3.,distanceAcross)*(1.-smoothstep(.85,1.22,opposite));
       metalEnergy=mix(metalEnergy,metalEnergy*vec3(.46,.29,.11)+vec3(.13,.071,.021),.82*reflected);
       vec3 color=1.23*metalEnergy/(.92+metalEnergy);
       gl_FragColor=vec4(color,diffuseColor.a);`);
 };
 function diamond(geo,key){
   // Trace internal reflections against the actual flat facet planes in object space.
   const a=geo.attributes.position,n=geo.attributes.normal;
   const planes=[],center=new T.Vector3();
   geo.computeBoundingBox();geo.boundingBox.getCenter(center);
   for(let i=0;i<a.count;i++){
     const normal=new T.Vector3().fromBufferAttribute(n,i).normalize();
     const p=new T.Vector3().fromBufferAttribute(a,i);
     if(normal.dot(p.clone().sub(center))<0)normal.negate();
     const plane=new T.Vector4(...normal.toArray(),normal.dot(p));
     if(!planes.some(q=>q.dot(new T.Vector4(plane.x,plane.y,plane.z,0))>.999996))planes.push(plane);
   }
   const elongated=key==='ring'||key==='drop';
   return new T.ShaderMaterial({vertexShader,uniforms:{panorama:{value:crystalMap},envMapIntensity:{value:elongated?2.35:2.28},facets:{value:planes}},fragmentShader:studio+`
    varying vec3 P,N;
    uniform vec4 facets[${planes.length}];
    // Trace each wavelength from entry through internal reflections to exit.
    float traceChannel(vec3 eye,vec3 normal,float ior){
     vec3 dir=refract(eye,normal,1./ior),pos=P;
     for(int bounce=0;bounce<7;bounce++){
       float distanceToFace=1.;
       vec3 hit=vec3(0.);
       for(int i=0;i<${planes.length};i++){
         vec4 f=facets[i];
         float denom=dot(dir,f.xyz);
         if(denom>.0001){
           float t=(f.w-dot(pos,f.xyz))/denom;
           if(t>.0000001 && t<distanceToFace){distanceToFace=t;hit=f.xyz;}
         }
       }
       if(distanceToFace>.5)break;
       pos+=dir*distanceToFace;
       vec3 outRay=refract(dir,-hit,ior);
       if(dot(outRay,outRay)>.01){
         vec3 outgoing=normalize(normalMatrix*outRay);
         float greyPanel=smoothstep(.56,.61,dot(outgoing,normalize(vec3(-.7,.22,.6))));
         return studio(outgoing).r*(1.-.72*greyPanel);
       }
       dir=reflect(dir,hit);
     }
     return studio(normalMatrix*dir).r;
    }
    void main(){
     vec3 eye=normalize(vec3(0.,0.,-1.)*normalMatrix);
     vec3 normal=normalize(N);
     vec3 light=vec3(traceChannel(eye,normal,2.405),
                     traceChannel(eye,normal,2.417),
                     traceChannel(eye,normal,2.451));
     vec3 sparkle=studio(normalMatrix*reflect(eye,normal));
     // Preserve silver midtones between the white table flashes and dark facets.
     vec3 c=light+.045*sparkle;
     vec3 silver=pow(c/(.89+c)*1.21,vec3(.57));
     float luma=dot(silver,vec3(.2126,.7152,.0722));
     vec3 fire=clamp(silver-luma,vec3(-.17),vec3(.17));
     gl_FragColor=vec4(clamp(vec3(luma)+1.12*fire,.18,1.),1.);
    }`});
 }
 function model(key){
   if(!models.has(key))models.set(key,library.then(()=>new Promise((ok,fail)=>{
     function ready(gltf){
       const group=gltf.scene;
       group.traverse(o=>{
         if(!o.isMesh)return;
         if(o.material.name.startsWith('Diamond')){
           o.material=diamond(o.geometry,key);
           return;
         }
         const id=(o.userData.name||o.name).replace(/ /g,'_').replace(/\./g,'');
         const bytes=atob(window.everVisibility?.[id]||'');
         const count=o.geometry.attributes.position.count;
         const values=bytes.length===count?Uint8Array.from(bytes,s=>s.charCodeAt(0)):new Uint8Array(count).fill(255);
         o.geometry.setAttribute('visibility',new T.BufferAttribute(values,1,true));
         const offset=key==='ring'?1.42:key==='bypass'?.39:0;
         o.geometry.setAttribute('ringOffset',new T.BufferAttribute(new Float32Array(count).fill(offset),1));
         o.material=metal;
       });
       ok(group);
     }
     if(local){
       const bytes=Uint8Array.from(atob(window.everModels[key]),c=>c.charCodeAt(0));
       loader.parse(bytes.buffer,'',ready,fail);
     }else loader.load('assets/models/'+key+'.glb',ready,undefined,fail);
   })));
   return models.get(key);
 }
 const manual=new Set();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 for(const view of document.querySelectorAll('#design-image,#sample-img,#enlarged')){
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   const shadow=document.createElement('canvas');
   shadow.className='reflection';
   shadow.width=shadow.height=192;
   shadow.setAttribute('aria-hidden','true');
   const shade=shadow.getContext('2d');
   const contact=document.createElement('i');
   contact.className='contact-shadow';
   contact.setAttribute('aria-hidden','true');
   view.append(shadow,contact,canvas);view.tabIndex=0;view.setAttribute('aria-describedby','turn-help');
   let key,group,yaw=0,pitch=0,drag,frame;
   let visible=false,lastTime=0;
   function automatic(){
     return visible&&!document.hidden&&!reduced.matches&&!drag&&!manual.has(key)
       &&(key==='ring'||key==='bypass')&&(!document.querySelector('dialog[open]')||view.closest('dialog[open]'));
   }
   function restart(){lastTime=0;render()}
   new IntersectionObserver(([entry])=>{
     visible=entry.isIntersecting&&entry.intersectionRatio>=.1;
     restart();
   },{threshold:[0,.1]}).observe(view);
   reduced.addEventListener('change',restart);
   document.addEventListener('visibilitychange',restart);
   const dialogs=new MutationObserver(restart);
   document.querySelectorAll('dialog').forEach(d=>dialogs.observe(d,{attributeFilter:['open']}));
   function draw(now){
     frame=0;
     if(!group||!view.clientWidth)return;
     const spinning=automatic();
     if(spinning){
       if(lastTime&&now-lastTime<32){render();return}
       if(lastTime)yaw+=Math.min(now-lastTime,100)*Math.PI*2/24000;
       lastTime=now;
     }else lastTime=0;
     const size=Math.min(drag?720:spinning?900:1600,Math.round(view.clientWidth*Math.min(3,devicePixelRatio+1.5)));
     if(canvas.width!==size)canvas.width=canvas.height=size;
     if(gl.width!==size)renderer.setSize(size,size,false);
     const ring=key==='ring'||key==='bypass';
     // Align the initial product pose to the matching studio photograph.
     const tilt = key==='bypass' ? 1.07 : 1.16;
     const roll = key==='bypass' ? .365 : .305;
     group.rotation.set(pitch+(ring ? tilt : key==='loose' ? .68 : 0),
       yaw+(ring ? .147 : 0),ring ? roll : 0,'YZX');
     group.position.y=ring ? -.00085 : 0;
     scene.add(group);
     renderer.render(scene,camera);
     scene.remove(group);
     shade.clearRect(0,0,192,192);
     shade.drawImage(gl,0,0,192,192);
     shade.globalCompositeOperation='source-in';
     shade.fillStyle='#251c12';
     shade.fillRect(0,0,192,192);
     shade.globalCompositeOperation='source-over';
     const low=new T.Vector3(0,Infinity,0),point=new T.Vector3();
     group.traverse(o=>{
       if(!o.isMesh)return;
       const positions=o.geometry.attributes.position;
       for(let i=0;i<positions.count;i++){
         point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld);
         if(point.y<low.y)low.copy(point);
       }
     });
     const floor=.5-low.y/.0274;
     contact.style.left=(50+low.x/.0274*100)+'%';
     contact.style.top=(floor*100)+'%';
     shadow.style.top=(floor*100-4)+'%';
     ctx.clearRect(0,0,size,size);ctx.drawImage(gl,0,0);
     canvas.dataset.angle=String(yaw);
     if(spinning)render();
     view.classList.add('rendered');
   }
   function render(){if(!frame)frame=requestAnimationFrame(draw)}
   async function reset(){
     const id=key=view.dataset.view;
     yaw=pitch=lastTime=0;group=null;drag=null;
     view.classList.remove('rendered','turning');ctx.clearRect(0,0,canvas.width,canvas.height);
     try{const item=await model(id);if(id===key){group=item;render()}}
     catch(error){console.warn('Using studio image',error)}
   }
   new ResizeObserver(render).observe(view);
   new MutationObserver(reset).observe(view,{attributeFilter:['data-view']});
   view.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary||!group)return;
     if(e.pointerType!=='touch')manual.add(key);
     lastTime=0;
     view.setPointerCapture(e.pointerId);
     drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId};
     view.classList.add('turning');
   };
   view.onpointermove=e=>{
     if(!drag||e.pointerId!==drag.id)return;
     if(e.pointerType==='touch'&&!manual.has(key)&&Math.abs(e.clientX-drag.x)<5)return;
     manual.add(key);
     yaw=drag.yaw+6.28*(e.clientX-drag.x)/view.clientWidth;
     if(e.pointerType!=='touch')pitch=drag.pitch+3.14*(e.clientY-drag.y)/view.clientWidth;
     render();
   };
   view.onpointerup=e=>{
     if(drag&&e.pointerId===drag.id)manual.add(key);
   };
   view.onlostpointercapture=()=>{drag=null;view.classList.remove('turning');restart()};
   view.onkeydown=e=>{
     if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
     manual.add(key);
     e.preventDefault();
     if(e.key==='Home')yaw=pitch=0;
     else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.18:.18;
     else pitch+=e.key==='ArrowUp'?-.18:.18;
     render();
   };
   view.ondblclick=()=>{yaw=pitch=0;render()};
   reset();
 }
})();
