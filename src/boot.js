import {unlock} from './voice.js'
import {launch} from "./mobile-host.js"
const mobile=matchMedia('(pointer:coarse)').matches
window.sunnyCoat=new Promise((resolve,reject)=>{
  const worker=new Worker(GROOM_URL)
  const timer=setTimeout(()=>fail(Error('Coat worker timed out')),12000)
  function fail(error){
    clearTimeout(timer)
    worker.terminate()
    reject(error)
  }
  worker.onerror=fail
  worker.onmessage=e=>{
    clearTimeout(timer)
    if(e.data.error)fail(Error(e.data.error))
    else resolve(e.data)
  }
  worker.postMessage({level:mobile?.50:.69})
}).catch(error=>{
  console.warn('Using local coat builder',error)
  return null
})

{
  const canvas=document.querySelector('canvas')
  const events=new AbortController(),options={signal:events.signal}
  const cursor=document.createElement('span')
  cursor.id='first-touch'
  cursor.setAttribute('aria-hidden','true')
  let current,timer
  const point=e=>{cursor.style.transform='translate('+(e.clientX-12)+'px,'+(e.clientY-6)+'px)'}
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    unlock()
    clearTimeout(timer)
    current={start:e,moves:[],width:innerWidth,height:innerHeight}
    canvas.setPointerCapture(e.pointerId)
    point(e)
    canvas.after(cursor)
  },options)
  canvas.addEventListener('pointermove',e=>{
    if(!current||current.end||current.start.pointerId!==e.pointerId)return
    point(e)
    current.moves.push(e)
    if(current.moves.length>16)current.moves.shift()
  },options)
  canvas.addEventListener('pointerup',e=>{
    if(current?.start.pointerId!==e.pointerId)return
    unlock()
    current.end=e
    timer=setTimeout(()=>cursor.remove(),170)
  },options)
  canvas.addEventListener('touchend',unlock,{...options,capture:true,passive:true})
  function cancel(){current=null;cursor.remove()}
  canvas.addEventListener('pointercancel',cancel,options)
  window.addEventListener('blur',cancel,options)
  window.firstTouch=()=>{
    events.abort()
    clearTimeout(timer)
    cursor.remove()
    delete window.firstTouch
    if(current?.width===innerWidth&&current.height===innerHeight)return current
  }
}
launch(mobile)
