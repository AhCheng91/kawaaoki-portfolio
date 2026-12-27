(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CardQR = factory();
})(globalThis, function () {
  'use strict';
  const total = [0,26,44,70,100,134,172,196,242,292,346];
  const centers = [[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  // Format bits, parity symbols per block and number of blocks, indexed by version.
  const spec = {
    L:[1,[0,7,10,15,20,26,18,20,24,30,18],[0,1,1,1,1,1,2,2,2,2,4]],
    M:[0,[0,10,16,26,18,24,16,18,22,22,26],[0,1,1,1,2,2,4,4,4,5,5]],
    Q:[3,[0,13,22,18,26,18,24,18,22,20,24],[0,1,1,2,2,4,4,6,6,8,8]],
    H:[2,[0,17,28,22,16,22,28,26,26,24,28],[0,1,1,2,4,4,4,5,6,8,8]]
  };
  function layout(v, level) {
    if (!Object.hasOwn(spec,level)) throw Error('Choose correction level L, M, Q or H.');
    if (!Number.isInteger(v) || v<1 || v>10) throw Error('Choose QR version 1 to 10.');
    const parity = spec[level][1][v], count = spec[level][2][v];
    const data = total[v] - parity*count;
    return {parity,count,data,capacity:data-(v===10 ? 3 : 2)};
  }

  const exp = [], log = [];
  for (let i=0, x=1; i<255; i++) {
    exp[i]=x;
    log[x]=i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  const mul = (a,b) => a && b ? exp[(log[a]+log[b])%255] : 0;
  function generator(degree) {
    let g=[1];
    for (let i=0; i<degree; i++) {
      const next=g.concat(0);
      g.forEach((a,j)=>{next[j+1]^=mul(a,exp[i]);});
      g=next;
    }
    return g;
  }
  function remainder(data,g) {
    const buffer = data.concat(g.slice(1).fill(0));
    for (let i=0;i<data.length;i++) {
      const a=buffer[i];
      for (let j=0;j<g.length;j++) buffer[i+j]^=mul(a,g[j]);
    }
    return buffer.slice(data.length);
  }
  function codewords(bytes,v,level) {
    const {data,count,parity}=layout(v,level);
    const words=[];
    let pos=0;
    function put(value,width) {
      for (let i=width-1;i>=0;i--,pos++) words[pos>>3] |= ((value>>i)&1)<<(7-pos%8);
    }
    put(4,4);
    put(bytes.length,v===10?16:8);
    for (const b of bytes) put(b,8);
    put(0,4); // Terminator also completes the final byte in byte mode.
    for (let i=0;words.length<data;i++) words.push(i%2 ? 0x11 : 0xec);
    const g=generator(parity), blocks=[], checks=[], stream=[];
    for (let i=0,start=0;i<count;i++) {
      const len=Math.floor(data/count)+(i>=count-data%count ? 1 : 0);
      const part=words.slice(start,start+len);
      blocks.push(part);
      checks.push(remainder(part,g));
      start+=len;
    }
    for (const group of [blocks,checks]) {
      for (let i=0;i<group.at(-1).length;i++)
        for (const part of group) if(i<part.length) stream.push(part[i]);
    }
    return stream;
  }

  function bch(value,bits,poly) {
    let r=value<<bits;
    for (let i=31-Math.clz32(r);i>=bits;i--)
      if ((r>>i)&1) r^=poly<<(i-bits);
    return (value<<bits)|r;
  }
  const masks=[
    (x,y)=>(x+y)%2===0, (x,y)=>y%2===0, x=>x%3===0, (x,y)=>(x+y)%3===0,
    (x,y)=>((y>>1)+Math.floor(x/3))%2===0, (x,y)=>x*y%2+x*y%3===0,
    (x,y)=>(x*y%2+x*y%3)%2===0, (x,y)=>((x+y)%2+x*y%3)%2===0
  ];
  function base(v) {
    const n=17+4*v;
    const rows=Array.from({length:n},()=>Array(n).fill(null));
    function square(cx,cy,r,draw) {
      for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++)
        if(cx+x>=0 && cy+y>=0 && cx+x<n && cy+y<n)
          rows[cy+y][cx+x]=draw(Math.max(Math.abs(x),Math.abs(y)));
    }
    const finder=d=>d!==2 && d!==4;
    square(3,3,4,finder);
    square(n-4,3,4,finder);
    square(3,n-4,4,finder);
    for(const x of centers[v]) for(const y of centers[v])
      if(rows[y][x]===null) square(x,y,2,d=>d!==1);
    for(let i=8;i<n-8;i++) {
      rows[6][i] ??= i%2===0;
      rows[i][6] ??= i%2===0;
    }
    rows[n-8][8]=true;
    if(v>=7) {
      const info=bch(v,12,0x1f25);
      for(let i=0;i<18;i++) {
        const x=n-11+i%3, y=Math.floor(i/3);
        rows[y][x]=rows[x][y]=Boolean((info>>i)&1);
      }
    }
    return rows;
  }
  function place(rows,stream,level,m) {
    const n=rows.length;
    const format=bch((spec[level][0]<<3)|m,10,0x537)^0x5412;
    for(let i=0;i<15;i++) {
      const bit=Boolean((format>>i)&1);
      if(i<8) rows[i<6?i:i+1][8]=rows[8][n-1-i]=bit;
      else rows[8][i===8?7:14-i]=rows[n-15+i][8]=bit;
    }
    let p=0, up=true;
    for(let right=n-1;right>0;right-=2,up=!up) {
      if(right===6) right--;
      for(let j=0;j<n;j++) {
        const y=up?n-1-j:j;
        for(let x=right;x>right-2;x--) if(rows[y][x]===null) {
          // Remaining modules after the final codeword start at zero before masking.
          const bit=((stream[p>>3]??0)>>(7-p%8))&1;
          rows[y][x]=Boolean(bit)!==masks[m](x,y);
          p++;
        }
      }
    }
    return rows;
  }
  function penalties(rows) {
    const n=rows.length;
    let runs=0, squares=0, patterns=0, dark=0;
    function line(bits) {
      let run=0,prev,window=0;
      for(let i=0;i<n;i++) {
        const bit=bits[i];
        run=bit===prev ? run+1 : 1;
        prev=bit;
        if(run>=5) runs+=run===5 ? 3 : 1;
        window=((window<<1)|Number(bit))&2047;
        if(i>=10 && (window===0x5d0 || window===0x05d)) patterns+=40;
      }
    }
    rows.forEach((row,y)=>{
      line(row);
      line(rows.map(r=>r[y]));
      row.forEach((b,x)=>{
        dark+=Number(b);
        if(y && x && b===row[x-1] && b===rows[y-1][x] && b===rows[y-1][x-1]) squares+=3;
      });
    });
    const balance=10*Math.floor(Math.abs(20*dark-10*n*n)/(n*n));
    return {runs,squares,patterns,balance,total:runs+squares+patterns+balance};
  }
  function encode(text,level='M') {
    const bytes=new TextEncoder().encode(text);
    let version=1;
    while(version<=10 && bytes.length>layout(version,level).capacity) version++;
    if(version>10) throw Error('QR data is too long ('+bytes.length+' bytes, limit '+layout(10,level).capacity+' at '+level+'). Shorten it'+(level==='L'?'.':' or choose a lower correction level.'));
    const stream=codewords(bytes,version,level);
    const grid=base(version);
    let matrix, mask;
    const scores=[];
    for(let m=0;m<8;m++) {
      const candidate=place(grid.map(row=>row.slice()),stream,level,m);
      const score=penalties(candidate).total;
      scores.push(score);
      if(mask===undefined || score<scores[mask]) { mask=m; matrix=candidate; }
    }
    return {version,level,bytes:bytes.length,size:matrix.length,mask,matrix,scores};
  }
  function svg(qr,x=0,y=0,size=qr.size+8,radius=0) {
    const side=qr.size+8;
    let d='';
    qr.matrix.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]) {
        const start=i;
        while(row[i+1]) i++;
        const width=i-start+1;
        d+='M'+(4+start)+' '+(4+j)+'h'+width+'v1h-'+width+'z';
      }
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" x="'+Number(x)+'" y="'+Number(y)+'" width="'+Number(size)+'" height="'+Number(size)+'" viewBox="0 0 '+side+' '+side+'"><rect width="'+side+'" height="'+side+'" rx="'+Number(radius)+'" fill="#fff"/><path fill="#080b0b" shape-rendering="crispEdges" d="'+d+'"/></svg>';
  }
  return {encode,svg,penalties,layout};
});
