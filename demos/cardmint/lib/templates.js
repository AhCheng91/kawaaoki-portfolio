(function(root,factory) {
  if(typeof module==='object' && module.exports)
    module.exports=factory(require('./sanitize.js'),require('./qr.js'),require('./vcard.js'));
  else root.CardArt=factory(root.CardSafe,root.CardQR,root.CardVCF);
})(globalThis,function(safe, QR, vcard) {
  'use strict';
  const defaults={
    neon:{name:'Neon Grid',accent:'#53F5C6',background:'#0B1020',text:'#FFFFFF'},
    mono:{name:'Mono Ink',accent:'#161616',background:'#FAF9F6',text:'#151515'},
    executive:{name:'Executive Split',accent:'#3058D6',background:'#FFFFFF',text:'#19284B'},
    print:{name:'Print & Cut',accent:'#E05737',background:'#FFFCF5',text:'#322B26'}
  };
  const palettes={
    mint:['#53F5C6','#0B1020','#FFFFFF'], iris:['#BEA2FF','#251C43','#FAF7FF'],
    clay:['#C45436','#FFF1E4','#402822'], ocean:['#2252B3','#EAF4FC','#102854'],
    forest:['#26624C','#ECF3E6','#15352C']
  };
  const icons={
    phone:'<path d="M7 3H4a2 2 0 0 0-2 2c.8 9 8 16.2 17 17a2 2 0 0 0 2-2v-3l-5-2-2.2 2.1a16 16 0 0 1-7-7L9 8Z"/>',
    email:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
    website:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
    address:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    social:'<path d="M9 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2m4 5a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>'
  };
  const esc=safe.html;
  function ink(bg) {
    const h=bg.length===4 ? bg.slice(1).replace(/./g,'$&$&') : bg.slice(1);
    const [r,g,b]=h.match(/../g).map(x=>parseInt(x,16));
    return r*.299+g*.587+b*.114>159 ? '#101624' : '#FFFFFF';
  }
  function rect(x,y,w,h,fill,r=0,extra='') {
    return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" '+extra+'/>';
  }
  function path(d,stroke,width=1,attrs='') {
    return '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" '+attrs+'/>';
  }
  function text(s,x,y,size,fill,weight=400,max=900,anchor='start',tracking=0) {
    if(!s) return '';
    const chars=Array.from(s.replace(/\s+/g,' '));
    const factor=c=>/[ilI., /'|:;]/.test(c)?.29:/[MW@]/.test(c)?.94:/[A-Z]/.test(c)?.71:c.codePointAt(0)>255?1:.57;
    let width=chars.reduce((n,c)=>n+factor(c)*size+tracking,0);
    const fit=width>max ? ' textLength="'+max+'" lengthAdjust="spacingAndGlyphs"' : '';
    return '<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" letter-spacing="'+tracking+'"'+fit+'>'+esc(s)+'</text>';
  }
  function contacts(c) {
    const rows=[];
    for(const k of ['phone','email','website','address']) {
      let s=c[k];
      if(k==='website') s=safe.website(s).replace(/^https?:\/\//i,'').replace(/\/$/,'');
      if(s) rows.push([k,s]);
    }
    for(const {label,value} of c.socials)
      if(label && value && safe.social(value)) rows.push(['social',label+'  '+value.replace(/^https?:\/\//i,'')]);
    return rows;
  }
  function list(rows,x,cy,width,height,size,fg,accent,gap) {
    const dy=Math.min(gap,height/Math.max(1,rows.length));
    const fs=Math.min(size,dy*.76);
    return rows.map(([key,value],i)=>{
      const y=cy+(i-(rows.length-1)/2)*dy;
      return '<g transform="translate('+x+' '+(y-fs*.52)+') scale('+fs/24+')" fill="none" stroke="'+accent+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+icons[key]+'</g>'+
        text(value,x+fs*1.66,y+fs*.34,fs,fg,400,width-fs*1.7);
    }).join('');
  }
  function mark(x,y,s,color) {
    return '<g transform="translate('+x+' '+y+') scale('+s+')" fill="'+color+'"><path d="M0 36 19 2H32L13 36ZM20 36 39 2H52L33 36ZM40 36l9-16 9 16Z"/></g>';
  }
  function star(x,y,r,fill) {
    return '<g transform="translate('+x+' '+y+')" fill="'+fill+'">'+Array.from({length:12},(_,i)=>rect(-r,-r*.085,r*2,r*.17,fill,0,'transform="rotate('+i*15+')"')).join('')+'</g>';
  }
  function neonArt(w,h,a,b,tall) {
    let art='<defs><linearGradient id="line" x1="0" y1="1" x2="1" y2=".4"><stop stop-color="'+a+'" stop-opacity=".02"/><stop offset=".55" stop-color="'+a+'" stop-opacity=".85"/><stop offset="1" stop-color="'+a+'"/></linearGradient>'+
      '<radialGradient id="glow"><stop stop-color="'+a+'" stop-opacity=".34"/><stop offset="1" stop-color="'+a+'" stop-opacity="0"/></radialGradient>'+
      '<pattern id="mesh" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M0 46V0H46" fill="none" stroke="'+a+'" stroke-opacity=".16" stroke-width="1.15"/></pattern>'+
      '<linearGradient id="shade"><stop stop-color="'+b+'"/><stop offset=".69" stop-color="'+b+'" stop-opacity="0"/></linearGradient></defs>';
    art+=rect(0,0,w,h,'url(#mesh)')+rect(0,0,w,h,'url(#shade)');
    art+='<ellipse cx="'+w+'" cy="'+(tall?680:290)+'" rx="540" ry="580" fill="url(#glow)"/>';
    art+='<g transform="translate(0 '+(tall?380:0)+') scale('+(tall?'1.04 1.1':'1 1')+')">';
    art+='<ellipse cx="670" cy="641" rx="400" ry="255" fill="url(#glow)"/>';
    for(let i=0;i<38;i++) {
      const d='M-30 '+(525+4*i)+' C340 '+(747-7*i)+' 496 '+(355+8*i)+' 740 '+(538+2*i)+' S970 '+(112+9*i)+' 1130 '+(100+3*i);
      art+=path(d,'url(#line)',1.2,'opacity="'+(.23+i*.012).toFixed(3)+'"');
    }
    for(let i=0;i<23;i++) {
      const d='M470 '+(690+i*2)+' C680 '+(410-i*4)+' 850 '+(740+i*2)+' 1110 '+(310-i*5);
      art+=path(d,'url(#line)',1,'opacity=".32"');
    }
    art+='</g>';
    for(const [x,y] of [[552,92],[966,46],[598,414],[1012,506],[736,46]]) art+=path('M'+(x-5)+' '+y+'h10m-5 -5v10',a,1.4,'opacity=".6"');
    return art;
  }
  function neon({w,h,tall,a,b,f,c,rows,qr}) {
    const mid=tall||!qr, x=mid?w/2:68, anchor=mid?'middle':'start';
    const logo=tall?87:57;
    let out=neonArt(w,h,a,b,tall);
    out+=mark(68,logo,1.05,a)+text(c.company,145,logo+30,29,f,700,w-220,'start',-.8);
    const y=tall?278:247;
    out+=text(c.name,x,y,tall?94:76,f,700,mid?w-110:553,anchor,-3);
    out+=text(c.title,x,y+(tall?65:57),tall?43:34,a,500,mid?w-130:540,anchor,-.6);
    out+=text(c.tagline,x,y+(tall?120:100),tall?30:23,f,400,mid?w-130:540,anchor);
    if(qr) {
      const cx=tall?w/2:816, side=tall?460:290, top=tall?469:120;
      out+=QR.svg(qr,cx-side/2,top,side,2.1);
      const cap=top+side+(tall?65:52);
      out+=text('Scan to connect',cx-15,cap,tall?31:23,f,500,310,'middle');
      out+=path('M'+(cx+(tall?117:82))+' '+(cap-5)+' q40 0 40 -32 m-11 11 11 -12 10 13',a,2.6,'stroke-linecap="round" stroke-linejoin="round"');
    }
    out+=tall ? list(rows,285,qr?1157:840,680,286,34,f,a,61)
      : list(rows,qr?70:341,c.tagline?460:448,qr?538:626,c.tagline?188:220,25,f,a,46);
    return out;
  }
  function mono({w,h,tall,a,f,c,rows,qr}) {
    const x=65;
    let out=star(92,83,29,a)+text(c.company,142,94,32,f,700,w-220,'start',-1);
    const line=y=>path('M65 '+y+'H'+(w-65),a,1.6);
    out+=line(145);
    const y=tall?292:260;
    out+=text(c.name,x,y,tall?108:85,f,700,!qr||tall?w-130:615,'start',-4);
    out+=text(c.title,x,y+(tall?62:48),tall?42:31,f,400,!qr||tall?w-130:578,'start',-1);
    out+=text(c.tagline,x,y+(tall?117:90),tall?30:22,f,400,tall?w-130:570);
    if(qr) {
      const side=tall?496:277, left=tall?(w-side)/2:704, top=tall?458:187;
      out+=rect(left-1,top-1,side+2,side+2,a)+QR.svg(qr,left,top,side);
      out+=text('SCAN TO CONNECT',left+side/2,top+side+(tall?54:41),tall?23:16,f,700,side,'middle',3);
    }
    out+=list(rows,x,tall?(qr?1156:880):454,tall?898:610,tall?244:166,tall?32:24,f,a,tall?56:42);
    return out+line(h-54);
  }
  function executive({w,h,tall,a,b,f,c,rows,qr}) {
    const edge=tall?563:560, cx=tall?540:280, contrast=ink(a);
    let out='<svg width="'+(tall?w:edge)+'" height="'+(tall?edge:h)+'">'+rect(0,0,w,h,a);
    for(let i=0;i<16;i++)
      out+='<circle cx="'+(tall?1030:485)+'" cy="-105" r="'+(178+i*12)+'" fill="none" stroke="'+contrast+'" opacity=".12"/>';
    out+='</svg>';
    const initials=c.name.split(/\s+/).map(s=>Array.from(s)[0]);
    const id=(initials.length>1?[initials[0],initials.at(-1)]:initials).join('').toUpperCase();
    out+='<circle cx="'+cx+'" cy="147" r="75" fill="none" stroke="'+contrast+'" stroke-width="2"/>';
    out+=text(id,cx,167,57,contrast,500,120,'middle',-1);
    const max=2*cx-60;
    out+=text(c.name,cx,325,tall?86:56,contrast,700,max,'middle',-2);
    out+=text(c.title,cx,380,tall?38:29,contrast,400,max,'middle');
    out+=text(c.tagline,cx,425,tall?27:21,contrast,400,max,'middle');
    out+=text(c.company,cx,510,tall?30:22,contrast,700,max,'middle',2);
    const side=tall?398:237, center=tall?540:805;
    if(qr) out+=QR.svg(qr,center-side/2,tall?594:42,side,1.4);
    const lineY=tall?1021:307;
    if(qr) out+=path('M'+(center-181)+' '+lineY+'h362',f,1,'opacity=".24"');
    out+=list(rows,tall?264:623,tall?(qr?1170:945):(qr?433:300),tall?732:395,tall?264:220,tall?34:23,f,a,tall?58:45);
    return out;
  }
  function printArt({w,h,tall,a,b,f,c,rows,qr}) {
    let out=rect(32,32,w-64,h-64,b)+rect(54,54,w-108,h-108,'none',0,'stroke="'+f+'" stroke-width="1.2" opacity=".38" stroke-dasharray="7 6"');
    for(const x of [40,w-40]) for(const y of [40,h-40])
      out+=path('M'+x+' '+y+'v'+(y===40?-32:32)+' M'+x+' '+y+'h'+(x===40?-32:32),f,1.5);
    const x=96, y=tall?300:240;
    out+=mark(x,94,.88,a)+text(c.company,x+69,121,27,f,700,w-300);
    out+=text(c.name,x,y,tall?98:73,f,700,tall?w-180:533,'start',-2.7);
    out+=text(c.title,x,y+(tall?62:47),tall?37:31,a,600,tall?820:520);
    out+=text(c.tagline,x,y+(tall?113:88),tall?29:21,f,400,tall?820:520);
    out+=path('M96 '+(tall?449:351)+'h100',a,5);
    if(qr) {
      const side=tall?472:259, left=tall?304:672, top=tall?488:161;
      out+=QR.svg(qr,left,top,side);
      for(const i of [-1,1]) for(const j of [-1,1])
        out+=path('M'+(left+side/2+i*(side/2+10))+' '+(top+side/2+j*(side/2+10))+'h'+(-i*36)+'m'+(i*36)+' 0v'+(-j*36),a,5);
    }
    out+=list(rows,x,tall?(qr?1129:838):449,tall?874:510,tall?243:151,tall?32:23,f,a,tall?54:42);
    return out+text('Cut along the marks',w/2,h-14,16,f,400,w-120,'middle',2);
  }
  function render(c,options={}) {
    const {template='neon',format='card',target='website',level='M',showQR=true}=options;
    if(!Object.hasOwn(defaults,template)) throw Error('Unknown template. Choose neon, mono, executive or print.');
    if(!['card','poster'].includes(format)) throw Error('Unknown format. Choose card or poster.');
    c=safe.contact(c);
    const d=defaults[template], a=safe.color(options.accent,d.accent),b=safe.color(options.background,d.background),f=safe.color(options.text,d.text);
    const tall=format==='poster', w=tall?1080:1050, h=tall?1350:600;
    const payload=vcard.payload(c,target);
    const qr=showQR && payload ? QR.encode(payload,level) : null;
    const content=({neon,mono,executive,print:printArt})[template]({w,h,tall,a,b,f,c,rows:contacts(c),qr});
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" font-family="Arial, Helvetica, sans-serif"><title>'+esc(c.name)+' · '+esc(d.name)+'</title>'+rect(0,0,w,h,b)+content+'</svg>';
  }
  return {defaults,palettes,render};
});
