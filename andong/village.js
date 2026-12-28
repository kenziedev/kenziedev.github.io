// Local azimuthal approximation in km. X is east and Z is south.
// Static elevation: Mapzen Terrain Tiles. Water: ESA WorldCover + OpenFreeMap.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import {relief,roads64,fine64} from './relief.js';
const east=111.195*Math.cos(36.6*Math.PI/180);
export const xy=([lat,lng])=>[(lng-128.69)*east,(36.56-lat)*111.195];
export const point=p=>xy([p.lat,p.lng]);
export const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
export const mix=(a,b,k)=>a+(b-a)*k;
async function inflate(str,json=false){
 const z=Uint8Array.from(atob(str),c=>c.charCodeAt(0));
 let data;
 if(typeof DecompressionStream!=='undefined') data=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
 else data=(await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js')).unzlibSync(z);
 return json?JSON.parse(new TextDecoder().decode(data)):data;
}
const makeGrid=async d=>{
 const a=xy([d.north,d.west]),b=xy([d.south,d.east]);
 const h=await inflate(d.data),sx=d.w/(b[0]-a[0]),sz=d.h/(b[1]-a[1]);
 return {at(x,z){const i=Math.floor((x-a[0])*sx),j=Math.floor((z-a[1])*sz);return i>=0&&j>=0&&i<d.w&&j<d.h?h[j*d.w+i]:-1}};
};
const origin=xy([36.79,128.435]),end=xy([36.455,128.91]);
function geoPoint(q,n){return [mix(origin[0],end[0],q[0]/n),mix(origin[1],end[1],q[1]/n)]}
const layers=()=>Array.from({length:6},()=>new Path2D());
function append(path,pts,n){
 let first=true;
 for(const q of pts){let [x,z]=geoPoint(q,n);if(first)path.moveTo(x,z);else path.lineTo(x,z);first=false}
}
export async function atlas(){
 const [detail,region,[roads,water,rivers],fine]=await Promise.all([makeGrid(relief.detail),makeGrid(relief.region),inflate(roads64,true),inflate(fine64,true)]);
 const map=layers(),town=layers(),lakes=new Path2D(),streams=new Path2D();
 for(const [rank,pts] of roads)append(map[rank],pts,4096);
 for(const [rank,pts] of fine)append(town[rank],pts,65536);
 for(const polygon of water)for(const ring of polygon){append(lakes,ring,4096);lakes.closePath()}
 for(const pts of rivers)append(streams,pts,4096);
 const raster=document.createElement('canvas');raster.width=raster.height=1024;
 const ctx=raster.getContext('2d',{willReadFrequently:true});
 const sx=1024/(end[0]-origin[0]),sy=1024/(end[1]-origin[1]);
 ctx.setTransform(sx,0,0,sy,-origin[0]*sx,-origin[1]*sy);
 ctx.strokeStyle='red';ctx.lineWidth=.10;
 for(const p of [...map,...town])ctx.stroke(p);
 ctx.fillStyle='#00ff00';ctx.fill(lakes,'evenodd');ctx.strokeStyle='#00ff00';ctx.lineWidth=.07;ctx.stroke(streams);
 const mask=ctx.getImageData(0,0,1024,1024).data;
 function sample(x,z,u){
   let n=u<.78?detail.at(x,z):-1;if(n<0)n=region.at(x,z);
   const i=Math.floor((x-origin[0])*sx),j=Math.floor((z-origin[1])*sy),p=i>=0&&i<1024&&j>=0&&j<1024?4*(i+j*1024):-1;
   const wet=n===0||(p>=0&&mask[p+1]>146&&mask[p+3]>65),street=p>=0&&mask[p]>155;
   return {wet,street,height:n>0?(n-1)*8:0,unknown:n<0};
 }
 return {sample,map,town,lakes,streams};
}

// Face tints give each voxel a clean, flat, illustrated edge even without a GPU shadow map.
function cube(){
 const g=new T.BoxGeometry(1,1,1),c=[],n=g.attributes.normal;
 for(let j=0;j<n.count;j++){
  const t=n.getY(j)>.5?[1,1,1]:n.getX(j)>.5?[.57,.65,.78]:n.getZ(j)>.5?[.82,.84,.91]:[.66,.74,.83];
  c.push(...t)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g;
}
const geometry=cube(),material=new T.MeshBasicMaterial({vertexColors:true});
export function model(draw){
 const v=[];
 draw((x,y,z,a,b,c,col)=>v.push([x,y,z,a,b,c,col]));
 const m=new T.InstancedMesh(geometry,material,v.length),mat=new T.Matrix4(),tint=new T.Color();
 v.forEach(([x,y,z,a,b,c,col],i)=>{
  mat.makeScale(a,b,c).setPosition(x,y,z);m.setMatrixAt(i,mat);m.setColorAt(i,tint.setHex(col))
 });
 m.frustumCulled=false;return m;
}
function hash(i,j,k=0){
 let n=Math.imul(i+2311,0x45d9f3b)^Math.imul(j+1719,0x49af2b1)^Math.imul(k+2,0x6c8e9cf5);
 n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;
}
const snow=[0xf3fbff,0xeaf6ff,0xe1f2ff,0xf7fcff],blue=[0x46c5e0,0x48c9df,0x52d1e6,0x50c7ea],
 green=[0xa3d9cc,0xb3e1d2,0xb6e6d8,0xadddd1],pine=[0x168a82,0x278878,0x287565,0x297e8b,0x0d757d],
 roof=[0xf78a58,0x547a96,0xe16455,0x7590b5,0xe6ad45];
export function landscape(data,cx,cz,u,r){
 return model(box=>{
 const i0=Math.floor(cx/u),j0=Math.floor(cz/u);
 for(let i=i0-r;i<=i0+r;i++)for(let j=j0-r;j<=j0+r;j++){
  const x=i*u,z=j*u,{height,wet,street,unknown}=data.sample(x,z,u);
  const rnd=k=>hash(i,j,k),t=Math.floor(rnd(0)*4);
  const level=cap(Math.floor((height-(u>.8?90:75))/(u>.8?110:58)),0,10);
  const h=wet?-.17:street?0:level*.235;
  const color=unknown?0xcde4f6:wet?blue[t]:level>=1&&level<5&&!street?green[t]:snow[t];
  const b=(dx,y,dz,w,d,l,c)=>box(x+dx*u,(h+y)*u,z+dz*u,w*u,d*u,l*u,c);
  box(x,(h-3)*u*.5,z,u*1.001,(3+h)*u,u*1.001,color);
  if(unknown)continue;
  if(wet){
   if(rnd(4)>.81)b(0,.015,0,.64,.03,.105,0xb6f8ff);
   continue;
  }
  if(rnd(7)<.12)b(.08,.015,.04,.44,.03,.35,level>0?0xe0f4ef:0xd1e8f6);
  if(rnd(2)<(street?.028:level>0?.12:.036)){
   const f=.57+rnd(6)*.55,leaf=pine[Math.floor(rnd(8)*pine.length)];
   b(.15,.022,.13,.86*f,.042,.72*f,0x9ebfcc);
   b(0,.24*f,0,.2*f,.5*f,.2*f,0x855449);
   for(let k=0;k<3;k++){
    const w=(.87-.235*k)*f,top=(.45+.35*k)*f;
    b(0,top,0,w,.31*f,w,leaf);
    b(0,top+.205*f,0,w*.91,.136*f,w*.91,0xf9fdff);
   }
   b(0,1.48*f,0,.21*f,.25*f,.21*f,0xfffdff);
  }else if(street&&rnd(3)<.139){
   const f=.46+rnd(4)*1.02,top=roof[Math.floor(rnd(6)*5)];
   b(.12,.03,.1,.89,.052,.8,0xadc2d7);
   b(0,f*.5,0,.66,f,.61,0xffedce);
   b(0,f+.06,0,.8,.18,.72,top);b(0,f+.18,0,.72,.1,.6,0xfffbef);
   b(0,f*.51,.31,.32,.2,.026,0x5787a4);
  }
 }
 });
}
