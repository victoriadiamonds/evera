const $=s=>document.querySelector(s);const $$=s=>[...document.querySelectorAll(s)];
const motion=matchMedia('(prefers-reduced-motion: reduce)');

const menu=$('.menu'),mobile=$('.mobile-menu');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));menu.setAttribute('aria-label',open?'Open menu':'Close menu');mobile.hidden=open});mobile.querySelectorAll('a,button').forEach(a=>a.addEventListener('click',()=>{mobile.hidden=true;menu.setAttribute('aria-expanded','false')}));
const micro=$('.micro-picture'),lens=$('.lens'),crystal=micro.querySelector('img');
let spot=[.5,.5];
function hideLens(){lens.style.display='none'}
function magnify(x,y){
 const r=crystal.getBoundingClientRect();
 if(!crystal.naturalWidth)return;
 const scale=Math.max(r.width/crystal.naturalWidth,r.height/crystal.naturalHeight);
 const w=crystal.naturalWidth*scale,h=crystal.naturalHeight*scale;
 const clamp=n=>Math.min(1,Math.max(0,n));
 spot=[clamp(x),clamp(y)];
 const px=spot[0]*r.width,py=spot[1]*r.height;
 lens.style.display='block';
 const half=lens.offsetWidth/2;
 lens.style.left=px-half+'px';
 lens.style.top=py-half+'px';
 lens.style.backgroundSize=w*2+'px '+h*2+'px';
 lens.style.backgroundPosition=(half-2*(px+(w-r.width)/2))+'px '+(half-2*(py+(h-r.height)/2))+'px';
}
function point(e){
 const r=crystal.getBoundingClientRect();
 magnify((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
}
micro.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')point(e)});
micro.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hideLens()});
micro.addEventListener('click',point);
micro.addEventListener('blur',hideLens);
micro.addEventListener('keydown',e=>{
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,0],' ':[0,0]}[e.key];
 if(e.key==='Escape')hideLens();
 if(delta){e.preventDefault();magnify(spot[0]+delta[0]*.05,spot[1]+delta[1]*.05)}
});
addEventListener('scroll',hideLens,{passive:true});
addEventListener('resize',hideLens);
const stages=[['∞','It begins with their story.','Tell us about your companion and what you would like to carry with you. Explore the idea of a loose diamond or a piece of jewellery, without any pressure to decide.'],['◌','Something small. Something precious.','Before material is collected, a specialist laboratory would assess suitability and explain sample requirements, handling and traceability. You would receive clear instructions before sending anything.'],['◇','A different form of forever.','Recovered carbon is purified and a crystal is grown under controlled laboratory conditions. Cutting and polishing reveal the diamond’s facets. The exact process would be confirmed by the chosen laboratory.'],['○','A memory, made personal.','Choose a setting, a personal inscription and the details that feel like them. Your designer would confirm the final design, specifications and quotation before a commission begins.']];
function step(n){$$('[data-step]').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===n));b.tabIndex=i===n?0:-1});const [symbol,title,body]=stages[n];$('.step-symbol').textContent=symbol;$('#step-panel h3').textContent=title;$('#step-panel p').textContent=body;$('#step-panel').setAttribute('aria-labelledby',`step-${n}`)}$$('[data-step]').forEach((b,i)=>{b.addEventListener('click',()=>step(i));b.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4;step(n);$$('[data-step]')[n].focus()}})});
let design='ring';
const designs={
 pendant:['The Embrace','An open oval of gold holds a round diamond just above its lower curve.','Oval gold pendant with a round diamond','pendant'],
 ring:['The Still','A single oval diamond rests above a gently tapered band.','Gold solitaire ring with an oval diamond','ring'],
 drop:['The Dewdrop','A fine gold rim follows the contours of a pear-shaped diamond.','Pear-shaped diamond pendant in a gold bezel','pendant'],
 bypass:['Together','Two ends of a gold band curve around a round diamond, holding it between them.','Bypass ring with a round diamond','ring']
};
function showJewel(target,key){
 if(target.dataset.view!==key)target.dataset.view=key;
 target.setAttribute('aria-label',key==='loose'?'Loose round brilliant diamond':designs[key][2]);
}
function showDesign(key){
 design=key;
 $$('[data-design]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.design===key));
 showJewel($('#design-image'),key);
 $('#design-name').textContent=designs[key][0];
 $('#design-description').textContent=designs[key][1];
}
showDesign(design);
const consultation=$('#consultation');$$('[data-open]').forEach(b=>b.addEventListener('click',()=>{$('#interest').selectedIndex=designs[design][3]==='ring'?1:0;$('#companion').value=$('#pet-name').value;consultation.showModal()}));$$('dialog .close').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));$('#consult-form').addEventListener('submit',e=>{e.preventDefault();$('#summary-text').textContent=`For ${$('#companion').value.trim()}: ${$('#interest').value.toLowerCase()}. ${$('#memory').value.trim()}`;$('#form-view').hidden=true;$('#summary-view').hidden=false;$('#edit-summary').focus()});$('#edit-summary').addEventListener('click',()=>{$('#summary-view').hidden=true;$('#form-view').hidden=false;$('#companion').focus()});$('.zoom').addEventListener('click',()=>{showJewel($('#enlarged'),design);$('#lightbox').showModal()});$('[data-notes]').addEventListener('click',()=>$('#notes').showModal());addEventListener('keydown',e=>{if(e.key==='Escape'){mobile.hidden=true;menu.setAttribute('aria-expanded','false')}});
