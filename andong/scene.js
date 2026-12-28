import * as T from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import {model,layout,curve,bends} from './village.js';
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));

function strip(path,width,y,color){
  const verts=[],indices=[];
  path.getSpacedPoints(96).forEach((p,i)=>{
    const v=path.getTangentAt(i/96);
    for(const s of [-width,width])verts.push(p.x+s*v.z,y,p.z-s*v.x);
    const n=i*2;
    if(i)indices.push(n-2,n-1,n,n,n-1,n+1);
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setIndex(indices);
  return new T.Mesh(g,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
}

export function start3d(api){
  const {world,pins,needle}=api;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setClearColor(0xd8eafa);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const canvas=renderer.domElement;
  world.append(canvas);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-12,12,10,-10,.1,130);
  scene.add(new T.HemisphereLight(0xf0f5ff,0xc6deff,1.68));
  const sun=new T.DirectionalLight(0xffefcd,1.96);
  sun.position.set(-9,14,6);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:.15,far:58});
  sun.shadow.normalBias=.026;sun.shadow.bias=-.00035;
  scene.add(sun,sun.target);
  scene.fog=new T.Fog(0xe3f4ff,46,63);
  let group,lines=[],day=-1,sel=0,active=true,angle=0,zoom=1,px=1,playing=false,depth=1,raf=0;
  const center=new T.Vector3(),car=model().car();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.add(car);
  function view(){
    const w=world.clientWidth,h=world.clientHeight,m=api.margins(),small=w<=760;
    const left=m.left,right=small?Math.min(50,w*.125):m.right,top=small?82:m.top,bottom=m.bottom;
    const iw=Math.max(80,w-right-left),ih=Math.max(60,h-top-bottom);
    return {w,h,left,right,top,bottom,iw,ih,small};
  }
  function frame(){
    if(!active||day<0)return;
    const {w,h,iw,ih,left,right,top,bottom,small}=view();
    if(!w||!h)return;
    px=Math.max(.01,Math.min(iw/20.25,ih/(7.3*depth+2.55))*zoom);
    const offsetX=(left-right)/2,offsetY=(top-bottom)/2+Math.min(35,1.08*px);
    camera.left=(-w/2-offsetX)/px;camera.right=(w/2-offsetX)/px;
    camera.top=(h/2+offsetY)/px;camera.bottom=(-h/2+offsetY)/px;
    camera.position.set(25*Math.sin(angle),31.5,25*Math.cos(angle)).add(center);
    camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const p=new T.Vector3(),occupied=[];
    if(needle)needle.style.transform='rotate('+angle+'rad)';
    const ordered=[...pins.children].sort((a,b)=>Number(+b.dataset.n===sel)-Number(+a.dataset.n===sel));
    for(const pin of ordered){
      const i=Number(pin.dataset.n),[x,z]=layout[day][i],id=api.days[day][i].id;
      const high=id==='hotel'||id==='wish'?2.88:id==='train'?1.75:1.98;
      p.set(x,high,z*depth).project(camera);
      const xx=(p.x+1)*w/2,yy=(1-p.y)*h/2;
      const visible=xx>left-15&&xx<w+4&&yy>3&&yy<h;
      pin.style.left=xx+'px';pin.style.top=yy+'px';
      pin.style.visibility=visible?'visible':'hidden';
      if(!visible)continue;
      const bw=api.days[day][i].label.length*(small?11:14)+21,bh=small?55:72;
      const overlap=occupied.some(a=>Math.abs(a.x-xx)<(a.w+bw)/2&&Math.abs(a.y-yy)<bh);
      pin.classList.toggle('compact',i!==sel&&(overlap||xx<bw/2+left-10||xx>w-bw/2-right+10||yy<bh+top-15));
      occupied.push({x:xx,y:yy,w:bw});
    }
    renderer.render(scene,camera);
  }
  function move(t){
    const path=lines[Math.max(0,sel-1)].path;
    const p=path.getPointAt(t),v=path.getTangentAt(t);
    car.position.set(p.x,.135,p.z);car.rotation.y=Math.atan2(v.x,v.z);
  }
  function build(){
    if(group){
      scene.remove(group);
      group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
    }
    group=model().village(day,api.days[day].map(a=>a.id),depth);
    scene.add(group);
    renderer.shadowMap.needsUpdate=true;
    lines=layout[day].slice(1).map((pt,j)=>{
      const path=curve([layout[day][j],...bends[day][j],pt].map(([x,z])=>[x,z*depth]));
      const line=strip(path,.11,.123,0x70a5fc);
      group.add(strip(path,.174,.106,0xffffff),line);
      const count=Math.max(1,Math.round(path.getLength()/.49));
      const dots=new T.InstancedMesh(new T.CylinderGeometry(.045,.045,.016,8),new T.MeshBasicMaterial({color:0xffffff}),count);
      for(let k=0;k<count;k++){
        const p=path.getPointAt((k+.5)/count);dots.setMatrixAt(k,new T.Matrix4().makeTranslation(p.x,.145,p.z));
      }
      group.add(dots);return {line,path};
    });
  }
  function paint(){
    lines.forEach(({line},j)=>line.material.color.set(j===Math.max(0,sel-1)?0x1159ff:0x659cf2));
  }
  function resize(force=false){
    if(!active||day===-1)return;
    const {iw,ih,w,h}=view();
    const nextDepth=clamp(Math.round((ih/iw*20.25-2.6)/7.3*8)/8,1,2.85);
    if(force||nextDepth!==depth){
      depth=nextDepth;build();paint();move(sel===0?.21:.76);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.68));
    renderer.setSize(w,h);
    frame();
  }
  function reset(){zoom=1;angle=0;center.set(0,0,0);frame()}
  function show(d,i,animate=true){
    const same=day===d,hidden=!active;
    active=true;cancelAnimationFrame(raf);day=d;sel=i;
    if(!same||hidden){zoom=1;angle=0;center.set(0,0,0);resize(!same)}
    else if(zoom>1.04)center.set(layout[day][i][0],0,layout[day][i][1]*depth);
    else {angle=0;center.set(0,0,0)}
    paint();
    const start=performance.now(),run=animate&&!reduce&&sel>0;
    function tick(t){
      const q=run?clamp((t-start)/(playing?2180:990),0,1):1;
      move(sel===0?.21:.16+.6*(1-(1-q)**2));frame();
      if(q<1&&active)raf=requestAnimationFrame(tick)
    }
    tick(start);
  }
  const down=new Map();
  let prev;
  function metric(){
    const [a,b]=[...down.values()];
    if(!a)return null;
    return !b?{x:a.x,y:a.y}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2,dist:Math.hypot(b.x-a.x,b.y-a.y),angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  canvas.onpointerdown=e=>{
    api.stop();canvas.setPointerCapture(e.pointerId);down.set(e.pointerId,{x:e.clientX,y:e.clientY});prev=metric();canvas.classList.add('holding');
  };
  canvas.onpointermove=e=>{
    if(!down.has(e.pointerId))return;
    down.set(e.pointerId,{x:e.clientX,y:e.clientY});const p=metric();
    if(p.dist&&prev.dist){zoom=clamp(zoom*p.dist/prev.dist,.81,3.7);angle+=p.angle-prev.angle}
    const dx=p.x-prev.x,dy=p.y-prev.y;
    if(e.shiftKey||e.buttons===2||zoom>1.05||p.dist){
      center.x=clamp(center.x-(dx*Math.cos(angle)+dy*Math.sin(angle)/.78)/px,-10,10);
      center.z=clamp(center.z+(dx*Math.sin(angle)-dy*Math.cos(angle)/.78)/px,-6*depth,6*depth);
    }else angle+=dx*.006;
    prev=p;frame();
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onlostpointercapture=e=>{down.delete(e.pointerId);prev=metric();if(!prev)canvas.classList.remove('holding')};
  function scale(dir){
    const old=zoom;
    zoom=clamp(zoom*1.27**dir,.81,3.7);
    if(zoom<=1.02)center.set(0,0,0);
    else if(old<=1.02){const [x,z]=layout[day][sel];center.set(x*.36,0,z*.36*depth)}
    frame();
  }
  canvas.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?-.5:.5)};
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();api.fail()});
  return {show,resize:()=>resize(),reset,scale,orient(){angle=0;frame()},hide(){active=false;cancelAnimationFrame(raf)},play(v){playing=v}};
}