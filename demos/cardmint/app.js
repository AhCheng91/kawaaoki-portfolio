(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const safe=CardSafe, art=CardArt;
  const icons={
    cloud:'<path d="M7 18H6a4.7 4.7 0 1 1-.7-9.3 7 7 0 0 1 13.6.5A4.5 4.5 0 0 1 19 18h-1M9 15l2 2 4-5"/>',
    undo:'<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-2"/>',
    redo:'<path d="m16 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12h2"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    sliders:'<path d="M4 7h7m5 0h4M4 17h3m5 0h8"/><circle cx="13.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
    user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-1a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6v1"/>',
    qr:'<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zm12 0h2v2h-2zm6 0v2m-6 4h2m4 0h.01"/>',
    card:'<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 10h5m-5 4h3m7-4h2v4h-2z"/>',
    poster:'<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M9 6h6M9 10h4"/>',
    expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
    shrink:'<path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m18 0h-6v6"/>',
    reset:'<path d="M3 5v5h5m-5 0a9 9 0 1 1 2.5 8"/>',
    pen:'<path d="m4 16-1 5 5-1L21 7l-4-4Zm10-10 4 4"/>',
    drop:'<path d="M6 14 15 5l4 4-9 9-5 2-1-1zM12 5l7 7m-4-5 4-4a2 2 0 0 1 3 3l-4 4"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 5 5L20 7"/>',
    globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
    phone:'<path d="M7 3H4a2 2 0 0 0-2 2c.8 9 8 16.2 17 17a2 2 0 0 0 2-2v-3l-5-2-2.2 2.1a16 16 0 0 1-7-7L9 8Z"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4 19 6-6 3 3 4-5 4 5"/>',
    layers:'<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>'
  };
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>';
  all('[data-icon]').forEach(el=>el.replaceChildren(demoNodes(icon(el.dataset.icon))));
  const sample=safe.contact({name:'Avery Quinn',company:'Forma Studio',title:'Creative Director',phone:'+1 (415) 555-0168',email:'avery@forma.example',website:'forma.example'});
  const keys=['accent','background','text'], targets={website:'Website',email:'Email',phone:'Phone',vcard:'vCard'};
  const params=new URLSearchParams(location.search);
  const demo=params.get('demo')==='1';
  const storage='cardmint.draft.v1';
  const has=(o,k)=>typeof k==='string' && Object.hasOwn(o,k);
  const theme=t=>Object.fromEntries(keys.map(k=>[k,art.defaults[t][k]]));
  const history=[], future=[];
  const full=s=>s.length===4?s.replace(/[a-f\d]/gi,'$&$&'):s;
  let state, timer, currentSVG, qrError, zoom=100, lastKey='', lastEdit=0;
  function restore() {
    let d={};
    try {
      if(!demo) d=JSON.parse(localStorage.getItem(storage))||{};
      if(typeof d!=='object' || Array.isArray(d) || !keys.every(k=>typeof d[k]==='string') ||
        typeof d.contact?.name!=='string' || !Array.isArray(d.contact.socials) ||
        !Object.keys(safe.limits).every(k=>typeof d.contact[k]==='string') ||
        !d.contact.socials.every(s=>typeof s?.label==='string' && typeof s?.value==='string')) d={};
    } catch { d={}; }
    const custom=has(art.defaults,params.get('template'));
    const t=custom?params.get('template'):has(art.defaults,d.template)?d.template:'neon';
    const colors=theme(t);
    if(!custom) keys.forEach(k=>colors[k]=safe.color(d[k],colors[k]));
    const preset=params.get('theme');
    if(has(art.palettes,preset)) keys.forEach((k,i)=>colors[k]=art.palettes[preset][i]);
    const c=typeof d.contact?.name==='string'?safe.contact(d.contact):structuredClone(sample);
    const last=c.socials.findLastIndex(s=>s.label||s.value);
    return {...colors,template:t,format:(params.get('format')||d.format)==='poster'?'poster':'card',
      contact:c,target:has(targets,d.target)?d.target:'website',level:['L','M','Q','H'].includes(d.level)?d.level:'M',
      showQR:d.showQR!==false,links:last+1};
  }
  function save() {
    if(demo) { $('save-label').textContent='Demo mode'; return; }
    try { localStorage.setItem(storage,JSON.stringify(state)); $('save-label').textContent='Draft saved'; }
    catch { $('save-label').textContent='Session only'; }
  }
  function toast(s) {
    $('toast').textContent=s;
    $('toast').hidden=false;
    clearTimeout(timer);
    timer=setTimeout(()=>$('toast').hidden=true,3000);
  }
  function edit(fn,key='') {
    if(!key || key!==lastKey || Date.now()-lastEdit>750) history.push(structuredClone(state));
    if(history.length>80) history.shift();
    lastKey=key; lastEdit=Date.now(); future.length=0;
    fn(); refresh();
  }
  function travel(from,to) {
    if(!from.length) return;
    to.push(state); state=from.pop(); lastKey='';
    refresh(true);
  }
  $('undo').onclick=()=>travel(history,future);
  $('redo').onclick=()=>travel(future,history);
  function panel(name) {
    for(const b of all('[data-panel]')) {
      const selected=b.dataset.panel===name;
      b.setAttribute('aria-pressed',selected);
      $(b.dataset.panel).hidden=!selected;
    }
    $('panels').scrollTop=0;
  }
  all('[data-panel]').forEach(b=>b.onclick=()=>panel(b.dataset.panel));
  for(const [id,d] of Object.entries(art.defaults)) {
    const b=document.createElement('button');
    b.dataset.template=id; b.dataset.testid='template-'+id;
    const thumb=art.render(sample,{template:id}).replace(/(id="|url\(#)(mesh|line|glow|shade)/g,'$1small$2');
    b.replaceChildren(demoNodes('<span class="thumb" aria-hidden="true">'+thumb+'<i>'+icon('check')+'</i></span>'+safe.html(d.name)));
    b.onclick=()=>edit(()=>Object.assign(state,{template:id},theme(id)));
    $('templates').append(b);
  }
  for(const [id,colors] of Object.entries(art.palettes)) {
    const b=document.createElement('button');
    b.dataset.theme=id; b.dataset.testid='palette-'+id;
    b.title=id[0].toUpperCase()+id.slice(1)+' palette'; b.setAttribute('aria-label',b.title);
    colors.forEach(c=>{const span=document.createElement('span');span.style.backgroundColor=c;b.append(span);});
    b.onclick=()=>edit(()=>keys.forEach((k,i)=>state[k]=colors[i]));
    $('palettes').append(b);
  }
  $('reset').onclick=()=>{edit(()=>Object.assign(state,theme(state.template)));toast('Template colors restored');};
  for(const key of keys) {
    const name=key[0].toUpperCase()+key.slice(1);
    const el=document.createElement('div');
    el.className='color';
    el.replaceChildren(demoNodes('<input type="color" data-testid="color-'+key+'" id="'+key+'"><label for="'+key+'">'+name+'</label>'+
      '<div class="hex"><input type="text" pattern="#([a-fA-F0-9]{3}|[a-fA-F0-9]{6})" required maxlength="7" aria-label="'+name+' hex color" data-testid="hex-'+key+'"><button title="Choose '+key+' color" aria-label="Choose '+key+' color">'+icon('drop')+'</button></div>'));
    $('colors').append(el);
    const picker=$(key),hex=el.querySelector('.hex input');
    el.querySelector('button').onclick=()=>picker.click();
    picker.oninput=()=>edit(()=>state[key]=picker.value.toUpperCase(),key);
    hex.oninput=()=>{if(safe.color(hex.value,'')) edit(()=>state[key]=full(hex.value.toUpperCase()),key);};
    hex.onblur=()=>{if(!safe.color(hex.value,'')) toast('Enter a hex color like #3AE9AE. Prior color restored.');hex.value=state[key];};
    hex.onkeydown=e=>{if(e.key==='Enter') hex.blur();};
  }
  function field(key,label,parent) {
    const wrap=document.createElement('label');
    wrap.className='field';wrap.textContent=label;
    const input=document.createElement('input');
    input.id='field-'+key;input.dataset.testid=input.id;
    input.autocomplete='off';
    if(key==='email'||key==='phone'||key==='website') input.inputMode=({email:'email',phone:'tel',website:'url'})[key];
    input.oninput=()=>edit(()=>{
      if(/\d$/.test(key)) state.contact.socials[Number(key.at(-1))][key.slice(0,-1)]=input.value;
      else state.contact[key]=input.value;
    },key);
    const hint=document.createElement('small');
    hint.id='error-'+key;
    input.setAttribute('aria-describedby',hint.id);
    wrap.append(input,hint);parent.append(wrap);
  }
  const fields={name:'Full name',title:'Job title',company:'Company',tagline:'Tagline',phone:'Phone',email:'Email',website:'Website',address:'Address (optional)'};
  for(const [key,label] of Object.entries(fields)) field(key,label,$('fields'));
  $('field-website').onblur=()=>{
    const dest=safe.website(state.contact.website);
    if(dest && dest!==state.contact.website) edit(()=>state.contact.website=dest,'website');
  };
  for(let i=0;i<3;i++) {
    const row=document.createElement('div');row.className='link';
    field('label'+i,'Platform',row); field('value'+i,'Handle or URL',row);
    const del=document.createElement('button');
    del.setAttribute('aria-label','Remove social link '+(i+1));del.replaceChildren(demoNodes(icon('close')));
    del.onclick=()=>edit(()=>{
      state.contact.socials.splice(i,1);state.contact.socials.push({label:'',value:''});state.links--;
    });
    row.append(del);$('socials').append(row);
  }
  $('add-link').onclick=()=>{if(state.links<3) {edit(()=>state.links++);$('field-label'+(state.links-1)).focus();}};
  $('show-qr').onclick=()=>edit(()=>state.showQR=!state.showQR);
  $('level').onchange=e=>edit(()=>state.level=e.target.value);
  $('edit-destination').onclick=()=>{
    panel('contact');$('field-'+(state.target==='vcard'?'name':state.target)).focus();
  };
  function select(key) {
    for(const b of all('[data-'+key+']')) b.onclick=()=>edit(()=>state[key]=b.dataset[key]);
  }
  select('target');select('format');
  function refresh(force=false) {
    save();
    $('undo').disabled=!history.length;$('redo').disabled=!future.length;
    for(const key of ['template','format','target']) for(const b of all('[data-'+key+']'))
      b.setAttribute('aria-pressed',b.dataset[key]===state[key]);
    for(const b of all('[data-theme]'))
      b.setAttribute('aria-pressed',keys.every((k,i)=>state[k].toUpperCase()===art.palettes[b.dataset.theme][i]));
    keys.forEach((k,i)=>{
      $(k).value=full(state[k]);
      const hex=all('.hex input')[i];
      if(force||hex!==document.activeElement) hex.value=state[k];
    });
    const errors=safe.errors(state.contact);
    function value(key,v) {
      const el=$('field-'+key);
      if(el.value!==v) el.value=v;
      el.setAttribute('aria-invalid',Boolean(errors[key]));
      $('error-'+key).textContent=errors[key]||'';
    }
    Object.keys(fields).forEach(k=>value(k,state.contact[k]));
    state.contact.socials.forEach((s,i)=>{
      $('socials').children[i].hidden=i>=state.links;
      value('label'+i,s.label);value('value'+i,s.value);
    });
    $('add-link').hidden=state.links>=3;
    $('show-qr').setAttribute('aria-checked',state.showQR);
    $('qr-options').hidden=!state.showQR;
    $('level').value=state.level;
    const data=CardVCF.payload(state.contact,state.target);
    const missing='Add a valid '+(state.target==='vcard'?'name':state.target)+' in Contact to create this QR code.';
    $('target-info').textContent=data ? (state.target==='vcard'?'Saves the name, phone, email and website as a compact contact.':data) : missing;
    const meta=$('meta');
    qrError='';
    if(!state.showQR) meta.textContent='QR code hidden';
    else if(!data) qrError=missing;
    else {
      try {
        const q=CardQR.encode(data,state.level);
        meta.replaceChildren(demoNodes(icon('qr')+[targets[state.target],q.bytes+' bytes','V'+q.version,q.size+' × '+q.size,'ECC '+q.level].join('<b></b>')));
      } catch(e) { qrError=e.message; }
    }
    if(qrError) meta.textContent=qrError;
    meta.classList.toggle('error',Boolean(qrError));
    const preview=$('preview');
    preview.className=state.format+' '+state.template;
    currentSVG=art.render(state.contact,{...state,showQR:state.showQR&&!qrError});
    preview.replaceChildren(demoNodes(currentSVG));
    $('dimensions').textContent=state.format==='poster'?'2160 × 2700 px · 2×':'2100 × 1200 px · 2×';
  }
  function setZoom(n) {
    const preview=$('preview');
    const area=preview.closest('.workspace');
    const gap=area.clientHeight-61-46-40-52-preview.offsetHeight;
    const max=Math.max(100,Math.min(120,5*Math.floor(Math.min(
      (area.clientWidth-12)/preview.offsetWidth,1+(gap-20)/preview.offsetHeight
    )*20)));
    zoom=Math.min(max,Math.max(60,n));
    $('fit').textContent=zoom+'%';
    $('in').disabled=zoom===max;$('out').disabled=zoom===60;
    $('preview').style.transform='scale('+zoom/100+')';
    $('meta').style.transform='translateY('+((zoom-50)*$('preview').offsetHeight/200)+'px)';
  }
  $('in').onclick=()=>setZoom(zoom+5);
  $('out').onclick=()=>setZoom(zoom-5);
  $('fit').onclick=()=>setZoom(100);
  $('expand').onclick=()=>{
    const wide=document.body.classList.toggle('wide');
    const b=$('expand');
    b.replaceChildren(demoNodes(icon(wide?'shrink':'expand')));
    b.title=wide?'Exit expanded preview':'Expand preview';b.setAttribute('aria-label',b.title);
    setZoom(100);
  };
  const observer=new ResizeObserver(()=>setZoom(zoom));
  observer.observe($('preview'));
  observer.observe($('preview').closest('.workspace'));
  function menu(open) {
    $('downloads').hidden=!open;
    $('export').setAttribute('aria-expanded',open);
  }
  $('export').onclick=()=>menu($('downloads').hidden);
  document.addEventListener('click',e=>{if(!e.target.closest('.exporter')) menu(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') {
      if(!$('downloads').hidden) {menu(false);$('export').focus();}
      else if(document.body.classList.contains('wide')) $('expand').click();
    }
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z' && !e.target.matches('input')) {
      e.preventDefault();$(e.shiftKey?'redo':'undo').click();
    }
  });
  function download(blob,name) {
    if(!blob) throw Error('Empty output');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);
    a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    toast('Downloaded '+name);
  }
  async function output(type) {
    menu(false);
    const invalid=Object.entries(safe.errors(state.contact))[0];
    if(invalid) {
      panel('contact');$('field-'+invalid[0]).focus();toast(invalid[1]);return;
    }
    if(qrError && type!=='vcf') { panel('qr'); toast(qrError);return; }
    const name=safe.slug(state.contact.name)+'.'+type;
    try {
      if(type==='vcf') return download(new Blob([CardVCF.build(state.contact)],{type:'text/vcard;charset=utf-8'}),name);
      if(type==='svg') return download(new Blob([currentSVG],{type:'image/svg+xml;charset=utf-8'}),name);
      const img=new Image();
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(currentSVG);
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth*2;canvas.height=img.naturalHeight*2;
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      download(await new Promise(resolve=>canvas.toBlob(resolve,'image/png')),name);
    } catch { toast(type==='png'?'PNG export failed. Try downloading the SVG.':'Download failed. Check your browser settings.'); }
  }
  for(const type of ['svg','png','vcf']) $(type).onclick=()=>output(type);
  state=restore();
  refresh();
})();

