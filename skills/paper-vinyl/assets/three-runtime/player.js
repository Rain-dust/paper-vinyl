import {T,PI,group,mesh,material,cyl,box} from './geometry.js';
import {pickup} from './pickup.js';
import {buildWorld} from './world.js';

const score=await fetch('./score.json').then(r=>r.json());
const canvas=document.querySelector('canvas'), audio=document.querySelector('audio');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,16/9,.1,80);
camera.position.set(2.65,5.0,11.70);camera.lookAt(0,.91,0);camera.updateMatrixWorld();
scene.background=new T.Color(0x263139);scene.fog=new T.FogExp2(0x263139,.045);
scene.add(new T.HemisphereLight(0xf3ecda,0x4b3e3a,1.8));
const key=new T.DirectionalLight(0xffdfaa,3.2);key.position.set(-3,6,3);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,far:18});key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.008;scene.add(key);
const rim=new T.DirectionalLight(0xb6d9e1,2.3);rim.position.set(3,3,-3);scene.add(rim);
const fixed=group('Fixed player',scene),rotor=group('Playing disc',scene);
const lacquer=material('Petrol lacquer',0x20434b,.31,.22),bronze=material('Machined bronze',0xc39362,.31,.45),edge=material('Iron',0x333b3d,.44,.27),vinyl=material('Graphite vinyl',0x282a2e,.27,.27);
const casing=new T.Shape();casing.moveTo(-2.58,-2.36);casing.quadraticCurveTo(-2.89,-2.36,-2.89,-2.01);casing.lineTo(-2.89,1.64);casing.bezierCurveTo(-2.77,2.60,2.82,2.62,2.97,1.67);casing.lineTo(2.97,-2.04);casing.quadraticCurveTo(2.97,-2.36,2.61,-2.36);casing.closePath();
const body=mesh(fixed,new T.ExtrudeGeometry(casing,{depth:.24,bevelEnabled:true,bevelSegments:3,bevelSize:.067,bevelThickness:.054}),lacquer,[0,.093,0]);body.rotation.x=-PI/2;
for(const x of [-2.23,2.23])for(const z of [-1.65,1.65])cyl(fixed,edge,[x,.015,z],.19,.17,.14,40);
cyl(rotor,edge,[0,.398,0],2.61,2.60,.14,160);cyl(rotor,vinyl,[0,.454,0],2.58,2.58,.040,160);
// Shade the circular cuts on the top surface itself. Fade fine rings as their
// screen-space period falls below two pixels at grazing angles.
vinyl.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 grooveLocal;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n grooveLocal = position;');
 shader.fragmentShader='varying vec3 grooveLocal;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  float r = length(grooveLocal.xz);
  float cycles = (r - .49) / .030;
  float footprint = max(fwidth(cycles), .0001);
  float mask = smoothstep(.48, .50, r) * (1.0 - smoothstep(2.49, 2.52, r))
             * smoothstep(.018, .020, grooveLocal.y);
  diffuseColor.rgb *= 1.0 + .19 * cos(6.2831853 * cycles)
                     * (1.0 - smoothstep(.24, .58, footprint)) * mask;
 `);
};
cyl(rotor,bronze,[0,.477,0],.43,.43,.009,80);cyl(rotor,edge,[0,.499,0],.026,.026,.046,24);
const marker=box(rotor,bronze,[2.34,.476,0],[.115,.003,.015]);marker.name='Groove index';
const ground=mesh(fixed,new T.PlaneGeometry(100,100),material('Studio floor',0x384345,.84),[0,-.057,0]);ground.rotation.x=-PI/2;
const arm=pickup(fixed);
const cueSeconds=Math.min(.56,score.duration*.14);
// Budget a full angular sweep after contact, including the width of the last reveal.
// Integrate a smooth velocity transition so the second turn never stops or snaps.
const suggestedOpening=Math.min(6,Math.max(2.8,score.duration*.24));
const requestedOpening=Number(score.openingSeconds);
const opening=Math.min((score.duration-cueSeconds)*.90,
 Number.isFinite(requestedOpening) && requestedOpening>0 ? requestedOpening : suggestedOpening);
const braking=opening*.30,cruise=.22;
const fast=(2*PI+1.26-cruise*braking/2)/(opening-braking/2);
function angleAt(t){
 const elapsed=t-cueSeconds,startBrake=opening-braking;
 if(elapsed<=startBrake)return .06-fast*elapsed;
 const u=Math.min(1,(elapsed-startBrake)/braking);
 const travel=fast*(startBrake+u*braking)+(cruise-fast)*braking*(u**3-.5*u**4);
 return .06-travel-cruise*Math.max(0,elapsed-opening);
}
const tip=arm.userData.contact.getWorldPosition(new T.Vector3());
const needleBearing=Math.atan2(tip.z,tip.x);
function revealAt(x,z,time,width=.75,delay=0){
 const localBearing=Math.atan2(z,x),landAngle=angleAt(cueSeconds);
 const firstPass=T.MathUtils.euclideanModulo(needleBearing-(localBearing-landAngle),2*PI);
 const start=firstPass+delay;
 return T.MathUtils.smootherstep(landAngle-angleAt(time),start,start+width);
}
const animate=await buildWorld({THREE:T,scene,camera,fixed,rotor,renderer,score,deckY:.474,revealAt});
const smooth=x=>T.MathUtils.smootherstep(x,0,1);
function draw(t,rest=false,yawOffset=0){
 t=T.MathUtils.clamp(t,0,score.duration);let angle=angleAt(t)+yawOffset;
 rotor.rotation.y=angle;arm.rotation.x=-.072*(1-smooth(t/cueSeconds));animate(t,{angle,angleAt,rest});renderer.render(scene,camera);
}
window.setSize=(w,h)=>{renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
window.drawFrame=(clock,png=false,rest=false)=>{draw(clock/30,rest);return png?canvas.toDataURL('image/png').split(',')[1]:null;};
// Hold song time and reveal phase fixed to inspect parallax, shadows and highlights.
window.drawAngleStudy=(clock,yawDegrees,rest=false)=>{
 draw(clock/30,rest,T.MathUtils.degToRad(yawDegrees));
 return canvas.toDataURL('image/png').split(',')[1];
};
window.filmDuration=score.duration;
const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');window.backend=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
function fit(){let w=Math.min(1920,Math.max(320,Math.min(innerWidth,innerHeight*16/9)*devicePixelRatio));window.setSize(Math.round(w),Math.round(w*9/16));draw(audio.currentTime);}
let raf=0;function tick(){draw(audio.currentTime);if(!audio.paused)raf=requestAnimationFrame(tick);}
audio.addEventListener('play',()=>{cancelAnimationFrame(raf);audio.classList.add('playing');tick();});
audio.addEventListener('pause',()=>{cancelAnimationFrame(raf);audio.classList.remove('playing');draw(audio.currentTime);});
audio.addEventListener('seeked',()=>draw(audio.currentTime));window.addEventListener('resize',fit);
fit();window.ready=true;
