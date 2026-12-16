"""Body Scan V10 proof: real neural encoder + decoder, no parametric surface.
Only synthetic fixture, never customer photographs. Outputs GLB and provenance.
"""
import argparse,base64,hashlib,json,os,time,urllib.request, pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import label, binary_fill_holes
from skimage.measure import marching_cubes
import trimesh
import onnxruntime as ort

ROOT=pathlib.Path(__file__).resolve().parent
MODEL_REV="6f63d20348a169e9a2f04bdd8c520816dd3200e0"
ENDPOINT=f"https://huggingface.co/cgb/triposr-onnx-webgpu/resolve/{MODEL_REV}/"
MODELS={
    "u2netp.onnx":("https://huggingface.co/edgetools/u2netp/resolve/main/u2netp.onnx","309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"),
    "triplane_q8.onnx":(ENDPOINT+"triplane_q8.onnx","7721f5a45e79e02de8c6e909c21fb8e922fd0b594038a8fc1cfefa42c79ad6d5"),
    "triplane_q8.onnx.data":(ENDPOINT+"triplane_q8.onnx.data","50bf9b1c1218dc2c7fb6051d0d2cb7a48a1c5f75cc86e67a9d0e09a931298e35"),
    "decoder.onnx":(ENDPOINT+"decoder.onnx","6ff43581f1d2b46aa61764c2729a8d33985b51cb6c8088cf36ffee3fd70355eb"),
}
def download(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,(url,digest) in MODELS.items():
        p=cache/name
        def ok():
            if not p.is_file(): return False
            with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()==digest
        if not ok():
            print("Download", name, flush=True)
            tmp=p.with_suffix(p.suffix+".part")
            req=urllib.request.Request(url,headers={"User-Agent":"MockLab-BodyScan/10"})
            with urllib.request.urlopen(req,timeout=180) as response,tmp.open("wb") as out:
                while data:=response.read(1024*1024):out.write(data)
            tmp.replace(p)
        if not ok(): raise RuntimeError("Model checksum mismatch: "+name)
def session(path):
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=min(4,os.cpu_count() or 1)
    opt.inter_op_num_threads=1
    return ort.InferenceSession(str(path),sess_options=opt,providers=["CPUExecutionProvider"])
def run(s,d):
    return s.run(None,{s.get_inputs()[0].name:d})
def cut(im,s):
    a=np.asarray(im.resize((320,320),Image.Resampling.BILINEAR),dtype=np.float32)/255
    a=((a-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)).transpose(2,0,1)[None]
    p=run(s,a)[0].reshape(320,320);p=(p-p.min())/max(float(p.max()-p.min()),1e-6)
    mask=p>.46
    labs,n=label(mask)
    counts=np.bincount(labs.ravel());counts[0]=0
    if not n: raise RuntimeError("Neural background removal found no subject")
    mask=binary_fill_holes(labs==counts.argmax())
    if not .025<mask.mean()<.91: raise RuntimeError("Invalid foreground coverage")
    alpha=Image.fromarray((mask*255).astype(np.uint8)).resize(im.size,Image.Resampling.BILINEAR)
    rgba=im.convert("RGBA");rgba.putalpha(alpha)
    return rgba
def frame(rgba):
    box=rgba.getchannel("A").point(lambda p:255 if p>128 else 0).getbbox()
    if not box:raise RuntimeError("Empty subject")
    cropped=rgba.crop(box);side=int(np.ceil(max(cropped.size)/.85))
    plate=Image.new("RGBA",(side,side),(128,128,128,255))
    plate.alpha_composite(cropped,((side-cropped.width)//2,(side-cropped.height)//2))
    plate=plate.convert("RGB").resize((512,512),Image.Resampling.LANCZOS)
    return plate
def features(tri,points):
    # coordinates in [-1,1]; align_corners=False, zero pad; XY XZ YZ.
    n=len(points);result=np.empty((n,120),np.float32)
    for plane,(u,v) in enumerate(((0,1),(0,2),(1,2))):
        fx=(points[:,u]+1)*32-.5;fy=(points[:,v]+1)*32-.5
        x=np.floor(fx).astype(np.int32);y=np.floor(fy).astype(np.int32)
        dx=fx-x;dy=fy-y
        feature=np.zeros((n,40),np.float32)
        for i,j,w in ((0,0,(1-dx)*(1-dy)),(1,0,dx*(1-dy)),(0,1,(1-dx)*dy),(1,1,dx*dy)):
            xx=x+i;yy=y+j;valid=(xx>=0)&(xx<64)&(yy>=0)&(yy<64)
            if valid.any():feature[valid]+=tri[plane,:,yy[valid],xx[valid]]*w[valid,None]
        result[:,plane*40:(plane+1)*40]=feature
    return result
def decode(dec,tri,points,batch=8192):
    dens=[];cols=[]
    for i in range(0,len(points),batch):
        out=run(dec,features(tri,points[i:i+batch]))
        a,b=out[0].reshape(-1),out[1].reshape(-1,3)
        dens.append(a);cols.append(b)
    return np.concatenate(dens),np.concatenate(cols)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--cache",type=pathlib.Path,default=ROOT/".model-cache")
    ap.add_argument("--out",type=pathlib.Path,required=True)
    ap.add_argument("--res",type=int,default=96)
    args=ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);download(args.cache)
    t=time.monotonic()
    import io
    raw=base64.b64decode((ROOT/"fixture.b64").read_text())
    im=Image.open(io.BytesIO(raw)).convert("RGB")
    rgba=cut(im,session(args.cache/"u2netp.onnx"))
    plate=frame(rgba);plate.save(args.out/"input.png");rgba.save(args.out/"cutout.png")
    x=(np.asarray(plate,dtype=np.float32)/255).transpose(2,0,1)[None]
    print("Neural encoder start",flush=True)
    enc=session(args.cache/"triplane_q8.onnx")
    tri=run(enc,x)[0].reshape(3,40,64,64).astype(np.float32)
    del enc
    assert np.isfinite(tri).all() and np.std(tri)>1e-5
    print("Encoder completed, seconds:",round(time.monotonic()-t),flush=True)
    dec=session(args.cache/"decoder.onnx")
    n=args.res
    grid=np.stack(np.meshgrid(*([np.linspace(-1,1,n,dtype=np.float32)]*3),indexing="ij"),axis=-1).reshape(-1,3)
    density=np.empty(len(grid),np.float32)
    for i in range(0,len(grid),8192):
        q=run(dec,features(tri,grid[i:i+8192]))[0].reshape(-1)
        density[i:i+len(q)]=q
        if i%131072==0:print("Neural volume",round(100*i/len(grid)), "%",flush=True)
    assert np.isfinite(density).all()
    print("Density range",float(density.min()),float(density.max()),flush=True)
    if not density.min()<25<density.max():raise RuntimeError("No learned isosurface at documented threshold")
    volume=density.reshape(n,n,n)
    v,f,_,_=marching_cubes(volume,25,allow_degenerate=False)
    coords=(v/(n-1)*2-1).astype(np.float32)
    mesh=trimesh.Trimesh(vertices=coords,faces=f,process=False)
    # Remove disconnected islands; never replace the geometry with a template.
    pieces=mesh.split(only_watertight=False)
    if not len(pieces):raise RuntimeError("No surface component")
    mesh=max(pieces,key=lambda m:len(m.faces))
    if len(mesh.faces)<200:raise RuntimeError("Too few learned triangles")
    # Mild Taubin smoothing after learned isosurface, preserving overall shape.
    trimesh.smoothing.filter_taubin(mesh,lamb=.42,nu=.46,iterations=5)
    mesh.fix_normals()
    _,rgb=decode(dec,tri,np.asarray(mesh.vertices,dtype=np.float32))
    mesh.visual.vertex_colors=np.column_stack((np.clip(rgb,0,1)*255,np.full(len(rgb),255))).astype(np.uint8)
    mesh.fix_normals()
    model=args.out/"model.glb"
    model.write_bytes(mesh.export(file_type="glb"))
    check=trimesh.load(model,force="scene")
    assert sum(len(g.faces) for g in check.geometry.values())>200
    proof={"engine":"TripoSR (local ONNX, no Tripo API)","model_revision":MODEL_REV,"source":"synthetic forearm image","input_sha256":hashlib.sha256(raw).hexdigest(),"model_sha256":hashlib.sha256(model.read_bytes()).hexdigest(),"mesh_faces":len(mesh.faces),"mesh_vertices":len(mesh.vertices),"field_min":float(density.min()),"field_max":float(density.max()),"seconds":round(time.monotonic()-t,2),"provider":"CPUExecutionProvider","inference":"passed","views":1,"grid_resolution":n}
    (args.out/"proof.json").write_text(json.dumps(proof,indent=2)+"\n")
    print(json.dumps(proof,indent=2),flush=True)
if __name__=="__main__":main()
