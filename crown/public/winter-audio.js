// Original filtered noise. Created only following a gameplay input.
export function winterAudio(context) {
  const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
  const samples=buffer.getChannelData(0)
  let noise=0
  for(let i=0;i<samples.length;i++){
    noise=.78*noise+.22*(Math.random()*2-1)
    samples[i]=noise
  }
  const ambient=context.createGain(), effects=context.createGain(), music=context.createGain()
  for(const group of [ambient,effects,music]) group.connect(context.destination)
  music.gain.value=0
  const bed=(frequency,type)=>{
    const source=context.createBufferSource(), filter=context.createBiquadFilter(),gain=context.createGain()
    source.buffer=buffer;source.loop=true
    filter.type=type;filter.frequency.value=frequency
    gain.gain.value=0
    source.connect(filter).connect(gain).connect(ambient)
    source.start()
    return gain.gain
  }
  const wind=bed(290,'lowpass'),water=bed(1050,'bandpass')
  // A quiet original triad. The music channel starts muted in the game.
  for(const [i,frequency] of [130.81,196,261.63].entries()){
    const tone=context.createOscillator(), gain=context.createGain()
    tone.type='sine';tone.frequency.value=frequency
    tone.detune.value=i-1
    gain.gain.value=.018/(i+1)
    tone.connect(gain).connect(music)
    tone.start()
  }
  return {
    effects,
    set(name,value){({ambient,effects,music})[name].gain.value=value},
    mix(gust,riverDistance){
      const now=context.currentTime
      wind.setTargetAtTime(.05+.14*gust,now,.23)
      water.setTargetAtTime(.22*Math.exp(-riverDistance*.16),now,.2)
    },
    step(ice){
      const source=context.createBufferSource(),gain=context.createGain(),filter=context.createBiquadFilter()
      source.buffer=buffer
      filter.type='bandpass';filter.frequency.value=ice?1600:650
      const now=context.currentTime
      gain.gain.setValueAtTime(ice?.12:.16,now)
      gain.gain.exponentialRampToValueAtTime(.001,now+.15)
      source.connect(filter).connect(gain).connect(effects)
      source.start(now,Math.random()*1.3,.16)
    },
  }
}
