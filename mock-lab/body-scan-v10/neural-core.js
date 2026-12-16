/* V10: learned density -> isosurface. No predefined anatomical geometry. */
const lerp=(a,b,t)=>a+(b-a)*t;
export function sampleFeatures(tri,points){
 const n=points.length/3,out=new Float32Array(n*120),pairs=[[0,1],[0,2],[1,2]];
 for(let i=0;i<n;i++)for(let k=0;k<3;k++){
  const [u,v]=pairs[k],fx=(points[i*3+u]+1)*32-.5,fy=(points[i*3+v]+1)*32-.5,x=Math.floor(fx),y=Math.floor(fy),dx=fx-x,dy=fy-y;
  const a=x>=0&&x<64&&y>=0&&y<64?y*64+x:-1,b=x+1>=0&&x+1<64&&y>=0&&y<64?y*64+x+1:-1,c=x>=0&&x<64&&y+1>=0&&y+1<64?(y+1)*64+x:-1,d=x+1>=0&&x+1<64&&y+1>=0&&y+1<64?(y+1)*64+x+1:-1;
  const w0=(1-dx)*(1-dy),w1=dx*(1-dy),w2=(1-dx)*dy,w3=dx*dy;
  for(let ch=0;ch<40;ch++){const off=(k*40+ch)*4096;out[i*120+k*40+ch]=(a>=0?tri[off+a]*w0:0)+(b>=0?tri[off+b]*w1:0)+(c>=0?tri[off+c]*w2:0)+(d>=0?tri[off+d]*w3:0)}
 }
 return out
}
export function gridPoints(n,start,count){
 const p=new Float32Array(count*3);
 for(let i=0;i<count;i++){const k=start+i,x=Math.floor(k/(n*n)),y=Math.floor(k/n)%n,z=k%n;p[i*3]=x/(n-1)*2-1;p[i*3+1]=y/(n-1)*2-1;p[i*3+2]=z/(n-1)*2-1}
 return p
}
export function isosurface(field,n,iso=25){
 const positions=[],indices=[],edgeCache=new Map(),size=n*n*n;
 const xyz=k=>[2*(Math.floor(k/(n*n))/(n-1))-1,2*((Math.floor(k/n)%n)/(n-1))-1,2*((k%n)/(n-1))-1];
 const edges=(a,b)=>{const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*size+hi;let v=edgeCache.get(key);if(v!==undefined)return v;
  const pa=xyz(a),pb=xyz(b),t=Math.max(0,Math.min(1,(iso-field[a])/(field[b]-field[a])));v=positions.length/3;positions.push(lerp(pa[0],pb[0],t),lerp(pa[1],pb[1],t),lerp(pa[2],pb[2],t));edgeCache.set(key,v);return v};
 const add=(a,b,c,dir)=>{const p=a*3,q=b*3,r=c*3,ux=positions[q]-positions[p],uy=positions[q+1]-positions[p+1],uz=positions[q+2]-positions[p+2],vx=positions[r]-positions[p],vy=positions[r+1]-positions[p+1],vz=positions[r+2]-positions[p+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(nx*nx+ny*ny+nz*nz<1e-16)return;if(nx*dir[0]+ny*dir[1]+nz*dir[2]<0)indices.push(a,c,b);else indices.push(a,b,c)};
 const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 for(let x=0;x<n-1;x++)for(let y=0;y<n-1;y++)for(let z=0;z<n-1;z++){
  const q=(x*n+y)*n+z,ids=[q,q+n*n,q+n*n+n,q+n,q+1,q+n*n+1,q+n*n+n+1,q+n+1];let inside=0;for(const k of ids)inside+=field[k]>iso;if(inside===0||inside===8)continue;
  for(const t of tetra){
   const a=[],b=[];for(const i of t)(field[ids[i]]>iso?a:b).push(ids[i]);if(!a.length||!b.length)continue;
   const avg=arr=>arr.map(xyz).reduce((r,p)=>r.map((v,k)=>v+p[k]/arr.length),[0,0,0]);const va=avg(a),vb=avg(b),dir=vb.map((v,k)=>v-va[k]);
   if(a.length===1){add(edges(a[0],b[0]),edges(a[0],b[1]),edges(a[0],b[2]),dir)}
   else if(b.length===1){add(edges(b[0],a[0]),edges(b[0],a[1]),edges(b[0],a[2]),dir)}
   else{const p=edges(a[0],b[0]),q=edges(a[0],b[1]),r=edges(a[1],b[0]),s=edges(a[1],b[1]);add(p,q,r,dir);add(q,s,r,dir)}
  }
 }
 const parent=new Int32Array(positions.length/3);for(let i=0;i<parent.length;i++)parent[i]=i;
 const root=a=>{while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a]}return a};const join=(a,b)=>{a=root(a);b=root(b);if(a!==b)parent[b]=a};for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2])}
 const counts=new Map();for(let i=0;i<indices.length;i+=3){const r=root(indices[i]);counts.set(r,(counts.get(r)||0)+1)}let best=-1,count=0;for(const [r,n] of counts)if(n>count){best=r;count=n};if(count<150)throw Error('Sinir ağı yeterli yüzey oluşturamadı.');
 const map=new Map(),p=[],ix=[];for(let i=0;i<indices.length;i+=3){if(root(indices[i])!==best)continue;for(let j=0;j<3;j++){const k=indices[i+j];if(!map.has(k)){map.set(k,p.length/3);p.push(...positions.slice(k*3,k*3+3))}ix.push(map.get(k))}}
 return{positions:new Float32Array(p),indices:new Uint32Array(ix)}
}
export function normals(p,idx){const n=new Float32Array(p.length);for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2],cross=[y*w-z*v,z*u-x*w,x*v-y*u];for(const k of [a,b,c])for(let j=0;j<3;j++)n[k+j]+=cross[j]}for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}
export function exportGLB(p,idx,colors){
 if(colors.length!==p.length)throw Error('Renk verisi eksik');
 const n=normals(p,idx),parts=[p,n,colors,idx],views=[],bins=[];let total=0;
 for(const a of parts){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);views.push({buffer:0,byteOffset:total,byteLength:b.length,target:views.length===3?34963:34962});bins.push(b);total+=(b.length+3)&~3}
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.length;i++){let k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i])}
 const j={asset:{version:'2.0',generator:'Mock Lab V10 neural isosurface'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:.95},doubleSided:true}],buffers:[{byteLength:total}],bufferViews:views,accessors:[{bufferView:0,componentType:5126,count:p.length/3,type:'VEC3',min,max},{bufferView:1,componentType:5126,count:p.length/3,type:'VEC3'},{bufferView:2,componentType:5126,count:p.length/3,type:'VEC3'},{bufferView:3,componentType:5125,count:idx.length,type:'SCALAR'}]};
 const raw=new TextEncoder().encode(JSON.stringify(j)),jsLen=(raw.length+3)&~3,buf=new ArrayBuffer(28+jsLen+total),dv=new DataView(buf),u=new Uint8Array(buf);dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,buf.byteLength,true);dv.setUint32(12,jsLen,true);dv.setUint32(16,0x4e4f534a,true);u.fill(32,20,20+jsLen);u.set(raw,20);const off=20+jsLen;dv.setUint32(off,total,true);dv.setUint32(off+4,0x004e4942,true);for(let i=0;i<bins.length;i++)u.set(bins[i],off+8+views[i].byteOffset);return buf
}
