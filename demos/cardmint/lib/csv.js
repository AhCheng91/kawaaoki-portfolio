(function(root,factory) {
  if (typeof module === 'object' && module.exports) module.exports=factory(require('./sanitize.js'));
  else root.CardCSV=factory(root.CardSafe);
})(globalThis,function(safe) {
  'use strict';
  function parse(text) {
    text=text.replace(/^\uFEFF/,'');
    const rows=[];
    let row=[],field='',quoted=false,closed=false;
    function push() { row.push(field); field=''; closed=false; }
    for(let i=0;i<text.length;i++) {
      const c=text[i];
      if(quoted) {
        if(c!=='"') field+=c;
        else if(text[i+1]==='"') { field+='"'; i++; }
        else { quoted=false; closed=true; }
      } else if(c===',') push();
      else if(c==='\r'||c==='\n') {
        if(c==='\r' && text[i+1]==='\n') i++;
        push(); rows.push(row); row=[];
      } else if(c==='"' && !field && !closed) quoted=true;
      else if(c==='"' || closed) throw Error('Unexpected character near a quote in record '+(rows.length+1)+'.');
      else field+=c;
    }
    if(quoted) throw Error('Unclosed quote in record '+(rows.length+1)+'.');
    if(field || row.length || closed) {push(); rows.push(row);}
    return rows;
  }
  function serialize(rows) {
    function cell(value) {
      let s=String(value??'');
      if(/^\s*[=+@-]/.test(s)) s="'"+s;
      return /[",\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
    }
    return rows.map(row=>row.map(cell).join(',')+'\r\n').join('');
  }
  function records(text) {
    const [first,...rows]=parse(text);
    const headers=first?.map(s=>s.trim().toLowerCase());
    if(!headers?.includes('name')) throw Error('The CSV needs a name column.');
    if(new Set(headers).size!==headers.length || headers.includes('')) throw Error('Use unique, nonempty column names.');
    return rows.map((row,i)=>{
      const obj=Object.fromEntries(headers.map((k,j)=>[k,(row[j]??'').replace(/^'(?=\s*[=+@-])/,'')]));
      obj.socials=[1,2,3].map(n=>({label:obj['platform'+n],value:obj['social'+n]}));
      const contact=safe.contact(obj);
      const error=row.length!==headers.length ? 'Expected '+headers.length+' columns.' : Object.values(safe.errors(contact))[0];
      return {row:i+2,contact,error};
    });
  }
  return {parse,serialize,records};
});
