function pix(im,x,y){const ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=im.w-1||iy>=im.h-1)return NaN;const a=x-ix,b=y-iy,i=iy*im.w+ix,d=im.d;return (d[i]*(1-a)+d[i+1]*a)*(1-b)+(d[i+im.w]*(1-a)+d[i+im.w+1]*a)*b}
const offsets=[];for(let y=-6;y<=6;y+=2)for(let x=-6;x<=6;x+=2)offsets.push([x,y]);
function descriptor(im,x,y,a=1,b=0){let d=[],sum=0,sq=0;for(const [u,v] of offsets){const z=pix(im,x+a*u-b*v,y+b*u+a*v);if(!Number.isFinite(z))return null;d.push(z);sum+=z;sq+=z*z}const m=sum/d.length,sd=Math.sqrt(Math.max(0,sq/d.length-m*m));if(sd<3.5)return null;return {d:d.map(v=>(v-m)/sd),sd}}
function corner(im,x,y){let a=0,b=0,c=0;for(let j=-3;j<=3;j+=2)for(let i=-3;i<=3;i+=2){const gx=pix(im,x+i+1,y+j)-pix(im,x+i-1,y+j),gy=pix(im,x+i,y+j+1)-pix(im,x+i,y+j-1);a+=gx*gx;b+=gx*gy;c+=gy*gy}return (a+c-Math.hypot(a-c,2*b))/2}
function features(im,box){const cx=box.x,cy=box.y,ca=Math.cos(box.r),sa=Math.sin(box.r),w=Math.max(30,box.w*.90),h=Math.max(30,box.h*.90),out=[],candidates=[];for(let j=0;j<5;j++)for(let i=0;i<5;i++){let best=null;for(let v=0;v<5;v++)for(let u=0;u<5;u++){const dx=((i+(u+.5)/5)/5-.5)*w,dy=((j+(v+.5)/5)/5-.5)*h,x=cx+ca*dx-sa*dy,y=cy+sa*dx+ca*dy;if(x<10||y<10||x>im.w-11||y>im.h-11)continue;const s=corner(im,x,y);if(s>55&&(!best||s>best.s)){const d=descriptor(im,x,y);if(d)best={x,y,s,d:d.d}}}if(best)candidates.push(best)}candidates.sort((a,b)=>b.s-a.s);for(const f of candidates){if(out.every(p=>Math.hypot(p.x-f.x,p.y-f.y)>9))out.push(f);if(out.length===25)break}return out}
function apply(t,p){return {x:t.a*p.x-t.b*p.y+t.x,y:t.b*p.x+t.a*p.y+t.y}}
const ident=()=>({a:1,b:0,x:0,y:0});
function corr(im,f,x,y,a,b){let sum=0,sq=0,dot=0,i=0;for(const [u,v] of offsets){const z=pix(im,x+a*u-b*v,y+b*u+a*v);if(!Number.isFinite(z))return -1;sum+=z;sq+=z*z;dot+=z*f.d[i++]}const sd=Math.sqrt(Math.max(0,sq/i-(sum/i)**2));return sd<3.5?-1:dot/(i*sd)}
function match(im,f,t,radius){const p=apply(t,f);let best={s:-1,x:p.x,y:p.y},scores=[];function tryAt(x,y){const s=corr(im,f,x,y,t.a,t.b);if(s>best.s)best={x,y,s};return s}const step=radius<=10?1:2;for(let dy=-radius;dy<=radius;dy+=step)for(let dx=-radius;dx<=radius;dx+=step){const x=p.x+dx,y=p.y+dy,s=tryAt(x,y);scores.push({x,y,s})}const b0={...best};for(let j=-1;j<=1;j+=.5)for(let i=-1;i<=1;i+=.5)tryAt(b0.x+i,b0.y+j);let second=-1;for(const q of scores)if(Math.hypot(q.x-best.x,q.y-best.y)>5)second=Math.max(second,q.s);if(best.s<.72||best.s-second<.025)return null;return {p:f,q:best}}
function fitSimilarity(ms){let px=0,py=0,qx=0,qy=0;for(const m of ms){px+=m.p.x;py+=m.p.y;qx+=m.q.x;qy+=m.q.y}const n=ms.length;px/=n;py/=n;qx/=n;qy/=n;let a=0,b=0,d=0;for(const m of ms){const x=m.p.x-px,y=m.p.y-py,u=m.q.x-qx,v=m.q.y-qy;a+=x*u+y*v;b+=x*v-y*u;d+=x*x+y*y}if(d<30)return null;a/=d;b/=d;return {a,b,x:qx-a*px+b*py,y:qy-b*px-a*py}}
function err(t,m){const p=apply(t,m.p);return Math.hypot(p.x-m.q.x,p.y-m.q.y)}
function plausible(t,prior,center){if(!t)return false;const s=Math.hypot(t.a,t.b),old=Math.hypot(prior.a,prior.b),ang=Math.atan2(t.b,t.a)-Math.atan2(prior.b,prior.a),p=apply(t,center),q=apply(prior,center);return s>=.45&&s<=2.3&&s/old>=.78&&s/old<=1.28&&Math.abs(Math.atan2(Math.sin(ang),Math.cos(ang)))<.34&&Math.hypot(p.x-q.x,p.y-q.y)<32}
function estimate(im,fs,prior,center,radius=15){const ms=fs.map(f=>match(im,f,prior,radius)).filter(Boolean);if(ms.length<4)return null;let best=[],score=-Infinity;for(let i=0;i<ms.length;i++)for(let j=i+1;j<ms.length;j++){if(Math.hypot(ms[i].p.x-ms[j].p.x,ms[i].p.y-ms[j].p.y)<18)continue;const t=fitSimilarity([ms[i],ms[j]]);if(!plausible(t,prior,center))continue;const inliers=ms.filter(m=>err(t,m)<3.4),value=inliers.length*10-inliers.reduce((s,m)=>s+err(t,m),0);if(value>score){score=value;best=inliers}}if(best.length<4||best.length<ms.length*.60||best.length<fs.length*.25)return null;let extent=0;for(const a of best)for(const b of best)extent=Math.max(extent,Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y));if(extent<18)return null;const t=fitSimilarity(best);if(!plausible(t,prior,center))return null;return {t,count:best.length,error:best.reduce((s,m)=>s+err(t,m),0)/best.length,inliers:best}}
function stabilize(prev,next,center){const p=apply(prev,center),q=apply(next,center),distance=Math.hypot(p.x-q.x,p.y-q.y),s0=Math.hypot(prev.a,prev.b),s1=Math.hypot(next.a,next.b),a0=Math.atan2(prev.b,prev.a),a1=Math.atan2(next.b,next.a),da=Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0));if(distance<.7&&Math.abs(s1/s0-1)<.007&&Math.abs(da)<.006)return prev;const k=distance>6?.88:distance>2?.68:.35,ang=a0+k*da,s=s0+k*(s1-s0),a=s*Math.cos(ang),b=s*Math.sin(ang),x=p.x+k*(q.x-p.x),y=p.y+k*(q.y-p.y);return {a,b,x:x-a*center.x+b*center.y,y:y-b*center.x-a*center.y}}


