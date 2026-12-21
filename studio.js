document.addEventListener('DOMContentLoaded',()=>{
 const el=id=>document.getElementById(id);
 const checkout=el('checkout');
 // GBP. Rows are carat weights, columns are colour / clarity grades.
 const weights=['0.3','0.5','0.7','1.0'];
 const grades=['N–I / SI-I','GH / VS–VVS','D–F / VS–VVS'];
 const prices=[[990,1470,2940],[1650,2460,4920],[2310,3450,6900],[3300,4950,9900]];
 // Set to the calculator HTTPS origin plus /api/v1/ever/metals when enabled.
 const endpoint='';
 const keys=['18K','22K','14K','9K','platinum','silver'];
 const labels=['18K gold','22K gold','14K gold','9K gold','Platinum','Silver'];
 function rates(data){
   if(data?.version!==1 || data.currency!=='GBP' || data.tier!=='essential')
     throw Error('Unexpected rate source');
   return Object.fromEntries(keys.map((key,i)=>{
     const value=data.metals[key];
     if(!Number.isFinite(value)||value<=0)throw Error('Invalid metal rate');
     return [labels[i],value];
   }));
 }
 let metals=rates(window.everEssential);
 const gbp=value=>'£'+value.toLocaleString('en-GB');
 let piece='ring',row=0,column=0,done=false;
 const model=el('model');
 const metal=el('metal'), photo=el('sample-img');
 function populateMetals(){
   const previous=metal.value;
   metal.replaceChildren();
   for(const [name,value] of Object.entries(metals)){
   metal.add(new Option(name+' · '+gbp(value),name));
 }
   if(previous)metal.value=previous;
 }
 populateMetals();
 async function connect(){
   if(!endpoint)return;
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),4500);
   el('buy').disabled=true;
   try{
     const response=await fetch(endpoint,{cache:'no-store',signal:controller.signal});
     if(!response.ok)throw Error('Pricing unavailable');
     metals=rates(await response.json());
     populateMetals();
     update();
   }catch{
     el('rate-note').textContent='Showing saved metal prices. Confirm current rates before commissioning.';
   }finally{
     clearTimeout(timeout);
     el('buy').disabled=false;
   }
 }
 prices.forEach((values,i)=>{
   const tr=el('matrix').insertRow();
   const th=document.createElement('th');
   th.scope='row';
   th.textContent=weights[i];
   tr.append(th);
   values.forEach((value,j)=>{
     const button=document.createElement('button');
     button.textContent=gbp(value);
     button.setAttribute('aria-label',weights[i]+' ct, '+grades[j]+', '+gbp(value));
     button.onclick=()=>{row=i;column=j;update()};
     tr.insertCell().append(button);
   });
 });
 function update(){
   const loose=piece==='loose';
   const stone=prices[row][column], setting=loose?0:metals[metal.value];
   el('matrix').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===row*grades.length+column));
   document.querySelectorAll('[data-piece]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.piece===piece));
   el('piece').textContent=loose?'Life diamond':designs[design][0];
   photo.parentElement.querySelector('span').textContent=loose?'Round brilliant · Drag to rotate':'Yellow gold preview · Drag to rotate';
   el('setting-fields').hidden=loose;
   el('size-label').hidden=piece!=='ring';
   showJewel(photo,loose?'loose':design);
   el('stone').textContent=weights[row]+' ct · '+grades[column]+' · '+gbp(stone);
   el('mount').textContent=loose?'Diamond only':metal.value+' '+piece+' · '+gbp(setting);
   el('price').textContent='Total '+gbp(stone+setting);
 }
 document.querySelectorAll('[data-piece],[data-design]').forEach(b=>b.addEventListener('click',()=>{
   selectPiece(b.dataset.piece||designs[b.dataset.design][3],b.dataset.design);
 }));
 const last={ring:'ring',pendant:'pendant'};
 function selectPiece(type,key){
   piece=type;
   if(type!=='loose'){
     last[type]=key||last[type];
     showDesign(last[type]);
     model.replaceChildren();
     for(const [id,item] of Object.entries(designs)){
       if(item[3]===type)model.add(new Option(item[0],id));
     }
     model.value=design;
   }
   update();
   if(window.ScrollTrigger)ScrollTrigger.refresh();
 }
 model.onchange=()=>selectPiece(piece,model.value);
 selectPiece(piece);
 connect();
 document.querySelector('.design-info .solid').addEventListener('click',()=>selectPiece(designs[design][3],design));
 metal.onchange=update;
 for(const id of ['pet-name','inscription']){
   el(id).addEventListener('input',e=>{
     el('pet-name').value=el('inscription').value=e.target.value;
     el('engraving').textContent=e.target.value.trim()||'Luna';
     el('proof').textContent=e.target.value;
   });
 }
 update();
 el('buy').onclick=()=>{
   done=false;
   update();
   showJewel(el('mini'),piece==='loose'?'loose':design);
   el('review').textContent=el('piece').textContent;
   el('line').textContent=[el('stone').textContent,el('mount').textContent,
     piece==='ring'?'UK size '+el('size').value:'',
     piece==='loose'?'':'Engraving: '+(el('inscription').value.trim()||'None'),
     el('price').textContent].filter(Boolean).join('\n');
   el('message').textContent='No payment details required. No order will be sent.';
   el('confirm').textContent='Place demo order';
   checkout.showModal();
 };
 el('confirm').onclick=()=>{
   if(done)return checkout.close();
   done=true;
   el('review').textContent='Demo complete';
   el('message').textContent='Thank you for exploring EVER. No payment was taken or order placed.';
   el('confirm').textContent='Continue exploring';
 };

 // Tie movement to actual scroll distance. Leave native touch scrolling intact.
 if(!window.gsap || !window.ScrollTrigger)return;
 gsap.registerPlugin(ScrollTrigger);
 gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
   const mobile=matchMedia('(max-width:760px)').matches;
   const hero={trigger:'#home',start:'top top',end:'bottom top',scrub:true};
   gsap.to('.hero-art',{scale:mobile?1.045:1.1,transformOrigin:'68% 38%',ease:'none',scrollTrigger:hero});
   gsap.to('.scroll-line',{scaleX:1,ease:'none',scrollTrigger:{trigger:'body',start:0,end:'max',scrub:true}});
   for(const target of document.querySelectorAll('.bond,.design-image,.journey-head,.section h2')){
     gsap.from(target,{y:mobile?14:30,opacity:.64,ease:'none',
       scrollTrigger:{trigger:target,start:'top 99%',end:'top 75%',scrub:true}});
   }
 });
});
