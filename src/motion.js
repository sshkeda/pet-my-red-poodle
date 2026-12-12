export const ballRules={rest:{grab:'held',toss:'flight',bite:'mouth',reset:'rest'},
held:{toss:'flight',reset:'rest'},
flight:{grab:'held',bounce:'flight',ground:'roll',reset:'rest'},
roll:{grab:'held',stop:'rest',reset:'rest'},
mouth:{steal:'held',drop:'flight',reset:'rest'}}
export const fetchRules={idle:{start:'out',cancel:'idle'},
out:{arrive:'pick',redirect:'out',cancel:'idle'},
pick:{grip:'lift',redirect:'out',cancel:'idle'},
lift:{rise:'back',redirect:'out',cancel:'idle'},
back:{arrive:'offer',redirect:'out',cancel:'idle'},
offer:{release:'released',cancel:'idle'},
released:{finish:'idle',cancel:'idle'}}
export const carries={idle:false,out:false,pick:false,lift:true,back:true,offer:true,released:false}

const actions={rest:'rest',walk:'walk',stretch:'stretch',chase:'chase',snap:'snap',settle:'settle',fetch:'fetch'}
export const actionRules={
  rest:actions,walk:{...actions,sniff:'sniff'},sniff:actions,stretch:actions,
  chase:actions,snap:actions,settle:actions,fetch:{settle:'settle',fetch:'fetch'}
}

// Speeds are integer millimetres per second.
export function impactKick(speed){
  return Math.floor((13*speed+19)/20)
}
export function rebound(speed){
  const next=Math.floor(speed*57/100)
  return next<250?0:next
}

export function canRedirect(phase,nearHome,prized,newPig,far){
  return fetchRules[phase].redirect==='out' && !(phase==='back'&&nearHome) &&
    (!carries[phase]||newPig||(!prized&&far))
}

export function wantsNap(mode,released,comfort){
  return mode==='rest'&&released>0&&Math.max(comfort,released)>=1.5
}

export function shouldWake(playing,mode,expired,touched){
  return playing||mode!=='rest'||expired||touched
}

export function releaseKind(completed,pig,distance){
  if(!completed)return 'cancel'
  return pig&&distance<10?'squeeze':'throw'
}

export function contactKind(zone,pressed,stroking){
  if(!zone||!(pressed||stroking))return 'none'
  if(zone==='paw')return pressed?zone:'none'
  return zone==='nose'?'nose':'pet'
}

export function canLift(planted,oppositePlanted,pending,recenter){
  return planted&&oppositePlanted&&(pending||recenter)
}

export class FetchQueue {
  waiting=[]
  latest=null
  remove(item){
    const i=this.waiting.indexOf(item)
    if(i>=0)this.waiting.splice(i,1)
    if(this.latest===item)this.latest=null
  }
  add(item){
    this.remove(item)
    this.waiting.push(item)
    this.latest=item
  }
  notice(){
    const item=this.latest
    this.latest=null
    if(item){
      this.remove(item)
      this.waiting.unshift(item)
    }
    return item
  }
  take(previous){
    const item=this.waiting[0]
    if(!item)throw Error('No queued toy')
    this.remove(item)
    if(previous)this.waiting.push(previous)
    return item
  }
}
