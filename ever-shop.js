// Shared by the calculator and the standalone EVER storefront.
function everCheckout(form, base, selection) {
  const fields = form.elements;
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('button[type=submit]');
  const money = n => n.toLocaleString('en-GB',{style:'currency',currency:'GBP'});
  let revision = 0, reviewed, sending = false;
  const request = async (route,body) => {
    const response = await fetch(base+'/ever/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Please try again later.');
    return data;
  };
  async function refresh() {
    if (sending) return;
    const current = ++revision;
    reviewed = null;
    submit.disabled = true;
    status.textContent = 'Checking current prices…';
    const body = {...selection(),deliveryDestination:fields.deliveryDestination.value,paymentPercentage:Number(fields.paymentPercentage.value)};
    try {
      const q = await request('quote',body);
      if (revision !== current) return;
      reviewed = {...body,expectedTotal:q.total};
      const uk = body.deliveryDestination === 'GB';
      status.textContent = 'Diamond '+money(q.stone)+' · Setting '+money(q.setting)+'\n'+
        'Total '+money(q.total)+(uk?' including '+money(q.vat)+' UK VAT':' including 20% pricing adjustment')+
        '\nDue now '+money(q.due)+' · Balance '+money(q.balance)+(uk?' · Free UK delivery':' · International delivery quoted separately');
      submit.disabled = false;
    } catch(e) {
      if (revision === current) status.textContent = 'Unable to quote. '+e.message;
    }
  }
  form.addEventListener('change',e=>{
    if (!['customerName','customerEmail'].includes(e.target.name)) refresh();
  });
  form.onsubmit = async e => {
    e.preventDefault();
    if (!reviewed || sending) return;
    sending = true;
    form.setAttribute('aria-busy','true');
    submit.disabled = true;
    const group = form.querySelector('fieldset');
    group.disabled = true;
    status.textContent = 'Requesting your payment link…';
    try {
      const data = await request('payment-link',{...reviewed,customerName:fields.customerName.value.trim(),customerEmail:fields.customerEmail.value.trim()});
      if (!data.success) throw Error('Payment link unavailable.');
      status.textContent = 'Check your email for the Airwallex payment link for '+money(data.amount)+'. Reference '+data.merchantOrderId+'. Payment is still required.';
      reviewed = null;
      form.querySelector('button[type=button]').hidden = false;
    } catch(e) {
      status.textContent = e.message+' Check your inbox before requesting another link.';
      group.disabled = false;
      reviewed = null;
    } finally { sending = false; form.removeAttribute('aria-busy'); }
  };
  form.querySelector('button[type=button]').onclick = () => {
    form.querySelector('fieldset').disabled = false;
    refresh();
  };
  return refresh;
}

if (document.getElementById('ever-calculator')) {
  const panel = document.getElementById('ever-calculator');
  const form = panel.querySelector('form'), fields = form.elements;
  const brands = document.querySelectorAll('[data-brand]');
  const refresh = everCheckout(form,'',()=>{
    const piece = fields.piece.value;
    fields.size.parentElement.hidden = !['ring','bypass'].includes(piece);
    fields.metal.parentElement.hidden = fields.engraving.parentElement.hidden = piece === 'loose';
    return Object.fromEntries(['piece','weight','grade','metal','size','engraving'].map(k=>[k,fields[k].value]));
  });
  let ready = false;
  brands.forEach(b=>b.onclick=async()=>{
    panel.hidden = b.dataset.brand !== 'ever';
    document.querySelector('main.card').hidden = !panel.hidden;
    brands.forEach(btn=>btn.setAttribute('aria-pressed',String(b===btn)));
    if (panel.hidden) {
      document.getElementById('diamondOriginDialog')?.showModal();
      return;
    }
    if (!ready) {
      try {
        const r = await fetch('/api/v1/ever/metals');
        const c = await r.json();
        if (ready) return;
        const fill = (k,list)=>list.forEach(([v,label])=>fields[k].add(new Option(label,v)));
        fill('piece',Object.entries(c.pieces));
        fill('weight',c.weights.map(v=>[v,v+' ct']));
        fill('grade',c.grades.map(v=>[v,v]));
        fill('metal',Object.entries(c.metals).map(([k,v])=>[k,(k.endsWith('K')?k+' gold':k)+' · £'+v]));
        ready = true;
      } catch { form.querySelector('[role=status]').textContent='Pricing unavailable. Select EVER to retry.'; return; }
    }
    if (!form.querySelector('fieldset').disabled) refresh();
  });
}
