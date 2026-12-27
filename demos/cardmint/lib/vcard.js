(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sanitize.js'));
  else root.CardVCF = factory(root.CardSafe);
})(globalThis, function (safe) {
  'use strict';
  const escape=s=>safe.clean(s).replace(/[\\;,]/g,'\\$&').replace(/\r\n?|\n/g,'\\n');
  const encoder=new TextEncoder();
  function fold(line) {
    let out='', length=0;
    for(const c of line) {
      const size=encoder.encode(c).length;
      if(length+size>75) {out+='\r\n '; length=1;}
      out+=c;
      length+=size;
    }
    return out;
  }
  function build(src,compact=false,foldUris=false) {
    const c=safe.contact(src);
    const parts=c.name.split(/ +/);
    const family=parts.length>1 ? parts.pop() : '';
    const lines=['BEGIN:VCARD','VERSION:3.0','N:'+escape(family)+';'+escape(parts.join(' '))+';;;','FN:'+escape(c.name)];
    function add(key,value) { if(value || !compact) lines.push(key+':'+escape(value)); }
    if(!compact) {
      add('ORG',c.company);
      add('TITLE',c.title);
    }
    add('TEL',c.phone);
    add('EMAIL',c.email);
    add('URL',safe.website(c.website));
    if(!compact) {
      if(c.address) lines.push('ADR:;;'+escape(c.address)+';;;;');
      const info=c.socials.filter(s=>s.label && s.value && safe.social(s.value)).map(s=>s.label+': '+s.value);
      add('NOTE',[c.tagline,...info].filter(Boolean).join('\n'));
    }
    // Batch files keep the URI scheme on its own physical line. A vCard
    // reader unfolds the space-prefixed continuation before parsing URL.
    return lines.concat('END:VCARD').map(line=>{
      const scheme=foldUris && line.match(/^URL:https?:/i);
      if(scheme) return scheme[0]+'\r\n'+fold(' '+line.slice(scheme[0].length));
      return fold(line);
    }).join('\r\n')+'\r\n';
  }
  function payload(src,target) {
    const c=safe.contact(src);
    if(target==='website') return safe.website(c.website);
    if(target==='email' && safe.email(c.email)) return 'mailto:'+c.email;
    if(target==='phone' && safe.phone(c.phone)) return 'tel:'+c.phone.replace(/[^\d+]/g,'');
    if(target==='vcard' && c.name) return build(c,true);
    return '';
  }
  return {escape,fold,build,payload};
});
