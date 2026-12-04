import {T,group,mesh,material,cyl,rod,ball} from './geometry.js';

// A short mechanical study. Replace the instruments with the location and action of the song.
export function buildWorld({rotor,score,deckY,revealAt}){
 const oak=material('Smoked oak',0x79503a,.56,.09);
 const brass=material('Spun brass',0xc59c61,.34,.47);
 const iron=material('Varnished iron',0x38595b,.36,.40);
 const frame=group('Suspended bell',rotor);
 frame.position.set(.84,deckY,.22);
 frame.rotation.y=2.40;
 const base=group('Bell footing',frame);
 cyl(base,iron,[0,.033,0],.69,.744,.066,80);
 const posts=group('Bell pillars',frame);
 posts.position.y=.066;
 for(const x of [-.43,.43]){
  cyl(posts,brass,[x,.031,-.18],.085,.11,.062,24);
  rod(posts,oak,[x,.06,-.18],[x,1.154,-.18],.041,.034,14);
 }
 const crown=group('Bell crossbar',frame);
 const beam=group('Sliding crossbar',crown);
 beam.position.x=-.48;
 rod(beam,brass,[0,0,-.18],[.96,0,-.18],.035,.035,16);
 const hanger=group('Bell hanger',crown);
 rod(hanger,brass,[0,0,-.18],[0,-.02,0],.028,.024,12);
 const bell=group('Bell yoke',hanger);
 bell.position.y=-.02;
 const profile=[[.041,0],[.056,-.14],[.14,-.17],[.184,-.23],[.209,-.37],[.29,-.47],[.31,-.48],[.297,-.50],[.265,-.48],[.19,-.38],[.16,-.24],[.13,-.21],[.044,-.17]];
 mesh(bell,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72),brass);
 const bracket=group('Striker mount',frame);
 bracket.position.y=.066;
 const bracketX=.69;
 rod(bracket,iron,[bracketX-.10,0,0],[bracketX,.224,0],.036,.031,14);
 rod(bracket,brass,[bracketX,.234,-.067],[bracketX,.234,.067],.039,.039,16);
 const striker=group('Striker bearing',bracket);
 striker.position.set(bracketX,.234,0);
 rod(striker,brass,[0,0,0],[0,.537,0],.023,.018,12);
 ball(striker,oak,[0,.539,0],[.079,.079,.075],20);

 // Two other sectors show when the needle reaches their own platter bearings.
 function pipes(name,x,z,yaw,heights){
  const rack=group(name,rotor);
  rack.position.set(x,deckY,z);rack.rotation.y=yaw;
  const foot=group(name+' foot',rack);
  cyl(foot,oak,[0,.037,0],.39,.42,.074,56);
  const tubes=heights.map((height,i)=>{
   const tube=group(name+' pipe '+(i+1),rack);
   tube.position.set((i-1)*.18,.074,0);
   const section=[[.064,0],[.088,0],[.088,height],[.069,height+.006],[.069,0]];
   mesh(tube,new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),32),brass);
   return tube;
  });
  return t=>{
   extend(foot,revealAt(x,z,t,.31));
   tubes.forEach((tube,i)=>extend(tube,revealAt(x,z,t,.54,.31+.11*i)));
  };
 }
 function extend(part,amount){
  part.visible=amount>0;
  part.scale.y=Math.max(.00001,amount);
 }
 const west=pipes('Alto resonators',-1.11,.61,.42,[.54,.79,.66]);
 const rear=pipes('Tenor resonators',-.22,-1.27,-.4,[.70,1.04,.87]);
 const ease=T.MathUtils.smootherstep;
 return (t,{rest})=>{
  const phase=(width,delay=0)=>revealAt(frame.position.x,frame.position.z,t,width,delay);
  extend(base,phase(.24));
  const rise=phase(.48,.24);
  extend(posts,rise);
  crown.position.y=posts.position.y+1.154*rise;
  crown.visible=rise>=1;
  const span=phase(.25,.72);
  beam.visible=span>0;beam.scale.x=Math.max(.00001,span);
  hanger.visible=span>.5;
  extend(bell,phase(.36,.845));
  extend(bracket,phase(.34,.24));
  extend(striker,phase(.32,.58));
  west(t);rear(t);
  let stroke=0,sway=0;
  if(!rest)for(const {t:on,force} of score.events){
   const age=t-on;
   if(age<-.19)break;
   if(age>.75)continue;
   const kick=age<0?ease(age,-.19,0):1-ease(age,0,.25);
   stroke=Math.max(stroke,kick);
   if(age>0)sway+=force*.075*Math.exp(-5*age)*Math.sin(19*age)*(1-ease(age,.60,.75));
  }
  striker.rotation.z=-.34+stroke*.942;
  bell.rotation.z=sway;
 };
}
