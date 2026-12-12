import * as T from 'three'
import {V,M,bones,headP} from './bones.js'
const {sin,abs,exp}=Math
let shadow=new T.WebGLRenderTarget(512,512)
shadow.depthTexture=new T.DepthTexture(512,512,T.UnsignedIntType)
const proj=M(),key=V(-.54,.84,.64).normalize(),localLight=key.clone(),cam=new T.OrthographicCamera(-72,72,72,-72,1,310)
export const touch=new T.Vector4(0,0,0,0),stroke=V()
const uniforms={touch:{value:touch},stroke:{value:stroke},bones:{value:bones},smap:{value:shadow.depthTexture},lightMat:{value:proj},key:{value:key},px:{value:.08}}
function mat(hair=false,depth=false){
 return new T.ShaderMaterial({uniforms,defines:{HAIR:+hair,DEPTH_PASS:+depth},side:T.DoubleSide,vertexShader:`
 attribute vec3 tint, binds;
 uniform mat4 bones[24];
 uniform mat4 lightMat;
 uniform float px; uniform vec4 touch; uniform vec3 stroke;
 varying vec3 N, albedo, P, S, tangentW; varying float sideU,earMask;
 #if HAIR == 1
 attribute vec3 strand;
 attribute float width;
 #endif
 void main(){
 mat4 skin=bones[int(binds.x)]*(1.-binds.z)+bones[int(binds.y)]*binds.z;
 vec3 pt=(skin*vec4(position,1.)).xyz;
 N=normalize(mat3(modelMatrix)*mat3(skin)*normal);
 albedo=tint;
 S=(lightMat*vec4(pt,1.)).xyz*.5+.5;
 P=(modelMatrix*vec4(pt,1.)).xyz;
 #if HAIR == 1
 earMask=step(3.5,binds.y)*(1.-step(5.5,binds.y));sideU=sign(width);tangentW=normalize(mat3(modelMatrix)*mat3(skin)*strand);
 vec3 side=normalize(cross(cameraPosition-P,tangentW));
 if(touch.w>.002){
 vec3 diff=P-touch.xyz;
 float force=touch.w*(1.-smoothstep(1.0,8.0,length(diff)));
 P+=force*(stroke*.83-N*.72);
 }
 P+=side*sign(width)*max(abs(width),.22*px);
 float groundY=P.y;
 if(groundY<1.15){
   float u=clamp((groundY+1.09)/2.24,0.,1.);
   P.y=.03+1.12*u*u;
   P.xz+=.28*clamp(1.15-groundY,0.,2.)*N.xz;
 }
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,fragmentShader:`
 uniform highp sampler2D smap;
 uniform vec3 key;
 varying vec3 N, albedo, P, S, tangentW; varying float sideU,earMask;
 void main(){
 #if DEPTH_PASS == 1
 gl_FragColor=vec4(1.);
 #else
 vec3 n=normalize(N),V=normalize(cameraPosition-P);
 float occ=0.;
 for(int i=0;i<8;i++){
 float u=float(i)*2.39996;
 vec2 offset=vec2(cos(u),sin(u))*(1.3+float(i)*.53)/512.;
 float diff=S.z-texture2D(smap,S.xy+offset).r;
 occ+=smoothstep(.0007,.0055,diff)*.125;
 }
 float sun=1.-occ*.91;
 float d=dot(n,key);
 vec3 sky=mix(vec3(.087,.079,.081),vec3(.59,.61,.68),.5+.5*n.y);
 float rim=pow(max(0.,1.-abs(dot(n,V))),3.);
 vec3 lit=albedo*(sky*(1.-.43*occ)+vec3(1.03,1.014,.94)*max(0.,.17+.83*d)*sun);
 float back=max(0.,dot(n,normalize(vec3(.68,.55,-.62))));
 lit+=albedo*back*vec3(.52,.49,.4);
 #if HAIR == 1
 float dp=dot(tangentW,normalize(key+V));
 float spec=pow(max(0.,1.-dp*dp),17.);
 lit+=(1.-.76*earMask)*(.018+albedo*.177)*spec*sun*(.29+max(d,0.));
 lit*=.91-.15*sideU+.1*sin(15.*sideU)+.064*cos(26.*sideU);
 lit+=earMask*albedo*.14;lit+=(1.-.58*earMask)*vec3(.98,.65,.36)*rim*(.007+.073*back+.028*sun);
 #endif
 lit*=.58+.42*smoothstep(0.,7.,P.y);
 gl_FragColor=vec4(lit/(1.+.27*lit),1.);
 #include <colorspace_fragment>
 #endif
 }`})
}
export const materials={skin:mat(),hair:mat(true),depth:mat(false,true)}
cam.layers.set(1)
export function shade(renderer,dog,coat,px){
 uniforms.px.value=px
 localLight.copy(key).applyQuaternion(dog.quaternion.clone().invert())
 cam.position.copy(localLight).multiplyScalar(145).add(V(0,38,4));cam.lookAt(0,38,4);cam.updateMatrixWorld()
 proj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 cam.position.applyQuaternion(dog.quaternion).add(dog.position);cam.quaternion.premultiply(dog.quaternion);cam.updateMatrixWorld()

 for(let m of coat.body){m.layers.enable(1);m.material=materials.depth}
 renderer.setRenderTarget(shadow);renderer.clear()
 renderer.render(dog,cam)
 renderer.setRenderTarget(null)

 for(let m of coat.body)m.material=materials.skin
}
function material(rgb,roughness=.48){return new T.MeshStandardMaterial({color:rgb,roughness})}
function oval(parent,m,x,y,z,a,b,c){
 let mesh=new T.Mesh(new T.SphereGeometry(1,20,16),m)
 mesh.scale.set(a,b,c);mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
function line(parent,points,rad,mat){
 const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,rad,8,false),mat);parent.add(mesh);return mesh
}
export function features(dog){
 const head=new T.Group(),jaw=new T.Group(),eyes=[]
 for(let a of [head,jaw]){a.matrixAutoUpdate=false;dog.add(a)}
 let black=material(0x180f11,.42),lip=material(0x251717,.58),wet=material(0x241a1a,.51),tongueMat=material(0xaf5862,.43),inside=material(0x401b22)
 let nose=new T.SphereGeometry(1,68,48),points=nose.attributes.position
 for(let i=0;i<points.count;i++){
 let x=points.getX(i),y=points.getY(i),z=points.getZ(i)
 let X=x*(1.89+.26*y),Y=y*1.27,Z=z*1.13
 let d=((abs(X)-1.03)**2/.26+(Y+.33-.18*abs(X))**2/.071)
 if(z>0)Z-=.51*exp(-d)+.115*exp(-X*X*50)*Math.max(0,-Y)
 let bump=(.5*sin(x*73+y*51)*sin(y*97-z*74)+.5*Math.random())*.058
 points.setXYZ(i,X+x*bump,Y+y*bump,Z+z*bump)
 }
 nose.computeVertexNormals()
 for(let i=0;i<points.count;i++){let normals=nose.attributes.normal;if(V().fromBufferAttribute(normals,i).lengthSq()<.01)normals.setXYZ(i,0,Math.sign(points.getY(i)),0)}
 let noseObj=new T.Mesh(nose,wet);noseObj.position.set(0,-4.05,19.18);head.add(noseObj)
 let glint=new T.MeshBasicMaterial({color:0xfffdf6}),reflect=new T.MeshBasicMaterial({color:0x9cabb7})
 for(let s of [-1,1]){
 let hole=oval(head,new T.MeshBasicMaterial({color:0x100a09}),s*1.02,-4.2,19.92,.384,.193,.09);hole.rotation.y=.41*s;hole.rotation.z=.19*s
 let eye=new T.Group();eye.position.set(s*3.57,1.64,6.37);eye.scale.set(.96,.91,1);eye.rotation.y=s*.34;eye.rotation.x=-.08;head.add(eye);eyes.push(eye)
 oval(eye,black,0,0,-.095,1.35,1.173,.98)
 oval(eye,material(0x462619,.34),0,0,.166,1.095,1.034,.89)
 oval(eye,material(0x19100c,.31),-s*.066,.045,.425,.80,.83,.695)
 for(let top of [-1,1]){
 let pts=[]
 for(let k=0;k<=14;k++){let f=k/14,x=f*2-1;pts.push(V(x*1.33,top*(1-x*x)**.71*(top===1?.981:.914)+.095*s*x,.32+.32*(1-x*x)))}
 line(eye,pts,top>0?.138:.089,lip)
 }
 oval(eye,glint,-.31,.46,.988,.117,.101,.075)
 oval(eye,reflect,-.124,.515,1.007,.044,.071,.035)
 oval(eye,reflect,.508,-.335,.91,.084,.038,.033)

 }
 oval(head,lip,0,-5.54,12.12,3.07,.57,5.87)
 oval(jaw,lip,0,-5.87,11.43,2.9,.53,6.31)
 oval(jaw,inside,0,-4.91,8,2.96,1.16,3.8)
 let tongue=oval(jaw,tongueMat,0,-5.12,12.9,1.93,.598,4.86)
 let tip=oval(jaw,tongueMat,0,-5.58,16.85,1.74,.61,2.26);tip.rotation.x=.21
 let crease=line(jaw,[V(0,-4.61,14.0),V(0,-4.97,16.1),V(0,-5.26,18.05)],.035,material(0x944452))
 return (blink,open,t,hide=false)=>{
 head.matrix.copy(bones[2]).multiply(M().makeTranslation(...headP.toArray()))
 jaw.matrix.copy(bones[3]).multiply(M().makeTranslation(...headP.toArray()))
 head.matrixWorldNeedsUpdate=jaw.matrixWorldNeedsUpdate=true
 eyes.forEach(e=>e.scale.y=.91*(1-blink*.94))
 tip.visible=crease.visible=tongue.visible=open>.115&&!hide
 tip.scale.z=1.25+Math.min(1,open*4)*1.15; if(open>.28){tip.scale.z=1.18;crease.visible=false}
 tip.position.y=-5.53+.068*sin(t*13)
 }
}
