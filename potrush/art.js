'use strict';
// The disc and rack are drawn on the game's logical pixel grid.
const Art=(()=>{
  const icons={
    people:'M3 2h5v5H3z M10 4h4v4h-4z M2 9h7v1h1v4H1v-4h1z M11 10h3v1h1v3h-4z',
    down:'M1 5h3v2h3v2h2V7h3V5h3v3h-2v2h-2v2H9v2H7v-2H5v-2H3V8H1z',
    help:'M4 1h8v1h2v5h-2v2h-2v2H7V8h2V6h2V4H5v2H2V2h2z M7 13h3v3H7z',
    history:'M2 1h12v14H2z M4 3v10h8V3z M5 5h6v1H5z M5 8h6v1H5z M5 11h4v1H5z',
    audio:'M0 6h3V5h2V3h2V2h1v12H7v-1H5v-2H3v-1H0z M10 5h1v1h1v4h-1v1h-1z M12 2h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1z',
    muted:'M0 6h3V5h2V3h2V2h1v12H7v-1H5v-2H3v-1H0z M10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
    close:'M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z',
    cards:'M4 1h10v12h-2V3H4z M1 4h10v12H1z M3 6v8h6V6z',
    crown:'M1 4h2v2h2v1h1V5h1V3h2v2h1v2h1V6h2V4h2v4h-1v4H2V8H1z M2 13h12v1H2z',
    tick:'M1 7h2v2h2v1h1V8h2V6h2V4h2V2h3v3h-2v2h-2v2H9v2H7v3H5v-1H3v-2H1z',
    fast:'M1 3h1v1h2v2h2v1h1v2H6v1H4v2H2v1H1z M8 3h1v1h2v2h2v1h1v2h-1v1h-2v2H9v1H8z'
  };
  const icon=name=>'<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="'+icons[name]+'"/></svg>';
  const palettes=[
    ['#591b32','#a52d41','#e74950','#ff6262','#ff9990','#ffd5ad','#481d29','#772837'],
    ['#084738','#0b8663','#16bf81','#46e79a','#97ffba','#e1ffd1','#07332f','#125846'],
    ['#133266','#1a59a5','#328aed','#52b1ff','#93daff','#d4f5ff','#102a4a','#1b4573']
  ];
  const rainbow=['#ff555c','#ff9835','#ffdf54','#6fe886','#31dfbd','#4ab9ff','#7465ff','#d169ff'];
  function disc(index,size,well=false){
    const canvas=document.createElement('canvas'),pad=well?4:3;
    canvas.width=size;canvas.height=size+pad;
    const c=canvas.getContext('2d'),r=size/2-1,mid=size/2-.5;
    function put(x,y,color){c.fillStyle=color;c.fillRect(x,y,1,1)}
    for(let z=pad;z>=0;z-=pad){
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const dx=(x-mid)/r,dy=(y-mid)/r,rho=Math.sqrt(dx*dx+dy*dy);
        if(rho>1)continue;
        const a=(Math.atan2(dy,dx)+Math.PI*2)/(Math.PI*2);
        const lit=dy+dx*.34,sector=a*(well?12:8)+.5,stripe=Math.abs((sector%1)-.5)<(well?.175:.205);
        const p=palettes[index]||palettes[2],prism=index===3,band=rainbow[Math.floor((a*8+2)%8)];
        let color='#071521';
        if(rho<1-1.3/r){
          if(z){
            color=stripe?'#8d9ca7':p[0];
            if(!stripe&&Math.abs(dx)<.65)color=p[1];
          }else if(well){
            if(rho>.933)color=lit<-.15?p[5]:p[1];
            else if(rho>.786)color=stripe?(lit>.5?'#d5dfd6':'#fff9df'):(lit>.47?p[2]:p[3]);
            else if(rho>.758)color=p[0];
            else if(rho>.70)color=p[2];
            else if(rho>.67)color=p[0];
            else if(rho>.645)color=lit<0?p[0]:p[4];
            else color=(x+y)%4===0&&y%2===0?p[7]:p[6];
            if(rho>.806&&rho<.91&&!stripe&&Math.abs((sector%1)-.5)>.455)color=lit>.1?p[1]:p[4];
          }else{
            if(rho>.82)color=lit<0?p[4]:p[1];
            else color=p[2];
            if(prism)color=band;
            if(stripe&&rho>.62)color=lit<.5?'#fff9df':'#e6deca';
            if(rho<.61)color=prism?'#31234f':p[0];
            if(rho<.51)color=prism?'#523b89':p[2];
            if(rho<.45&&lit<-.15)color=prism?'#644caf':p[3];
            if(Math.abs(dx)+Math.abs(dy)<.33)color=prism?'#ffedaa':'#fff8e1';
            if(prism&&Math.min(Math.abs(dx),Math.abs(dy))<.08&&rho<.4)color='#fff8da';
          }
        }
        put(x,y+z,color);
      }
    }
    return canvas.toDataURL();
  }
  const pots=[0,1,2].map(i=>disc(i,92,true)), chips=[0,1,2,3].map(i=>disc(i,32));
  const chip=(i,cls='')=>'<img draggable="false" class="chip '+cls+'" src="'+chips[i]+'" alt="">';
  const card=(data,cls='')=>'<span aria-hidden="true" class="card '+cls+'" style="background-position:'+data.col*100/14+'% '+data.row*20+'%"></span>';
  const back=()=>card({col:1,row:3},'back');
  return {icon,pots,chip,card,back};
})();
