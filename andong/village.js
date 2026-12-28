// Miniature, not-to-scale Andong. All solids use instanced geometry.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
export const layout=[
  [[-8.15,4.65],[-6.55,.72],[-4.65,-3.45],[2.35,-2.05],[6.55,-4.55],[7.38,.35],[3.72,4.6]],
  [[3.72,4.6],[-6.8,2.85],[-4.5,-1.55],[3.5,-4.1],[7.45,.25],[-.33,2.15],[3.72,4.6]],
  [[3.72,4.6],[7.5,.6],[4.4,-4.1],[-4.9,-3.1],[-6.4,.75],[-8.15,4.65]]
];
export const bends=[
  [[[-7.35,3.7],[-6.91,2.3]],[[-5.3,-.16],[-5.25,-2.2]],[[-3.56,-2.55],[-2.85,-2.5],[.34,-2.5],[1.35,-2.46]],[[4.08,-2.6],[4.74,-3.95]],[[7.79,-3.8],[8.18,-2.24],[7.55,-1.04]],[[6.47,1.25],[6.16,2.7],[5.32,4.1]]],
  [[[2.05,4.95],[1.08,5.05],[-2.6,5.05],[-4.38,4.9],[-5.6,3.52]],[[-6.8,1.35],[-5.26,.49]],[[-3.65,-2.45],[-2.85,-2.5],[.35,-2.5],[1.57,-2.7]],[[5.5,-3.7],[6.65,-2.3]],[[6.8,1.47],[5.1,2.18],[2.44,2.15]],[[1.8,2.15],[2.66,2.48]]],
  [[[5.52,3.92],[6.6,2.23]],[[7.45,-1.42],[6.3,-3.35]],[[2.61,-2.8],[.58,-2.5],[-3.22,-2.5]],[[-5.18,-1.98],[-5.91,-.8]],[[-6.95,2.4],[-7.2,3.8]]]
];
export const curve=pts=>new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)),false,'catmullrom',.37);
const snow=0xf7fcff,wood=0x955638,red=0xc94733,roof=0x314966,teal=0x138e83,glass=0x3b7292,lit=0xffc051;
const shapes={
 b:()=>new T.BoxGeometry(),r:()=>new T.CylinderGeometry(.5,.5,1,12),
 p:()=>new T.CylinderGeometry(.02,.55,1,5),o:()=>new T.DodecahedronGeometry(.5),s:()=>new T.SphereGeometry(.5,10,7)
};
export function model(){
 const batches={},origin=new T.Matrix4(),pose=new T.Object3D();
 let seed=1241;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function at(x,y,z,a,scale,fn){
   const old=origin.clone();
   origin.multiply(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(scale,scale,scale)).setPosition(x,y,z));
   fn();origin.copy(old);
 }
 function put(type,x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz,'YXZ');pose.updateMatrix();
   (batches[type]??=[]).push([origin.clone().multiply(pose.matrix),c]);
 }
 const b=(...a)=>put('b',...a),o=(...a)=>put('o',...a),r=(...a)=>put('r',...a);
 function finish(){
   const root=new T.Group(),mat=new T.MeshLambertMaterial(),color=new T.Color();
   for(const [type,ary] of Object.entries(batches)){
     const mesh=new T.InstancedMesh(shapes[type](),mat,ary.length);
     ary.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.set(c))});
     mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);
   }
   return root;
 }
 function pine(x,y,z,size){
   at(x,y,z,rand()*6,size,()=>{
     b(0,.24,0,.14,.5,.14,wood);
     const dark=[0x147368,0x286476,0x128780,0x256356][Math.floor(rand()*4)];
     for(let k=0;k<3;k++){
       const w=.88-k*.16;
       put('p',0,.59+k*.27,0,w,.78,w,dark);
       put('p',0,.72+k*.27,0,w*.86,.66,w*.86,snow);
     }
   });
 }
 function roundTree(x,y,z,size,c=0xe18748){
   at(x,y,z,.3,size,()=>{b(0,.55,0,.13,1,.13,wood);o(0,1,0,.85,.98,.88,c);o(-.06,1.27,0,.76,.53,.78,snow)});
 }
 function village(day,ids,depth=1){
   const river=z=>-.75-1.14*Math.cos((z/depth+1.25)*.65)+.27*Math.sin(z/depth*1.4);
   const half=z=>1.1+.37*(1+Math.sin(.96*z/depth+.6));
   const step=.46,tracks=layout[day].slice(1).map((p,i)=>curve([layout[day][i],...bends[day][i],p].map(([x,z])=>[x,z*depth])).getPoints(40));
   const near=(x,z)=>layout[day].some(([u,v])=>(u-x)**2+(v*depth-z)**2<3.4)||tracks.some(a=>a.some(p=>(p.x-x)**2+(p.z-z)**2<.72));
   const spanZ=Math.ceil(Math.max(23,10.5*depth));
   // A winding river, shelves of ice, voxel riverbanks and tiny wavelets.
   for(let j=-Math.ceil(spanZ/step);j<=Math.ceil(spanZ/step);j++){
     const z=j*step,center=river(z),span=half(z);
     for(const side of [-1,1]){
       const edge=Math.round((center+side*span)/step)*step;
       const x=edge+side*14;
       b(x,-.76,z,28,.94,step+.002,0x7392ac);
       b(x,-.37,z,28.02,.48,step+.002,side<0?0x9bbbc5:0x99b7d2);
       b(x,-.085,z,28.08,.17,step+.002,0xe1f1ff);
       if(rand()<.51){
         const a=edge-side*.12,w=.18+.29*rand();
         o(a,-.36,z,w,.39,w,0x769aa9);o(a,-.25,z,w*.93,.24,w,snow);
       }
       if(rand()<.4)b(edge-side*.2,-.44,z,.4,.024,.45,0x85ebed);
     }
     for(let k=0;k<4;k++)b(center+(rand()-.5)*(span*2-.8),-.426,z+rand()*.27,.08+rand()*.36,.014,.028,k===0?0xbaf8fb:0x61dce8);
   }
   b(0,-.51,0,56,.13,2*spanZ+1,0x37b8d8);
   // Space out destinations vertically in portrait mode, keeping houses square.
   const cabins=[[-8.6,-4.72,.48],[-7.4,-5.63,-.3],[-6.9,-4.08,.26],[9.37,4.55,.61],[8.2,5.25,.48],[8.5,3.65,-.18],[4.2,-6.7,-.58],[2.9,-6.4,.2],[-4.45,6.72,.2],[-5.6,7.6,.47],[4.57,.43,-.55],[3.38,.46,-.55],[-9.51,1.59,.32],[9.19,-2.3,-.2],[10.2,-1.4,-.33]].filter(([x,z])=>!near(x,z*depth));
   for(let j=-spanZ;j<=spanZ;j++)for(let i=-22;i<=22;i++){
     const x=i*1.04,z=j*1.04;
     if(Math.abs(x-river(z))<half(z)+.72||near(x,z)||Math.abs(z-2.15*depth)<.75&&Math.abs(x)<4)continue;
     if(cabins.some(([u,v])=>(u-x)**2+(v*depth-z)**2<1.07))continue;
     if(day!==2&&Math.abs(x-2.35)<2.35&&Math.abs(z+2.05*depth-.56)<1)continue;
     const far=Math.max(Math.abs(x)-8.7,Math.abs(z)-6.1*depth);
     const h=Math.min(3.55,Math.max(0,Math.floor((far*.48+.36+Math.sin(x*.91+z*.23)*.75+Math.cos(z*1.12)*.43)*2.5)*.34));
     if(h>0){b(x,h/2-.065,z,1.041,h+.05,1.041,0x97b6ce);b(x,h-.07,z,1.05,.14,1.05,0xe2effb)}
     const dice=rand();
     if(dice<(far<-.7?.39:.65)){
       const a=x+rand()*.44-.22,q=z+rand()*.44-.22,sc=.46+rand()*.68;
       if(rand()<.88)pine(a,h,q,sc);else roundTree(a,h,q,sc);
     }else if(dice<.86){o(x,h+.062,z,.44,.21,.44,0xbacfdf);o(x+.25,h+.08,z+.21,.3,.22,.29,snow)}
   }
   for(const [x,z,a] of cabins)at(x,0,z*depth,a,.62,()=>cabin(rand()<.6?roof:0xd5643c));
   bridge(-2.5*depth,false,-1.38);bridge(2.15*depth,true,-.32);
   if(day===1)bridge(5.05*depth,false,-.72);
   for(let z=-7*depth;z<7*depth;z+=.85){
     for(const side of [-1,1]){
       const x=river(z)+side*(half(z)+.51);
       if(near(x,z)||Math.abs(z-2.15*depth)<.88||Math.abs(z+2.5*depth)<1)continue;
       if(rand()<.55)pine(x,0,z,.41+rand()*.35);else lamp(x,z);
     }
   }
   for(let i=-7;i<=7;i++){
     const x=i*2.12,z=-7.45*depth-2.85-rand()*1.1;
     if(Math.abs(x-river(z))<1.8)continue;
     const h=2+rand()*3.5;
     put('p',x,h/2,z,4.9,h,5,0x89b3c9);put('p',x,h*.71,z,3,h*.63,3.08,snow);
   }
   if(day===0)railway(2.33,.62-2.05*depth);
   ids.forEach((id,i)=>{
     if(i&&id===ids[0])return;
     const [x,z]=layout[day][i];
     if(id==='bridge')return;
     at(x,.04,z*depth,({hotel:-.48,train:-.12,aden:.42,mammoth:-.51,mujumu:.49,home:.5,memil:.34,hanji:-.34,dosan:-.29})[id]??-.38,1,()=>landmark(id));
   });
   for(const [x,v] of [[-4.05,2.58],[5.77,5.35],[1.4,-4.61]]){
     const z=v*depth;if(near(x,z))continue;
     at(x,0,z,.36,1,()=>{
       o(0,.22,0,.44,.48,.44,snow);o(0,.55,0,.34,.34,.34,snow);
       r(0,.42,0,.37,.07,.37,red);r(0,.72,0,.32,.13,.32,roof);r(0,.67,0,.46,.043,.46,roof);
       b(0,.53,.17,.06,.07,.13,0xff782e);for(const t of [-1,1])o(t*.07,.59,.14,.04,.04,.04,roof)
     });
   }
   return finish();
 }
 function lamp(x,z){
   b(x,.35,z,.06,.7,.06,roof);b(x,.75,z,.17,.2,.17,lit);b(x,.88,z,.22,.06,.22,roof);b(x,.93,z,.18,.07,.18,snow);
 }
 function bridge(z,hanok,mid){
   const w=5.15;
   b(mid,-.085,z,w,.23,.97,hanok?wood:0x8199ae);
   for(let i=0;i<=24;i++){
     const x=mid+(i-12)*w/24;
     if(hanok)b(x,.035,z,.198,.05,.91,0xd38755);
     if(!(i%3))for(const s of [-1,1]){
       b(x,-.038,z+s*.49,.1,.71,.1,hanok?red:roof);
       b(x,.34,z+s*.49,.13,.065,.13,snow);
     }
   }
   for(const s of [-1,1]){
     b(mid,.23,z+s*.49,w,.063,.074,hanok?red:roof);
     b(mid,.27,z+s*.49,w,.038,.08,snow);
   }
   if(hanok)at(mid,.06,z,.01,.89,()=>{for(const i of [-1,1])for(const j of [-1,1])b(i*.59,.51,j*.51,.1,1,.1,red);tile(0,1,0,1.85,1.62)});
 }
 function tile(x,y,z,w,d){
   b(x,y,z,w*.94,.15,d*.91,teal);
   for(let k=0;k<5;k++){
     const ww=w-k*w*.133,dd=d-k*d*.188;
     b(x,y+.13+k*.105,z,ww,.136,dd,roof);
     if(k>0)b(x,y+.195+k*.105,z,ww*.94,.044,dd*.96,snow);
     if(!k)for(const i of [-1,1])for(const j of [-1,1])b(x+i*(w*.46),y+.235,z+j*d*.42,w*.18,.1,d*.2,roof,0,i*.32);
   }
   b(x,y+.7,z,w*.59,.103,.138,roof);b(x,y+.77,z,w*.62,.058,.14,snow)
 }
 function hanok(){
   b(0,.17,0,2.52,.33,1.63,0xabb9c8);b(0,.36,0,2.54,.12,1.65,0xc88b52);
   b(0,.72,0,2.09,.74,1.17,0xffe4b9);
   for(let j=-2;j<=2;j++){
     for(const s of [-1,1])b(j*.51,.74,.66*s,.088,.9,.085,red);
     if(j<2){b(j*.51+.26,.737,.612,.37,.52,.07,wood);for(let i=0;i<3;i++)b(j*.51+.14+.12*i,.78,.656,.09,.36,.018,lit)}
   }
   for(let j=0;j<3;j++)b(0,.06+j*.1,1.026-j*.09,.9,.13,.4,0xd1d7da);
   tile(0,1.16,0,2.75,1.87)
 }
 function cabin(c,store=false){
   b(0,.51,0,1.65,1,1.33,0xffdda6);b(0,.1,0,1.71,.2,1.36,wood);
   for(const i of [-1,1]){
     b(i*.5,.53,.681,.39,.46,.055,wood);b(i*.5,.54,.715,.32,.36,.023,lit);
     b(i*.5,.54,.733,.04,.36,.01,wood);b(i*.825,.59,0,.05,.44,.77,glass);
     b(i*.436,1.28,0,1.13,.19,1.7,c,0,-.56*i);
     b(i*.436,1.398,0,1.06,.12,1.67,snow,0,-.56*i);
     if(!store)b(i*.65,1.38,-.36,.24,.68,.29,wood)
   }
   b(0,.4,.69,.38,.8,.06,c);
   if(store)for(let i=-4;i<=4;i++){
     b(i*.2,1.008,.865,.201,.109,.39,i%2?snow:c,0,0,.3);b(i*.2,.9,1.035,.201,.128,.055,i%2?snow:c)
   }
 }
 function railway(x,z){
   for(const s of [-1,1])b(x,.048,z+s*.165,3.96,.055,.043,roof);
   for(let i=-10;i<=10;i++)b(x+i*.19,.026,z,.087,.04,.53,wood);
   for(let j=-1;j<=1;j++){
     const xx=x+j*1.13;
     b(xx,.38,z,1.048,.47,.53,0xf04834);
     b(xx,.5,z,1.055,.22,.541,0xffde99);
     b(xx,.69,z,1.09,.113,.59,snow);
     for(const i of [-1,0,1])b(xx+.31*i,.504,z,.236,.18,.567,0x234567);
     for(const i of [-1,1]){b(xx+i*.32,.16,z,.2,.18,.52,roof);b(xx+i*.518,.47,z,.045,.24,.43,glass)}
   }
 }
 function landmark(id){
   switch(id){
    case 'hotel':case 'home':{
      const h=id==='hotel'?2.16:1.45;
      for(let i=-1;i<=1;i++){
       const height=h-Math.abs(i)*.44;
       b(i*.74,height/2,.18*!i,.75,height,1.16,0xffead3);
       for(let f=.39;f<height-.1;f+=.402){
         b(i*.74,f,.18*!i,.776,.242,1.18,i?glass:roof);
         for(const a of [-1,0,1])b(i*.74+a*.208,f,.18*!i+.609,.128,.169,.023,(i+a+Math.round(f*10))%3?lit:0x91c9e0)
       }
       b(i*.74,height,.18*!i,.858,.135,1.25,roof);
       b(i*.74,height+.115,.18*!i,.877,.126,1.27,snow)
      }
      b(0,.54,.9,1.19,.105,.5,0xf49933);
      if(id==='hotel'){
       b(0,h+.46,.23,.66,.62,.24,0x215dd2);
       for(const i of [-1,1])b(.13*i,h+.46,.36,.087,.4,.042,snow);
       b(0,h+.46,.36,.24,.084,.042,snow);
      }
      break
    }
    case 'train':at(0,0,-.5,.12,.78,()=>{cabin(0xd45a36);r(0,1.44,.86,.5,.079,.5,roof,0,0,Math.PI/2);b(0,1.47,.92,.03,.19,.04,snow)});break;
    case 'aden':
     b(0,.56,0,2.06,1.1,1.41,0xd18a52);b(0,.61,0,2.085,.79,1.43,0x397695);
     for(let i=-3;i<=3;i++){b(.301*i,.61,.73,.049,.85,.05,0xffd69a);b(.301*i,.86,.747,.18,.24,.02,0xffd57a)}
     b(0,1.12,0,2.32,.172,1.65,wood);b(0,1.25,0,2.37,.13,1.67,snow);
     for(let i=-4;i<=4;i++)b(.237*i,1,.86,.239,.124,.46,i%2?snow:0xda5724,0,0,.32);
     r(0,1.36,0,1.02,.07,1.02,0xb17749);r(0,1.65,0,.736,.55,.736,0xff971c);r(0,1.93,0,.745,.07,.745,snow);r(0,1.966,0,.61,.024,.61,0x633a28);
     for(let i=-1;i<2;i++)b(.405+.17*!i,1.65+.167*i,0,.24,.113,.11,0xff9510);
     break;
    case 'hanji':case 'hahoe':case 'dosan':case 'mujumu':case 'byeong':case 'memil':
     hanok();break;
    case 'wish':
     b(0,.82,0,.4,1.64,.36,wood);
     for(let i=0;i<8;i++){
       const t=i*Math.PI/4,x=Math.sin(t),z=Math.cos(t);
       b(x*.44,1.37,z*.44,.11,1.44,.12,wood,t+Math.PI/2,.7);
       o(x*.58,1.83+rand()*.3,z*.58,1.2,1.05,1.1,0x277260);
       o(x*.58,2.2,z*.58,1.15,.64,1.08,snow);
       b(x*.97,.4,z*.97,.093,.81,.09,wood);
       for(let a=-1;a<=1;a++)b(Math.sin(t+.21*a)*.96,.59,Math.cos(t+.21*a)*.96,.13,.34,.05,a?0xffab88:snow,t,a*.27);
     }o(0,2.4,0,1.61,1,1.6,snow);break;
    case 'walk':at(0,0,0,-.25,.81,()=>cabin(teal));break;
    case 'chicken':case 'galbi':
     cabin(0xde3926,true);
     for(const i of [-1,1]){b(i*1.05,.66,.66,.055,1.32,.055,wood);put('s',1.05*i,1.12,.74,.34,.46,.34,0xf04b28)}break;
    case 'mammoth':
     cabin(0xe47e23,true);o(0,1.92,0,1.12,.58,.62,0xec903e);
     for(let i=-1;i<=1;i++)b(i*.234,2.124,.106,.061,.178,.314,0xffdd96,.31);break;
   }
 }
 function car(){
   b(0,.291,0,.51,.298,.893,0xff8a0b);b(0,.487,-.07,.455,.24,.532,0x25466a);
   b(0,.634,-.07,.475,.085,.59,0xffb025);b(0,.324,.453,.4,.09,.021,snow);
   for(const i of [-1,1]){
     b(i*.23,.485,-.01,.025,.27,.046,0xf8990b);
     for(const j of [-1,1])r(i*.26,.17,.285*j,.235,.091,.235,0x223753,0,Math.PI/2)
   }
   return finish()
 }
 return {village,car}
}