// The demo templates use escaped text and a small set of HTML and SVG elements.
// Build only those elements. Text and attribute values never go through an HTML sink.
function demoNodes(markup) {
  const root = document.createDocumentFragment();
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#39':"'", '#x27':"'", nbsp:'\u00a0'};
  const decode = value => value.replace(/&(amp|lt|gt|quot|apos|#39|#x27|nbsp);/g, (_, key) => entities[key]);
  const html = new Set('a article b br button details div fieldset footer form h1 h2 h3 h4 h5 h6 hr i input label legend li option output p section select small span strong summary table tbody td textarea th thead time tr ul'.split(' '));
  const svg = new Set('svg circle defs ellipse g line linearGradient path pattern polygon polyline radialGradient rect stop text title use'.split(' '));
  const attrs = new Set(('id class title role type value name for min max step maxlength tabindex placeholder rows inputmode pattern colspan draggable rel target required selected checked disabled autofocus hidden readonly autocomplete spellcheck multiple open datetime alt list ' +
    'cx cy d fill fill-opacity fill-rule font-family font-size font-weight height lengthAdjust letter-spacing offset opacity patternUnits points preserveAspectRatio r rx ry stop-color stop-opacity stroke stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity stroke-width text-anchor textLength transform vector-effect viewBox width x x1 x2 y y1 y2').split(' '));
  let node = root;
  for (const part of markup.matchAll(/<(\/?)(\w+)((?:"[^"]*"|'[^']*'|[^"'<>])*)>|[^<]+|</g)) {
    const [text, end, tag, fields] = part;
    if (!tag) {
      node.append(document.createTextNode(decode(text)));
      continue;
    }
    if (end) {
      if (node.localName === tag) node = node.parentNode;
      continue;
    }
    if (!html.has(tag) && !svg.has(tag)) continue;
    const el = svg.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [, key, raw] of fields.matchAll(/([\w-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
      const value = decode(raw ? (/^['"]/.test(raw) ? raw.slice(1,-1) : raw) : '');
      if (key === 'href') {
        if (/^#[\w-]+$/.test(value) || (tag === 'a' && /^(?:https?:\/\/|mailto:|tel:)/i.test(value))) el.setAttribute(key, value);
      } else if (key === 'style') {
        for (const rule of value.split(';')) {
          const [property, color] = rule.split(':');
          if (/^(?:color|background|width|--(?:mix|color|tone|habit))$/.test(property) && /^(?:var\(--[\w-]+\)|[#\w.%-]+)$/.test(color)) el.style.setProperty(property, color);
        }
      } else if (attrs.has(key) || /^(?:data|aria)-/.test(key)) {
        if ((key === 'fill' || key === 'stroke') && !/^(?:url\(#[\w-]+\)|var\(--[\w-]+\)|[#\w.%-]+|rgba?\([\d., %]+\))$/.test(value)) continue;
        el.setAttribute(key, value);
      }
    }
    node.append(el);
    if (!['input','br','hr'].includes(tag) && !fields.trimEnd().endsWith('/')) node = el;
  }
  return root;
}
