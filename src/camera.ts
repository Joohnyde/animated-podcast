import {type CameraPreset,type Project,type Shot} from './model';
import {at} from './timeline';
export type CameraTransform={scale:number;x:number;y:number};
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
export function cameraTransform(p:CameraPreset,settings:Project['camera']):CameraTransform{
 const scale=clamp(p.zoom,1,settings.maxZoom);
 let x=960-p.centerX*scale+p.panX,y=540-p.centerY*scale+p.panY;
 // Clamp the world edges, not individual faces. Uniform scale is never changed per axis.
 if(settings.clampToSet){x=clamp(x,1920*(1-scale),0);y=clamp(y,1080*(1-scale),0);}
 return {scale,x,y};
}
export function projectPoint(p:{x:number;y:number},c:CameraTransform){return {x:p.x*c.scale+c.x,y:p.y*c.scale+c.y};}
function blend(a:CameraTransform,b:CameraTransform,u:number):CameraTransform{
 u=clamp(u,0,1);u=u*u*(3-2*u);
 return {scale:a.scale+(b.scale-a.scale)*u,x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};
}
type Move={start:number;end:number;from:CameraTransform;to:CameraTransform};
// Weak caches are pure derived data; frame/render order does not affect the result.
const cache=new WeakMap<Project,WeakMap<Shot[],Move[]>>();
function moves(project:Project,shots:Shot[]):Move[]{
 let byShots=cache.get(project);if(!byShots){byShots=new WeakMap();cache.set(project,byShots);}
 const existing=byShots.get(shots);if(existing)return existing;
 const out:Move[]=[];
 for(const shot of shots){
  const to=cameraTransform(project.cameras[shot.scene],project.camera),prev=out.at(-1);
  const from=prev?blend(prev.from,prev.to,project.camera.transitionSec===0?1:(shot.start-prev.start)/project.camera.transitionSec):to;
  out.push({start:shot.start,end:shot.end,from,to});
 }
 byShots.set(shots,out);return out;
}
export function cameraAt(project:Project,shots:Shot[],time:number,forced='AUTO'):CameraTransform{
 if(forced!=='AUTO')return cameraTransform(project.cameras[forced as Shot['scene']],project.camera);
 const move=at(moves(project,shots),time);
 if(!move)return cameraTransform(project.cameras.WIDE,project.camera);
 return blend(move.from,move.to,project.camera.transitionSec===0?1:(time-move.start)/project.camera.transitionSec);
}