function compose(a,b){return {a:a.a*b.a-a.b*b.b,b:a.b*b.a+a.a*b.b,x:a.a*b.x-a.b*b.y+a.x,y:a.b*b.x+a.a*b.y+a.y}}
function inv(t){const d=t.a*t.a+t.b*t.b,a=t.a/d,b=-t.b/d;return {a,b,x:-a*t.x+b*t.y,y:-b*t.x-a*t.y}}
function mappedBox(a,t){const p=apply(t,a),s=Math.hypot(t.a,t.b);return {x:p.x,y:p.y,w:a.w*s,h:a.h*s,r:a.r+Math.atan2(t.b,t.a)}}
function makeTrack(im,a){const f=features(im,a);if(f.length<6)return null;return {anchor:a,first:{fs:f,t:ident()},keys:[],live:{fs:f,t:ident()},t:ident(),velocity:ident(),steps:0,miss:0,lastKey:0,count:f.length}}
function updateTrack(tr,im){
 const a=tr.anchor,cur=tr.t,center=apply(cur,a);let candidate=null,source='flow';
 // Adjacent frames have almost identical texture, unlike the original lock frame.
 if(tr.miss<3){const v=tr.miss?ident():tr.velocity;
 const e=estimate(im,tr.live.fs,v,center,tr.miss?16:9);
 if(e&&e.error<2.8)candidate={t:compose(e.t,tr.live.t),e,ref:tr.live}}
 // Reacquire using trusted reference frames, not a random new patch.
 if(!candidate){source='keyframe';const refs=[...tr.keys].reverse().slice(0,2);refs.push(tr.first);
 for(const k of refs){const pred=compose(cur,inv(k.t)),p=apply(k.t,a);const e=estimate(im,k.fs,pred,p,tr.miss>3?24:18);
 if(e&&e.error<2.6&&e.count>=Math.max(5,Math.ceil(k.fs.length*.35))){candidate={t:compose(e.t,k.t),e,ref:k};break}}}
 if(!candidate){tr.miss++;return null}
 const t=candidate.t,p=apply(t,a),s=Math.hypot(t.a,t.b);
 if(!Number.isFinite(p.x+p.y+s)||s<.35||s>3.2||p.x<0||p.x>=im.w||p.y<0||p.y>=im.h){tr.miss++;return null}
 // Refresh only validated patches from the same surface. New features are restricted
 // to the currently tracked tattoo area; retain the original reference for recovery.
 let fs=[];for(const m of candidate.e.inliers){const q=m.q,d=descriptor(im,q.x,q.y);if(d)fs.push({x:q.x,y:q.y,s:m.p.s,d:d.d})}
 if(fs.length<18){for(const f of features(im,mappedBox(a,t))){if(fs.every(p=>Math.hypot(p.x-f.x,p.y-f.y)>9))fs.push(f);if(fs.length>=25)break}}
 if(fs.length<6){tr.miss++;return null}
 tr.velocity=source==='flow'&&tr.miss===0?compose(t,inv(cur)):ident();tr.t=t;tr.live={fs,t};tr.steps++;tr.miss=0;tr.count=candidate.e.count;
 if(tr.steps-tr.lastKey>=12&&candidate.e.count>=8&&candidate.e.error<1.6){tr.keys.push({fs,t});if(tr.keys.length>4)tr.keys.shift();tr.lastKey=tr.steps}
 return {t,count:candidate.e.count,error:candidate.e.error,source};
}


