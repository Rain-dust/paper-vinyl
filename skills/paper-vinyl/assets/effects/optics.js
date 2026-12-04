import * as T from 'three';
export const buffers=new WeakMap();
const flat=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
export function depthPass(renderer,scene,cam,layer,w,h){
 let target=buffers.get(cam);
 if(!target){target=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true});target.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);buffers.set(cam,target);}
 if(target.width!==w||target.height!==h)target.setSize(w,h);
 const previous=renderer.getRenderTarget(),mask=cam.layers.mask,bg=scene.background,mat=scene.overrideMaterial,auto=renderer.shadowMap.autoUpdate;
 cam.layers.set(layer);renderer.shadowMap.autoUpdate=false;scene.background=null;scene.overrideMaterial=flat;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);
 cam.layers.mask=mask;scene.overrideMaterial=mat;scene.background=bg;renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=auto;return target;
}
