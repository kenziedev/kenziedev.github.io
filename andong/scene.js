import * as T from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import {atlas,landscape,model,cap,mix,xy,point} from './village.js?v=pixel';
import {landmark,walker,vehicle} from './icons3d.js?v=plan3';

const $=s=>document.getElementById(s), TAU=2*Math.PI;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
function compile(leg){
 const pts=leg.points.map(xy),ds=[0];let length=0;
 for(let i=1;i<pts.length;i++){length+=dist(pts[i-1],pts[i]);ds.push(length)}
 const path=new Path2D();path.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)path.lineTo(...pts[i]);
 function at(t){
   const d=cap(t,0,1)*length;
   let lo=0,hi=ds.length-1;
   while(hi>lo+1){const m=(hi+lo)>>1;if(ds[m]<d)lo=m;else hi=m}
   const f=(d-ds[lo])/Math.max(.000001,ds[hi]-ds[lo]);
   return [mix(pts[lo][0],pts[hi][0],f),mix(pts[lo][1],pts[hi][1],f)];
 }
 return {...leg,pts,ds,path,at,length}
}
function journey(s){
 const parts=s.motion.map(compile);let span=0;
 for(const l of parts){
   l.start=span;span+=l.kind==='walk'?(parts.length===1?6800:4000):l.kind==='bus'?4200:cap(4400+Math.log1p(l.length)*730,4800,8800);l.end=span
 }
 for(const l of parts){l.start/=span;l.end/=span}
 return {parts,span,find(t){return parts.find(l=>t<l.end)||parts.at(-1)}};
}
function bus(b){
 b(0,.64,0,1.12,.78,2.32,0xf5ae37);b(0,1.21,0,1.1,.52,2.23,0x244265);
 b(0,1.54,0,1.16,.17,2.31,0xfff4d2);b(0,.53,1.168,1.13,.14,.05,0x34425a);
 for(const s of [-1,1]){
   for(const z of [-.74,.74])b(s*.5,.28,z,.25,.48,.45,0x283145);
   for(const z of [-.64,0,.64])b(s*.55,1.19,z,.05,.55,.09,0xffce53);
   b(s*.36,.75,1.18,.2,.15,.05,0xffffff)
 }
}
function renderLayer(parent,alpha){
 const r=new T.WebGLRenderer({antialias:false,alpha,powerPreference:'low-power'});
 r.setClearColor(0xc9e1f1,alpha?0:1);parent.appendChild(r.domElement);return r;
}
export async function start3d(api){
 const data=await atlas(),{days,world,pins,needle}=api;
 let journeys,positions;
 function refresh(){journeys=days.map(d=>d.map(journey));positions=days.map(d=>d.map(s=>point(s.place)))}
 refresh();
 const land=renderLayer(world,false),ink=document.createElement('canvas');world.append(ink);
 const pen=ink.getContext('2d'),front=renderLayer(world,true);
 const cam=new T.OrthographicCamera(-1,1,1,-1,.1,3500),terrainScene=new T.Scene(),top=new T.Scene();
 const models=new Map();
 function getIcon(id,i){const key=id+'-'+i;if(!models.has(key))models.set(key,model(box=>landmark(id,box)));return models.get(key)}
 const suv=model(vehicle),shuttle=model(bus),couple=[-1,-.5,0,.5,1].map(phase=>model(box=>walker(box,phase)));
 const shade=new T.Mesh(new T.CircleGeometry(1,12),new T.MeshBasicMaterial({color:0x172b50,transparent:true,opacity:.23,depthWrite:false}));
 shade.rotation.x=-Math.PI/2;
 const heart=model(b=>{
   ['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((row,j)=>[...row].forEach((ch,i)=>{if(+ch)b((i-3)*.064,(5-j)*.064,0,.066,.066,.08,i===1&&j===1?0xffb4c1:0xf44467)}))
 });
 const party=new T.Group();top.add(party);
 let day=-1,sel=0,target,trip,visible=false,view='area',w=0,h=0,dpr=1,ox=0,oy=0,roomW,roomH,small;
 let scale=36,angle=-.24,cx=0,cz=0,cos,sin,slope=.78,tree,old,seen=[],hitLines=[];
 let progress=0,running=false,following=false,auto=false,anim=0,previous=0,tween=null,changed=true,part=null,traveller,preview=false,first=false;
 const xyScreen=([x,z])=>[ox+scale*((x-cx)*cos-(z-cz)*sin),oy+scale*slope*((x-cx)*sin+(z-cz)*cos)];
 const invert=(x,z)=>[cx+((x-ox)*cos+(z-oy)*sin/slope)/scale,cz+((z-oy)*cos/slope-(x-ox)*sin)/scale];
 const active=()=>days[day].length===1?0:Math.max(1,sel);
 function resizeBuffers(){
  const m=api.margins();
  w=world.clientWidth;h=world.clientHeight;small=w<=760;
  const low=h<440;
  const top=small?low?54:106:low?59:m.top;
  const bottom=small?low?66:92:low?m.bottom-32:m.bottom;
  const left=m.left,right=m.right;
  roomW=Math.max(88,w-left-right);roomH=Math.max(86,h-top-bottom);
  ox=left+roomW*.5;oy=top+roomH*.5+Math.min(roomH*.06,34);
  slope=small?.76:.73;
  dpr=Math.min(window.devicePixelRatio||1,1.65);
  for(const r of [land,front]){r.setPixelRatio(dpr);r.setSize(w,h,false)}
  ink.width=Math.round(w*dpr);ink.height=Math.round(h*dpr);
 }
 function fit(mode,one=null){
   const p=[],stops=days[day];
   const include=i=>mode==='day'||(mode==='leg'?i===active():stops[i].id!=='home'&&stops[i-1].id!=='home');
   if(one)p.push(...one.pts);
   else{
    stops.forEach((s,i)=>{
     if(i&&include(i))for(const l of journeys[day][i].parts)p.push(...l.pts);
     if(mode==='day'||(mode==='area'?s.id!=='home':i===active()||i===active()-1))p.push(positions[day][i]);
    });
   }
   if(!p.length)p.push(positions[day][sel]);
   const c=Math.cos(angle),s=Math.sin(angle);
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
   for(const [x,z] of p){
     const a=x*c-z*s,b=x*s+z*c;
     x0=Math.min(x0,a);x1=Math.max(x1,a);z0=Math.min(z0,b);z1=Math.max(z1,b)
   }
   const x=(x0+x1)/2,z=(z0+z1)/2,px=Math.min(roomW*.34,small?81:132),py=Math.min(roomH*.49,small?138:162);
   const k=cap(Math.min((roomW-px)/Math.max(.09,x1-x0),(roomH-py)/Math.max(.09,(z1-z0)*slope)),.45,p.length===1?600:3400);
   return {x:x*c+z*s,z:z*c-x*s,k};
 }
 function focus(f,animate=false){
   if(animate&&!reduced.matches){
    const ratio=Math.max(f.k/scale,scale/f.k);
    tween={from:{x:cx,z:cz,k:scale},to:f,start:performance.now(),time:ratio>4?700:490};
   }else{cx=f.x;cz=f.z;scale=f.k;tween=null}
   changed=true
 }
 function camera(){
  cos=Math.cos(angle);sin=Math.sin(angle);
  Object.assign(cam,{left:-ox/scale,right:(w-ox)/scale,top:oy/scale,bottom:-(h-oy)/scale});
  const back=1150*Math.sqrt(1-slope*slope);
  cam.position.set(cx+back*sin,1150*slope,cz+back*cos);
  cam.lookAt(cx,0,cz);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  needle.style.transform='rotate('+angle+'rad)';
 }
 function ground(){
  const u=2**Math.round(Math.log2(Math.max(small?13:17,Math.hypot(w,h)/108)/scale));
  const center=invert(w/2,h/2),r=Math.ceil(Math.hypot(w,h/slope)*.62/scale/u)+4;
  if(!old||old.u!==u||r>old.r||dist(center,old.p)>r*u*.15){
    if(tree){terrainScene.remove(tree);tree.dispose()}
    tree=landscape(data,center[0],center[1],u,r);terrainScene.add(tree);
    old={u,r,p:center}
  }
  land.render(terrainScene,cam);
 }
 function stroke(p,color,size,dash=[]){
  pen.strokeStyle=color;pen.lineWidth=size/scale;pen.setLineDash(dash.map(n=>n/scale));pen.stroke(p)
 }
 function roads(){
  pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,ink.width,ink.height);
  const [dx,dy]=xyScreen([0,0]),k=dpr*scale;
  pen.setTransform(k*cos,k*sin*slope,-k*sin,k*cos*slope,dx*dpr,dy*dpr);
  pen.lineCap='round';pen.lineJoin='round';
  if(scale>6){
    pen.fillStyle='#41cae9';pen.fill(data.lakes,'evenodd');
    stroke(data.streams,'#49c8e5',cap(scale*.054,2.7,20));
    const level=cap(scale/50,.36,1.6);
    if(scale>95){
     for(let i=5;i>=0;i--){
      stroke(data.town[i],i===5?'#b9cbda':'#b8c6da',i===5?2:level*(i>2?4:6));
      if(i<5)stroke(data.town[i],i<3?'#fff7dc':'#fffefb',level*(i>2?2.8:4.6))
     }
    }
    for(let i=2;i>=0;i--){
      const size=[5.5,3.7,2.5][i]*level;
      stroke(data.map[i],'#a9c3d6',size+1.8);stroke(data.map[i],i?'#fffef9':'#ffefbe',size)
    }
  }
  hitLines=[];
  const draw=(l,on,i)=>{
    const thick=(small?8:11)*(on?1:.62),foot=l.kind==='walk',transfer=l.kind==='bus';
    const main=l.estimated?'#9b4561':on?(foot?'#fb4779':transfer?'#8950e9':'#ff762c'):'#397cd8';
    const dash=l.estimated?[2,11]:foot?[1,9]:transfer?[13,7]:[];
    const size=foot?thick*.75:thick;
    stroke(l.path,'rgba(25,50,83,.34)',size+6,dash);
    stroke(l.path,'#fffdf0',size+3.6,dash);
    stroke(l.path,main,size,dash);
    if(!foot&&!transfer&&!l.estimated)stroke(l.path,on?'#ffe895':'#d3ecff',on?2.8:1.6,on?[9,10]:[2,10]);
    hitLines.push([l,i])
  };
  journeys[day].forEach((j,i)=>{if(i!==active())for(const l of j.parts)draw(l,false,i)});
  for(const l of trip.parts)draw(l,true,active());
  pen.setTransform(dpr,0,0,dpr,0,0);
 }
 function marks(){
   for(const m of models.values())m.visible=false;
   seen=[];
   const children=[...pins.children];
   const priority=i=>i===sel?100:i===active()-1?50:i===active()?40:-i;
   children.sort((a,b)=>priority(+b.dataset.n)-priority(+a.dataset.n));
   for(const b of children){
    const i=+b.dataset.n,s=days[day][i],q=positions[day][i],[x,y]=xyScreen(q);
    b.style.left=x+'px';b.style.top=y+'px';b.style.visibility='hidden';b.classList.remove('compact');
    if(x<-24||y<-10||x>w+24||y>h+78)continue;
    if(i!==sel&&i!==active()-1&&(x<0||y<(small?72:52)||x>w-6||y>h-20))continue;
    const close=seen.filter(p=>Math.abs(p.x-x)<(small?56:78)&&Math.abs(p.y-y)<(small?69:80)).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0];
    if(close){close.group.push(i);continue}
    const size=(small?25:35)*(i===sel?1.22:1);
    const m=getIcon(s.model||s.id,i);if(!m.parent)top.add(m);m.visible=true;m.rotation.y=angle+.40;
    m.position.set(q[0],.25/scale,q[1]);m.scale.setScalar(size/scale);
    pen.fillStyle='#1b335443';pen.beginPath();pen.ellipse(x+2,y+3,size*1.15,size*.65,.02,0,TAU);pen.fill();
    pen.fillStyle=i===sel?'#ffce5b':'#fffdf0';pen.strokeStyle=i===sel?'#f98532':'#446272';
    pen.lineWidth=i===sel?3:1.6;pen.beginPath();pen.ellipse(x,y,size*1.11,size*.62,0,0,TAU);pen.fill();pen.stroke();
    const lift=size*1.47+4;let yp=Math.max(small?36:48,y-lift);
    const wide=s.label.length*(small?11:14)+61;
    const ceiling=small?(h<440?93:119):82;
    const floor=h-(small?(h<440?68:98):$('detail').offsetHeight+117);
    let side=cap(x,wide*.5+4,w-wide*.5-(small?54:69));
    if(yp<ceiling+20&&x<235)yp=y+size*.57+30;
    if(yp>floor)yp=y-lift;
    if(x<w*.5&&!small&&x>ox-roomW/2-30)side=Math.max(side,ox-roomW/2+wide*.5);
    b.style.top=yp+'px';b.style.left=side+'px';
    b.classList.toggle('compact',i!==sel&&seen.some(p=>Math.abs(p.x-side)<(p.wide+wide)*.49&&Math.abs(p.yp-yp)<36));
    b.style.visibility='visible';seen.push({b,x,y,yp,i,m,size,wide,group:[i]});
   }
   for(const a of seen){
    const many=a.group.length>1;
    const title=a.group.map(i=>days[day][i].label).join(' · ');
    a.b.title=title;a.b.classList.toggle('stack',many);
    a.b.querySelector('b').textContent=days[day][a.i].label+(many?' +'+(a.group.length-1):'');
    a.b.setAttribute('aria-label',title);
   }
   for(let i=1;i<trip.parts.length;i++){
    const before=trip.parts[i-1],after=trip.parts[i],q=before.pts.at(-1),[x,y]=xyScreen(q);
    if(!seen.some(a=>Math.hypot(a.x-x,a.y-y)<a.size+7)){
      pen.fillStyle='#233e64';pen.fillRect(x-11,y-11,22,22);pen.font='bold 14px sans-serif';pen.textAlign='center';pen.fillStyle='#fff';pen.fillText(before.kind==='car'||after.kind==='car'?'P':'B',x,y+5);
    }
   }
 }
 function choose(i){
   const a=seen.find(q=>q.i===i);
   if(a?.group.length>1)api.cluster(a.group);
   else api.pick(i)
 }
 function phase(){
   const l=trip.find(progress),t=cap((progress-l.start)/(l.end-l.start),0,1);
   return {l,t,p:l.at(t)}
 }
 function actor(){
   const {l,t,p}=phase(),walk=l.kind==='walk',busRide=l.kind==='bus';
   const size=small?(walk?38:26):(walk?49:35);
   const delta=cap(13/(l.length*scale),.003,.105),a=l.at(t-delta),b=l.at(t+delta);
   const heading=Math.atan2(b[0]-a[0],b[1]-a[1]);
   const step=t*(walk?TAU*9:TAU*5),swing=Math.sin(step);
   const subject=walk?couple[2+Math.round(swing*2)]:busRide?shuttle:suv;
   if(subject!==traveller){party.clear();party.add(shade,subject);if(walk)party.add(heart);traveller=subject}
   party.position.set(p[0],.02/scale,p[1]);party.scale.setScalar(size/scale);
   // Face the camera at a slight angle so the linked hands stay visible at all bearings.
   subject.rotation.order='YXZ';subject.rotation.y=walk?angle+Math.sin(heading-angle)*.28:heading;
   subject.position.y=walk?Math.abs(swing)*.075:Math.sin(step)*.011;
   const tilt=walk?.40:.02;
   subject.rotation.x=-tilt;
   shade.scale.set(.89,walk?.42:.98,1);shade.rotation.z=walk?-angle:-heading;
   if(walk){heart.position.set(-sin*.77,1.86+.13*Math.sin(step*.4),-cos*.77);heart.rotation.order='YXZ';heart.rotation.y=angle;heart.rotation.x=-.68}
   const screen=xyScreen(p);
   for(const v of seen){
    const d=Math.hypot(v.x-screen[0],v.y-screen[1]);
    const f=cap((d-6)/(v.size+size),.48,1);v.m.scale.setScalar(v.size*f/scale);
    const touches=Math.abs(parseFloat(v.b.style.left)-screen[0])<(v.wide*.37+size*.83)&&v.yp>screen[1]-size*(walk?2.35:1.32)&&v.yp<screen[1]+size*.7+25;
    const drop=touches&&v.y>screen[1]+2&&v.y+v.size*.63+37<h-(small?(h<440?62:93):$('detail').offsetHeight+110);
    v.b.style.top=(drop?v.y+v.size*.63+35:v.yp)+'px';
    v.b.classList.toggle('under',touches&&!drop)
   }
   const done=l.meters*t;
   const label=(l.estimated?'직선':walk?'도보':busRide?'셔틀':'Q5')+' · '+Math.round(t*100)+'%';
   if($('readout').textContent!==label)$('readout').textContent=label;
   $('seek').value=Math.round(1000*progress);
   $('seek').style.setProperty('--p',(progress*100).toFixed(1)+'%');
   $('seek').setAttribute('aria-valuetext',label+' · '+Math.round(done)+' m');
   $('transport').dataset.kind=l.kind;
   // The moving piece is drawn last to keep it visible beside tall landmark models.
   party.visible=false;front.autoClear=true;front.render(top,cam);
   party.visible=true;front.autoClear=false;front.clearDepth();front.render(party,cam);
 }
 function render(){
   if(!visible||!w||!h)return;
   if(changed){camera();ground();roads();marks();changed=false}
   if(!trip.parts.length){party.visible=false;front.autoClear=true;front.render(top,cam);return}
   if(first){
     first=false;
     let best=-Infinity,win=progress;
     const l=trip.parts[0];
     for(let j=0;j<190;j++){
       const f=sel===0?.10+j*.002:1-j*.001;
       const [x,y]=xyScreen(l.at(f));
       if(x<ox-roomW/2+20||x>ox+roomW/2-20||y<oy-roomH/2+35||y>oy+roomH/2-28)continue;
       const clearance=Math.min(...seen.flatMap(v=>[Math.hypot(v.x-x,v.y-y),Math.hypot(parseFloat(v.b.style.left)-x,v.yp-y)]));
       const score=Math.min(clearance,small?99:140)-.08*Math.hypot(x-ox,y-oy)-j*.10;
       if(score>best){best=score;win=f}
     }
     progress=win*l.end;part=trip.find(progress);
   }
   actor();
 }
 function status(){
   $('replay').innerHTML='<svg class="ico" viewBox="0 0 24 24"><path d="'+(running?'M7 4h3v16H7zm7 0h3v16h-3Z':'M6 4v16l14-8Z')+'"/></svg>';
   const title=running?'일시정지':progress>=1?'다시 재생':'구간 재생';
   $('replay').title=title;$('replay').setAttribute('aria-label',title);
   $('follow').setAttribute('aria-pressed',following);
   document.querySelectorAll('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.scope===view&&!following));
 }
 function request(){if(!anim&&visible)anim=requestAnimationFrame(tick)}
 function tick(now){
   anim=0;if(!visible)return;
   const dt=previous?cap(now-previous,0,120):0;previous=now;
   if(tween){
    const a=tween.from,b=tween.to,k=cap((now-tween.start)/tween.time,0,1),e=k*k*(3-2*k);
    const raw=Math.exp(mix(Math.log(a.k),Math.log(b.k),e));
    const away=dist([a.x,a.z],[b.x,b.z]);
    scale=1/(1/raw+away*4*e*(1-e)/Math.max(160,roomW));
    cx=mix(a.x,b.x,e);cz=mix(a.z,b.z,e);changed=true;
    if(k===1)tween=null;
   }else if(running){
    progress=Math.min(1,progress+dt/trip.span*(auto?1.25:1));
    const {l,p}=phase();
    if(following){
      const pitch=cap(Math.min(roomH,roomW)*2.25/Math.max(.44,l.length),3,3250);
      const k=cap(dt/250,.03,1);
      scale=Math.exp(mix(Math.log(scale),Math.log(pitch),k));
      cx=mix(cx,p[0],k);cz=mix(cz,p[1],k);changed=true;
    }else if(l!==part&&trip.parts.length>1){
      focus(l.kind==='walk'?fit('leg',l):fit('leg'),true);
    }
    part=l;
    if(progress>=1){running=false;status();if(auto)api.done()}
   }
   render();if(tween||running)request();
 }
 function pause(){running=false;previous=0;tween=null;cancelAnimationFrame(anim);anim=0;status()}
 function seek(t){
   if(!trip?.parts.length)return;
   pause();preview=false;progress=cap(t,0,1);
   const {l,p}=phase();
   if(following){cx=p[0];cz=p[1];scale=cap(Math.min(roomH,roomW)*2.25/Math.max(.44,l.length),3,3250);changed=true}
   else if(l!==part||view!=='leg'){view='leg';focus(fit('leg',l.kind==='walk'?l:null))}
   part=l;status();render()
 }
 function toggle(){
   if(!trip?.parts.length)return;
   if(running){pause();return}
   if(preview||progress>=.999||view!=='leg'){progress=0;part=trip.find(0)}preview=false;
   if(!following&&(view!=='leg'||progress===0))focus(fit('leg',part.kind==='walk'?part:null),true);
   if(following){const p=phase().p;cx=p[0];cz=p[1];changed=true}
   view='leg';running=true;previous=0;status();request()
 }
 function follow(){
   if(!trip?.parts.length)return;
   following=!following;
   const {l,p}=phase();view='leg';
   if(following){
     if(progress>=1){progress=0;part=trip.find(0)}
     const q=phase();focus({x:q.p[0],z:q.p[1],k:cap(Math.min(roomH,roomW)*2.25/Math.max(.44,q.l.length),3,3250)},true);
     preview=false;if(!reduced.matches)running=true;
   }else focus(fit('leg',l.kind==='walk'?l:null),true);
   status();request();
 }
 function setView(mode,animate=true){
   following=false;view=mode;focus(fit(mode),animate);status();request()
 }
 function show(d,i,animate=true,area=false){
  const initial=day<0||!visible;
  pause();visible=true;day=d;sel=i;trip=journeys[d][active()];
  target=days[d][i];following=false;
  if(initial||area)angle=-.24;
  resizeBuffers();
  view=area?'area':'leg';
  running=animate&&(auto||!reduced.matches)&&i!==0;
  progress=running?0:area&&d===0?.972:i===0?.09:.48;
  part=trip.find(progress);
  const partial=running&&part.kind==='walk'&&trip.parts.length>1;
  focus(fit(view,partial?part:null),!initial&&animate);
  preview=!running;first=view==='area';
  status();changed=true;render();if(running||tween)request()
 }
 function resize(){
  if(!visible)return;
  first=view==='area'&&preview;
  resizeBuffers();if(view!=='custom'&&!following)focus(fit(view));
  changed=true;request()
 }
 function gesture(){api.stop();following=false;view='custom';changed=true;status()}
 function zoom(f,x=ox,y=oy){
   const a=invert(x,y);scale=cap(scale*f,.65,5400);const b=invert(x,y);
   cx+=a[0]-b[0];cz+=a[1]-b[1];changed=true;request();
 }
 const fingers=new Map();let prev,down,moved=false;
 function metric(){
   const [a,b]=[...fingers.values()];
   if(!a||!b)return a;
   return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(a.y-b.y,a.x-b.x)}
 }
 const locate=e=>{const r=world.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
 world.onpointerdown=e=>{
   world.setPointerCapture(e.pointerId);const p=locate(e);
   fingers.set(e.pointerId,p);prev=metric();down=p;moved=fingers.size>1;world.classList.add('holding')
 };
 world.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,locate(e));const p=metric();
  if(!moved&&Math.hypot(p.x-down.x,p.y-down.y)<4)return;
  if(!moved||view!=='custom')gesture();moved=true;
  if(p.span&&prev.span){angle+=p.angle-prev.angle;zoom(p.span/prev.span,p.x,p.y)}
  const dx=p.x-prev.x,dy=p.y-prev.y;
  if(e.shiftKey||e.buttons===2)angle+=dx*.008;
  else{cx-=(dx*cos+dy*sin/slope)/scale;cz-=(dy*cos/slope-dx*sin)/scale}
  prev=p;changed=true;request()
 };
 world.oncontextmenu=e=>e.preventDefault();
 world.onpointerup=e=>{
  if(!moved&&fingers.size===1&&e.button===0){
   const {x,y}=locate(e);
   const actorPos=trip.parts.length?xyScreen(phase().p):[-9000,-9000];
   if(dist([x,y-2],[actorPos[0],actorPos[1]-15])<(small?24:32)){if(auto)api.stop();else toggle();return}
   const hit=seen.find(a=>Math.hypot(x-a.x,y-a.y+a.size*.4)<a.size*1.28);
   if(hit)choose(hit.i);
   else{
    const [a,b]=invert(x,y);
    pen.save();pen.setTransform(1,0,0,1,0,0);pen.lineWidth=24/scale;pen.setLineDash([]);
    const l=hitLines.slice().reverse().find(([s])=>pen.isPointInStroke(s.path,a,b));
    pen.restore();if(l)api.pick(l[1])
   }
  }
 };
 world.onlostpointercapture=e=>{fingers.delete(e.pointerId);prev=metric();if(!prev)world.classList.remove('holding')};
 world.onwheel=e=>{e.preventDefault();const p=locate(e);gesture();zoom(Math.exp(-cap(e.deltaY,-280,280)*.0018),p.x,p.y)};
 for(const r of [front,land])r.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();api.fail()});
 function orient(a){api.stop();angle=a;if(view!=='custom'&&!following)focus(fit(view));changed=true;request()}
 return {refresh,show,resize,choose,pause,toggle,seek,follow,scope:setView,
  hide(){pause();visible=false},play(on){auto=on},
  scale(d){gesture();zoom(1.42**d)},reset(){angle=-.24;setView('day')},
  orient(){orient(0)},turn(){orient(angle+Math.PI/4)}
 };
}
