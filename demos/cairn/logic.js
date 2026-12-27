(function (root, create) {
  const api = create();
  if (typeof module !== 'undefined') module.exports = api;
  if (root) root.CairnLogic = api;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';

  const demoRates = Object.freeze({ USD: 1, EUR: 0.92, GBP: 0.79, JPY: 149, CNY: 7.25, KRW: 1380 });
  const currencies = Object.keys(demoRates);
  const methods = ['Cash', 'Card', 'Bank'];
  const themes = ['system', 'light', 'dark'];
  const categories = [
    ['Housing', '#fa8063', 'home'], ['Groceries', '#9881df', 'basket'],
    ['Dining', '#efb44e', 'dining'], ['Transport', '#52b4a1', 'car'],
    ['Utilities', '#6999da', 'bolt'], ['Health', '#df789d', 'heart'],
    ['Shopping', '#e89d58', 'bag'], ['Entertainment', '#9672ba', 'film'],
    ['Education', '#68a8c0', 'book'], ['Travel', '#68afa3', 'plane'],
    ['Other', '#93929f', 'shapes'], ['Salary', '#45ad87', 'case'],
    ['Freelance', '#599bc5', 'laptop']
  ].map(([name, color, icon]) => ({name, color, icon}));
  const empty = () => ({transactions: [], categories: categories.map(c => ({...c})), budgets: {},
    rates: {...demoRates}, settings: {base: 'USD', theme: 'system'}});
  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const fail = message => { throw new Error(message); };
  const validMinor = n => Number.isSafeInteger(n) && n > 0;
  const pad = n => String(n).padStart(2, '0');
  const decimals = c => {
    if (!currencies.includes(c)) fail('Choose a supported currency.');
    return c === 'JPY' || c === 'KRW' ? 0 : 2;
  };
  const safe = n => {
    const result = Number(n);
    if (!Number.isSafeInteger(result)) fail('This amount is too large for accurate totals.');
    return result;
  };
  function parseAmount(value, currency) {
    const places = decimals(currency);
    const str = String(value).trim();
    const match = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/.exec(str);
    if (!match) fail('Enter a positive amount, for example 125 or 1,250.');
    if ((match[2] || '').length > places) fail(places ? 'Use up to two decimal places.' : currency + ' requires a whole amount.');
    const minor = safe(match[1].replaceAll(',', '') + (match[2] || '').padEnd(places, '0'));
    if (!minor) fail('Amount must be greater than zero.');
    return minor;
  }
  function amountText(n, currency) {
    const places = decimals(currency);
    const s = String(Math.abs(safe(n))).padStart(places + 1, '0');
    return (n < 0 ? '-' : '') + (places ? s.slice(0, -2) + '.' + s.slice(-2) : s);
  }
  const formats = new Map();
  function format(n, c, whole = false) {
    const key = c + whole;
    if (!formats.has(key)) {
      const digits = whole ? 0 : decimals(c);
      formats.set(key, new Intl.NumberFormat('en-US', {style:'currency', currency:c,
        minimumFractionDigits:digits, maximumFractionDigits:digits}));
    }
    return formats.get(key).format(amountText(n, c));
  }
  const sum = amounts => amounts.reduce((a,b) => safe(a + safe(b)), 0);
  function validRates(r) {
    return record(r) && r.USD === 1 && Object.keys(r).length === currencies.length && currencies.every(c =>
      typeof r[c] === 'number' && r[c] > 0 && r[c] <= 1000000 && /^\d+(\.\d{1,6})?$/.test(String(r[c])));
  }
  function scaled(rate) {
    const [a,b=''] = String(rate).split('.');
    return BigInt(a + b.padEnd(6, '0'));
  }
  function convert(n, from, to, rates = demoRates) {
    const a = decimals(from), b = decimals(to);
    if (from === to) return safe(n);
    const dividend = BigInt(Math.abs(safe(n))) * scaled(rates[to]) * 10n ** BigInt(b);
    const divisor = scaled(rates[from]) * 10n ** BigInt(a);
    const rounded = safe((dividend + divisor / 2n) / divisor);
    return n < 0 ? -rounded : rounded;
  }

  const validMonth = m => typeof m === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(m);
  function daysInMonth(m) {
    if (!validMonth(m)) fail('Choose a month in YYYY-MM format.');
    const [year, month] = m.split('-').map(Number);
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }
  function validDate(d) {
    return typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && validMonth(d.slice(0,7)) &&
      +d.slice(-2) >= 1 && +d.slice(-2) <= daysInMonth(d.slice(0,7));
  }
  function shiftMonth(m, delta) {
    if (!validMonth(m)) fail('Invalid month.');
    const [year, month] = m.split('-').map(Number);
    const d = new Date(Date.UTC(year,month - 1 + delta,1));
    return String(d.getUTCFullYear()).padStart(4,'0') + '-' + pad(d.getUTCMonth() + 1);
  }
  const today = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
  function params(search) {
    const p = new URLSearchParams(search);
    const pick = (k,ok) => ok(p.get(k)) ? p.get(k) : null;
    return { demo:p.get('demo') === '1', date:pick('date',validDate), month:pick('month',validMonth),
      theme:pick('theme',v => themes.includes(v)), currency:pick('currency',v => currencies.includes(v)) };
  }
  const validName = s => typeof s === 'string' && s.trim() === s && s.length > 0 && s.length <= 32 &&
    !/[\x00-\x1f]/.test(s) && !Object.hasOwn(Object.prototype, s);
  function addCategory(cats, name, color) {
    name = name.trim();
    if (!validName(name)) fail('Choose a category name of 1–32 characters.');
    if (cats.some(c => c.name.toLowerCase() === name.toLowerCase())) fail('This category already exists.');
    if (!/^#[0-9a-f]{6}$/i.test(color)) fail('Choose a valid colour.');
    return [...cats,{name,color,icon:'tag'}];
  }
  function errors(t, cats) {
    const e = {};
    if (!validDate(t.date)) e.date = 'Choose a valid date.';
    if (!['Expense','Income'].includes(t.type)) e.type = 'Choose Expense or Income.';
    if (!validMinor(t.amount)) e.amount = 'Enter an amount greater than zero.';
    if (!currencies.includes(t.currency)) e.currency = 'Choose a supported currency.';
    if (!cats.some(c => c.name === t.category)) e.category = 'Choose an existing category.';
    if (typeof t.note !== 'string' || t.note.length > 300) e.note = 'Use up to 300 characters.';
    if (!methods.includes(t.method)) e.method = 'Choose Cash, Card or Bank.';
    return e;
  }
  function readTransaction(input, cats) {
    let amount, message;
    try { amount = parseAmount(input.amount,input.currency); }
    catch (err) { message = err.message; }
    const value = {...input,amount};
    const issues = errors(value,cats);
    if (message) issues.amount = message;
    return {value,issues};
  }
  function saveTransaction(rows, t, cats) {
    const issue = Object.values(errors(t,cats))[0];
    if (issue) fail(issue);
    if (!t.id) return [{...t,id:rows.reduce((n,r)=>Math.max(n,r.id),0)+1}, ...rows];
    if (!rows.some(r => r.id === t.id)) fail('Transaction no longer exists.');
    return rows.map(r => r.id === t.id ? {...t} : r);
  }
  const removeTransaction = (rows,id) => rows.filter(r => r.id !== id);
  const duplicate = (rows,id,cats) => saveTransaction(rows,{...rows.find(r=>r.id===id),id:null},cats);
  const converted = (state, base = state.settings.base) => state.transactions.map(t =>
    ({...t, value:convert(t.amount,t.currency,base,state.rates)}));
  function filter(rows,{month,type,category,search='',sort='date',order='desc'} = {}) {
    const q = search.trim().toLowerCase();
    const items = rows.filter(t => (!month || t.date.startsWith(month)) && (!type || type === t.type) &&
      (!category || category === t.category) && [t.note,t.method,t.category,t.type,t.currency].join(' ').toLowerCase().includes(q));
    items.sort((a,b) => {
      const cmp = sort === 'amount' ? a.value-b.value : a[sort].localeCompare(b[sort]);
      return (order === 'asc' ? cmp : -cmp) || b.id-a.id;
    });
    return items;
  }
  function summary(rows) {
    const total = type => sum(rows.filter(t => t.type === type).map(t=>t.value));
    const income = total('Income'), expenses = total('Expense'), net = income - expenses;
    return {income,expenses,net,savings: income ? net / income * 100 : 0};
  }
  function breakdown(rows, limit = Infinity) {
    const data = new Map();
    for (const t of rows) if (t.type === 'Expense' && t.value) data.set(t.category,sum([data.get(t.category)||0,t.value]));
    const parts = Array.from(data,([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
    if (parts.length > limit) {
      const rest = parts.splice(limit-1);
      parts.push({name:'Others',value:sum(rest.map(p=>p.value)), grouped:true});
    }
    const total = sum(parts.map(p => p.value));
    return parts.map(p=>({...p,share:p.value/total*100}));
  }
  function series(rows,month,count=6) {
    return Array.from({length:count},(_,i)=>{
      const key = shiftMonth(month,i+1-count);
      return {month:key,...summary(rows.filter(t=>t.date.startsWith(key)))};
    });
  }
  function daily(rows,month,type='Expense',step=1) {
    const days = daysInMonth(month);
    const amounts = Array.from({length:Math.ceil(days/step)},(_,i)=>({day:i*step+1,end:Math.min(days,(i+1)*step),value:0}));
    for (const t of rows) if (t.type === type && t.date.startsWith(month)) {
      const bucket = amounts[Math.floor((Number(t.date.slice(-2))-1)/step)];
      bucket.value = sum([bucket.value,t.value]);
    }
    return amounts;
  }
  function trend(rows,month) {
    const end = month + '-' + pad(daysInMonth(month));
    const at = delta => new Date(Date.parse(end) + delta*86400000).toISOString().slice(0,10);
    return Array.from({length:16},(_,i)=>{
      const last=at(6*i-90);
      if (!validMonth(last.slice(0,7))) return summary([]);
      const before=shiftMonth(last.slice(0,7),-1);
      const first=before+'-'+pad(Math.min(+last.slice(-2),validMonth(before)?daysInMonth(before):31));
      return summary(rows.filter(t=>t.date>first && t.date<=last));
    });
  }
  function change(current, prior) {
    return prior ? (current-prior) / Math.abs(prior)*100 : null;
  }
  function axisLabel(n, c, step) {
    const scale = 10 ** decimals(c);
    if (n >= 1000*scale) {
      const factor = n>=1000000*scale ? 1000000 : 1000;
      const symbol = format(0,c,true).replace('0','').trim();
      return symbol + +(n/(scale*factor)).toFixed(2) + (factor===1000?'k':'m');
    }
    return format(n,c,n===0 || step%scale===0);
  }
  function chartScale(max) {
    const unit = 10 ** Math.floor(Math.log10(Math.max(1,max/4)));
    const step = [1,1.5,2,2.5,3,4,5,6,8,10].map(n=>Math.ceil(n*unit)).find(n=>n*4>=max);
    return Array.from({length:5},(_,i)=>i*step);
  }
  function arcs(parts, outer=90, inner=61) {
    const pieces = parts.filter(p=>p.value>0);
    const total = sum(pieces.map(p=>p.value));
    let position = 0;
    const turn = Math.PI * 2;
    const point = (r,a) => r * Math.sin(a) + ' ' + (-r * Math.cos(a));
    const sweep = (r,from,to,dir) => 'A '+r+' '+r+' 0 '+(Math.abs(to-from)>Math.PI ? 1 : 0)+' '+dir+' '+point(r,to);
    return pieces.map((p,i)=>{
      const start = position;
      const end = i === pieces.length-1 ? turn : start + p.value/total*turn;
      position = end;
      const full = pieces.length === 1;
      const curve = (r,a,b,d) => full ? sweep(r,a,Math.PI,d)+' '+sweep(r,Math.PI,b,d) : sweep(r,a,b,d);
      const path = 'M '+point(outer,start)+' '+curve(outer,start,end,1)+' L '+point(inner,end)+' '+curve(inner,end,start,0)+' Z';
      return {...p,start,end,path};
    });
  }
  function budgetStatus(spent,limit=0) {
    const ratio = limit ? spent/limit : 0;
    const status = !limit ? 'Unset' : spent>=limit ? 'Over' : BigInt(spent)*5n >= BigInt(limit)*4n ? 'Warning' : 'OK';
    return {spent,limit,remaining:limit-spent,percent:ratio*100,status};
  }
  function budgetFor(state,month,rows=converted(state)) {
    const b = state.budgets[month];
    const inBase = n=> n ? Math.max(1,convert(n,b.currency,state.settings.base,state.rates)) : 0;
    const current = rows.filter(t=>t.date.startsWith(month));
    const spent = new Map(breakdown(current).map(p=>[p.name,p.value]));
    const overall = {name:'Overall',...budgetStatus(summary(current).expenses,inBase(b?.overall))};
    const lines = state.categories.map(({name})=>({name,...budgetStatus(spent.get(name)||0,inBase(b?.limits[name]))}));
    const alerts = [overall,...lines].filter(item=>['Over','Warning'].includes(item.status)).sort((a,b)=>b.percent-a.percent);
    return {overall,lines,alerts};
  }
  function copyPrevious(budgets,month) {
    const last = budgets[shiftMonth(month,-1)];
    if (!last) fail('No budgets were set last month.');
    return {...budgets,[month]:{...last,limits:{...last.limits}}};
  }

  const headers = ['date','type','category','amount','currency','note','method'];
  function exportCSV(rows) {
    const cell = value => {
      const s = String(value).replace(/^(?=\s*[=+@-])/,"'");
      return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"','""') + '"' : s;
    };
    return '\ufeff' + headers.join(',') + '\r\n' + rows.map(t=>
      headers.map(k=>cell(k==='amount'?amountText(t.amount,t.currency):t[k])).join(',')+'\r\n').join('');
  }
  function parseCSV(source) {
    const s = source.replace(/^\ufeff/,'');
    const rows = [];
    let row = [], field = '', quoted = false, closed = false;
    for (let i=0;i<=s.length;i++) {
      const ch = s[i];
      if (quoted) {
        if (ch === undefined) fail('Unclosed quotation in CSV record '+(rows.length+1)+'.');
        if (ch === '"' && s[i+1] === '"') { field += '"'; i++; }
        else if (ch === '"') { quoted = false; closed = true; }
        else field += ch;
      } else if (ch === ',' || ch === '\r' || ch === '\n' || ch === undefined) {
        row.push(field); field=''; closed=false;
        if (ch !== ',') {
          if (row.length > 1 || row[0] || ch !== undefined) rows.push(row);
          row=[];
          if (ch === '\r' && s[i+1] === '\n') i++;
        }
      } else if (ch === '"' && !field && !closed) quoted = true;
      else if (closed || ch === '"') fail('Unexpected quotation in CSV record '+(rows.length+1)+'.');
      else field += ch;
    }
    return rows;
  }
  function importCSV(source, cats, lastId=0) {
    const [head=[],...records] = parseCSV(source);
    const keys = head.map(v=>v.trim().toLowerCase());
    if (keys.length !== headers.length || !headers.every(h=>keys.includes(h))) fail('Required CSV columns are '+headers.join(', ')+'.');
    const rows=[], skipped=[];
    let mapped=0;
    records.forEach((values,i)=>{
      if (values.length === 1 && !values[0].trim()) return;
      if (values.length !== headers.length) { skipped.push({row:i+2,reason:'Expected seven fields.'}); return; }
      const t = Object.fromEntries(keys.map((k,j)=>[k,k==='note'?values[j]:values[j].trim()]));
      const found = cats.find(c=>c.name.toLowerCase()===t.category.toLowerCase());
      t.category = found ? found.name : 'Other';
      t.currency = t.currency.toUpperCase();
      for (const k of ['type','method']) t[k] = t[k].slice(0,1).toUpperCase()+t[k].slice(1).toLowerCase();
      const {value,issues} = readTransaction(t,cats);
      if (Object.keys(issues).length) skipped.push({row:i+2,reason:Object.values(issues).join(' ')});
      else { rows.push({...value,id:++lastId}); if (!found) mapped++; }
    });
    return {rows,skipped,mapped};
  }

  const valid = {
    categories(v) {
      return Array.isArray(v) && v.every(c=>record(c) && validName(c.name) && typeof c.color === 'string' &&
        /^#[0-9a-f]{6}$/i.test(c.color) && [...categories.map(k=>k.icon),'tag'].includes(c.icon)) &&
        new Set(v.map(c=>c.name.toLowerCase())).size===v.length && categories.every(c=>v.some(k=>k.name===c.name));
    },
    transactions(v,cats) {
      return Array.isArray(v) && v.every(t=>record(t) && validMinor(t.id) && t.id<Number.MAX_SAFE_INTEGER &&
        !Object.keys(errors(t,cats)).length) && new Set(v.map(t=>t.id)).size===v.length;
    },
    rates:validRates,
    settings:v=>record(v) && themes.includes(v.theme) && currencies.includes(v.base),
    budgets(v,cats) {
      return record(v) && Object.entries(v).every(([m,b])=> validMonth(m) && record(b) &&
        currencies.includes(b.currency) && (b.overall===0 || validMinor(b.overall)) && record(b.limits) &&
        Object.entries(b.limits).every(([k,n])=>cats.some(c=>c.name===k) && validMinor(n)));
    }
  };
  function checkTotals(state) {
    const base = state.settings.base;
    sum(converted(state).map(t=>t.value));
    for (const b of Object.values(state.budgets)) {
      for (const n of [b.overall,...Object.values(b.limits)]) convert(n,b.currency,base,state.rates);
    }
  }
  function validate(state) {
    if (!record(state)) fail('Choose a Cairn backup.');
    for (const [key,check] of Object.entries(valid)) if (!check(state[key],state.categories))
      fail('The backup contains missing or invalid '+key+'.');
    checkTotals(state);
    return state;
  }
  function exportJSON(state) {
    validate(state);
    return JSON.stringify({version:1,...Object.fromEntries(Object.keys(valid).map(key=>[key,state[key]]))},null,2);
  }
  function importJSON(source) {
    let parsed;
    try { parsed = JSON.parse(source.replace(/^\ufeff/,'')); }
    catch { fail('This file is not readable JSON. Choose a Cairn backup.'); }
    if (parsed?.version!==1) fail('Unsupported backup. Choose a version 1 Cairn file.');
    const {version,...state} = parsed;
    validate(state);
    return Object.fromEntries(Object.keys(valid).map(key=>[key,state[key]]));
  }
  const storageKey = key=>'cairn.v1.'+key;
  function storage(driver) {
    return {
      load() {
        const state = empty(), warnings=[];
        for (const [key,check] of Object.entries(valid)) {
          try {
            const raw = driver.getItem(storageKey(key));
            if (raw===null) continue;
            const v = JSON.parse(raw);
            if (!check(v,state.categories)) fail('Invalid data');
            state[key]=v;
          } catch { warnings.push(key); }
        }
        try { checkTotals(state); } catch { warnings.push('totals'); return {state:empty(), warnings}; }
        return {state,warnings};
      },
      save(state) {
        validate(state);
        const before = new Map();
        try {
          for (const key of Object.keys(valid)) {
            const name=storageKey(key), raw=driver.getItem(name), next=JSON.stringify(state[key]);
            if (next === raw) continue;
            before.set(name,raw);
            driver.setItem(name,next);
          }
          return true;
        } catch {
          for (const [name,raw] of before) {
            try { if (raw===null) driver.removeItem(name); else driver.setItem(name,raw); } catch {}
          }
          return false;
        }
      }
    };
  }

  // A fictional monthly ledger. Repeated costs vary slightly from month to month.
  function sample(todayDate) {
    const state=empty();
    const plan = [
      [1,'Housing','Studio rent',320,'Bank'],
      [2,'Groceries','Juniper Market',124.36],
      [3,'Dining','Olive Kitchen',68.80],
      [4,'Transport','City rail pass',185,'Card','EUR'],
      [5,'Utilities','Electricity bill',104.20,'Bank'],
      [6,'Groceries','Harvest Pantry',155.60],
      [7,'Housing','Shared workspace',260,'Bank'],
      [8,'Entertainment','Cinema tickets',36,'Cash'],
      [9,'Transport','Northline Rail',114.50],
      [10,'Shopping','Canvas & Co.',201.29],
      [11,'Dining','Birch Café',48.20,'Cash'],
      [12,'Groceries','Greenfield Foods',92.64,'Card','GBP'],
      [13,'Housing','Studio maintenance',225,'Bank'],
      [14,'Utilities','Water service',69.27,'Bank'],
      [15,'Dining','Team lunch',164.40],
      [16,'Health','Dental visit',133],
      [17,'Entertainment','Music subscription',14.99],
      [18,'Shopping','Paper & Pine',65.20],
      [19,'Education','Design workshop',175,'Card','EUR'],
      [20,'Groceries','Sunrise Organics',116.75],
      [21,'Transport','Cab ride',46,'Cash'],
      [22,'Dining','The Orchard',89.25],
      [23,'Housing','Storage rental',185,'Bank'],
      [24,'Utilities','Internet service',64.90,'Bank'],
      [25,'Health','Yoga studio',102],
      [26,'Groceries','Grove Market',147.55],
      [27,'Dining','Cedar House',59.40],
      [28,'Transport','Westway Transit',78.60],
      [29,'Dining','Maple & Co.',122.50],
      [30,'Groceries','Willow Market',86.40],
      [31,'Shopping','Oak Supply',48.80]
    ];
    let id=0;
    for (let i=3;i>=0;i--) {
      const m=shiftMonth(todayDate.slice(0,7),-i);
      if (!validMonth(m)) continue;
      const days=daysInMonth(m);
      const add=(day,category,note,amount,method='Card',currency='USD',type='Expense')=>{
        const minor=parseAmount(String(amount),currency);
        const adjusted=i && type==='Expense'?safe((BigInt(minor)*BigInt((i===1?103:78)+(day*13+i*17)%39)+50n)/100n):minor;
        state.transactions.unshift({id:++id,date:m+'-'+pad(Math.min(day,days)),type,
          category,note,amount:adjusted,currency,method});
      };
      for (const entry of plan) {
        if (entry[0]>days || (i && (entry[0]+i)%5===0)) continue;
        add(...entry);
      }
      add(1,'Salary','Northwind Studio', [4850,4050,4290,3670][i],'Bank','USD','Income');
      add(14,'Freelance','Linden Design',[900,1050,750,700][i],'Bank','EUR','Income');
      add(28,'Freelance','Fieldwork Studio',[650,320,650,520][i],'Bank','USD','Income');
      state.budgets[m]={currency:'USD',overall:[460000,300000,390000,440000][i],limits:{
        Housing:125000,Groceries:80000,Dining:days===28?40000:50000,Transport:60000,Utilities:35000,
        Shopping:42000,Entertainment:18000,Health:35000,Education:30000}};
    }
    return state;
  }
  return {demoRates,currencies,methods,themes,categories,empty,decimals,parseAmount,amountText,format,sum,
    validRates,convert,validMonth,validDate,daysInMonth,shiftMonth,today,params,addCategory,errors,readTransaction,
    saveTransaction,removeTransaction,duplicate,converted,filter,summary,breakdown,series,daily,trend,change,axisLabel,chartScale,arcs,
    budgetStatus,budgetFor,copyPrevious,exportCSV,parseCSV,importCSV,exportJSON,importJSON,validate,storageKey,storage,sample};
});
