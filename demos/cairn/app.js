(() => {
  'use strict';
  const L = window.CairnLogic;
  const byId = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    swap:'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
    wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8m1 5h-5q-2 2 0 4h5z',
    chart:'M4 20V10m7 10V4m7 16v-7M2 20h19',
    tag:'M3 4q0-1 1-1h8l9 9-9 9-9-9zM8 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
    rates:'M3 9a9 9 0 0 1 16-3l2 3m0-5v5h-5M3 15l2 3a9 9 0 0 0 16-3M3 20v-5h5m6-6h-3a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-3m2-7v1m0 6v1',
    transfer:'M7 17V3L3 7m4-4 4 4M17 7v14l-4-4m4 4 4-4',
    gear:'M10 2h4l.8 2.5 2 .9 2.4-1.1 2 3.5-1.9 2.1.1 3.6 1.9 2.2-2.1 3.6-2.4-1-2 .9L14 22h-4l-.8-2.8-2-.9-2.4 1-2.1-3.6 1.9-2.2V10L2.7 7.8l2.1-3.5 2.4 1.1 2-.9zM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
    x:'M6 6l12 12M6 18 18 6',menu:'M3 6h18M3 12h18M3 18h18',
    more:'M5 12h.5m6.5 0h.5m6.5 0h.5',plus:'M5 12h14M12 5v14',
    left:'m14.5 6-6 6 6 6',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
    diagonal:'M6 18 18 6H7m11 0v11',in:'M18 6 6 18h11M6 18V7',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    moon:'M21 14A9.5 9.5 0 1 1 10 3a8.5 8.5 0 0 0 11 11Z',
    calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
    copy:'M9 9h12v12H9zM5 15H3V3h12v2',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    download:'M12 3v12l-5-5m5 5 5-5M4 15v6h16v-6',
    bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0',
    home:'M3 10l9-8 9 8v11h-6v-7H9v7H3z',
    basket:'M2 10h20l-3 10H5zM6 10l4-7m8 7-4-7M9 14v3m6-3v3',
    dining:'M4 3v6q3 5 6 0V3M7 3v18m11 0V3q-5 4-4 10h4',
    car:'M3 17v-6l3-6h12l3 6v6zM3 11h18M5 17v2m14-2v2M6 14h2m8 0h2',
    bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
    heart:'M12 21 4 13C-2 6 7-1 12 6c5-7 14 0 8 7Z',
    bag:'M5 8h14l1 13H4zM8 10V6a4 4 0 0 1 8 0v4',
    film:'M3 4h18v16H3zM7 4v16m10 0V4M3 9h4m10 0h4M3 15h4m10 0h4',
    book:'M12 6Q7 3 2 5v14q6-2 10 1 4-3 10-1V5Q17 3 12 6v14',
    plane:'M2 9l8 1 7-7q5-2 4 3l-7 7 1 8-3 1-3-6-4 2-2-2 3-4z',
    shapes:'M3 3h7v7H3zM21 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0M3 20l4-7 4 7zM15 17h6m-3-3v6',
    case:'M2 7h20v13H2zM8 7V4h8v3M2 12q10 4 20 0m-10 1v3',
    laptop:'M5 5h14v11H5zM5 16l-3 3h20l-3-3',
    pig:'M6 7Q11 3 17 6l4-1-1 5 2 1v5h-3l-2 3v2h-3v-2H9v2H6v-3Q0 13 6 7ZM4 11q-4 0-2-3m14 3h.2M9 9q2-1 4 0',
    alert:'M12 3 2 21h20zM12 10v4m0 3v.3',up:'M12 19V5l-6 6m6-6 6 6',
    fall:'M12 5v14l6-6m-6 6-6-6',check:'M4 13l5 5L20 6'
  };
  const icon = name => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  all('[data-icon]').forEach(el=>el.replaceChildren(demoNodes(icon(el.dataset.icon))));

  const query = L.params(location.search);
  const today = query.date || L.today();
  const currentMonth = today.slice(0,7);
  let month = query.month || currentMonth;
  let store;
  try { store = L.storage(window.localStorage); } catch { store = L.storage(null); }
  const initial = query.demo ? {state:L.sample(today),warnings:[]} : store.load();
  let state=initial.state;
  if (query.theme) state.settings.theme=query.theme;
  if (query.currency) {
    const prior = state.settings.base;
    state.settings.base=query.currency;
    try { L.validate(state); } catch { state.settings.base=prior; initial.warnings.push('currency'); }
  }
  let view='overview', step=1, rows=[], current=[], budget, filtered=[], ledgerMonth=month;
  let sorting={sort:'date',order:'desc'}, timer;
  const themePreference=matchMedia('(prefers-color-scheme: dark)');
  const money = (n,whole=false) => L.format(n,state.settings.base,whole);
  const pct = n => +n.toFixed(1)+'%';
  const cat = name => state.categories.find(c=>c.name===name);
  const categoryIcon = name => '<span class="cat" style="--tone:'+cat(name).color+'">'+icon(cat(name).icon)+'</span>';
  const options = (values,selected) => values.map(v=>'<option'+(v===selected?' selected':'')+'>'+esc(v)+'</option>').join('');
  const dateText = (d,opts) => new Date(d+'T12:00:00').toLocaleDateString('en-US',opts);
  const monthText = m => dateText(m+'-01',{month:'long',year:'numeric'});
  const shortMonth = m => dateText(m+'-01',{month:'short'});
  const signed = t => (t.type==='Income'?'+':'−')+money(t.value);
  const blank = (heading,desc='') => '<div class="blank"><strong>'+heading+'</strong><p>'+desc+'</p></div>';
  function toast(text) {
    clearTimeout(timer);
    byId('toast').textContent=text;
    byId('toast').hidden=false;
    timer=setTimeout(()=>byId('toast').hidden=true,3300);
  }
  function notice(text) {
    byId('notice').textContent=text;
    byId('notice').hidden=!text;
  }
  function commit(next,message) {
    L.validate(next);
    state=next;
    if (!query.demo) notice(store.save(state)?'':'Storage unavailable. Changes are in memory only. Export a JSON backup before closing.');
    render();
    if (message) toast(message);
  }
  function theme() {
    const dark = state.settings.theme==='dark' || (state.settings.theme==='system' && themePreference.matches);
    document.documentElement.dataset.theme=dark?'dark':'light';
    byId('theme').setAttribute('aria-pressed',String(dark));
    byId('theme').replaceChildren(demoNodes(icon(dark?'sun':'moon')));
  }
  function spark(points,key) {
    const values=points.map(p=>p[key]);
    const min=Math.min(...values), range=Math.max(...values)-min;
    if (!range) return '';
    let path='';
    values.forEach((v,i)=>{
      const y=32-(v-min)/range*27;
      path+=i?' C'+(i*6-3)+' '+(32-(values[i-1]-min)/range*27)+' '+(i*6-3)+' '+y+' '+i*6+' '+y:'M0 '+y;
    });
    return `<svg class="spark" viewBox="0 0 90 42" aria-hidden="true"><defs><linearGradient id="${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="${path} L90 42H0Z" fill="url(#${key})"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  function metrics() {
    const [last,data]=L.series(rows,month,2), points=L.trend(rows,month);
    const cards=[['income','Total income','in'],['expenses','Total expenses','diagonal'],['net','Net balance','wallet'],['savings','Savings rate','pig']];
    byId('summary').replaceChildren(demoNodes(cards.map(([key,label,glyph])=>{
      const delta=L.change(data[key],last[key]);
      const status=key==='expenses'?budget.overall.status:data[key]<0?'Over':'';
      const good=(delta>0)!==(key==='expenses');
      return `<article class="panel metric ${key} ${status}">
        <h2><span>${icon(glyph)}</span>${label}${['Warning','Over'].includes(status)&&key==='expenses'?`<i title="${status} · ${allowance(budget.overall)}" aria-label="Budget ${status}">${icon('alert')}</i>`:''}</h2>
        <div class="figure">${key==='savings'?pct(data[key]):money(data[key])}</div>
        <div class="compare">${delta===null?'No prior comparison':`<b class="${!delta?'':good?'positive':'negative'}">${delta?icon(delta>0?'up':'fall'):''}${pct(Math.abs(delta))}</b> vs ${shortMonth(last.month)}`}</div>
        ${spark(points,key)}</article>`;
    }).join('')));
  }
  const shade = p => p.grouped?'#95a1b8':cat(p.name).color;
  function donut(el,full=false) {
    const parts=L.breakdown(current,full?Infinity:5);
    if (!parts.length) { el.replaceChildren(demoNodes(blank('No expense breakdown','Expenses appear here by category.'))); return; }
    const total=L.summary(current).expenses;
    const rings=L.arcs(parts,96,67).map(p=>`<path d="${p.path}" fill="${shade(p)}" stroke="var(--panel)" stroke-width="${parts.length===1?0:Math.min(2,p.share*2)}"><title>${esc(p.name)} · ${money(p.value)} · ${pct(p.share)}</title></path>`).join('');
    const key=parts.map(p=>`<li><i class="dot" style="background:${shade(p)}"></i><span title="${esc(p.name)}">${esc(p.name)}</span><b>${money(p.value)}</b><small>${Math.round(p.share)}%</small></li>`).join('');
    el.replaceChildren(demoNodes(`<div class="donut"><svg role="img" aria-label="Expense shares" viewBox="-100 -100 200 200">${rings}</svg><div><small>Total spent</small><strong>${money(total)}</strong></div></div><ul class="legend">${key}</ul>`));
  }
  function chart(el,grouped=false) {
    const w=Math.max(280,el.clientWidth), h=el.clientHeight || 210;
    const points=grouped?L.series(rows,month):L.daily(current,month,'Expense',step);
    const keys=grouped?['income','expenses']:['value'];
    const max=Math.max(...points.flatMap(p=>keys.map(k=>p[k])));
    if (!max) { el.replaceChildren(demoNodes(blank(grouped?'No transactions in six months':'No spending this month','Add a transaction to see activity.'))); return; }
    const ticks=L.chartScale(max);
    const label=n=>L.axisLabel(n,state.settings.base,ticks[1]);
    const left=Math.max(35,Math.max(...ticks.map(t=>label(t).length))*7.2+10), bottom=h-29, top=12;
    const unit=(w-left-4)/points.length;
    const bw=grouped ? Math.min(32,unit*.32) : Math.min(step===1?18:48,unit*.68);
    const y=v=>bottom-(bottom-top)*v/ticks[4];
    const grid=ticks.map(t=>`<path class="gridline" d="M${left} ${y(t)}H${w-2}"/><text x="${left-10}" y="${y(t)+4}" text-anchor="end">${label(t)}</text>`).join('');
    const bars=points.map((p,i)=>{
      const x=left+unit*(i+.5);
      const dayLabel=step===1?p.day:p.day+'–'+p.end;
      const show=grouped||step!==1||i===0||(i+1)%(w>=450?5:7)===0;
      const mark=show?`<text x="${x}" y="${h-6}" text-anchor="middle">${grouped?shortMonth(p.month):dayLabel}</text>`:'';
      return mark+keys.map((k,j)=>{
        const desc=grouped?shortMonth(p.month)+' '+k:shortMonth(month)+' '+dayLabel;
        const tip=desc+' · '+money(p[k]);
        const bx=grouped?x+(j?1:-bw-1):x-bw/2;
        const height=bottom-y(p[k]);
        const r=Math.min(4,bw/2,height/2);
        return `<g class="bar" data-tip="${tip}"><title>${tip}</title><path fill="${k==='income'?'var(--aqua)':'var(--bar)'}" d="M${bx} ${bottom}v${-height+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V${bottom}Z"/><rect x="${bx}" y="0" width="${bw}" height="${bottom}" fill="transparent"/></g>`;
      }).join('');
    }).join('');
    el.replaceChildren(demoNodes(`<svg role="img" aria-label="${grouped?'Income and expenses for six months':'Spending in '+month}" viewBox="0 0 ${w} ${h}">${grid}${bars}</svg>`));
  }
  function meter(percent,color='var(--bar)') {
    return `<div class="meter"><div style="width:${Math.min(100,percent)}%;background:${color}"></div></div>`;
  }
  function topList(limit=5) {
    return L.breakdown(current).slice(0,limit).map(p=>`<div class="rank"><span>${esc(p.name)}</span>${meter(p.share,cat(p.name).color)}<b>${money(p.value)}</b></div>`).join('') || blank('No expenses yet');
  }
  function statusTag(b) {
    return `<span class="status ${b.status}">${b.status==='Unset'?'No limit':b.status}</span>`;
  }
  function allowance(b) {
    if (!b.limit) return 'Set a limit to track spending';
    return money(Math.abs(b.remaining))+(b.remaining<0?' over budget':' remaining');
  }
  function overallCard() {
    const b=budget.overall;
    if (!b.limit) return blank('No monthly limit',money(b.spent)+' spent so far')+'<button class="outline" data-action="limits">Set a budget</button>';
    return `<div class="overall ${b.status}"><div class="spread"><span><strong>${money(b.spent)}</strong> of ${money(b.limit)}</span>${statusTag(b)}</div>
      ${meter(b.percent,'var(--signal)')}<div class="spread"><span>${allowance(b)}</span><b>${pct(b.percent)} used</b></div></div>`;
  }
  function alertList() {
    return budget.alerts.map(b=>`<div class="alert ${b.status}"><div>${icon('alert')}</div><div><b>${esc(b.name)}</b><p>${allowance(b)}</p></div><strong>${pct(b.percent)}</strong></div>`).join('')||
      blank('No alerts',budget.overall.limit||budget.lines.some(b=>b.limit)?'All set limits are below 80%.':'Set budgets to receive alerts.');
  }
  function drawBudgets() {
    byId('budgetTitle').textContent=monthText(month);
    byId('copy').disabled=!state.budgets[L.shiftMonth(month,-1)];
    byId('copy').title=byId('copy').disabled?'No budgets set last month':'Copy the previous month’s limits';
    byId('overall').replaceChildren(demoNodes(overallCard()));
    byId('alerts').replaceChildren(demoNodes(alertList()));
    byId('limits').replaceChildren(demoNodes(budget.lines.filter(b=>b.spent || b.limit).map(b=>`
      <div class="limit ${b.status}">${categoryIcon(b.name)}<div>
        <div class="spread"><b>${esc(b.name)}</b><span>${money(b.spent)}${b.limit?' / '+money(b.limit):''}</span></div>
        ${meter(b.percent,'var(--signal)')}
        <div class="spread"><small>${allowance(b)}</small><small>${b.limit?pct(b.percent):''}</small></div>
      </div>${statusTag(b)}</div>`).join('')||blank('Plan your spending','Use Edit budgets to add your first limit.')));
  }
  function showRecent() {
    byId('recent').replaceChildren(demoNodes(current.slice(0,5).map(t=>`
      <button class="recent-row" data-edit="${t.id}">${categoryIcon(t.category)}
      <span title="${esc(t.note)}">${esc(t.note||t.category)}</span>
      <small>${esc(t.category)}</small>
      <small>${dateText(t.date,{month:'short',day:'numeric'})}</small>
      <b class="${t.type}">${signed(t)}</b></button>`).join('')||blank('No transactions yet','Add income or expenses to get started.')));
    byId('glance').replaceChildren(demoNodes(overallCard()+'<div class="top-mini"><h3>Top categories</h3>'+topList(3)+'</div>'));
  }
  function ledger() {
    filtered=L.filter(rows,{...sorting,month:ledgerMonth,type:byId('filterType').value,category:byId('filterCategory').value,search:byId('search').value});
    byId('count').replaceChildren(demoNodes(`<b>${filtered.length}</b> transaction${filtered.length===1?'':'s'} <span>Filtered net <b>${money(L.summary(filtered).net)}</b></span>`));
    all('[data-sort]').forEach(btn=>{
      const key=btn.dataset.sort,active=sorting.sort===key;
      btn.replaceChildren(demoNodes(key.charAt(0).toUpperCase()+key.slice(1)+icon(active?(sorting.order==='asc'?'up':'fall'):'transfer')));
      btn.closest('th').setAttribute('aria-sort',active?(sorting.order==='asc'?'ascending':'descending'):'none');
    });
    byId('rows').replaceChildren(demoNodes(filtered.map(t=>`
      <tr><td>${dateText(t.date,{month:'short',day:'numeric',year:'numeric'})}</td>
      <td class="note">${esc(t.note||'—')}</td><td><span class="category-cell">${categoryIcon(t.category)}${esc(t.category)}</span></td>
      <td>${t.type}</td><td>${t.method}</td><td class="right"><b class="${t.type}">${signed(t)}</b>
      ${t.currency===state.settings.base?'':'<small>'+L.format(t.amount,t.currency)+' '+t.currency+'</small>'}</td>
      <td>${['edit','duplicate','delete'].map((key,i)=>`<button class="icon-btn" data-${key}="${t.id}" data-testid="${key}-transaction" aria-label="${key} transaction" title="${key}">${icon(['edit','copy','trash'][i])}</button>`).join('')}</td></tr>`).join('')||
      '<tr><td colspan="7">'+blank('No matching transactions','Try another month, reset the filters or add a transaction.')+'</td></tr>'));
  }
  function ledgerOptions() {
    const category=byId('filterCategory').value;
    byId('filterCategory').replaceChildren(demoNodes('<option value="">All categories</option>'+options(state.categories.map(c=>c.name),category)));
    const months=[...new Set([month,currentMonth,...rows.map(t=>t.date.slice(0,7))])].sort().reverse();
    byId('filterMonth').replaceChildren(demoNodes('<option value="">All months</option>'+options(months,ledgerMonth)));
    if (!ledgerMonth) byId('filterMonth').value='';
    ledger();
  }
  function render() {
    theme();
    rows=L.converted(state);
    current=L.filter(rows,{month});
    budget=L.budgetFor(state,month,rows);
    byId('badge').hidden=!budget.alerts.length;
    byId('badge').textContent=budget.alerts.length;
    byId('mode').textContent=query.demo?'Demo preview':'Local workspace';
    byId('mode').title=query.demo?'Preview changes stay in memory':'Saved in this browser';
    byId('month').replaceChildren(demoNodes(icon('calendar')+monthText(month)));
    byId('month').title=month+' · Choose month';
    byId('month').setAttribute('aria-label',month+' · Choose month');
    byId('base').replaceChildren(demoNodes(options(L.currencies,state.settings.base)));
    byId('prev').disabled=month==='1000-01';
    byId('next').disabled=month==='9999-12';
    byId('title').textContent=view.charAt(0).toUpperCase()+view.slice(1);
    for (const section of all('main > section')) section.hidden=section.id!==view;
    for (const nav of all('nav [data-view]')) nav.setAttribute('aria-current',nav.dataset.view===view?'page':'false');
    byId('welcome').hidden=state.transactions.length>0;
    byId(view==='reports'?'reportChart':'analysisRow').prepend(byId('historyPanel'));
    if (view==='overview') {
      metrics();
      chart(byId('spending'));
      donut(byId('distribution'));
      showRecent();
      byId('alertPreview').replaceChildren(demoNodes(alertList()));
    } else if (view==='transactions') ledgerOptions();
    else if (view==='budgets') drawBudgets();
    else {
      donut(byId('fullDistribution'),true);
      byId('topList').replaceChildren(demoNodes(topList(Infinity)));
    }
    fitAmounts();
    if (view==='overview' || view==='reports') chart(byId('history'),true);
  }
  function fitAmounts() {
    const numbers=all('.figure,.donut strong,.overall strong');
    numbers.forEach(el=>{el.style.fontSize='';});
    for (const el of numbers) {
      if (!el.offsetWidth) continue;
      const room=el.classList.contains('figure')?el.clientWidth:el.closest('.donut')?.clientWidth*.63 || el.closest('.overall').clientWidth*.5;
      const range=document.createRange();
      range.selectNodeContents(el);
      const width=range.getBoundingClientRect().width;
      if (width>room) el.style.fontSize=Math.max(10,Math.floor(parseFloat(getComputedStyle(el).fontSize)*room/width))+'px';
    }
  }
  function menu(open) {
    document.body.classList.toggle('menu-open',open);
    byId('shade').hidden=!open;
    byId('openMenu').setAttribute('aria-expanded',String(open));
    byId('main').inert=open;
    if (open) byId('closeMenu').focus();
  }
  function changeMonth(key) {
    if (!L.validMonth(key)) return;
    month=key;
    ledgerMonth=month;
    render();
  }
  function resetFilters() {
    ledgerMonth=month;
    byId('search').value='';
    byId('filterType').value='';
    byId('filterCategory').value='';
    sorting={sort:'date',order:'desc'};
  }

  const dialog=byId('dialog'), form=byId('form');
  let handleSubmit;
  function modal(title,body,save,submit,danger=false) {
    byId('dialogTitle').textContent=title;
    byId('fields').replaceChildren(demoNodes(body));
    byId('error').textContent='';
    byId('actions').replaceChildren(demoNodes(save?`<button type="button" data-dismiss class="outline">Cancel</button><button type="submit" data-testid="save" class="${danger?'danger':'primary'}">${save}</button>`:''));
    handleSubmit=submit;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('[autofocus]')?.focus();
  }
  const confirmChange=(title,text,save,submit,danger=true)=>modal(title,'<p>'+text+'</p>',save,submit,danger);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    byId('error').textContent='';
    if (!handleSubmit) return;
    try {
      if (handleSubmit(Object.fromEntries(new FormData(form)))!==false) dialog.close();
    } catch (error) {
      byId('error').textContent=error.message;
      byId('error').scrollIntoView({block:'nearest'});
    }
  });
  const field = (label,name,input)=>`<label class="field">${label}${input}<small class="error" data-issue="${name}"></small></label>`;
  const select = (name,values,v)=>`<select name="${name}" data-testid="transaction-${name}">${options(values,v)}</select>`;
  function editRow(id) {
    const old=state.transactions.find(t=>t.id===id);
    const t=old||{date:month===currentMonth?today:month+'-01',type:'Expense',currency:state.settings.base,
      category:view==='transactions'&&byId('filterCategory').value||'Groceries',note:'',method:'Card'};
    const body=`<div class="form-grid">
      ${field('Type','type',select('type',['Expense','Income'],t.type))}
      ${field('Date','date','<input type="date" data-testid="transaction-date" name="date" value="'+t.date+'"><i class="calendar-hint">'+icon('calendar')+'</i>')}
      ${field('Amount','amount',`<input autofocus name="amount" data-testid="transaction-amount" inputmode="decimal" value="${old?L.amountText(t.amount,t.currency):''}" placeholder="0">`)}
      ${field('Currency','currency',select('currency',L.currencies,t.currency))}
      ${field('Category','category',select('category',state.categories.map(c=>c.name),t.category))}
      ${field('Payment method','method',select('method',L.methods,t.method))}
      </div>
      ${field('Note (optional)','note','<textarea rows="2" name="note" data-testid="transaction-note" maxlength="300">'+esc(t.note)+'</textarea>')}`;
    modal(old?'Edit transaction':'Add transaction',body,old?'Save changes':'Add transaction',input=>{
      const {value,issues}=L.readTransaction(input,state.categories);
      all('[data-issue]').forEach(el=>{
        el.textContent=issues[el.dataset.issue]||'';
        form.elements[el.dataset.issue].setAttribute('aria-invalid',String(!!el.textContent));
      });
      if (Object.keys(issues).length) {
        form.elements[Object.keys(issues)[0]].focus();
        return false;
      }
      const transactions=L.saveTransaction(state.transactions,{...value,id},state.categories);
      const next={...state,transactions};
      L.validate(next);
      month=value.date.slice(0,7);
      if (ledgerMonth) ledgerMonth=month;
      commit(next,old?'Transaction updated':'Transaction added');
    });
    form.elements.type.onchange=event=>{
      if (!old) form.elements.category.value=event.target.value==='Income'?'Salary':'Groceries';
    };
  }
  function editLimits() {
    const parts=[budget.overall,...budget.lines];
    const fields=parts.map((b,i)=>`<label class="budget-input">${i?categoryIcon(b.name):icon('wallet')}<span>${esc(b.name)}</span><input name="b${i}" inputmode="decimal" data-testid="limit-${i}" placeholder="No limit" value="${b.limit?L.amountText(b.limit,state.settings.base):''}"></label>`).join('');
    modal('Edit budgets',`<p>${monthText(month)} · ${state.settings.base}. Leave a field empty to remove its limit.</p>`+fields,'Save budgets',input=>{
      const b={overall:0,currency:state.settings.base,limits:{}};
      parts.forEach((p,i)=>{
        const raw=input['b'+i].trim();
        if (!raw) return;
        let minor;
        try { minor=L.parseAmount(raw,b.currency); }
        catch (e) { form.elements['b'+i].focus(); throw new Error(p.name+' — '+e.message); }
        if (i===0) b.overall=minor; else b.limits[p.name]=minor;
      });
      const budgets={...state.budgets,[month]:b};
      if (!b.overall && !Object.keys(b.limits).length) delete budgets[month];
      commit({...state,budgets},'Budgets updated');
    });
  }
  function showCategories() {
    const chips=state.categories.map(c=>`<span>${categoryIcon(c.name)}${esc(c.name)}</span>`).join('');
    modal('Categories',`<div class="chips">${chips}</div><h3>New category</h3>
      <div class="category-input"><label>Name<input name="name" data-testid="category-name" maxlength="32" autofocus></label>
      <label>Colour<input name="color" type="color" value="#579da1"></label></div>`,'Add category',input=>{
      commit({...state,categories:L.addCategory(state.categories,input.name,input.color)},'Category added');
    });
  }
  function showRates(reset=false) {
    const rates=reset?L.demoRates:state.rates;
    const body=L.currencies.slice(1).map(c=>`<label class="budget-input"><span>1 USD =</span><input name="${c}" inputmode="decimal" value="${rates[c]}" data-testid="rate-${c}">${c}</label>`).join('');
    modal('Exchange rates','<p>Editable demo rates, not live data. Changes apply to all months. Use up to six decimal places.</p>'+body+
      '<button type="button" class="link" data-action="resetRates" data-testid="reset-rates">Reset to demo rates</button>','Save rates',input=>{
      const next={USD:1};
      for (const [k,v] of Object.entries(input)) next[k]=/^\d+(\.\d{1,6})?$/.test(v.trim())?Number(v):0;
      if (!L.validRates(next)) throw new Error('Enter positive rates up to 1,000,000 with at most six decimal places.');
      commit({...state,rates:next},'Exchange rates updated');
    });
  }
  function showSettings() {
    modal('Settings',`<h3>Appearance</h3><div class="segments themes">${L.themes.map(t=>`<button type="button" aria-pressed="${state.settings.theme===t}" data-theme-choice="${t}">${t}</button>`).join('')}</div>
    <h3>Workspace data</h3>
    <p>${query.demo?'Demo preview is in memory. Your saved workspace is untouched.':'Saved locally in this browser. Keep a JSON backup before clearing browser data.'}</p>
    <div class="file-row"><button type="button" class="outline" data-action="demo" data-testid="load-demo">Load demo data</button><button type="button" class="outline negative" data-action="clear" data-testid="clear-data">Clear all data</button></div>`);
  }
  function showData() {
    modal('Import & export',`<h3>Transactions CSV</h3><p>Export all months or append rows from a CSV file. Unknown categories go to Other.</p>
      <div class="file-row"><button class="outline" type="button" data-action="csvIn" data-testid="import-csv">Import CSV</button>
      <button class="ink-btn" type="button" data-action="csvAll">${icon('download')}Export CSV</button></div>
      <h3>Full JSON backup</h3><p>Back up transactions, categories, budgets, rates and settings. Restoring replaces the entire workspace.</p>
      <div class="file-row"><button class="outline" type="button" data-action="jsonIn" data-testid="import-json">Import JSON</button>
      <button class="ink-btn" type="button" data-action="json" data-testid="export-json">${icon('download')}Export JSON</button></div>
      <h3>Start fresh</h3><div class="file-row"><button type="button" class="outline" data-action="demo">Load demo data</button><button type="button" class="outline negative" data-action="clear">Clear all data</button></div>`);
  }
  function download(ext,data) {
    const url=URL.createObjectURL(new Blob([data],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));
    const a=document.createElement('a');
    a.href=url; a.download='cairn-'+today+'.'+ext;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function choose(ext) {
    const input=byId('file');
    input.accept='.'+ext;
    input.value='';
    input.click();
  }
  function replace(next,message) {
    L.validate(next);
    month=currentMonth;
    resetFilters();
    view='overview';
    commit(next,message);
  }
  byId('file').onchange=async event=>{
    const file=event.target.files[0];
    if (!file) return;
    try {
      const content=await file.text();
      if (event.target.accept==='.json') {
        const next=L.importJSON(content);
        confirmChange('Restore backup?',`Replace all workspace data and settings with ${next.transactions.length} transactions and their saved configuration? This cannot be undone.`,'Restore backup',()=>replace(next,'Backup restored'));
      } else {
        const last=state.transactions.reduce((max,t)=>Math.max(max,t.id),0);
        const {rows:added,skipped,mapped}=L.importCSV(content,state.categories,last);
        const details=skipped.map(s=>'<li>Row '+s.row+' — '+esc(s.reason)+'</li>').join('');
        modal('CSV import',`<p>${added.length} ready to append · ${skipped.length} skipped · ${mapped} mapped to Other</p><ul class="issues">${details}</ul>`,
          added.length?'Import rows':null,()=>commit({...state,transactions:[...added,...state.transactions]},added.length+' transactions imported'));
      }
    } catch (e) { modal('Unable to import','<p>'+esc(e.message)+'</p>'); }
  };
  function picker(year=Number(month.slice(0,4))) {
    const cells=Array.from({length:12},(_,i)=>{
      const key=year+'-'+String(i+1).padStart(2,'0');
      return `<button type="button" data-month="${key}" aria-pressed="${key===month}">${shortMonth(key)}</button>`;
    }).join('');
    modal('Choose month',`<div class="spread year"><button type="button" class="icon-btn" aria-label="Previous year" data-year="${year-1}" ${year<=1000?'disabled':''}>${icon('left')}</button>
      <b>${year}</b><button type="button" class="icon-btn" aria-label="Next year" data-year="${year+1}" ${year>=9999?'disabled':''}>${icon('right')}</button></div>
      <div class="months">${cells}</div><div class="spread"><span>Selected · ${month}</span><button type="button" class="link" data-testid="current-month" data-month="${currentMonth}">This month</button></div>`);
  }
  const commands={
    settings:showSettings,categories:showCategories,rates:()=>showRates(),data:showData,
    limits:editLimits,resetRates:()=>showRates(true),csvIn:()=>choose('csv'),jsonIn:()=>choose('json'),
    csv:()=>download('csv',L.exportCSV(filtered)),csvAll:()=>download('csv',L.exportCSV(state.transactions)),
    json:()=>download('json',L.exportJSON(state)),
    demo:()=>confirmChange('Load demo data?','This replaces workspace data with four months of fictional transactions, budgets and demo rates.','Load demo data',()=>{
      const sample=L.sample(today);
      sample.settings=state.settings;
      replace(sample,'Demo data loaded');
    }),
    clear:()=>confirmChange('Clear all data?','All transactions, budgets, custom categories, rates and preferences in this workspace will be reset. This cannot be undone.','Clear all data',()=>replace(L.empty(),'Workspace cleared'))
  };
  document.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button) return;
    const d=button.dataset;
    if (document.body.classList.contains('menu-open') && button.closest('aside')) menu(false);
    try {
      if ('dismiss' in d) dialog.close();
      else if (d.view) {
        view=d.view;
        render();
        window.scrollTo(0,0);
        byId('main').focus({preventScroll:true});
      } else if (d.open || d.action) commands[d.open||d.action]();
      else if (d.edit) editRow(Number(d.edit));
      else if (d.duplicate) commit({...state,transactions:L.duplicate(state.transactions,Number(d.duplicate),state.categories)},'Transaction duplicated');
      else if (d.delete) confirmChange('Delete transaction?', 'Remove '+esc(signed(rows.find(t=>t.id===Number(d.delete))))+' from the ledger? This cannot be undone.','Delete',
        ()=>commit({...state,transactions:L.removeTransaction(state.transactions,Number(d.delete))},'Transaction deleted'));
      else if (d.sort) {
        sorting={sort:d.sort,order:sorting.sort===d.sort&&sorting.order==='desc'?'asc':'desc'};
        ledger();
      } else if (d.step) {
        step=Number(d.step);
        all('[data-step]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===button)));
        chart(byId('spending'));
      } else if (d.month) { changeMonth(d.month); dialog.close(); }
      else if (d.year) picker(Number(d.year));
      else if (d.themeChoice) {
        commit({...state,settings:{...state.settings,theme:d.themeChoice}});
        all('[data-theme-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===button)));
      }
    } catch (error) { toast(error.message); }
  });
  byId('theme').onclick=()=>commit({...state,settings:{...state.settings,theme:document.documentElement.dataset.theme==='dark'?'light':'dark'}});
  byId('base').onchange=event=>{
    try { commit({...state,settings:{...state.settings,base:event.target.value}},'Display currency updated'); }
    catch (error) { event.target.value=state.settings.base; toast(error.message); }
  };
  byId('copy').onclick=()=>confirmChange('Copy last month’s budgets?','Replace the limits for '+monthText(month)+' with the previous month’s limits?','Copy budgets',
    ()=>commit({...state,budgets:L.copyPrevious(state.budgets,month)},'Budgets copied'),false);
  byId('editBudgets').onclick=editLimits;
  byId('add').onclick=()=>editRow(null);
  byId('month').onclick=()=>picker();
  byId('prev').onclick=()=>changeMonth(L.shiftMonth(month,-1));
  byId('next').onclick=()=>changeMonth(L.shiftMonth(month,1));
  byId('openMenu').onclick=()=>menu(true);
  byId('shade').onclick=()=>menu(false);
  byId('search').oninput=ledger;
  byId('filterCategory').onchange=ledger;
  byId('filterType').onchange=ledger;
  byId('filterMonth').onchange=event=>{
    if (event.target.value) changeMonth(event.target.value);
    else { ledgerMonth=''; ledger(); }
  };
  byId('resetFilters').onclick=()=>{resetFilters();ledgerOptions();};
  themePreference.addEventListener('change',theme);
  document.addEventListener('keydown',event=>{
    if (dialog.open) return;
    if (event.key==='Escape' && document.body.classList.contains('menu-open')) { menu(false); byId('openMenu').focus(); }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key==='n' && !event.target.matches('input,select,textarea') && !byId('main').inert) editRow(null);
  });
  document.addEventListener('pointermove',event=>{
    const bar=event.target.closest('.bar');
    const tip=byId('tip');
    tip.hidden=!bar;
    if (!bar) return;
    tip.textContent=bar.dataset.tip;
    tip.style.left=Math.min(innerWidth-tip.offsetWidth-6,event.clientX+12)+'px';
    tip.style.top=Math.max(6,event.clientY-44)+'px';
  });
  window.addEventListener('scroll',()=>byId('tip').hidden=true);
  window.addEventListener('resize',()=>{
    if (innerWidth>940 && document.body.classList.contains('menu-open')) menu(false);
    if (view==='overview') chart(byId('spending'));
    fitAmounts();
    if (view==='overview' || view==='reports') chart(byId('history'),true);
  });
  if (initial.warnings.length) notice('Some local data was unavailable. Safe defaults are active for '+initial.warnings.join(', ')+'.');
  render();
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
