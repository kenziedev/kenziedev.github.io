'use strict';
// A cue is one small PCM buffer, including the spaces between notes. The
// audio clock handles arpeggios and card showers even during a busy frame.
const Pulse=(()=>{
  const rate=24000, tau=2*Math.PI, bank=new Map(), voices=new Set();
  let ctx, muted=false, paused=false, level=0, speed=1, timer, beats=0;
  const ready=()=>ctx?.state==='running'&&!muted&&!paused&&!document.hidden;

  function render(cue,count,pace,streak){
    const wave=new Float32Array(rate*1.3);
    let end=0, seed=117;
    const time=1/Math.sqrt(pace);
    function layer(at,length,gain,signal,attack=.003){
      const first=Math.round(at*time*rate);
      const size=Math.round(length*time*rate);
      end=Math.max(end,first+size);
      for(let i=0;i<size;i++){
        const x=i/size;
        const env=Math.min(1,i/(rate*attack))*(1-x)**2;
        wave[first+i]+=gain*env*signal(i/rate,x);
      }
    }
    // Sine core plus a few harmonics for an arcade timbre on small speakers.
    function tone(at,hz,length,gain,to=hz,edge=.22){
      let phase=0;
      layer(at,length,gain,(_,x)=>{
        phase+=tau/rate*(to+(hz-to)*(1-x)**4);
        return Math.sin(phase)+edge*(Math.sin(3*phase)+.38*Math.sin(5*phase));
      });
    }
    function noise(at,length,gain,color){
      let low=0;
      layer(at,length,gain,()=>{
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        const n=seed/2147483648-1;
        low+=Math.abs(color)*(n-low);
        return color<0?n-low:low;
      },.001);
    }
    function paper(at,volume){
      noise(at,.09,.09*volume,.55);
      noise(at+.036,.038,.08*volume,-.42);
      tone(at+.033,610,.046,.043*volume,225);
    }
    function line(pitches,step,duration,volume=.074,delay=0){
      pitches.forEach((pitch,i)=>{
        const hz=440*2**((pitch-69)/12);
        tone(delay+i*step,hz,duration,volume);
      });
    }
    switch(cue){
      case 'bass':
        tone(0,101,.72,.074,82,.27);
        break;
      case 'heart':
      case 'rush':
        tone(0,138,.21,.14,61,.32);
        tone(cue==='rush'?.118:.16,110,.16,.093,69,.25);
        break;
      case 'flip': paper(0,1);break;
      case 'deal': [0,.056,.112,.168].forEach(t=>paper(t,.72));break;
      case 'tick': tone(0,1090,.05,.042,800);break;
      case 'lock':
        noise(0,.062,.1,.65);
        tone(.009,820,.105,.09,380);
        tone(.074,300,.087,.064,155);
        break;
      case 'swap':
        paper(0,.75);paper(.105,.75);
        line([67,76],.103,.17);
        break;
      case 'windup':
        tone(0,76,.37,.145,146,.28);
        tone(.13,152,.17,.065,312);
        noise(.082,.26,.067,-.23);
        break;
      case 'boom': {
        // Low end follows the size of the captured stack. The short, bright
        // top note climbs from G through B, D and G across a single reveal.
        const big=count>=7,huge=count>=10,body=huge?.85:big?.67:count>=4?.52:.33;
        const key=[0,67,71,74,79,83,86][streak];
        tone(0,183,body,big?.25:.21,huge?39:big?47:count>=4?60:82,.3);
        tone(0,348,body*.55,.11,84);
        noise(0,body,big?.27:.22,.145);
        noise(0,.115,.14,-.4);
        line([key,key+12],.065,.24,streak===1?.05:.08,.037);
        for(let i=0;i<count;i++)paper(.105+.044*i,.78-i*.035);
        if(big){
          tone(.13,112,.55,.09,51,.28);
          line([key+7,key+12],.068,.29,.047,.205);
        }
        if(huge){
          noise(.19,.44,.105,.2);
          line([key+12,key+7,key+12,key+19],.07,.29,.037,.32);
        }
        break;
      }
      case 'lead':
        line([67,71,74,83],.072,.32,.067);
        line([55,62,67],.105,.38,.05);
        break;
      case 'rainbow':
        line([67,71,74,78,81,86],.058,.21);
        line([78,81,86],.058,.29,.025,.31);
        break;
      case 'clash':
        line([67,71,74,78,81],.062,.175);
        line([86,81,78,74,71],.062,.175,.055);
        tone(.31,220,.4,.16,73);
        noise(.31,.16,.115,.45);
        line([74,86],.038,.4,.07,.31);
        break;
      case 'save': line([74,79,83],.072,.2);break;
      case 'rise': line([71,74,79],.05,.154,.054);break;
      case 'joker':
        tone(0,622,.15,.08,294);
        tone(.11,294,.31,.085,880);
        break;
      case 'final':
        tone(0,147,.69,.12,98);
        line([55,62,55,67],.125,.27,.085);
        break;
      case 'duel':
        line([62,69,62,69,74],.11,.23,.08);
        [0,.22,.44].forEach(t=>noise(t,.17,.11,.28));
        break;
      case 'win':
        line([67,71,74,79,74,83],.099,.32,.077);
        line([55,62,67],.222,.52,.069);
        line([79,86],.065,.39,.05,.68);
        break;
      case 'lose':
        line([62,59,55],.15,.25,.065);
        tone(.46,196,.47,.075,147);
        break;
      default:return;
    }
    const buffer=ctx.createBuffer(1,end,rate);
    buffer.getChannelData(0).set(wave.subarray(0,end));
    return buffer;
  }

  function fade(ambientOnly=false){
    for(const voice of voices){
      if(ambientOnly&&!voice.ambient)continue;
      voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.003);
      voice.source.stop(ctx.currentTime+.018);
      voices.delete(voice);
    }
  }
  function emit(cue,count,volume,ambient,streak=1){
    if(!ready()||voices.size>=8)return;
    const pace=ambient?1:speed, key=cue+'-'+count+'-'+pace+'-'+streak;
    try{
      if(!bank.has(key)){
        const buffer=render(cue,count,pace,streak);
        if(!buffer)return;
        bank.set(key,buffer);
      }
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=bank.get(key);
      gain.gain.value=volume;
      source.connect(gain);gain.connect(ctx.destination);
      const voice={source,gain,ambient};
      source.onended=()=>{
        source.disconnect();gain.disconnect();voices.delete(voice);
      };
      source.start();
      voices.add(voice);
    }catch{/* Optional sound must never interrupt a turn. */}
  }
  function play(cue,amount=1,streak=1){
    const count=cue==='boom'?Math.max(1,Math.min(10,Math.round(amount)||1)):1;
    emit(cue,count,speed===1?1:.84,false,Math.max(1,Math.min(6,Math.round(streak)||1)));
  }
  function beat(){
    if(!ready()||!level||level===4)return;
    // Fade to silence if the player stops to think. Don't keep an idle loop.
    emit(['','bass','heart','rush'][level],1,1-(beats/10)**2,true);
    if(++beats<10)timer=setTimeout(beat,[0,1360,852,554][level]);
  }
  function resync(){
    clearTimeout(timer);
    fade(!!ready());
    beats=0;
    if(ready()&&level>0&&level<4)timer=setTimeout(beat,65);
  }
  function set(state){
    const prevLevel=level,prevMuted=muted,prevPaused=paused;
    muted=!!(state.muted??muted);
    paused=!!(state.paused??paused);
    if([0,1,2,3,4].includes(state.level))level=state.level;
    if([1,2,4].includes(state.speed))speed=state.speed;
    if(level!==prevLevel||muted!==prevMuted||paused!==prevPaused)resync();
  }
  function unlock(){
    if(muted)return;
    try{
      if(!ctx){
        const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
        if(!Context)return;
        ctx=new Context();
        ctx.onstatechange=resync;
        resync();
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{/* No Web Audio device available. */}
  }
  function reset(){
    clearTimeout(timer);
    fade();
    level=0;
  }
  return {unlock,set,play,reset};
})();
