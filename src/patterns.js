// Phase zero is forepaw touchdown.
export function beat(i,phase,trot,run,pivot=0){
 const offset=[0,.5,.25+.25*trot,.75+.25*trot][i]
 const f=(phase+offset+1)%1
 const stance=(.65-.11*trot-.023*run)*(1-pivot)+.555*pivot
 return {f,stance,swing:Math.max(0,(f-stance)/(1-stance))}
}
export const span=(trot,run)=>40+15*trot+16*run
export function liftAt(t,rear){
 let k=t+.048*Math.sin(2*Math.PI*t)+(rear?-.039:.053)*Math.sin(Math.PI*t)
 return Math.sin(Math.PI*k)**1.65
}
export const height=(rear,trot,run)=>(rear?4.85:5.25)+trot*2.18+run*(rear?1.53:1.72)
