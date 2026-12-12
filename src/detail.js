import {Vector3} from 'three/src/math/Vector3.js'
import {parts} from './decode.js'
const {sin,cos,abs,max,min,pow,sqrt,hypot}=Math, V=(...p)=>new Vector3(...p)
const clamp=x=>min(1,max(0,x)), sm=x=>clamp(x)**2*(3-2*clamp(x))
let seed=10087
function r(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const rnd=()=>r()*2-1
function profile(name,p,n){
 let {x,y,z}=p,X=abs(x),sign=Math.sign(x),u=y-65,v=z-32
 let dir=V(x*.01,-.78,-.62),len=3.42,loft=1.69,curl=.49,freq=11.7,density=.97,tone=1,sat=0,scatter=1
 let fleck=.08*sin(x*.53+sin(z*.7)+y*.37)+.046*sin(z*1.45-y*.96+x*.7)+.054*cos(z*.3-x*.24)
 if(name==='body'){
  let chest=sm((z-12)/15),back=sm((-z-4)/18)
  len+=chest*.63;loft+=chest*.39;curl+=chest*.065
  dir.set(x*.019,-.91,-.72+.57*chest);tone=.98+back*.36-.14*chest+.21*n.y
  sat=.235*back+.22*chest*sm((y-35)/10)
  let bib=sm((z-25)/5)*sm((53-y)/7)
  len+=1.25*bib;loft+=.63*bib;curl+=.165*bib;freq-=2.2*bib
  if(y>55&&z>22)tone*=.66
  if(y<45&&X>5&&(z>11||z< -12))tone*=.7
 }else if(name==='head'){
  density=2.93;let crown=sm((u-2)/3.4),muzzle=sm((v-5.8)/4)
  let eye=sm((hypot((X-3.76)*.85,(u-1.6),max(0,5.1-v))-1.02)/1.7)
  let bridge=sm((u+3)/2.5)*sm((4-X)/2.15)*sm((v-5)/2.8)
  let lip=sm((-u-1.4)/2.55)*muzzle
  let short=1-.86*bridge
  len=(1.95+.92*crown+.26*lip)*(.21+.79*eye)*short;loft=(1.06+.49*crown+.33*lip)*(.23+.77*eye)*(.46+.54*short)
  density+=muzzle*.85;scatter=.72;curl=.20+.15*crown;freq=7.65
  dir.set(.88*sign+.18*sin(y*2),-.42-.27*lip,-.34+.4*lip)
  if(u>2.7)dir.set(.58*sign-.34,-.89+sm((u-3)/4)*.91,-.16+.48*sin(x*.63))
  if(u>4&&X>4){dir.y=-1;len*=.77;loft*=.77}
  if(u>4&&X<1.4)dir.x=-.45; if(u>3&&X>4.5){dir.set(sign*.32,-1,-.15);loft*=.82}
  if(v<2)dir.set(.42*sign,-.99,-.38)
  if(v>12){dir.set(.43*sign,-.9,-.52);loft*=.87;len*=.94}
  let trim=sm((v-7.6)/10)
  len*=1-.32*trim;loft*=1-.31*trim;curl*=1-.22*trim
  let whisker=sm((v-6)/5)*sm((X-.8)/1.9)
  len+=.51*whisker;loft+=.28*whisker
  if(bridge>.25){dir.set(.65*sign,-.8,-.61);len+=.6*bridge;curl*=.41;freq=5.35}
  let brow=sm((u-2.6)/1.94)*sm((v-1.6)/4.6)
  len+=.88*brow
  if(brow>.09){dir.set(.88*sign-.25,-.41,.16);loft+=brow*.57;curl+=.09*brow}
  if(u>1.6&&v<4.5){dir.set(.61*sign,-.91,-.14);len+=.75;loft+=.34}
  if(u>4.2&&X<1.9)dir.set(.62,-.32,.84)
  const beard=sm((v-11)/4)*sm((-u-2.5)/2.3)
  len+=.87*beard;loft+=.31*beard;curl+=.08*beard
  const pad=sm((v-14.5)/2.8)*sm((3.15-X)/1.17)*sm((u+5.98)/1.18)
  len*=1-.77*pad;loft*=1-.75*pad
  tone=(.97+.24*crown+.28*muzzle)*(.14+.86*eye)*(.8+.2*n.y)
  if(v<4&&X>4)tone*=.61
  sat=.114*muzzle+.105*crown
 }else if(name==='ear'){
  dir.set(.09*sign,-1,.17*sin(z*.84+y*.08));len=5.64;loft=1.87;curl=.319;freq=7.44;density=2.45;tone=.46+.29*sm((u+8)/11)+.05*sin(z*2.1);sat=.064
  if(n.x*sign<0)tone*=.58
 }else if(name==='jaw'){
  dir.set(.3*sign,-1,-.1);len=1.51;loft=.83;curl=.21;tone=.39;density=5.7;scatter=.6
  len*=1-.32*sm((v-7)/10);loft*=1-.28*sm((v-7)/10);if(n.y>.65)tone=.14
 }else if(name==='tail'){
  dir.set(.15*sign,-1,-.05);len=4.7;loft=1.87;tone=1.13;sat=.14;curl=.36
 }else{
  if(y>45&&X<8)return null
  let foot=sm((8-y)/5),leg=sm((y-15)/22)
  dir.set(sign*.09,-1,-.24+foot*1.28)
  len=2.63+.47*leg-foot*.94;loft=1.07+.22*leg-.32*foot;curl=.326-.12*foot;freq=9.95
  tone=(.89+.21*leg)*(name==='hind'?1.08:.96)*(.81+.19*sm(X/6));sat=name==='hind'?.11:.04
  if(y<.6||n.y<-.87&&y<2.2)return null
  density=1.43+foot;scatter=.76
 }
 tone*=1+fleck
 if(name==='head'||name==='ear'){
  let gain=.16*sin(1.47*x+.6*sin(z*1.78)+y*.32)+.08*cos(.84*z-.38*y+.7*x)
  tone*=1+gain
  sat+=.14*sm((u-2)/5)+.075*sm((v-5)/6)
 }
 let color=V(.31,.078,.023).lerp(V(.55,.295,.18),sat)
 color.multiplyScalar(tone)
 dir.addScaledVector(n,-dir.dot(n)*.79)
 if(dir.lengthSq()<.01)dir.z=-.25
 return {dir:dir.normalize(),len,loft,curl,freq,density,color,scatter}
}
export function coat(level,bufferData,capture){
 seed=10087
 let bytes=new Uint8Array(bufferData),offset=0
 const body=[],fibers=[]
 for(let [name,nv,nt] of parts){
 let values=new Float32Array(bytes.buffer,offset,nv*9);offset+=nv*36
 let tri=new Uint32Array(bytes.buffer,offset,nt*3);offset+=nt*12
 const pos=[],norm=[],bone=[],density=new Float64Array(nv)
 const position=new Float32Array(3*nv),normal=new Float32Array(3*nv)
 const tint=new Float32Array(3*nv),binds=new Float32Array(3*nv)
 for(let i=0;i<nv;i++){
 let p=V().fromArray(values,i*9),n=V().fromArray(values,i*9+3),b=V().fromArray(values,i*9+6)
 if(name==='body'&&p.z<10)b.set(0,23,sm((10-p.z)/30))
 if(name==='tail')b.x=23
 if(name==='body'){
   let cut=sm((p.y-51)/11)*sm((p.z-13)/11)
   p.x*=1-.13*cut
 }
 if(name==='ear'){
   let hang=sm((67-p.y)/15)
   p.y-=hang*.93
   p.z+=.05*hang
   p.z+=(p.z-32)*.18
   p.x+=Math.sign(p.x)*(.68+.57*hang)
 }
 if(name==='hind'&&p.y>=36)b.set(23,b.x,1-sm((p.y-36)/14))
 if(name==='front'&&p.y>=37)b.set(0,b.x,1-sm((p.y-37)/12))
 if(name==='head'||name==='jaw'){
   let t=clamp((p.z-39)/11.2)
   p.x*=1-.052*sm(t*1.43);p.z+=.94*t;p.y-=.92*t
   let taper=sm((p.z-39)/11)
   if(name==='head'){
    p.y+=1.16*sm((p.y-67)/5.6)*(1-sm((p.z-35)/6))
    p.z+=1.97*sm((p.y-67)/4.5)*sm((p.z-31)/6)
    p.y-=(p.y-60.6)*.087*taper
    p.x*=1+.061*taper+.088*sm((p.y-67)/4)
   }else p.y+=.48*taper
   n.z/=1.084;n.normalize()
 }
 const profileAtVertex=profile(name,p,n)
 density[i]=profileAtVertex?.density??0
 const c=profileAtVertex?.color||V(.26,.092,.03)
 pos.push(p);norm.push(n);bone.push(b)
 p.toArray(position,i*3);n.toArray(normal,i*3);b.toArray(binds,i*3)
 c.multiplyScalar(.34+.14*rnd()).toArray(tint,i*3)
 }
 body.push({name,index:[tri,1,false],attrs:{
    position:[position,3,false],normal:[normal,3,false],tint:[tint,3,false],binds:[binds,3,false]
 }})
 const tufts=[],ab=V(),ac=V()
 for(let i=0;i<tri.length;i+=3){
 let a=tri[i],b=tri[i+1],c=tri[i+2],A=pos[a],B=pos[b],C=pos[c]
 if(!density[a])continue
 const area=ab.subVectors(B,A).cross(ac.subVectors(C,A)).length()*.5
 for(let count=Math.floor(area*density[a]*level+r());count>0;count--){
 let u=r(),v=r();if(u+v>1){u=1-u;v=1-v}
 let p=A.clone().multiplyScalar(1-u-v).addScaledVector(B,u).addScaledVector(C,v)
 let n=norm[a].clone().multiplyScalar(1-u-v).addScaledVector(norm[b],u).addScaledVector(norm[c],v).normalize()
 let bind=bone[a].clone()
 if(bind.x===bone[b].x&&bind.x===bone[c].x)bind.z+=(bone[b].z-bind.z)*u+(bone[c].z-bind.z)*v
 let o=profile(name,p,n);if(o)tufts.push({p,n,bind,...o})
 }
 }
 capture?.(name,body.at(-1),tufts,seed)
 fibers.push(grow(name,level,tufts))
 // Isolate muzzle changes from the random seed for the rest of the coat.
 if(name==='jaw')seed=level===.69?57976753:level===.50?2806545824:seed
 }
 return {body,fibers}
}

export function fromRoots(name,level,roots,state){
 seed=state
 for(const o of roots)Object.assign(o,profile(name,o.p,o.n))
 return grow(name,level,roots)
}

function grow(name,level,tufts){
 const links=name==='ear'||name==='head'?9:7,F=3,N=tufts.length*F*(links+1)*2
 const xyz=new Float32Array(3*N),width=new Float32Array(N),strand=new Int8Array(3*N)
 const normals=new Int8Array(3*N),colors=new Uint8Array(3*N),weights=new Float32Array(3*N)
 const idx=new Uint32Array(tufts.length*F*links*6)
 const pts=Array.from({length:links+1},()=>V()),tan=V(),cn=V()
 const shape=pts.map((_,k)=>{
   const t=k/links
   return [pow(t,.74),1-.99*pow(t,2.3),.24+1.09*pow(t,.78)]
 })
 let j=0,h=0
 for(let o of tufts){
 let {p,n,bind,dir,len,loft,curl,freq,color,scatter}=o
 let side=V().crossVectors(dir,n).normalize()
 dir.addScaledVector(side,.22*rnd()).normalize();side.crossVectors(dir,n).normalize()
 let phase=r()*6.283,randSize=.98+rnd()*.3,rate=(1+rnd()*.25)*freq,twist=(r()>.5?1:-1)
 curl*=.76+r()*.56;len*=randSize;loft*=randSize
 color.multiplyScalar(.96+rnd()*.32)
 for(let l=0;l<F;l++){
 let dry=name==="ear",fly=l===F-1,scale=fly?1.23:.96+rnd()*.129,phi=phase+(fly?1.23:dry?.68:.21)*rnd(),frq=rate*(1+.09*rnd()),wobble=r()*6.28
 let spread=fly?.76:dry?.60:.40,dx=rnd()*spread*scatter,dy=rnd()*spread*scatter,rot=(fly?.25:dry?.145:.065)*rnd()
 let baseWidth=(dry?.78:1)*(l===0?.196:fly?.036:.157)*scatter*(.84+r()*.32)/sqrt(level)
 let strandTint=(l===0?.73:1.09)+.32*rnd()
 for(let k=0;k<=links;k++){
 let t=k/links,theta=phi+frq*t,coil=curl*(.2+min(1,t*2.9)),fan=1-(dry?.16:.64)*t
 let ax=len*t*scale+dy*fan+.083*sin(theta*1.8)
 let ay=loft*scale*shape[k][0]-.14+coil*.77*sin(theta)+.071*cos(wobble+16*t)
 let az=dx*fan+rot*t*len+coil*cos(theta)*twist+.078*sin(wobble+t*19)
 let q=pts[k].copy(p).addScaledVector(dir,ax).addScaledVector(n,ay).addScaledVector(side,az)
 if(q.y<1)q.y=max(.095,q.y)

 }
 for(let k=0;k<=links;k++){
 let t=k/links,p=pts[k]
 tan.subVectors(pts[min(k+1,links)],pts[max(k-1,0)]).normalize()
 let w=baseWidth*shape[k][1],shade=strandTint*shape[k][2]*(1+.25*cos(phi+frq*t))
 cn.copy(n).addScaledVector(side,.66*sin(phi+frq*t)).addScaledVector(dir,-.59*cos(phi+frq*t)).normalize()
 for(let d=-1;d<=1;d+=2){
 const b=j*3
 xyz[b]=p.x;xyz[b+1]=p.y;xyz[b+2]=p.z;width[j]=d*w
 strand[b]=tan.x*127;strand[b+1]=tan.y*127;strand[b+2]=tan.z*127
 normals[b]=cn.x*127;normals[b+1]=cn.y*127;normals[b+2]=cn.z*127
 colors[b]=min(255,color.x*shade*255);colors[b+1]=min(255,color.y*shade*255);colors[b+2]=min(255,color.z*shade*255)
 weights[b]=bind.x;weights[b+1]=bind.y;weights[b+2]=bind.z
 j++
 }
 if(k){idx[h++]=j-4;idx[h++]=j-3;idx[h++]=j-2;idx[h++]=j-2;idx[h++]=j-3;idx[h++]=j-1}
 }
 }
 }
 return {name:name+' curls',index:[idx,1,false],attrs:{
   position:[xyz,3,false],width:[width,1,false],normal:[normals,3,true],
   strand:[strand,3,true],tint:[colors,3,true],binds:[weights,3,false]
 }}
}