let CV=null;
function cvGray(im){const m=new CV.Mat(im.h,im.w,CV.CV_8UC1);for(let i=0;i<im.d.length;i++)m.data[i]=Math.round(im.d[i]);return m}
function cvFeatures(im,box,existing=[]){
 const cv=CV,gray=cvGray(im),mask=new cv.Mat(im.h,im.w,cv.CV_8UC1),out=new cv.Mat();mask.data.fill(0);
 try{const ca=Math.cos(box.r),sa=Math.sin(box.r),w=Math.max(14,box.w*.46),h=Math.max(14,box.h*.46);
 for(let y=Math.max(8,Math.floor(box.y-Math.hypot(w,h)));y<Math.min(im.h-8,Math.ceil(box.y+Math.hypot(w,h)));y++)for(let x=Math.max(8,Math.floor(box.x-Math.hypot(w,h)));x<Math.min(im.w-8,Math.ceil(box.x+Math.hypot(w,h)));x++){const dx=x-box.x,dy=y-box.y;if(Math.abs(dx*ca+dy*sa)<=w&&Math.abs(-dx*sa+dy*ca)<=h&&existing.every(p=>Math.hypot(p.x-x,p.y-y)>8))mask.data[y*im.w+x]=255}
 cv.goodFeaturesToTrack(gray,out,60,.006,7,mask,5,false,.04);
 const result=[];for(let i=0;i<out.data32F.length;i+=2){const x=out.data32F[i],y=out.data32F[i+1];if(Number.isFinite(x+y))result.push({x,y})}return result
 }finally{gray.delete();mask.delete();out.delete()}
}
function lkPairs(prev,next,pts){
 const cv=CV,mats=[];const keep=m=>{mats.push(m);return m};
 try{const a=keep(cvGray(prev)),b=keep(cvGray(next)),p=keep(cv.matFromArray(pts.length,1,cv.CV_32FC2,pts.flatMap(f=>[f.x,f.y]))),q=keep(new cv.Mat()),s=keep(new cv.Mat()),e=keep(new cv.Mat()),back=keep(new cv.Mat()),bs=keep(new cv.Mat()),be=keep(new cv.Mat());
 const win=new cv.Size(21,21),crit=new cv.TermCriteria(cv.TermCriteria_COUNT+cv.TermCriteria_EPS,25,.015);
 cv.calcOpticalFlowPyrLK(a,b,p,q,s,e,win,3,crit,0,.0001);
 cv.calcOpticalFlowPyrLK(b,a,q,back,bs,be,win,3,crit,0,.0001);
 const pairs=[];for(let i=0;i<pts.length;i++){if(!s.data[i]||!bs.data[i])continue;const x=q.data32F[2*i],y=q.data32F[2*i+1],bx=back.data32F[2*i],by=back.data32F[2*i+1];if(!Number.isFinite(x+y+bx+by)||x<3||y<3||x>=next.w-3||y>=next.h-3||Math.hypot(bx-pts[i].x,by-pts[i].y)>1.5||e.data32F[i]>32)continue;pairs.push({p:pts[i],q:{x,y}})}
 return pairs
 }finally{for(const m of mats)m.delete()}
}
function robustFlow(ms,center,total){
 if(ms.length<6||ms.length<total*.35)return null;let best=[],score=-Infinity;
 for(let i=0;i<ms.length;i++)for(let j=i+1;j<ms.length;j++){if(Math.hypot(ms[i].p.x-ms[j].p.x,ms[i].p.y-ms[j].p.y)<14)continue;const t=fitSimilarity([ms[i],ms[j]]);if(!t)continue;const s=Math.hypot(t.a,t.b),q=apply(t,center);if(s<.65||s>1.5||Math.abs(Math.atan2(t.b,t.a))>.5||Math.hypot(q.x-center.x,q.y-center.y)>100)continue;const inliers=ms.filter(m=>err(t,m)<2.8),v=inliers.length*10-inliers.reduce((a,m)=>a+err(t,m),0);if(v>score){score=v;best=inliers}}
 if(best.length<6||best.length<ms.length*.65)return null;
 let extent=0;for(const a of best)for(const b of best)extent=Math.max(extent,Math.hypot(a.p.x-b.p.x,a.p.y-b.p.y));if(extent<18)return null;
 const t=fitSimilarity(best);if(!t)return null;return {t,inliers:best,count:best.length,error:best.reduce((a,m)=>a+err(t,m),0)/best.length}
}
function makeCVTrack(im,a){
 const pts=cvFeatures(im,a);if(pts.length<8)return null;
 return {anchor:a,prev:im,pts,t:ident(),first:{im,pts,t:ident()},keys:[],step:0,miss:0,count:pts.length}
}
function updateCVTrack(tr,im){
 const a=tr.anchor,cur=tr.t;let e=null,ref={im:tr.prev,pts:tr.pts,t:cur};
 const tryRef=k=>robustFlow(lkPairs(k.im,im,k.pts),apply(k.t,a),k.pts.length);
 if(tr.miss<4)e=tryRef(ref);
 if(!e){for(const k of [...tr.keys].reverse().slice(0,2).concat([tr.first])){const m=tryRef(k);if(m&&m.count>=8&&m.error<1.9){ref=k;e=m;break}}}
 if(!e){tr.miss++;return null}
 const t=compose(e.t,ref.t),p=apply(t,a),s=Math.hypot(t.a,t.b);if(!Number.isFinite(p.x+p.y+s)||s<.35||s>3.2||p.x<0||p.x>=im.w||p.y<0||p.y>=im.h){tr.miss++;return null}
 // The tracked points are propagated only after a successful geometric consensus.
 let pts=e.inliers.map(m=>m.q);if(pts.length<24){const added=cvFeatures(im,mappedBox(a,t),pts);pts=pts.concat(added.slice(0,60-pts.length))}
 tr.prev=im;tr.pts=pts;tr.t=t;tr.step++;tr.miss=0;tr.count=e.count;
 if(tr.step%18===0&&e.count>=12&&e.error<1.5){tr.keys.push({im,pts,t});if(tr.keys.length>3)tr.keys.shift()}
 return {t,count:e.count,error:e.error};
}


