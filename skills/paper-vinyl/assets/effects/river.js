import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z), PI=Math.PI;
import {depthPass} from './optics.js';
export function river(disc,scene,cam,{sea=.486}={}){
 const level=sea-.002,rt=new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,samples:0,minFilter:T.LinearFilter,magFilter:T.LinearFilter});rt.texture.colorSpace=T.LinearSRGBColorSpace;
 const mirror=cam.clone(),matrix=new T.Matrix4(),eye=V(0,0,0),aim=V(0,0,0),up=V(0,0,0),u={reflection:{value:rt.texture},mirrorMatrix:{value:matrix},clock:{value:0},spread:{value:0},hearth:{value:V(0,0,0)},heat:{value:1},rain:{value:0},taps:{value:Array.from({length:4},()=>new T.Vector4(0,0,-2,0))}};
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:`
 uniform mat4 mirrorMatrix;varying vec3 world;varying vec2 disk;varying vec4 refl;
 void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;disk=position.xy;refl=mirrorMatrix*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`uniform sampler2D reflection;uniform float clock,heat,rain,spread;uniform vec4 taps[4];uniform vec3 hearth;varying vec3 world;varying vec2 disk;varying vec4 refl;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.73,285.91)))*43758.5453);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);}
 void main(){
 if(mod(.39-atan(-disk.y,disk.x)+6.283185,6.283185)>spread)discard;
 float radius=length(disk),shore=1.-smoothstep(2.345,2.438,radius);if(shore<.012)discard;
 vec2 s=world.xz;float t=clock;float n=noise(s*vec2(2.7,4.2)+vec2(-.17,.11)*t),q=noise(s*vec2(6.,11.)+vec2(.09,-.22)*t);
 float a=34.*s.y+6.*s.x+4.8*n-1.54*t,b=68.*s.y-13.*s.x+5.2*q+2.*n+2.02*t,c=122.*s.y+26.*s.x+5.*q+2.2*n-3.1*t;
 vec2 slope=vec2(.037*cos(a)-.028*cos(b)+.012*cos(c),.068*cos(a)+.050*cos(b)+.030*cos(c));
 float ring=0.;for(int i=0;i<4;i++){vec4 e=taps[i];if(e.z<0.)continue;vec2 d=disk-e.xy;float gap=length(d)-(.023+e.z*.35),env=(1.-smoothstep(.26,1.82,e.z))*e.w;
 float rim=(exp(-pow(gap/.016,2.))+.46*exp(-pow((gap+.054)/.013,2.)))*env;ring+=rim;slope+=rim*vec2(.048,.079)*normalize(d+vec2(.00001));}
 vec2 proj=refl.xy/refl.w*.5+.5;vec2 off=vec2(-slope.x*.106,slope.y*.143);vec3 mirrored=vec3(0.);
 for(int i=-2;i<=2;i++){float k=float(i);vec2 sampleAt=proj+off+vec2(k*.0016,k*.0029*(.7+q));mirrored+=texture2D(reflection,clamp(sampleAt,.001,.999)).rgb*(3.-abs(k))/9.;}
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y)),Vd=normalize(cameraPosition-world),L=normalize(hearth+vec3(0.,.25,0.)-world),H=normalize(Vd+L);
 float fres=.19+.68*pow(1.-max(0.,dot(N,Vd)),3.);float crest=.5+.5*cos(b+.48*sin(c));float threads=smoothstep(.79,1.,crest)*(.27+.73*q);
 vec3 sky=vec3(.008,.014,.022)*(1.+.65*n)+(.006+.041*threads)*vec3(.56,.68,.78);
 vec3 color=sky+mirrored*(.28+.44*fres)+ring*vec3(.17,.23,.27);
 color+=max(mirrored.r-1.55*mirrored.b,0.)*smoothstep(.03,.42,mirrored.g)*vec3(.52,.135,.012);
 float spec=pow(max(0.,dot(N,H)),106.)*1.48+pow(max(0.,dot(N,H)),36.)*.069;
 float caustic=.28+.82*smoothstep(-.24,.70,.47*sin(b+3.*n)+.44*sin(c+3.*q)+.29*sin(1.64*c+n));color+=heat*spec*caustic*(.35+.65*q)*vec3(2.96,.99,.115)/(1.+.8*dot(world-hearth,world-hearth));
 gl_FragColor=vec4(color,shore);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const o=new T.Mesh(new T.CircleGeometry(2.45,224),mat);o.rotation.x=-PI/2;o.position.y=level;o.renderOrder=1;disc.add(o);o.name='Water / optically reflected scene';o.userData.reflectFire=true;
 o.onBeforeRender=r=>{
  eye.copy(cam.position);aim.copy(cam.getWorldDirection(V(0,0,0))).add(eye);eye.y=2*level-eye.y;aim.y=2*level-aim.y;
  up.set(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1;mirror.position.copy(eye);mirror.up.copy(up);mirror.lookAt(aim);mirror.updateMatrixWorld();matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
  const prev=r.getRenderTarget(),auto=r.shadowMap.autoUpdate,hidden=[];o.visible=false;mirror.layers.set(1);r.shadowMap.autoUpdate=false;
  if(!o.userData.reflectFire){scene.traverse(x=>{if(x.userData.radiates&&x.visible){hidden.push(x);x.visible=false;}});}
  depthPass(r,scene,mirror,3,640,360);r.setRenderTarget(rt);r.render(scene,mirror);r.setRenderTarget(prev);
  for(let x of hidden)x.visible=true;r.shadowMap.autoUpdate=auto;o.visible=true;
 };return o;
}