document.addEventListener('DOMContentLoaded',()=>{
 const el=id=>document.getElementById(id);
 const checkout=el('checkout');
 let piece,price,done;
 function select(k){
   piece=k;price=k==='ring'?'£85':'£65';
   el('piece').textContent=designs[k][0];
   el('price').textContent=price;
   el('sample-img').src=''+k+'.webp';
   el('sample-img').alt=designs[k][0]+' sample '+k;
   el('size-label').hidden=k!=='ring';
   el('buy').firstChild.textContent='Buy sample · '+price;
   document.querySelectorAll('[data-piece]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.piece===k));
 }
 document.querySelectorAll('[data-piece],[data-design]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.piece||b.dataset.design)));
 select('pendant');
 el('inscription').oninput=e=>el('proof').textContent=e.target.value;
 el('buy').onclick=()=>{
   done=false;
   el('mini').src=el('sample-img').src;
   el('review').textContent='Your sample';
   el('line').textContent=el('piece').textContent+' · '+piece+(piece==='ring'?' · UK '+el('size').value:'')+'\nEngraving: '+(el('proof').textContent.trim()||'None')+'\nTotal: '+price;
   el('message').textContent='No payment details required. No order will be sent.';
   el('confirm').textContent='Place demo order';
   checkout.showModal();
 };
 el('confirm').onclick=()=>{
   if(done)return checkout.close();
   done=true;
   el('review').textContent='Demo complete';
   el('message').textContent='Thank you for exploring EVERA. No payment was taken or order placed.';
   el('confirm').textContent='Continue exploring';
 };
 const hero=el('home'),pause=el('pause'),canvas=el('glow');
 let context,frame,visible=true,paused=motion.matches;
 let px=.72,py=.55,tx=px,ty=py;
 hero.addEventListener('pointermove',e=>{tx=e.clientX/innerWidth;ty=1-(e.clientY-hero.getBoundingClientRect().top)/hero.clientHeight});
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
 function shader(type,src){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s;
 }
 let draw;
 if(gl){
   const program=gl.createProgram();
   gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}'));
   gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
   precision highp float;
   varying vec2 uv;
   uniform vec2 mouse;
   uniform float time,aspect;
   float hash(vec2 v){return fract(sin(dot(v,vec2(43.1,75.9)))*4375.3);}
   void main(){
     vec2 p=uv*vec2(aspect,1.);
     vec2 d=(uv-mouse)*vec2(aspect,1.);
     float light=exp(-6.*dot(d,d));
     float beam=pow(max(0.,sin(p.x*5.-p.y*3.+time*.56)),22.);
     vec2 v=p*7.+mouse*.23;
     vec2 cell=floor(v);
     float seed=hash(cell);
     vec2 r=abs(fract(v)-.2-.6*vec2(seed,hash(cell+5.)));
     float rays=exp(-85.*min(r.x,r.y)-10.*length(r));
     float pulse=pow(max(0.,sin(time*1.4+seed*48.)),12.);
     float shine=(rays+exp(-65.*length(r)))*pulse*(1.+light);
     gl_FragColor=vec4(vec3(1.,.84,.62)*(.14*light+.08*beam+shine)*smoothstep(.22,.65,uv.x+.24*uv.y),1.);
   }`));
   gl.linkProgram(program);gl.useProgram(program);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   const a=gl.getAttribLocation(program,'a');
   gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
   const [mouse,time,aspect]=['mouse','time','aspect'].map(n=>gl.getUniformLocation(program,n));
   new ResizeObserver(()=>{
     const scale=Math.min(1,1100/hero.clientWidth);
     canvas.width=hero.clientWidth*scale;canvas.height=hero.clientHeight*scale;
     gl.viewport(0,0,canvas.width,canvas.height);
     gl.uniform1f(aspect,canvas.width/canvas.height)
   }).observe(hero);
   draw=t=>{
     px+=(tx-px)*.055;py+=(ty-py)*.055;
     gl.uniform2f(mouse,px,py);gl.uniform1f(time,t*.001);
     gl.drawArrays(gl.TRIANGLES,0,3);
     frame=requestAnimationFrame(draw);
   };
 }
 function tick(){
   cancelAnimationFrame(frame);
   if(draw&&visible&&!paused&&!document.hidden)frame=requestAnimationFrame(draw);
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;tick()}).observe(hero);
 document.addEventListener('visibilitychange',tick);
 function animate(){
   context?.revert();canvas.hidden=paused;
   pause.textContent=paused?'▷  Play motion':'Ⅱ  Pause motion';
   tick();
   if(paused||!window.gsap||!window.ScrollTrigger)return;
   gsap.registerPlugin(ScrollTrigger);
   context=gsap.context(()=>{
     gsap.from('.intro > *',{opacity:0,y:28,stagger:.11,duration:1,ease:'power3.out'});
     gsap.to('.hero-art',{scale:1.14,yPercent:8,ease:'none',scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:true}});
     gsap.utils.toArray('.section h2,.micro-copy h2,.sample-photo,.bond').forEach(target=>gsap.from(target,{y:38,opacity:0,duration:1,ease:'power3.out',scrollTrigger:{trigger:target,start:'top 96%',once:true}}));
   });
 }
 pause.onclick=()=>{paused=!paused;animate()};
 motion.addEventListener('change',()=>{paused=motion.matches;animate()});
 animate();
});
