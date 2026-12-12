import {THREADED} from './render-worker.js'

const barkCount=5,barkSlot=.51,gap=.035
const clips={
  ball:[2.55,.135],rope:[2.89,.165],plush:[3.29,.16],sniff:[3.68,.21],
  lick:[4.17,.135],step:[4.51,.115,6],rub:[5.41,.225],squeak:[5.93,.34],bite:[6.68,.34]
}
let previous=-1,live,request=0,latest=0
const variants={},recentSteps=[]

const appleTouch=!THREADED&&navigator.maxTouchPoints>0&&
  (navigator.vendor==='Apple Computer, Inc.'||CSS.supports('-webkit-touch-callout','none'))

function setSession(type){
  try{
    const session=navigator.audioSession
    if(session&&session.type!==type)session.type=type
  }catch{}
}

function openAudio(){
  // Open the default output asynchronously so cold device startup cannot block the first drag.
  if(!appleTouch&&AudioContext.prototype.setSinkId){
    try{
      const audio=new AudioContext({sinkId:{type:'none'},sampleRate:48000})
      window.sunnyOutput=audio.setSinkId('').catch(()=>{
        audio.close().catch(()=>{})
        window.sunnyAudio=new AudioContext()
      })
      return audio
    }catch{}
  }
  return new AudioContext()
}

export function unlock(){
  if(THREADED||!window.AudioContext)return
  try{
    if(appleTouch){
      if(!window.sunnyAudio){
        document.addEventListener('visibilitychange',()=>{
          if(document.hidden)setSession('auto')
        })
      }
      setSession('playback')
    }
    if(!window.sunnyAudio||window.sunnyAudio.state==='closed'){
      window.sunnyOutput=null
      window.sunnyAudio=openAudio()
    }
    const ctx=window.sunnyAudio
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})
    window.sunnySounds??=Promise.all([fetch(SOUND_URL).then(r=>r.arrayBuffer()),window.sunnyOutput])
      .then(([bytes])=>window.sunnyAudio.decodeAudioData(bytes))
      .catch(()=>{window.sunnySounds=null})
  }catch{}
}

function play(start,duration,volume,rate,isBark=false,leg){
  if(!window.sunnyAudio||!window.sunnySounds||document.hidden)return
  const id=isBark?++request:0
  const when=performance.now(),sequence=++latest
  window.sunnySounds.then(buffer=>{
    if(!buffer||document.hidden||isBark&&id!==request)return
    const ctx=window.sunnyAudio,delay=(performance.now()-when)/1000
    if(delay>1.2||delay>.12&&(leg!=null||sequence!==latest))return
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer
    source.playbackRate.value=rate
    gain.gain.value=volume
    source.connect(gain)
    if(leg!=null&&ctx.createStereoPanner){
      const pan=ctx.createStereoPanner()
      pan.pan.value=leg%2?.085:-.085
      const filter=ctx.createBiquadFilter()
      const weight=Math.min(1,volume/.04)
      filter.frequency.value=(780+weight*(leg<2?1700:1100))*(.78+Math.random()*.42)*rate
      filter.Q.value=-3
      gain.connect(filter).connect(pan).connect(ctx.destination)
    }else gain.connect(ctx.destination)
    if(isBark){live?.stop();live=source}
    // WebKit retains a 24 ms MP3 frame before the first sample.
    const padding=Math.abs(buffer.duration-7.488)<.001 ? .024 : 0
    source.start(0,start+padding,duration)
  })
}

export function effect(name,volume,leg){
  if(THREADED)return postMessage({type:'effect',name,volume,leg})
  const [start,duration,count=2]=clips[name]
  if(name==='step'){
    const choices=Array.from({length:count},(_,i)=>i).filter(i=>!recentSteps.includes(i))
    const take=choices[Math.floor(Math.random()*choices.length)]
    recentSteps.push(take)
    if(recentSteps.length>3)recentSteps.shift()
    const rate=(leg<2?.81:.90)+Math.random()*.25
    play(start+take*(duration+gap),duration,volume*(.68+Math.random()*.41),rate,false,leg)
    return
  }
  const last=variants[name]??-1
  const take=variants[name]=(last+1+Math.floor(Math.random()*(count-1)))%count
  const rate=.92+Math.random()*.14
  play(start+take*(duration+gap),duration,volume,rate)
}

export function bark(index,rate=.91+Math.random()*.135){
  index??=(previous+1+Math.floor(Math.random()*(barkCount-1)))%barkCount
  previous=index
  const duration=barkSlot-gap
  if(THREADED)postMessage({type:'bark',index,rate})
  else play(index*barkSlot,duration,.37,rate,true)
  return duration/rate
}
