
let estimator=null,lib=null,activeSend=null;
self.onmessage=async e=>{
 const {id,w,h,rgba}=e.data,send=(type,extra={})=>self.postMessage({id,type,...extra});
 try{
 activeSend=send;
 if(!estimator){
 send('progress',{message:'Transformers.js yükleniyor…'});
 lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
 lib.env.allowLocalModels=false;lib.env.useBrowserCache=true;
 if(!self.navigator.gpu)throw Error('WebGPU bu arka plan işleminde desteklenmiyor.');
 const adapter=await self.navigator.gpu.requestAdapter();if(!adapter)throw Error('WebGPU adaptörü bulunamadı.');
 const dtype=adapter.features.has('shader-f16')?'q4f16':'q4';
 send('progress',{message:'Depth Anything V2 Small indiriliyor · '+dtype});
 estimator=await lib.pipeline('depth-estimation','onnx-community/depth-anything-v2-small',{device:'webgpu',dtype,progress_callback:p=>{if(p.status==='progress')activeSend('progress',{message:'Model indiriliyor · '+Math.round(p.progress||0)+'%',progress:p.progress});else if(p.status==='ready')activeSend('progress',{message:'Model hazır, derinlik hesaplanıyor…'})}});
 }
 send('progress',{message:'Derinlik hesaplanıyor…'});const t=performance.now(),rgb=new Uint8ClampedArray(w*h*3);
 for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2]}
 const out=await estimator(new lib.RawImage(rgb,w,h,3));let data,W,H;
 if(out.predicted_depth?.dims){const raw=out.predicted_depth;W=raw.dims.at(-1);H=raw.dims.at(-2);data=Float32Array.from(raw.data)}
 else if(out.depth){W=out.depth.width;H=out.depth.height;data=Float32Array.from(out.depth.data);if(data.length===W*H*3)data=Float32Array.from({length:W*H},(_,i)=>data[i*3])}
 if(!data||data.length!==W*H)throw Error('Derinlik çıktısı okunamadı.');
 self.postMessage({id,type:'result',w:W,h:H,data,ms:performance.now()-t},[data.buffer]);
 }catch(err){send('error',{message:String(err.message||err)})}
};
