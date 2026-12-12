import {Vector3} from 'three'
const limit=(x,r)=>Math.max(-r,Math.min(x,r))
export class CameraMotion {
  constructor(){
    this.pan=new Vector3()
    this.velocity=new Vector3()
    this.offset=new Vector3()
    this.mode='follow'
    this.range=0
    this.rate=0
  }
  update(dt,center,radius,tracking,grab,zoom=1){
    const previous=this.mode
    this.mode=tracking?'track':grab?'locked':'follow'
    if(!this.range){
      this.pan.copy(center);this.range=radius*Math.max(1,zoom)
      this.velocity.set(0,0,0);this.rate=0
    }
    if(this.mode==='locked'){
      if(previous!=='locked'){
        this.holdCenter=this.pan.clone().addScaledVector(this.velocity,.095)
        this.holdRange=this.range*Math.exp(this.rate*.095)/Math.max(1,zoom)
      }
      center=this.holdCenter
      radius=this.holdRange
    }
    if(tracking){
      if(previous!=='track'||radius>=this.envelope){
        this.envelope=radius
        this.delay=.45
      }else{
        this.delay-=dt
        if(this.delay<=0)this.envelope=Math.max(radius,this.envelope*Math.exp(-.18*dt))
      }
      radius=this.envelope
    }
    if(zoom<.9999){
      this.zoomBase??=Math.max(118,Math.min(this.range,radius))
      const t=Math.max(0,(zoom-.38)/.62)
      radius=118*Math.pow(this.zoomBase/118,t)
    }else{
      this.zoomBase=null
      radius*=zoom
    }
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
    const close=Math.max(0,1-zoom)
    const k=(tracking?7.2:8.5)+close*9
    for(let n=0;n<steps;n++){
      const accel=this.offset.subVectors(center,this.pan).multiplyScalar(k*k)
        .addScaledVector(this.velocity,-2*k).clampLength(0,520+close*2600)
      this.velocity.addScaledVector(accel,h).clampLength(0,110+close*190)
      this.pan.addScaledVector(this.velocity,h)
      const err=Math.log(radius/this.range)
      const gain=zoom<.9999?9:5.7
      this.rate=limit(this.rate+limit(err*gain*gain-2*gain*this.rate,4.2)*h,.86)
      const q=limit(Math.round(this.rate*h*1e6),Math.floor(.86*h*1e6))
      this.range*=Math.exp(q/1e6)
    }
  }
}
