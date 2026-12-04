import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
import {buffers} from './optics.js';
// Continuous periodic 3-D turbulence. Interpolated in all three dimensions on the GPU.
function lattice(x,y,z,k){let h=Math.imul(x+21,374761393)+Math.imul(y+71,668265263)+Math.imul(z+11,1103515245)+Math.imul(k+1,2654435761);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noiseAtlas(){
 const n=48,bytes=new Uint8Array(n**3*4),grids=[4,8,16].map((size,k)=>{let values=new Float32Array(size**3*3);for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++)for(let c=0;c<3;c++)values[3*(x+size*(y+z*size))+c]=lattice(x,y,z,c+3*k);return {size,values};});
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){let acc=[0,0,0];for(let j=0;j<3;j++){let {size,values}=grids[j],u=x*size/n,v=y*size/n,w=z*size/n,X=Math.floor(u),Y=Math.floor(v),Z=Math.floor(w);u-=X;v-=Y;w-=Z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 for(let k=0;k<8;k++){let a=k&1,b=(k>>1)&1,c=k>>2,weight=(a?u:1-u)*(b?v:1-v)*(c?w:1-w)*[.59,.29,.12][j],ix=3*(((X+a)%size)+size*((Y+b)%size+size*((Z+c)%size)));for(let i=0;i<3;i++)acc[i]+=weight*values[ix+i];}}
 let ix=4*(x+n*(y+n*z));for(let i=0;i<3;i++)bytes[ix+i]=Math.round(acc[i]*255);bytes[ix+3]=255;}
 let t=new T.Data3DTexture(bytes,n,n,n);t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t;
}
const field=noiseAtlas(),bounds=new T.BoxGeometry(1,1,1);
const vs=`varying vec3 localPoint;void main(){localPoint=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fs=`precision highp sampler3D;
uniform sampler3D plume;uniform sampler2D sceneDepth;
uniform mat4 localFromWorld,localFromClip;
uniform vec2 extent;uniform float clock,seed,power,opacity;uniform vec3 eye;
varying vec3 localPoint;
float tongue(vec2 q,float h,vec2 base,float tall,float width,float phase){
 float rise=h/tall;if(rise>=1.)return -1.;
 vec2 drift=vec2(.22*rise*rise,.048*rise)+rise*vec2(.118*sin(8.*rise-3.3*clock+phase),.090*cos(7.*rise-2.67*clock+phase));
 vec2 off=(q-base-drift)*vec2(1.,1.14);
 float radius=width*pow(max(.001,1.-rise),.64)*(.80+.20*sin(9.*rise+phase-2.6*clock));
 return radius-length(off);
}
void main(){
 vec3 ray=normalize(localPoint-eye);vec3 tiny=sign(ray+vec3(1e-7))*max(abs(ray),vec3(.00001));
 vec3 a=(-.5-eye)/tiny,b=(.5-eye)/tiny;
 vec3 lo=min(a,b),hi=max(a,b);float front=max(0.,max(lo.x,max(lo.y,lo.z))),back=min(hi.x,min(hi.y,hi.z));
 vec2 uv=gl_FragCoord.xy/extent;float surface=texture2D(sceneDepth,uv).r;
 if(surface<.99999){vec4 v=localFromClip*vec4(uv*2.-1.,surface*2.-1.,1.);back=min(back,dot(v.xyz/v.w-eye,ray)+.002);}
 if(back<=front)discard;
 float ds=(back-front)/float(STEPS),tr=1.;vec3 light=vec3(0.);
 for(int i=0;i<STEPS;i++){
 vec3 p=eye+ray*(front+(float(i)+.5)*ds);float h=p.y+.5;
 vec3 st=vec3(p.x*1.12,h*.98,p.z*1.08)+vec3(seed,.0,seed*.53)-vec3(.028*clock,.19*clock,.010*clock);
 vec3 n=texture(plume,st).rgb-.5;vec3 n2=texture(plume,st*2.18+vec3(.31,-.063*clock,.57)).rgb-.5;
 vec2 q=p.xz+(n.xz*.34+n2.xz*.19)*(.29+.98*h);
 float y=max(.0001,h+n.y*.25*h+n2.z*.085),wav=.07*sin(2.8*clock+seed);
 float d=tongue(q,y,vec2(-.118,-.075),.86+wav,.178,seed);
 d=max(d,tongue(q,y,vec2(.126,-.077),.66+.076*cos(3.1*clock),.145,2.6+seed));
 d=max(d,tongue(q,y,vec2(-.196,.124),.59+.083*cos(2.4*clock),.128,5.+seed));
 d=max(d,tongue(q,y,vec2(.043,.119),.94-.071*cos(2.6*clock),.138,.85+seed));
 d=max(d,tongue(q,y,vec2(.209,.074),.43+wav,.102,4.5+seed));

 vec3 eddy=texture(plume,st*3.7+vec3(n.x+.13,.73-.12*clock,n.z-.24)).rgb-.5;
 float fold=.028*sin(24.*h-7.3*clock+18.*n.y+10.*q.x)+.043*eddy.x;
 d+=fold*(.29+.71*smoothstep(.09,.68,h));
 // Hot reaction front wraps the fuel-rich core. Folds remain optically thin.
 float sheet=exp(-abs(d-.010)*114.);
 float inner=smoothstep(.004,.095,d);
 float filament=smoothstep(-.14,.18,n2.y+.65*eddy.y+.40*n.z);
 float breakUp=.23+.77*smoothstep(-.18,.09,n2.x+.80*eddy.z+.21-.51*h);
 float density=(sheet*(14.+26.*filament)+inner*(3.2+5.7*filament))*breakUp;
 float alpha=1.-exp(-ds*density*smoothstep(-.020,.005,d)*smoothstep(0.,.029,h));
 if(alpha<.0004)continue;
 float hot=clamp(.28+.39*inner+.30*filament+.40*(.54-h)+.34*n.y+.47*eddy.y,0.,1.);
 vec3 c=mix(vec3(1.08,.015,.0005),vec3(2.68,.214,.006),smoothstep(.06,.62,hot));
 c=mix(c,vec3(4.0,1.72,.22),smoothstep(.61,.99,hot));
 c+=vec3(1.80,.72,.052)*pow(sheet,1.8)*filament*breakUp;
 light+=tr*alpha*c*power;tr*=1.-alpha;if(tr<.012)break;}
 float alpha=1.-tr;if(alpha*opacity<.006)discard;gl_FragColor=vec4(light/max(alpha,.001),alpha*opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function flame(parent,small=false){
 let u={plume:{value:field},sceneDepth:{value:null},localFromWorld:{value:new T.Matrix4()},localFromClip:{value:new T.Matrix4()},extent:{value:new T.Vector2()},eye:{value:V(0,0,0)},clock:{value:0},seed:{value:0},power:{value:1},opacity:{value:1}};
 let m=new T.ShaderMaterial({defines:{STEPS:small?32:82},uniforms:u,vertexShader:vs,fragmentShader:fs,side:T.BackSide,depthTest:false,depthWrite:false,transparent:true});
 const o=new T.Mesh(bounds,m);o.name=small?'Airborne burning bark / density':'Fuel bed / five advected flame seats';o.userData.radiates=true;o.renderOrder=5;o.frustumCulled=false;parent.add(o);
 o.onBeforeRender=(r,s,c)=>{let dep=buffers.get(c);if(!dep)return;u.sceneDepth.value=dep.depthTexture;let target=r.getRenderTarget();if(target)u.extent.value.set(target.width,target.height);else r.getDrawingBufferSize(u.extent.value);
 let inv=u.localFromWorld.value.copy(o.matrixWorld).invert();u.eye.value.setFromMatrixPosition(c.matrixWorld).applyMatrix4(inv);u.localFromClip.value.copy(inv).multiply(c.matrixWorld).multiply(c.projectionMatrixInverse);};return o;
}