let context;
export function unlockAudio(){
  try {
    context??=new AudioContext();
    if(context.state==='suspended')context.resume().catch(()=>{});
  } catch {}
}
export function playSound(kind){
  if(!context||context.state!=='running')return;
  const start=context.currentTime;
  if(kind==='deal'){
    const length=Math.floor(context.sampleRate*.11);
    const buffer=context.createBuffer(1,length,context.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<length;i++)samples[i]=Math.random()*2-1;
    for(let i=0;i<10;i++){
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
      const t=start+i*.052;
      source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(3200,t);
      filter.frequency.exponentialRampToValueAtTime(850,t+.1);
      gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.14,t+.018);gain.gain.exponentialRampToValueAtTime(.001,t+.105);
      source.connect(filter).connect(gain).connect(context.destination);source.start(t);
    }
    return;
  }
  const notes=kind==='win'?[523.25,659.25,783.99,1046.5]:[340];
  notes.forEach((hz,i)=>{
    const osc=context.createOscillator(),gain=context.createGain(),t=start+i*.105;
    const duration=kind==='win'?(i===3?.45:.2):.08;
    osc.frequency.setValueAtTime(hz,t);
    if(kind==='tap')osc.frequency.exponentialRampToValueAtTime(145,t+duration);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.065,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(t+duration);
  });
}
