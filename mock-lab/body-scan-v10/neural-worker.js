import {sampleFeatures,gridPoints,isosurface,normals,exportGLB} from './neural-core.js';
const ORT_URL='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/';
const BASE='https://huggingface.co/cgb/triposr-onnx-webgpu/resolve/6f63d20348a169e9a2f04bdd8c520816dd3200e0/';
const SEG='https://huggingface.co/edgetools/u2netp/resolve/main/u2netp.onnx';
const HASH={seg:'309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',encoder:'7721f5a45e79e02de8c6e909c21fb8e922fd0b594038a8fc1cfefa42c79ad6d5',decoder:'6ff43581f1d2b46aa61764c2729a8d33985b51cb6c8088cf36ffee3fd70355eb'};
let ort,segSession;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const detail=e=>e?.message||String(e);
const alternate=url=>url+(url.includes('?')?'&':'?')+'download=true';
async function stage(name,fn){try{return await fn()}catch(e){throw Error(name+': '+detail(e))}}
async function getResponse(url){let err;for(let i=0;i<3;i++){try{const r=await fetch(i===1?alternate(url):url,{cache:i?'reload':'force-cache'});if(!r.ok)throw Error('HTTP '+r.status);return r}catch(e){err=e;if(i<2)await wait(400*(i+1))}}throw Error(detail(err)+' (3 deneme)')}
const tell=(id,text,pct)=>postMessage({type:'progress',id,text,pct});
async function runtime(){if(!ort){ort=await import(ORT_URL+'ort.webgpu.min.mjs');ort.env.wasm.wasmPaths=ORT_URL;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false}return ort}
async function checked(url,sha){const r=await getResponse(url);const a=new Uint8Array(await r.arrayBuffer());if(sha){const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');if(h!==sha)throw Error('Model dosyası doğrulanamadı.')}return a}
async function run(s,data,dims){const t=new ort.Tensor('float32',data,dims);try{return await s.run({[s.inputNames[0]]:t})}finally{t.dispose()}}
function release(out){for(const v of Object.values(out))v.dispose?.()}
function canvas(w,h){return new OffscreenCanvas(w,h)}
function resize(im,w,h){const a=canvas(im.width,im.height);a.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.data),im.width,im.height),0,0);const b=canvas(w,h),ctx=b.getContext('2d',{willReadFrequently:true});ctx.drawImage(a,0,0,w,h);return ctx.getImageData(0,0,w,h).data}
function largest(binary,w,h){let best=[],seen=new Uint8Array(w*h),queue=new Int32Array(w*h);for(let i=0;i<binary.length;i++){if(!binary[i]||seen[i])continue;let a=0,b=1;queue[0]=i;seen[i]=1;while(a<b){const q=queue[a++],x=q%w,y=Math.floor(q/w);for(const k of [x?q-1:-1,x<w-1?q+1:-1,y?q-w:-1,y<h-1?q+w:-1])if(k>=0&&binary[k]&&!seen[k]){seen[k]=1;queue[b++]=k}}if(b>best.length)best=queue.slice(0,b)}if(best.length<w*h*.025||best.length>w*h*.94)throw Error('Yapay zekâ kolu güvenilir biçimde ayıramadı. Fotoğrafı kırp veya yeniden seç.');const out=new Uint8Array(w*h);for(const i of best)out[i]=255;return out}
async function segment(im,id){await runtime();tell(id,'Arka plan ayırma ağı hazırlanıyor…',5);if(!segSession)segSession=await ort.InferenceSession.create(await checked(SEG,HASH.seg),{executionProviders:['wasm']});const rgb=resize(im,320,320),d=new Float32Array(3*320*320),mean=[.485,.456,.406],std=[.229,.224,.225];for(let i=0;i<320*320;i++)for(let c=0;c<3;c++)d[c*320*320+i]=(rgb[i*4+c]/255-mean[c])/std[c];tell(id,'Yapay zekâ kol sınırını hesaplıyor…',30);const out=await run(segSession,d,[1,3,320,320]),p=out[segSession.outputNames[0]].data;let lo=Infinity,hi=-Infinity;for(const x of p){lo=Math.min(lo,x);hi=Math.max(hi,x)}if(!(hi>lo))throw Error('Maske üretilemedi');const mask=largest(Uint8Array.from(p,v=>+(v>lo+(hi-lo)*.46)),320,320);release(out);const c=canvas(320,320),ctx=c.getContext('2d'),rgba=new Uint8ClampedArray(320*320*4);for(let i=0;i<mask.length;i++)rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=rgba[i*4+3]=mask[i];ctx.putImageData(new ImageData(rgba,320,320),0,0);const b=canvas(im.width,im.height),bc=b.getContext('2d',{willReadFrequently:true});bc.drawImage(c,0,0,im.width,im.height);const m=bc.getImageData(0,0,im.width,im.height).data,alpha=new Uint8ClampedArray(im.width*im.height);for(let i=0;i<alpha.length;i++)alpha[i]=m[i*4+3];postMessage({type:'mask',id,width:im.width,height:im.height,alpha},[alpha.buffer])}
const rad=a=>a*Math.PI/180;
function rotate(points,angle){const a=rad(-angle),cs=Math.cos(a),sn=Math.sin(a),out=new Float32Array(points.length);for(let i=0;i<points.length;i+=3){out[i]=points[i]*cs-points[i+1]*sn;out[i+1]=points[i]*sn+points[i+1]*cs;out[i+2]=points[i+2]}return out}
async function decode(session,tri,p){const out=await run(session,sampleFeatures(tri,p),[p.length/3,120]);const densityKey=session.outputNames.find(k=>k.toLowerCase().includes('density'))||session.outputNames[0],colorKey=session.outputNames.find(k=>k.toLowerCase().includes('color')||k.toLowerCase().includes('rgb'))||session.outputNames[1];const d=Float32Array.from(out[densityKey].data),c=Float32Array.from(out[colorKey].data);release(out);if(d.length!==p.length/3||c.length!==p.length)throw Error('Sinir ağı çıkış şekli hatalı');return{d,c}}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function taubin(p,ix){const adj=Array.from({length:p.length/3},()=>new Set());for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2];adj[a].add(b).add(c);adj[b].add(a).add(c);adj[c].add(a).add(b)}let points=p;for(let k=0;k<4;k++){const out=new Float32Array(points.length),w=k%2===0?.42:-.46;for(let i=0;i<adj.length;i++){const v=adj[i],cnt=v.size;for(let j=0;j<3;j++){let sum=0;for(const q of v)sum+=points[q*3+j];const x=points[i*3+j];out[i*3+j]=cnt?x+w*(sum/cnt-x):x}}points=out}return points}
async function generate(images,quality,id,allowCPU=false,forceCPU=false){
 await stage('AI çalışma motoru',runtime);if(segSession){await segSession.release();segSession=null}
 let adapter=null;try{adapter=!forceCPU&&navigator.gpu?await navigator.gpu.requestAdapter():null}catch(_){}
 if(!adapter&&!allowCPU)throw Error('WebGPU kullanılamıyor. Gelişmiş ayarlardan CPU modunu aç.');
 const ep=adapter?['webgpu','wasm']:['wasm'],n=quality==='high'?100:72;
 let enc,dec;
 try{
  tell(id,'1/4 · AI model yapısı indiriliyor…',4);
  const graph=await stage('AI model yapısı',()=>checked(BASE+'triplane_q8.onnx',HASH.encoder));
  const weights=BASE+'triplane_q8.onnx.data';
  async function createEncoder(providers){
    const paths=[weights,alternate(weights)];let error;
    for(let a=0;a<paths.length;a++){
      tell(id,'2/4 · 485 MB AI ağırlığı yükleniyor · '+(providers[0]==='webgpu'?'GPU':'CPU')+(a?' · alternatif bağlantı':''),7);
      try{return await ort.InferenceSession.create(graph,{executionProviders:providers,externalData:[{path:'triplane_q8.onnx.data',data:paths[a]}]})}catch(e){error=e;if(a===0)await wait(500)}
    }
    // Safari can fail when ORT downloads large external weights itself.
    // Fetch as a Blob instead; ORT accepts Blob as an external-data source.
    tell(id,'2/4 · Alternatif dosya yükleme (485 MB)…',9);
    try{
      const res=await getResponse(alternate(weights)),blob=await res.blob();
      if(blob.size<450000000||blob.size>520000000)throw Error('AI ağırlığı eksik: '+Math.round(blob.size/1e6)+' MB');
      tell(id,'2/4 · AI dosyası alındı; '+providers[0]+' hazırlanıyor…',12);
      return await ort.InferenceSession.create(graph,{executionProviders:providers,externalData:[{path:'triplane_q8.onnx.data',data:blob}]});
    }catch(e){throw Error(detail(error)+' / alternatif dosya: '+detail(e))}
  }
  let activeEP=ep;
  try{enc=await createEncoder(activeEP)}catch(e){
   if(activeEP[0]!=='webgpu'||!allowCPU)throw Error('AI ağırlığı / '+activeEP[0]+' başlatma: '+detail(e));
   tell(id,'GPU başlatılamadı; CPU moduna geçiliyor…',8);activeEP=['wasm'];
   enc=await stage('AI ağırlığı / CPU başlatma',()=>createEncoder(activeEP));
  }
  const tris=[];
  for(let i=0;i<images.length;i++){
   tell(id,'Sinir ağı '+(i+1)+'/'+images.length+' fotoğrafın 3D özelliklerini hesaplıyor…',15+20*i/images.length);
   const data=new Float32Array(images[i].data);if(data.length!==3*512*512)throw Error('Girdi 512×512 değil.');
   let o;try{o=await run(enc,data,[1,3,512,512])}catch(e){if(activeEP[0]!=='webgpu'||!allowCPU)throw Error('AI fotoğraf işleme: '+detail(e));await enc.release();enc=null;activeEP=['wasm'];tell(id,'GPU işleme başarısız; CPU deneniyor…',15);enc=await stage('CPU başlatma',()=>createEncoder(activeEP));o=await stage('CPU fotoğraf işleme',()=>run(enc,data,[1,3,512,512]))}const tri=Float32Array.from(o[enc.outputNames[0]].data);release(o);if(tri.length!==3*40*64*64||!tri.every(Number.isFinite))throw Error('3D özellik ağı geçersiz çıktı döndürdü.');tris.push({tri,angle:images[i].angle||0});
  }
  await enc.release();enc=null;tell(id,'3/4 · Yüzey çözümleyici hazırlanıyor…',33);dec=await stage('Yüzey çözümleyici',async()=>ort.InferenceSession.create(await checked(BASE+'decoder.onnx',HASH.decoder),{executionProviders:['wasm']}));
  const field=new Float32Array(n*n*n),batch=4096;
  for(let start=0;start<field.length;start+=batch){const count=Math.min(batch,field.length-start),points=gridPoints(n,start,count),s=new Float32Array(count),w=new Float32Array(count);
   for(const view of tris){const local=rotate(points,view.angle),{d}=await decode(dec,view.tri,local);for(let i=0;i<count;i++){if(!Number.isFinite(d[i]))throw Error('Geçersiz yoğunluk alanı.');const weight=.7+.8*Math.max(0,local[i*3]);s[i]+=Math.log(Math.max(1e-7,d[i]))*weight;w[i]+=weight}}
   for(let i=0;i<count;i++)field[start+i]=Math.exp(s[i]/w[i]);
   if(start%(batch*5)===0)tell(id,'Öğrenilmiş 3D yoğunluk alanı hesaplanıyor…',35+48*start/field.length)
  }
  tell(id,'Yoğunluk alanından gerçek üçgen yüzey çıkarılıyor…',85);
  const m=isosurface(field,n,25),p=taubin(m.positions,m.indices),nn=normals(p,m.indices),rgb=new Float32Array(p.length);
  for(let k=0;k<p.length/3;k+=batch){const count=Math.min(batch,p.length/3-k),q=p.subarray(k*3,(k+count)*3),norm=nn.subarray(k*3,(k+count)*3),s=new Float32Array(count*3),w=new Float32Array(count);
   for(const view of tris){const local=rotate(q,view.angle),vnorm=rotate(norm,view.angle),{c}=await decode(dec,view.tri,local);for(let i=0;i<count;i++){const weight=.15+Math.max(0,vnorm[3*i])**2;w[i]+=weight;for(let j=0;j<3;j++)s[i*3+j]+=clamp(c[i*3+j],0,1)*weight}}
   for(let i=0;i<count;i++)for(let j=0;j<3;j++){const v=s[i*3+j]/w[i];rgb[(k+i)*3+j]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
  }
  // The learned coordinate system is Z-up; rotate into glTF's Y-up without changing shape.
  for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];p[i]=y;p[i+1]=z;p[i+2]=x}
  const glb=exportGLB(p,m.indices,rgb);tell(id,'Yapay zekâ modeli hazır.',100);postMessage({id,type:'model',glb,triangles:m.indices.length/3,views:images.length},[glb])
 }finally{try{await enc?.release()}catch(_){}try{await dec?.release()}catch(_){}}
}
onmessage=async e=>{const {id,type}=e.data;try{if(type==='segment')await segment(e.data.image,id);else if(type==='generate')await generate(e.data.images,e.data.quality,id,e.data.cpu,e.data.forceCPU)}catch(err){postMessage({id,type:'error',message:err?.message||String(err)})}};