let mode='js',track=null,session=0;
const send=(type,extra={})=>self.postMessage({type,...extra});
function probe(){
 const w=96,h=96,d=new Float32Array(w*h);let seed=19;for(let i=0;i<d.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d[i]=30+(seed>>>24)*.75}
 const im={w,h,d},pts=cvFeatures(im,{x:48,y:48,w:65,h:65,r:0});if(pts.length<8)throw Error('OpenCV feature test failed');
 const p=lkPairs(im,im,pts);if(p.length<6)throw Error('OpenCV flow test failed');
}
async function init(){
 if(new URL(self.location.href).searchParams.get('engine')==='js'){send('ready',{engine:'js'});return}
 try{
  self.importScripts('https://docs.opencv.org/4.9.0/opencv.js');
  let api=self.cv;
  if(api&&typeof api.then==='function'){
   // Emscripten thenables may resolve with themselves. Do not await the object directly.
   await new Promise((resolve,reject)=>{api.then(()=>resolve(),reject)});
   api=self.cv;
  }
  for(let n=0;n<50;n++){if(api&&typeof api.Mat==='function'&&typeof api.calcOpticalFlowPyrLK==='function'&&typeof api.goodFeaturesToTrack==='function'){CV=api;break}await new Promise(r=>setTimeout(r,100));api=self.cv}
  if(!CV)throw Error('OpenCV API unavailable');probe();mode='cv';send('ready',{engine:'cv'});
 }catch(e){mode='js';send('ready',{engine:'js',reason:String(e.message||e)})}
}
self.onmessage=e=>{
 const m=e.data;
 try{
  if(m.type==='clear'){session=m.session;track=null;return}
  if(m.type==='lock'){session=m.session;track=mode==='cv'?makeCVTrack(m.im,m.anchor):makeTrack(m.im,m.anchor);send('locked',{session,ok:!!track,count:track?.count||0});return}
  if(m.type==='frame'&&m.session===session&&track){const hit=mode==='cv'?updateCVTrack(track,m.im):updateTrack(track,m.im);send('result',{session,hit,pts:mode==='cv'?track.pts:track.live.fs.map(p=>({x:p.x,y:p.y}))});return}
 }catch(e){send('error',{session:m.session,reason:String(e.message||e)});}
};
init();
