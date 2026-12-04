// Offline encoder uses the same deterministic frame function as the playable edit.
export async function createEncoder(width,height,fps,bitrate){
 const canvas=document.querySelector('canvas');let stream=[],error=null;
 const cfg={codec:'avc1.64002a',width,height,bitrate,framerate:fps,avc:{format:'annexb'},latencyMode:'realtime',hardwareAcceleration:'prefer-hardware'};
 if(!(await VideoEncoder.isConfigSupported(cfg)).supported){cfg.hardwareAcceleration='no-preference';}
 const encoder=new VideoEncoder({output(chunk){let data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);stream.push(data);},error(e){error=e.message;}});
 encoder.configure(cfg);
 async function batch(start,end,offset){
  for(let f=start;f<end;f++){if(error)throw Error(error);window.drawFrame((f/fps+offset)*30);let ts=Math.round(f*1e6/fps),nxt=Math.round((f+1)*1e6/fps);
   let frame=new VideoFrame(canvas,{timestamp:ts,duration:nxt-ts});encoder.encode(frame,{keyFrame:f%(fps*2)===0});frame.close();
   if(encoder.encodeQueueSize>6)await new Promise(resolve=>encoder.addEventListener('dequeue',resolve,{once:true}));}
  await encoder.flush();if(error)throw Error(error);
  let size=stream.reduce((sum,a)=>sum+a.byteLength,0),buf=new Uint8Array(size),i=0;for(let a of stream){buf.set(a,i);i+=a.length;}stream=[];
  let parts=[];for(let i=0;i<size;i+=16384)parts.push(String.fromCharCode(...buf.subarray(i,i+16384)));return btoa(parts.join(''));
 }
 return {batch,close(){encoder.close();}};
}
