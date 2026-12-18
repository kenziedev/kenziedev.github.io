/* A low-resolution table surface. Paint a frame into an RGBA array.
   Example: PixelTable.paint(imageData, 'lagoon', timeInSeconds). */
(function(root){
  const colors = {
    lagoon: ['061827','082535','0b3441','104850','12565c','126668','17807a','379285'],
    plum: ['140f2a','21183f','312052','40285e','513471','713c78','904678','be626f'],
    garnet: ['230f22','321224','421729','5b1e32','702638','90303e','ac4141','d36245'],
    felt: ['062623','08342d','0b4036','0e493c','10503f','105643','125b48','176049']
  };
  const ramps = Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,c.map(s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)))]));
  const {sin,cos,floor,min,max}=Math;
  const dither=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  function paint(frame,theme='lagoon',seconds=0){
    const {data,width:w,height:h}=frame, ramp=ramps[theme];
    const t=seconds*.27;
    let at=0;
    for(let y=0;y<h;y++){
      const v=2*(y+.5)/h-1;
      for(let x=0;x<w;x++){
        const u=2*(x+.5)/w-1, r=u*u+.7*v*v;
        let q;
        if(theme==='felt'){
          q=6-3*r+((x+y)%4===0&&y%2===0?.8:0)-((x-y)%4===0?.75:0);
        }else{
          const i=2.6*u+.49*sin(3*v+t)+.39*cos(5*u-2*v-.8*t);
          const j=2.3*v+.75*sin(3.3*u-t)+.36*cos(4*v+1.4*u+.7*t);
          const p=1.35*sin(i*.9+j*.8+t)+1.14*cos(j-i*.44+t*.9)+.5*sin(2*j+i*1.2-.9*t);
          const vein=.5+.5*cos(3.8*p+1.4*sin(i+t)-.7*t);
          q=4.1+.69*p-1.6*r+1.68*vein*vein+.46*sin(8*p);
        }
        const idx=max(0,min(7,floor(q+.74*dither[(y%4)*4+x%4]/16)));
        const rgb=ramp[idx];
        data[at++]=rgb[0];data[at++]=rgb[1];data[at++]=rgb[2];data[at++]=255;
      }
    }
    return frame;
  }
  root.PixelTable={paint,colors};
})(globalThis);
