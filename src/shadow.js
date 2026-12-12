import * as T from 'three'
import {boundary} from './room.js'
import {feet} from './bones.js'

function wallShadows(scene){
 const plane=new T.PlaneGeometry(2,2)
 const patches=Array.from({length:3},()=>{
   const material=new T.ShaderMaterial({
     transparent:true,depthWrite:false,
     uniforms:{strength:{value:0}},
     vertexShader:`
       varying vec3 spot;
       void main(){
         vec4 world=modelMatrix*vec4(position,1.);
         spot=vec3(position.xy,world.y);
         gl_Position=projectionMatrix*viewMatrix*world;
       }`,
     fragmentShader:`
       varying vec3 spot;
       uniform float strength;
       void main(){
         float r=dot(spot.xy,spot.xy);
         float shade=.7*exp(-12.*r)+.3*exp(-4.*r);
         gl_FragColor=vec4(.23,.19,.17,strength*shade*smoothstep(0.,1.2,spot.z));
       }`
   })
   const patch=new T.Mesh(plane,material)
   scene.add(patch)
   return patch
 })
 return ({p,index,radius},axis)=>{
   const patch=patches[index]
   const d=Math.hypot(p.x,p.z),gap=Math.max(0,boundary-d)
   patch.visible=gap<24
   if(!patch.visible)return
   const x=p.x/d,z=p.z/d
   const width=index===0?radius:index===1?8.5:5.3+Math.abs(axis.x*z-axis.z*x)
   const depth=index===0?radius:index===1?8.5:5.3+Math.abs(axis.x*x+axis.z*z)
   const height=index===2?5.3+Math.abs(axis.y):4.35
   const wall=boundary+depth
   patch.position.set(x*wall-.22*width*z,p.y-.14*height,z*wall+.22*width*x)
   patch.rotation.y=Math.atan2(-x,-z)
   patch.scale.set(width*3.3+gap,height*3.3+gap,1)
   patch.material.uniforms.strength.value=.17*(1-T.MathUtils.smoothstep(gap,0,24))
 }
}

export function room(scene,dog){
 const wallShade=wallShadows(scene)
 const paws=feet.map(()=>new T.Vector4())
 const items=Array.from({length:3},()=>new T.Vector4())
 const plushAxis=new T.Vector3()
 const plushSpan=new T.Vector2()
 const pose=new T.Vector4(),seat={value:0},rest={value:new T.Vector2()}
 const material=new T.ShaderMaterial({
   uniforms:{paws:{value:paws},items:{value:items},plushSpan:{value:plushSpan},pose:{value:pose},seat,rest},
   vertexShader:`
    varying vec2 point;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      point=world.xz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
   fragmentShader:`
    varying vec2 point;
    uniform vec4 paws[4],items[3],pose;
    uniform float seat;
    uniform vec2 rest;
    uniform vec2 plushSpan;
    float falloff(vec2 d){return exp(-dot(d,d));}
    void main(){
      vec2 delta=point-pose.xy;
      vec2 local=mat2(pose.z,pose.w,-pose.w,pose.z)*delta;
      float light=1.;
      if(dot(delta,delta)<6400.){
        light*=1.-.22*falloff((local-vec2(0.,seat*7.))/vec2(18.,22.));
        if(rest.x>0.){
          light*=1.-.72*rest.x*falloff((local-vec2(-11.,5.))/vec2(15.,22.));
          light*=1.-.72*rest.y*falloff((local-vec2(8.,16.))/vec2(17.,13.));
          light*=1.-.59*rest.x*falloff((local-vec2(10.,-12.))/vec2(17.,15.));
        }
        light*=1.-.49*seat*falloff((local+vec2(0.,12.))/vec2(16.,15.));
        light*=1.-.14*falloff((delta-vec2(15.,-13.))/vec2(20.,22.));
        for(int i=0;i<4;i++){
          vec2 d=local-paws[i].xy;
          light*=1.-paws[i].z*falloff(d/vec2(3.9,5.3));
          light*=1.-paws[i].w*falloff(d/vec2(8.,9.));
        }
      }
      for(int i=0;i<3;i++){
        vec4 item=items[i];
        vec2 d=point-item.xy;
        if(i==2){
          float along=clamp(dot(d,plushSpan)/max(.01,dot(plushSpan,plushSpan)),-1.,1.);
          d-=along*plushSpan;
        }
        light*=1.-item.w*falloff(d*item.z);
      }
      gl_FragColor=vec4(mix(vec3(.20,.14,.11),vec3(1.),light),1.);
    }`
 })
 const ground=new T.Mesh(new T.PlaneGeometry(6000,6000),material)
 ground.name='White studio floor'
 ground.rotation.x=-Math.PI/2
 ground.renderOrder=-10
 scene.add(ground)
 return (sit,toys,down=0)=>{
   rest.value.set(T.MathUtils.smoothstep(down,.17,.63),T.MathUtils.smoothstep(down,.52,.92))
   seat.value=sit
   const a=dog.rotation.y
   pose.set(dog.position.x,dog.position.z,Math.cos(a),Math.sin(a))
   feet.forEach((p,i)=>{
     const h=Math.max(0,p.y-3.1)
     paws[i].set(p.x,p.z+2.1,.84*Math.exp(-.69*h),.30*Math.exp(-.18*h))
   })
   plushAxis.set(0,5.5,0).applyQuaternion(toys[2].mesh.quaternion)
   plushSpan.set(plushAxis.x,plushAxis.z)
   for(const item of toys){
     wallShade(item,plushAxis)
     const {p,index,radius}=item
     const h=Math.max(0,p.y-radius),size=(index===2?27:index?29:18)+h*.24
     items[index].set(p.x+h*.18,p.z-h*.12,4.8/size,(index?.43:.68)*Math.exp(-.065*h))
   }
 }
}
