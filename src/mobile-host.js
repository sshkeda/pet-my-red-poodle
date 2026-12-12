import {geometryBuffers} from './geometry-cache.js'
import {reveal,unavailable} from './poster.js'
import {unlock,effect,bark} from './voice.js'

function size(){return {innerWidth,innerHeight,devicePixelRatio}}
function encode(e){
 const {type,clientX,clientY,pointerId,pointerType,isPrimary,button,buttons,pressure,
   timeStamp,ctrlKey,deltaY,deltaMode}=e
 return {type,clientX,clientY,pointerId,pointerType,isPrimary,button,buttons,pressure,
   timeStamp,ctrlKey,deltaY,deltaMode}
}
function main(){
 const script=document.createElement('script')
 script.onerror=unavailable
 script.src=GAME_URL
 document.head.append(script)
}
export function launch(mobile){
 const canvas=document.querySelector('canvas')
 // WebKit may display a blank canvas even after its GPU fence signals.
 if(navigator.vendor==='Apple Computer, Inc.'||CSS.supports('-webkit-touch-callout','none'))return main()
 if(!mobile||!window.Worker||!canvas.transferControlToOffscreen||!window.OffscreenCanvas)return main()
 const listeners=new AbortController(),motion=matchMedia('(prefers-reduced-motion: reduce)')
 const listen=(on,event,fn,opts={})=>on.addEventListener(event,fn,{...opts,signal:listeners.signal})
 let worker,surface,ready=false
 const timeout=setTimeout(()=>fallback('Renderer timeout'),15000)
 function fallback(reason){
   if(listeners.signal.aborted)return
   console.warn('Using main renderer',reason)
   clearTimeout(timeout)
   listeners.abort()
   worker?.terminate()
   if(surface){
     const replacement=canvas.cloneNode(false)
     canvas.replaceWith(replacement)
     const gesture=window.firstTouch?.()
     if(gesture)window.firstTouch=()=>{delete window.firstTouch;return gesture}
   }
   main()
 }
 const send=data=>worker.postMessage(data)
 function receive({data:m}){
   switch(m.type){
     case 'ready':{
       clearTimeout(timeout)
       ready=true
       const g=window.firstTouch?.()
       if(g)send({type:'initial',gesture:{start:encode(g.start),moves:g.moves.map(encode),end:g.end&&encode(g.end)}})
       reveal()
       break
     }
     case 'cursor':canvas.dataset.hand=m.hand;break
     case 'effect':effect(m.name,m.volume,m.leg);break
     case 'bark':bark(m.index,m.rate);break
     case 'fallback':fallback(m.reason);break
   }
 }
 try{
   worker=new Worker(GAME_URL)
   worker.onmessage=receive
   worker.onerror=e=>fallback(e.message)
   surface=canvas.transferControlToOffscreen()
   worker.postMessage({type:'init',canvas:surface,size:size(),hidden:document.hidden,reduce:motion.matches},[surface])
   window.sunnyCoat.then(layers=>{
     if(listeners.signal.aborted)return
     if(!layers)return fallback('Missing coat')
     delete window.sunnyCoat
     worker.postMessage({type:'coat',layers},geometryBuffers(layers))
   }).catch(fallback)
 }catch(error){return fallback(error)}
 listen(window,'resize',()=>send({type:'resize',size:size()}))
 listen(document,'visibilitychange',()=>send({type:'visibilitychange',hidden:document.hidden}))
 listen(motion,'change',()=>send({type:'reduce',value:motion.matches}))
 listen(window,'blur',()=>send({type:'blur'}))
 listen(canvas,'contextmenu',e=>e.preventDefault())
 for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','pointerleave','wheel']){
   listen(canvas,name,e=>{
     if(name==='pointerdown'||name==='pointerup')unlock()
     if(!ready)return
     if(name==='pointerdown')canvas.setPointerCapture(e.pointerId)
     if(name==='wheel')e.preventDefault()
     send(encode(e))
   },{passive:name!=='wheel'})
 }
}
