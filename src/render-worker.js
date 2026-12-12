export const THREADED=typeof document==='undefined'

function pointerEvent({type,timeStamp,...fields}){
  const event=Object.assign(new Event(type,{cancelable:true}),fields)
  // Throw velocity uses input time, including when startup delayed a gesture.
  return Object.defineProperty(event,'timeStamp',{value:timeStamp})
}

export function startWorker(create){
  const events=new EventTarget(),reduced={matches:false}
  let canvas,play,passCoat
  const coat=new Promise(resolve=>{passCoat=resolve})
  self.onmessage=({data:m})=>{
    switch(m.type){
      case 'init':{
        canvas=m.canvas
        if(typeof requestAnimationFrame!=='function'||!canvas.getContext('webgl2',{
          alpha:false,antialias:true,powerPreference:'high-performance'
        })){
          postMessage({type:'fallback'})
          return
        }
        Object.assign(events,m.size)
        reduced.matches=m.reduce
        events.hidden=m.hidden
        let hand=''
        canvas.setPointerCapture=()=>{}
        canvas.dataset={get hand(){return hand},set hand(value){
          if(hand!==value){hand=value;postMessage({type:'cursor',hand})}
        }}
        create({canvas,events,visibility:events,reduced,mobile:true,coat,ready(p){
          play=p
          postMessage({type:'ready'})
        }}).catch(error=>postMessage({type:'fallback',reason:String(error)}))
        break
      }
      case 'coat':passCoat(m.layers);break
      case 'reduce':reduced.matches=m.value;break
      case 'initial':{
        const {start,moves,end}=m.gesture
        play.initial({start:pointerEvent(start),moves:moves.map(pointerEvent),end:end&&pointerEvent(end)})
        break
      }
      case 'resize':case 'visibilitychange':case 'blur':
        if(m.size)Object.assign(events,m.size)
        if(m.hidden!==undefined)events.hidden=m.hidden
        events.dispatchEvent(new Event(m.type))
        break
      default:canvas.dispatchEvent(pointerEvent(m))
    }
  }
}
