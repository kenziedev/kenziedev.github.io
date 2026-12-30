// Pocket-sized winter landmarks. All pieces share the renderer's instanced cube.
// Here y is the bottom of a piece, and 10 studs make one scene unit.
const ink=0x203653, slate=0x395275, tile=0x497199, snow=0xfffef8, ice=0xc6ecff,
  cream=0xffedc6, butter=0xffd064, brass=0xef9332, coral=0xf65042, ruby=0xb62c3c,
  mint=0x4dd8b0, jade=0x139681, pine=0x086665, lake=0x1975ba, sky=0x58ccf1,
  wood=0x93422e, sienna=0xc1673a, walnut=0x612f2e, pink=0xff729b, both=[-1,1];
function grid(box){
  return (x,y,z,w,h,d,c)=>box(x/10,(y+h/2)/10,z/10,w/10,h/10,d/10,c)
}
function at(b,x,y,z,s=1){
  return (i,j,k,w,h,d,c)=>b(x+i*s,y+j*s,z+k*s,w*s,h*s,d*s,c)
}
function fir(b){
  b(0,0,0,1.7,2.8,1.7,wood);
  for(let n=0;n<3;n++){
    const w=6-1.5*n;
    b(0,2+2*n,0,w,1.6,w,[pine,jade,mint][n]);
    b(0,3.6+2*n,0,w-.7,.65,w-.7,snow);
  }
  b(0,8,0,1.5,1.3,1.5,snow);
}
function lantern(b,x,y,z){
  b(x,y,z,1.1,3.6,1.1,ink);
  b(x,y+.6,z,2.1,2.4,2.1,coral);
  b(x,y+.8,z,1.1,2,2.3,butter);
}
function tiledRoof(b){
  // Painted rafters, stepped hip roof, upturned tips and white ridge cap.
  b(0,0,0,16.5,1,11,jade);
  b(0,1,0,18,.55,12,coral);
  for(const s of both){
    for(let x=-8;x<=8;x+=2)b(x,.3,s*5.55,1,1.2,1,mint);
    b(s*9,2.1,0,1.9,.8,13.3,ink);
    for(const z of both){
      b(s*9,2.9,z*5.7,2,1.2,2.7,tile);
      b(s*9.2,4.1,z*5.8,1.6,.6,2.3,snow);
    }
  }
  b(0,1.55,0,20,.9,14,ink);
  b(0,2.45,0,17.5,.6,12.9,tile);
  b(0,3.05,0,15,1,10,slate);
  b(0,4.05,0,14,.8,8,ice);
  b(0,4.85,0,13,1,6,slate);
  b(0,5.85,0,12,.55,4,snow);
  b(0,6.4,0,14,.85,2,ink);
  for(const s of both)b(s*6,7.25,0,2,.8,2,snow);
}
function academy(b){
  b(0,0,0,18.5,1.3,12,slate);
  b(0,1.3,0,19,.8,12.5,ice);
  b(0,2.1,0,16,1,10,wood);
  b(0,3.1,0,14,5,8,cream);
  for(const s of both){
    for(const x of [-7,-2.4,2.4,7]){
      b(x,2.1,s*4.1,1,6.3,1.1,wood);
      b(x,2.1,s*4.1,1.35,.8,1.35,ruby);
    }
    b(s*7.1,3.7,0,.4,3.4,4.8,jade);
    for(const x of [-4.7,0,4.7]){
      b(x,3.25,s*4,3.6,4.4,.6,walnut);
      b(x,4.2,s*4.2,2.7,3,.5,butter);
      b(x,4.2,s*4.5,.55,3,.3,wood);
      b(x,5.2,s*4.5,3,.45,.35,wood);
    }
  }
  b(0,0,6.7,6,.9,2.2,ice);
  b(0,.9,6.2,5.4,.8,1.2,snow);
  b(0,7,4.5,15,1.1,1.5,ruby);
  b(0,6.8,5.5,5.5,1.8,.8,ink);
  for(const x of [-1.6,0,1.6])b(x,7.2,5.96,.9,1,.2,butter);
  tiledRoof(at(b,0,8,0));
}
function cottage(b){
  b(0,0,0,11,1,8,walnut);
  b(0,1,0,10,4.5,7,cream);
  b(0,1,3.55,2.5,4,.3,wood);
  for(const s of both){
    b(s*3,2,3.6,2,2,.5,walnut);
    b(s*3,2.5,3.8,1.3,1.3,.25,butter);
    b(s*4.65,1,0,.75,4.6,7.1,sienna);
  }
  b(0,5,0,13,1,10,wood);
  b(0,6,0,12,1.5,9,brass);
  b(0,7.5,0,10,1.4,7,butter);
  b(0,8.9,0,7,.7,4,snow);
}
function hahoe(b){
  academy(at(b,-1,0,-3,.74));
  fir(at(b,7.45,0,-1,.84));
  cottage(at(b,-5.2,0,4,.71));
  cottage(at(b,4.7,0,4,.79));
}
function bridge(b){
  for(const s of both){
    for(const x of [-8,-3,3,8])b(x,0,2.3*s,1.2,3,1.2,wood);
    b(0,2.25,2.3*s,19,.65,1.3,ruby);
  }
  b(0,2.9,0,20,.8,6.5,sienna);
  for(const z of both){
    for(let x=-9;x<=9;x+=2)b(x,3.7,z*2.9,.5,2,.5,wood);
    b(0,5.7,z*2.9,20,.5,.8,brass);
    for(const x of both){
      b(x*3.6,3.7,z*2.65,1,5,1,coral);
      b(x*3.6,7.65,z*2.65,1.4,1,1.4,jade);
      lantern(at(b,x*8,6,z*2.9,.63),0,0,0);
    }
  }
  tiledRoof(at(b,0,8.65,0,.64));
}
function lakeWalk(b){
  // Twin floating pontoons with timber guardrails, a school desk and lamp.
  for(let i=0;i<3;i++){
    const p=at(b,(i-1)*6,0,(i-1)*3);
    p(0,0,0,5.7,1.8,7,lake);
    p(0,1.8,0,6,.7,7.5,wood);
    for(const x of [-2,0,2])p(x,2.5,0,1.85,.6,7.5,0xffb24f);
    for(const s of both){
      for(const x of both)p(x*2.4,3.1,s*3.4,.65,3,.65,walnut);
      p(0,5.6,s*3.4,6,.7,.8,wood);
      p(0,6.3,s*3.4,6,.3,.65,snow);
    }
  }
  fir(at(b,6.8,0,-4.1,.99));
  for(const s of both)b(s*1.8,3.1,0,.65,3,2.4,jade);
  b(0,6.1,0,5,1,3,sienna);
  b(0,7.1,0,3,.5,2.1,cream);
  b(-6,3.1,-5,1,6.7,1,ink);
  b(-6,9.8,-5,2.2,2.8,2.2,butter);
  b(-6,12.6,-5,3,.8,3,ink);
  b(-6,13.4,-5,1.6,.9,1.6,snow);
}
function storefront(b,paint,wall,trim){
  b(0,0,0,16.5,.85,11.3,ink);
  b(0,.85,-.5,15,6.5,9.8,wall);
  b(0,.9,4.5,13.7,5,.65,walnut);
  for(const s of both){
    b(4*s,1.8,4.9,4.3,3.4,.4,butter);
    b(4*s,1.8,5.15,.55,3.4,.2,sienna);
    b(s*7.45,2.15,-.9,.6,3,5.2,ink);
    for(const z of [-2.1,.3])b(s*7.8,2.6,z,.25,2.2,1.75,butter);
  }
  b(0,.9,5,2.6,4.2,.4,paint);
  b(0,2.75,5.2,1.7,2.1,.2,ice);
  b(0,0,6.1,4.4,.65,1.65,cream);
  b(0,6,-.4,16,1,11.1,trim);
  b(0,7,-.4,17,1,11.8,paint);
  b(0,8,-.4,16.2,.7,10.8,snow);
  for(let x=-4;x<=4;x++){
    const c=x%2?cream:paint;
    b(x*1.8,5.85,5.25,1.8,.85,2.3,c);
    b(x*1.8,4.95,6.35,1.8,1.4,1.25,c);
  }
}
function cafe(b){
  storefront(b,jade,0xffb45d,pine);
  b(-1,8.7,0,12,.65,9,pine);
  b(-1,9.35,0,7,1,6,0xff9955);
  b(-1,10.35,0,9,4.5,7,coral);
  b(-1,14.85,0,9.65,.85,7.6,cream);
  b(-1,15.7,0,8,.15,6,walnut);
  for(const x of [-2,0])b(x,15.85,-.5,2,.2,1.5,cream);
  b(-1,15.85,1,2,.2,1.5,cream);
  for(const y of [10.8,13.5])b(5,y,0,3,1.2,2,coral);
  b(6.5,11.5,0,1.3,2.5,2,coral);
  b(-1,11.4,3.55,3.2,2.4,.4,cream);
  b(-1,11.9,3.85,.75,1.4,.3,wood);
}
function noodles(b,green){
  const paint=green?0x87bb28:coral, trim=green?pine:ruby;
  storefront(b,paint,cream,trim);
  b(0,8.7,0,6,.85,5,trim);
  b(0,9.55,0,8,1.6,6,snow);
  b(0,11.15,0,10,1.2,7,trim);
  b(0,12.35,0,11,1,8,snow);
  b(0,13.35,0,9,.35,6,green?0xab6a31:brass);
  for(let i=-1;i<=1;i++)b(i,13.7,0,.6,2.7,1,butter);
  for(const z of [-.8,.8])b(3.5,16,z,10,.7,.65,wood);
  b(-2.6,13.7,1,2.6,.6,2.4,snow);
  b(-2.6,14.3,1,1.5,.35,1.4,brass);
  b(2,13.7,-1,2.3,.8,2,jade);
  b(3.5,13.7,1.45,1.1,1.1,1.1,coral);
  if(green){
    for(const x of both)for(const y of both)b(1.25*x,11+1.25*y,4.2,2.1,2.1,.9,snow);
    b(0,11.4,4.8,1.7,1.7,1,butter);
  }
}
function fishShop(b){
  storefront(b,lake,cream,ink);
  tiledRoof(at(b,0,8,-.3,.93));
  // Blue-backed mackerel above the awning, with a forked tail.
  const f=at(b,.3,9.3,5.6);
  f(-1,1,0,10,3.6,2.4,lake);
  f(-1,4.6,0,7.5,1.1,2.3,sky);
  f(-1,.1,.25,7.5,1.3,2.3,snow);
  f(-5.6,1.7,0,2.4,2,2.5,ice);
  f(4.7,2,0,2.2,1.7,1.8,lake);
  for(const y of [.7,3.5])f(6.1,y,0,2.5,1.8,2,sky);
  f(-3.9,2.45,1.3,1.9,1.9,.65,snow);
  f(-4.2,2.85,1.72,1,1,.35,ink);
  for(const x of [-1,1,3])f(x,3.3,1.26,.85,1.3,.3,ink);
  f(-.9,1.55,1.4,2.2,1.05,.55,butter);
}
function gelateria(b){
  storefront(b,pink,cream,ruby);
  for(let i=0;i<3;i++){
    const w=2.2+i*1.9;
    b(0,8.7+i*1.3,0,w,1.3,w,i===1?brass:butter);
  }
  b(0,12.6,0,9,1.2,6,0xf49c57);
  for(const [x,y,z,c] of [[-2.7,13.8,.3,cream],[2.7,13.8,.3,mint],[0,15.9,-.7,pink]]){
    b(x,y,z,5.4,2.2,5.3,c);
    b(x,y+2.2,z,3.7,1.2,3.6,c);
    b(x-.7,y+2.6,z+1.8,1.4,.7,.55,snow);
  }
  b(.5,19.3,-.7,1.9,1.6,1.9,coral);
  for(const s of both)b(s*5.6,1.15,5.7,1.5,1.5,1.5,pink);
}
function loveCottage(b){
  cottage(at(b,-.7,0,.4,1.17));
  fir(at(b,6.6,0,-3,.9));
  for(const s of both)b(2.4*s,16,.5,3.2,1.6,2.6,pink);
  for(let i=0;i<4;i++)b(0,9.6+1.6*i,.5,1.6+3.2*i,1.6,2.6,i<2?ruby:coral);
  b(-2.4,14.4,1.9,1.6,1.6,.5,cream);
}
function bakery(b){
  storefront(b,0xeb5976,0xffcd82,0x9d3a5d);
  b(0,8.7,0,13,1.35,5.6,wood);
  b(0,10.05,0,15,2.8,6.6,brass);
  b(0,12.85,0,13,1.5,6,0xffb13f);
  b(0,14.35,0,10,.9,4,butter);
  for(const x of [-3.5,0,3.5]){
    b(x,14.32,2.4,1.4,.75,1,cream);
    b(x+.8,15.25,.2,1.4,.25,3.6,cream);
  }
  for(const x of [-5.5,-3,3,5.5])b(x,2,5.35,1.45,1,.5,brass);
}
function hen(b){
  storefront(b,0xeb443b,0xffbd4c,walnut);
  b(0,8.7,0,8,5.2,6,cream);
  b(0,10.3,0,6.5,4.8,6.7,snow);
  b(0,15.1,0,4.3,1.4,2,coral);
  b(-.3,16.5,0,1.6,.8,2,ruby);
  b(0,9.35,3.5,1.5,1.7,1.5,ruby);
  b(0,10.85,3.8,3.1,1.3,1.9,brass);
  for(const s of both){
    b(s*4.6,9.35,0,1.6,2.7,4.2,snow);
    b(s*2,12.45,3.45,1,1.45,.5,ink);
  }
}
function grill(b){
  storefront(b,0xd03e35,slate,ink);
  for(const s of both)lantern(b,s*7.5,1.5,5.6);
  b(0,8.7,0,10,1.2,6,ink);
  b(0,9.9,0,13,1.1,8,slate);
  for(let i=-3;i<=3;i++)b(i*1.8,11,0,1.25,.7,7,i%2?coral:butter);
  b(-1,11.7,0,9,2.4,5.8,walnut);
  b(-2,14.1,0,5,1.15,5.8,coral);
  b(1,14.1,0,3,1.15,4.5,sienna);
  b(5,12.65,0,4,1.2,1.4,cream);
  for(const s of both)b(7,12.25,s,2,2,2,snow);
  for(const x of [-3.6,-1.2,1.2])b(x,15.25,0,.85,.35,4,wood);
}
function paper(b){
  b(0,0,-.8,16,1,10,walnut);
  b(0,1,-.8,14,5,8,sienna);
  b(0,1,3.2,9,4,.5,butter);
  for(const x of [-4,-2,0,2,4])b(x,1,3.55,.5,4,.4,wood);
  tiledRoof(at(b,0,5,-.8,.87));
  // Handmade paper on wooden scroll rods, with a blossom and red seal.
  const p=at(b,0,5.7,4.8);
  p(0,0,0,9,10,.7,cream);
  for(const y of [0,9.5]){
    p(0,y,0,13,1,1.3,walnut);
    p(0,y,0,10.5,1.5,1.6,0xfbb357);
  }
  for(let i=0;i<5;i++)p(i-4,2+i,.45,1.35,1.2,.4,wood);
  for(const [x,y] of [[-2,6],[1,7],[2.4,5]])p(x,y,.7,1.8,1.8,.55,pink);
  p(2.8,2,.55,1.5,1.5,.35,ruby);
}
function train(b){
  for(let x=-9;x<=9;x+=3)b(x,0,0,1.5,.6,10,wood);
  for(const s of both)b(0,.6,s*3,20,.6,.9,slate);
  b(0,3.1,0,19,2.2,7.3,ruby);
  b(0,5.3,0,19,.75,7.5,butter);
  b(-3.75,6.05,0,11.8,3.9,6.6,coral);
  b(-3.75,9.95,0,10.6,1.3,4.9,coral);
  b(-9.6,6.6,0,.8,3.3,5.1,ink);
  b(-9.65,7.15,0,.85,2.1,2.5,butter);
  b(-5.5,11.25,0,2.5,2.6,2.5,ink);
  b(-5.5,13.85,0,3.8,1.4,3.8,slate);
  b(-1.5,11.25,0,2.4,1.5,2.6,brass);
  b(5.3,6.05,0,6.8,7.1,7.2,coral);
  b(5.3,13.15,0,9.2,1.2,9.1,ink);
  b(5.3,14.35,0,8,.8,7.8,snow);
  for(const s of both){
    b(5.3,8.7,s*3.62,5.2,3.9,.35,ink);
    b(5.3,9.15,s*3.86,4.1,3,.25,sky);
    b(5.3,9.15,s*4.02,.6,3,.2,ink);
    b(1.8,9.3,s*1.6,.55,2.8,2.2,butter);
    b(-3.3,7,s*3.35,8,.75,.4,butter);
    for(const x of [-6.6,-1.6,5.4]){
      b(x,1.3,s*3.55,3.6,3.6,1.2,ink);
      b(x,2.1,s*4.22,2,2,.45,brass);
    }
    b(-4.1,2.75,s*4.55,5.65,.7,.45,ice);
  }
  b(-4.7,16.2,0,1.7,1.2,1.9,ice);
  b(-2.7,17.3,0,2.9,1.4,2.4,snow);
}
function towers(b,hotel){
  if(hotel){
    b(0,0,0,17,1,10.8,ink);
    b(0,1,0,16,12,10,cream);
    for(const s of both){
      for(const y of [2,5,8,11]){
        b(0,y,s*5,15,1.6,.5,slate);
        b(s*8,y,0,.4,1.6,8,slate);
        for(const x of [-6,-3,3,6])b(x,y+.2,s*5.3,1.7,1.1,.3,(x+y)%3?sky:butter);
      }
      b(s*2,1,5.5,.65,12,.85,brass);
    }
    b(0,13,0,17.5,.9,11,ink);
    b(0,13.9,0,16,.5,10,snow);
    b(0,1,5.25,3.2,12,.7,lake);
    b(0,3.5,6,6,.8,3.1,butter);
    b(0,14.4,1.2,7,5.6,3.5,lake);
    for(const x of both)b(x*1.55,15,3,1.2,4.45,.4,snow);
    b(0,16.8,3,1.9,1,.4,snow);
  }else{
    for(const s of both){
      const p=at(b,s*4,0,-1.8*s),n=s>0?5:3;
      p(0,0,0,7.7,1.6,8.6,slate);
      p(0,1.6,0,7.2,n*2.8,8.2,cream);
      p(0,1.6+n*2.8,0,8,.8,9,ink);
      p(0,2.4+n*2.8,0,7.5,.55,8.5,snow);
      p(1,2.95+n*2.8,0,3,1.7,5,coral);
      p(1,4.65+n*2.8,0,3.2,.55,5.2,snow);
      for(let i=0;i<n;i++){
        const y=2+i*2.8;
        p(0,y,4.15,6,1.9,.4,lake);
        p(0,y,4.55,6.7,.6,1.25,ice);
        p(s*3.65,y,0,.4,1.8,5.6,slate);
        for(const side of both)p(side*1.6,y+.65,4.4,1.7,1.15,.2,(side+i)%3?sky:butter);
      }
    }
    fir(at(b,5.5,0,4,.96));
  }
}
function wishingTree(b){
  b(0,0,0,5,1.5,5,walnut);
  b(0,1.5,0,3.6,7.5,3.6,wood);
  for(const s of both){
    b(s*2.8,5,0,3.5,2.1,2,wood);
    b(s*4,6,0,2,3,2,walnut);
  }
  for(const [x,y,z,w,c] of [[-5.6,8,0,8,pine],[5.6,8,-1,8,jade],[0,9,-3.5,8,pine],[-1,10,3,8,jade],[.6,13,-.6,9,mint]]){
    b(x,y,z,w,3.55,w*.8,c);
    b(x,y+3.55,z,w-1.3,.95,w*.7,snow);
  }
  const ribbons=[pink,butter,cream,coral,ice,snow];
  for(let i=0;i<9;i++){
    const x=(i-4)*1.85, y=3.1+Math.abs(i-4)*.36;
    b(x,0,5,.65,y,.65,walnut);
    b(x,y,5,2,.65,.8,sienna);
    b(x,y-(i%2?1.4:2.2),5.5,1.2,i%2?2:2.8,.5,ribbons[i%6]);
  }
  for(const x of [-7,-4.8,-2.6,3,5.2,7.4]){
    const y=x>0?7.2:6.3;
    b(x,y,2,1,2.5,.55,ribbons[Math.floor(x+10)%6]);
  }
}
function haebang(b){
  // The stepped lane climbs between the brick houses towards Namsan.
  b(0,0,0,18,1,13,ink);
  b(0,1,-3.4,17.8,3.4,6.2,slate);
  b(0,4.4,-3.4,17.8,.6,6.2,snow);
  for(let i=0;i<5;i++){
    b(0,1,5.55-i*1.42,4.8,.8*(i+1),1.42,tile);
    b(0,1.55+i*.8,5.55-i*1.42,4.8,.25,1.42,ice);
  }
  for(const [x,y,z,wall,roof] of [[-5.6,1,2.4,cream,coral],[5.6,1,2.4,sienna,lake],[5.6,5,-3.4,brass,jade]]){
    const h=at(b,x,y,z);
    h(0,0,0,6,5,5.4,wall);
    h(0,5,0,6.7,1.2,6,roof);
    h(0,6.2,0,6,.5,5.6,snow);
    h(-1.3,0,2.75,1.8,3.6,.35,walnut);
    h(1.2,1.4,2.75,2,2.3,.35,butter);
    h(1.2,1.4,3,.35,2.3,.2,wood);
    h(-3,1.5,0,.3,2.2,2.7,sky);
  }
  fir(at(b,-6.7,5,-3.3,.7));
  const t=at(b,-1.7,5,-3.5);
  t(0,0,0,3.4,2,3.4,ice);
  t(0,2,0,1.9,5,1.9,snow);
  t(0,7,0,4,1,4,coral);
  t(0,8,0,6.3,2,5.6,ink);
  for(const x of [-2,0,2])t(x,8.3,2.85,1.25,1.3,.3,sky);
  t(0,10,0,6.5,.8,5.8,snow);
  t(0,10.8,0,4,1,4,coral);
  for(let i=0;i<4;i++)t(0,11.8+i,0,1.1,1,1.1,i%2?coral:snow);
}
function fuelStop(b){
  b(0,0,0,19,1,13,slate);
  b(0,1,0,18,.5,12,ice);
  for(const s of both){
    b(6*s,1.5,-3.8,2,8.5,2,cream);
    b(6*s,1.5,-3.8,2.3,2,2.3,ruby);
    const p=at(b,4.8*s,1.5,2);
    p(0,0,0,5.8,.8,4.2,ink);
    p(0,.8,0,4.1,3.2,3.6,coral);
    p(0,4,0,4.5,3.4,3.8,snow);
    p(0,4.6,1.93,3.4,2,.4,ink);
    p(0,5.3,2.18,2.2,.7,.2,mint);
    p(0,7.4,0,4.6,.7,3.8,butter);
    // Nozzle and looped hose on the outer edge of each pump.
    p(2.9*s,5.8,0,1.6,.7,.9,ink);
    p(3.6*s,1.6,0,.7,4.7,.9,ink);
    p(2.8*s,1.6,0,1.7,.7,.9,ink);
    p(2.3*s,2.2,0,.8,1.8,1.2,jade);
  }
  b(0,10,-.4,20,.9,12,ruby);
  b(0,10.9,-.4,20,1.8,12,coral);
  b(0,12.7,-.4,20,.6,12,butter);
  b(0,13.3,-.4,19.6,.5,11.6,snow);
  // Pixel droplet on the fascia.
  b(0,9.8,5.9,6,6.5,1.3,ink);
  for(const [y,w] of [[10.5,2.6],[11.6,4.2],[13,2.7],[14.3,1.2]])b(0,y,6.7,w,1.4,.6,butter);
  b(-.9,11.9,7.05,.8,.8,.2,snow);
}
function parking(b){
  fir(at(b,-6,0,-2,.95));fir(at(b,6,0,-3,.71));
  b(0,0,0,1.5,8,1.5,slate);
  b(0,6,0,11,10,2.7,ink);
  b(0,6.5,.5,10,9,2.2,lake);
  b(-2,7.8,1.6,1.6,6.5,.5,snow);
  b(.4,12.8,1.6,3.2,1.5,.5,snow);
  b(.4,10,1.6,3.2,1.4,.5,snow);
  b(2.35,10.5,1.6,1.4,3,.5,snow);
  for(let i=0;i<7;i++)b(i*2.5-7.5,2.5,4,2.5,1.4,1,i%2?coral:snow);
  for(const s of both)b(s*7.5,0,4,1.4,2.5,1.4,wood);
}
export function landmark(id,box){
  const b=grid(box);
  switch(id){
    case 'home': return towers(at(b,0,0,0,.95),false);
    case 'haebang': return haebang(b);
    case 'fuel': return fuelStop(b);
    case 'hotel': return towers(at(b,0,0,0,.92),true);
    case 'aden': return cafe(b);
    case 'train': return train(at(b,0,0,0,.96));
    case 'mujumu': return noodles(b,false);
    case 'memil': return noodles(b,true);
    case 'fish': return fishShop(b);
    case 'gelato': return gelateria(b);
    case 'custom': return loveCottage(b);
    case 'mammoth': return bakery(b);
    case 'chicken': return hen(b);
    case 'bridge': return bridge(b);
    case 'walk': return lakeWalk(b);
    case 'dosan': return academy(b);
    case 'galbi': return grill(b);
    case 'hanji': return paper(b);
    case 'byeong':
      cottage(at(b,0,0,0,1.37));
      for(const s of both)lantern(b,7.4*s,3.75,5.2);
      b(0,9.65,5.75,8,2.6,.7,ruby);
      for(const x of [-2.5,0,2.5])b(x,10.1,6.2,1.3,1.65,.3,cream);
      return;
    case 'hahoe': return hahoe(b);
    case 'wish': return wishingTree(at(b,0,0,0,.96));
    case 'park': case 'market': return parking(b);
    default: return fir(at(b,0,0,0,1.55));
  }
}
export function vehicle(box){
  const b=grid(box),black=0x10131b,jet=0x191e29,shine=0x343d51,tire=0x080c14;
  const glass=0x386689, glint=0x8ac9f4,chrome=0xd8e5ef;
  // High beltline, squared wheel arches, panoramic roof and aluminium rails.
  b(0,1,0,10.7,2,18.9,black);
  b(0,2.35,0,11.2,3.5,19.2,jet);
  b(0,5.85,-1.6,10.15,3.25,14.55,black);
  b(0,9.1,-1.85,9.8,.85,13.4,jet);
  b(0,9.95,-1.7,6.45,.14,9.5,0x253853);
  b(0,9.95,.8,6.6,.17,.55,black);
  b(0,5.85,7.2,9.9,.55,3.9,jet);
  b(0,6.4,5.7,9.1,1.15,.4,glass);
  b(0,7.55,5.18,8.8,1.55,1.2,glass);
  b(0,8.6,5.81,8.7,.38,.16,glint);
  b(0,6.35,-8.93,9,2.35,.4,glass);
  b(0,9,-8.75,10,.65,1.3,jet);
  b(0,8.9,-9.36,5,.35,.2,coral);
  for(const s of both){
    b(s*4.05,9.95,-1.8,.48,.55,11.2,chrome);
    b(s*4.35,6.4,7.35,.32,.1,3.25,shine);
    b(s*5.62,1.45,0,.26,.4,7.5,chrome);
    for(const z of [-6.2,6.2]){
      b(s*5.25,1.5,z,1,3.55,5.05,black);
      b(s*5.2,0,z,1.9,4.4,4,tire);
      b(s*5.2,.45,z,1.95,3.45,4.5,tire);
      b(s*6.2,.85,z,.22,2.7,2.7,chrome);
      b(s*6.29,1.25,z,.16,1.9,1.9,slate);
      b(s*6.35,1.8,z,.14,.8,.8,chrome);
    }
    for(const [z,d] of [[-6.25,3],[-2.4,3.85],[2.6,4.55]])b(s*5.1,6.2,z,.25,2.4,d,glass);
    for(const y of [5.92,8.6])b(s*5.12,y,-1.45,.3,.25,12.9,chrome);
    for(const z of [-3.85,1.08])b(s*5.6,5,z,.2,.35,1.25,chrome);
    b(s*5.58,6,4.3,1.6,1.1,1.5,black);
    b(s*5.58,6.45,5.03,1.3,.26,.15,snow);
    b(s*4.38,4.05,9.6,2.1,1.22,.45,ice);
    b(s*4.38,5.03,9.85,2.1,.32,.2,snow);
    b(s*4.32,2,9.6,1.8,.93,.3,tire);
    b(s*4.12,4.05,-9.65,2.75,1.25,.55,ruby);
    b(s*4.3,4.55,-9.93,2.45,.4,.16,coral);
    b(s*3.7,1.3,-9.5,2.5,.6,.5,chrome);
  }
  b(0,3.35,-9.65,3.45,1.1,.25,chrome);
  b(0,1.45,9.61,6.15,4.1,.38,chrome);
  b(0,1.95,9.61,6.95,3.1,.4,chrome);
  b(0,1.8,9.85,5.55,3.4,.2,tire);
  b(0,2.25,9.85,6.25,2.5,.21,tire);
  b(0,2.25,9.97,3.2,.7,.1,chrome);
  for(const x of [-1.5,-.5,.5,1.5]){
    for(const s of both){
      b(x+.52*s,3.72,9.98,.21,.82,.1,snow);
      b(x,4.03+.5*s,9.98,.86,.21,.1,snow);
    }
  }
}
export function walker(box,pose=0){
  const b=grid(box),skin=0xffc699,hair=0x212134,chestnut=0x643131;
  const swing=Math.max(-1,Math.min(1,pose));
  for(const s of both){
    const girl=s>0,p=at(b,s*4.35,0,0);
    const coat=girl?0xf35557:0xf8ae2d,scarf=girl?cream:ink,h=girl?-.85:0;
    for(const i of both){
      const step=i*s*swing,lift=Math.max(0,step)*.9;
      p(i*1.22,2,step*.5,1.85,3,1.8,ink);
      p(i*1.22,1+lift,step*1.4,1.8,2.3,1.9,ink);
      p(i*1.22,lift,.52+step*1.4,2,1.35,3.1,walnut);
    }
    p(0,4,0,4.85,5.5+h,3.8,coat);
    p(0,3.6+h,0,5.15,1.25,4,girl?ruby:sienna);
    p(0,4.9+h,1.92,.4,3.25,.3,walnut);
    p(s*2.85,6+.3*h,-.5*swing,1.6,2.8+h,2.3,coat);
    p(s*2.85,4.8,-1.12*swing,1.6,1.85,2.2,coat);
    p(s*2.85,3.85,-1.45*swing,1.4,1.45,1.85,scarf);
    // The inside arm of each figure meets the other in every stride.
    p(-s*2.83,5.9,0,1.65,2.75+h,2.1,coat);
    p(-s*3.25,5.45,.3,1.7,1.5,1.85,coat);
    p(-s*3.82,4.9,1.04,1.24,1.58,1.78,skin);
    const head=at(p,0,9.3+h,0);
    head(0,0,-.4,5.7,5.75,4.65,girl?chestnut:hair);
    head(0,0,1.05,5.35,4.6,3.35,skin);
    for(const i of both){
      head(i*1.31,1.65,2.8,.72,1.21,.35,hair);
      head(i*1.95,.95,2.78,.82,.52,.21,0xff907d);
    }
    head(0,-1.25,.4,5.65,1.6,4.75,scarf);
    head(s*1.45,-3.28,2.17,1.36,2.2,.82,scarf);
    if(girl){
      head(0,-2,-1.8,6.4,6.4,2.4,chestnut);
      head(0,4.45,.25,6.55,1.8,5.85,chestnut);
      head(-1.4,3.72,2.72,2.65,1,.62,chestnut);
      for(const i of both){
        head(i*2.92,-1.2,1.35,1.1,5.75,2.35,chestnut);
        head(i*3.38,1.05,.55,1.4,2.75,2.85,cream);
        head(i*3.1,3.8,.45,.7,2.75,1.25,pink);
      }
      head(0,6.25,.45,6.45,.75,1.25,pink);
    }else{
      head(0,4.1,0,6.5,1.85,5.95,hair);
      head(.5,5.95,-.45,5.55,.86,4.25,hair);
      head(1.48,3.3,2.65,2.65,1.1,.7,hair);
      head(-2.38,2.75,2.27,1.2,1.7,1.45,hair);
    }
  }
}
