(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CardSafe = factory();
})(globalThis, function () {
  'use strict';
  const limits={name:64,title:80,company:64,tagline:100,phone:32,email:100,website:500,address:120};
  const clean=s=>String(s??'').toWellFormed().replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'');
  const html=s=>clean(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const color=(s,fallback='#000000')=>/^#(?:[a-f\d]{3}){1,2}$/i.test(String(s)) ? String(s) : fallback;
  const email=s=>/^[^\s@<>"\\:]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,}$/i.test(s) && !s.includes('..');
  const phone=s=>/^\+?[\d ()\-.]+$/.test(s) && /^\d{5,18}$/.test(s.replace(/\D/g,''));
  function url(input,webOnly=false) {
    let s=String(input??'').trim();
    if(!s || /[\x00-\x20\x7f\\<>"']/.test(s) || s.startsWith('/')) return '';
    if(!webOnly) {
      if(/^mailto:/i.test(s)) return email(s.slice(7)) ? s : '';
      if(/^tel:/i.test(s)) return phone(s.slice(4)) ? s : '';
    }
    if(!/^https?:\/\/[^/]/i.test(s)) {
      if(s.includes(':') && !/^[\w.-]+\.\w+:\d+(?:\/|$)/.test(s)) return '';
      s='https:'+'//'+s;
    }
    const authority=s.slice(s.indexOf('//')+2).split(/[/?#]/,1)[0];
    if(authority.includes('@')) return '';
    try {
      const u=new URL(s);
      if(!/^https?:$/.test(u.protocol)||!u.hostname.includes('.')||
         u.hostname.split('.').some(part=>!part || !/^[a-z\d-]+$/i.test(part)||/^-|-$/.test(part))) return '';
      return s;
    } catch { return ''; }
  }
  const website=s=>url(s,true);
  function contact(src={}) {
    const out={};
    for (const k of Object.keys(limits)) out[k]=clean(src?.[k]).trim();
    out.socials=Array.from({length:3},(_,i)=>({
      label:clean(src?.socials?.[i]?.label).trim(),
      value:clean(src?.socials?.[i]?.value).trim()
    }));
    return out;
  }
  const social=s=>/^@?[\p{L}\p{N}_.-]+$/u.test(s) || Boolean(website(s));
  function errors(src) {
    const c=contact(src), result={};
    if(!c.name) result.name='Enter a name for this card.';
    if(c.email && !email(c.email)) result.email='Use an address like hello@studio.example.';
    if(c.phone && !phone(c.phone)) result.phone='Enter a phone number with 5 to 18 digits.';
    if(c.website && !website(c.website)) result.website='Enter a web address like studio.example.';
    for(const [k,max] of Object.entries(limits))
      if(c[k].length>max) result[k]='Use at most '+max+' characters.';
    c.socials.forEach(({label,value},i)=>{
      if((value && !label) || label.length>20) result['label'+i]='Use a platform name of 1 to 20 characters.';
      if((label && !value) || (value && !social(value)) || value.length>120)
        result['value'+i]='Enter a handle or web address, up to 120 characters.';
    });
    return result;
  }
  function slug(s) {
    return clean(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
      .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'contact';
  }
  return {clean,html,color,email,phone,url,website,contact,errors,slug,limits,social};
});
