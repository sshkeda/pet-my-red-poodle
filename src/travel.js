import {legs} from './decode.js'
import {beat,span,height,liftAt} from './patterns.js'
import {createSkeleton,V,mix,smooth,rotate,place,segment,knee} from './kinematics.js'
const {cos,sin,sqrt,max,PI,abs}=Math
export const {bones,feet,headP,neckP,anchor,jawP}=createSkeleton()
export function pose({time:t,sit:s,walk:w,phase:p,yaw,pitch,roll,bark,open,wag,sniff=0,lean=0,turn=0,paws=null,trot=0,run=0,scratch=0,spot=0,side=0,earLag=0,effort=0,lower=0,curl=0,drive=0,brake=0}){
 let breath=sin(t*2.05)*.29+sin(t*4.1)*.05,cycle=2*PI*p
 const pivot=smooth((abs(turn)-.54)/2.4)
 const load=(i,j)=>paws?paws[i].lift-paws[j].lift:0
 const frontLoad=load(0,1),rearLoad=load(2,3)
 const compression=cos(2*cycle-2.42)
 const flex=sin(2*cycle-2.2)
 const bob=w*(-.38-(.40+.56*trot+.55*run)*compression)*(1-.55*pivot)
 const sway=w*(.63*frontLoad+.36*sin(cycle-.22))*(1-.57*trot)
 const bank=turn*w*(.018+.017*trot),scuff=scratch*sin(9.4*t)
 const transfer=drive-brake
 const center=V(sway+side*scratch*.68+bank*10,
   47-2.95*s-19*sniff+breath+bob+bark*.64-.5*effort-1.35*brake-.44*drive,
   20-s+lean*.9+.82*transfer)
 const rot=rotate(-.974*s+.48*sniff+w*(.01*sin(2*cycle)-.018*run*flex)+.008*breath+.03*effort-.022*transfer,
   .032*w*cos(cycle-1.25)+bank,-.036*sway-bank)
 const trunk=place(anchor,center,rot)
 bones[0].copy(trunk).multiply(place(anchor,anchor,rotate(0,.215*curl,0)))
 const pelvis=V(0,47,-22),hindPhase=cycle+2*PI*(.25+.25*trot)
 let hip=pelvis.clone().applyMatrix4(trunk)
 hip.x=mix(hip.x,w*(.83*rearLoad-.46*sin(hindPhase-.19))*(1-.44*trot)-bank*12+scuff*spot*1.45,1-s)
 hip.y+=w*(.4*compression-.52*cos(2*hindPhase-2.73)-.37*run*flex)*(1-.58*pivot)+.19*spot*scuff
 hip.z+=w*(.29*sin(2*hindPhase+.6)+run*(.56+.81*flex))
 let pelvisRot=rotate(-.974*s+.48*sniff+w*mix(.012*sin(2*hindPhase),-.032*flex,run),
   (.102-.049*trot)*w*cos(hindPhase+.25)-bank*1.75-.12*curl+.053*spot*scuff,
   (.059-.028*trot)*w*sin(hindPhase+.33)-.74*bank+.02*scuff)
 bones[23].copy(place(pelvis,hip,pelvisRot))
 let base=neckP.clone().applyMatrix4(bones[0])
 let bend=smooth((abs(yaw)-.24)/1.18)*(1-sniff)
 let reach=sin(yaw)*(.94+5.33*bend)*(1-.29*s)
 let head=V(sway*.67+yaw*3.15+reach+4.6*curl+side*scratch*1.2,65+s*.45+2.32*bend-16.3*lower+breath*1.18+bob*.62-.36*w*sin(2*cycle-1.38)-w*run*(2.1+.52*flex)-.97*brake+.58*drive+scuff*.46+bark*1.35-42.6*sniff-lean*1.13,32-6.3*abs(curl)+2.04*w*run+.67*drive-s*10.65+7.6*lower-3.3*bend+.44*sin(t*2)+bark*1.08+sniff*10+lean*.5)
 bones[1].copy(segment(neckP,headP,base,head))
 bones[2].copy(place(headP,head,rotate(pitch-bark*.195+sniff*1.06+w*mix(.021*sin(2*cycle),.036*sin(2*cycle+.48),run),yaw,roll+.012*sway)))
 bones[3].copy(bones[2]).multiply(place(jawP,jawP,rotate(open)))
 for(let i=0;i<2;i++){
 let sign=i?1:-1,e=V(sign*6.4,68,31)
 let swing=w*mix(.055+(.072+.061*trot)*sin(2*cycle+.04+.16*i),.178+.15*sin(2*cycle+.23+.18*i),run)+.026*cos(t*3.1+i)+bark*.22+earLag*.34+scuff*.079
 let fold=bend*smooth(sign*yaw/.88)
 bones[4+i].copy(bones[2]).multiply(place(e,e,rotate(swing-.205*fold-.77*(pitch-bark*.19+sniff*1.06),0,-roll*.74+sign*(abs(swing)*.36+.016+.055*fold+scratch*.035))))
 }
 let tail=V(0,52,-29),tp=tail.clone().applyMatrix4(bones[23])
 let lift=.28+.89*wag+.018*w+.17*w*run+.077*sin(3*t)-.085*run*w*sin(cycle-.24)
 bones[6].copy(place(tail,tp,rotate(mix(lift,.95,s),(.11+wag*.78)*(1-.56*run)*sin(t*8.6+1.35*sin(t*2.45)+.83*sin(t*.76))+.093*w*cos(hindPhase)-bank-.62*curl,.16*wag*sin(t*8.8))))
 for(let i=0;i<4;i++){
 let rear=i>=2,sign=i%2?1:-1,idx=7+i*4
 let [a,b,c,d]=legs[i].map(x=>V(...x)),A=a.clone().applyMatrix4(bones[rear?23:0])
 let {f,stance,swing:air}=beat(i,p,trot,run)
 let stride=(stance*.5-f+smooth(air))*span(trot,run)*w
 let step=liftAt(air,rear)*w
 let D=V(mix(d.x,sign*(rear?12.9:8.66),s)+turn*w*1.4*sign+sign*.56*step,3.1+height(rear,trot,run)*step,mix(d.z,rear?-.3:28.55,s)+stride+sign*.85)
 if(paws&&s<.001){
   D.copy(paws[i].local);step=paws[i].lift;air=paws[i].swing;stride=D.z-d.z
 }
 let toe=step*cos(PI*air),fold=step*(1+.24*cos(PI*air))
 if(!rear){
  A.z+=stride*.29-1.1*toe+.6*drive
  A.y+=.33*step-.0075*stride*stride
 }else{
  A.z+=stride*.13+.72*toe
  A.y-=.0043*stride*stride
 }
 let C,B
 if(rear){
  let reach=mix(11.18*sin((-2.86-.327*stride-2.23*fold+1.87*toe)/11.18),-11.3,s)
  let ankleY=mix(sqrt(max(7,126-reach*reach)),1.46,s)
  C=D.clone().add(V(-sign*.14,ankleY,reach))
  B=knee(A,C,18.01,19.07,1)
  B.z-=2.12*(1-s)*(1-w)
  C.z-=.96*(1-s)*(1-w)
  B.lerp(V(sign*13.1,15.3,7.55),smooth((s-.34)/.66))
 }else{
  let wrist=5.11*sin(( -1.48-.13*stride+3.68*step+1.62*toe)/5.11)
  C=D.clone().add(V(0,sqrt(max(.7,26.3-wrist*wrist)),wrist))
  B=knee(A,C,15.26,23.18,-1)
 }
 feet[i].copy(D)
 bones[idx].copy(segment(a,b,A,B));bones[idx+1].copy(segment(b,c,B,C));bones[idx+2].copy(segment(c,d,C,D))
 bones[idx+3].copy(place(d,D,rotate(step*(rear?.46:.63)*(1+.2*trot)*(1-air*1.29),sign*(.055+s*.12)+(paws?paws[i].angle*(1-s):0),0)))
 }
}
