import {ids,type Timeline,type Director,type Shot,type Id} from './model';
import {at} from './timeline';
export function sceneForMask(mask:number,previous:Shot['scene']='WIDE'):Shot['scene']{
 if(!mask)return previous;
 if((mask&(mask-1))===0)return `SOLO_${Math.log2(mask)+1}` as Shot['scene'];
 if(mask===3)return 'PAIR_12';if(mask===6)return 'PAIR_23';if(mask===12)return 'PAIR_34';return 'WIDE';
}
export function activityMask(t:Timeline,time:number):number{return ids.reduce((m,p,i)=>m|(at(t.speakers[p].speech,time)?1<<i:0),0);}
export function sceneMask(scene:Shot['scene']):number{
 if(scene==='WIDE')return 15;if(scene.startsWith('SOLO_'))return 1<<(Number(scene.slice(5))-1);
 return scene==='PAIR_12'?3:scene==='PAIR_23'?6:12;
}
type Span={start:number;end:number};
const cache=new WeakMap<Timeline,Map<number,Record<Id,Span[]>>>();
export function recentSpeech(t:Timeline,holdSec:number):Record<Id,Span[]>{
 let entries=cache.get(t);if(!entries){entries=new Map();cache.set(t,entries);}const cached=entries.get(holdSec);if(cached)return cached;
 const result={} as Record<Id,Span[]>;
 for(const id of ids){const out:Span[]=[];for(const s of t.speakers[id].speech){const end=Math.min(t.durationSec,s.end+holdSec),last=out.at(-1);if(last&&s.start<=last.end)last.end=Math.max(last.end,end);else out.push({start:s.start,end});}result[id]=out;}
 entries.set(holdSec,result);return result;
}
export function recentActivityMask(t:Timeline,time:number,holdSec:number):number{
 const spans=recentSpeech(t,holdSec);return ids.reduce((m,id,i)=>m|(at(spans[id],time)?1<<i:0),0);
}
// Prefix integrals count genuine VAD speech, excluding grace-period silence.
function integral(spans:Span[]){const sums=[0];for(const s of spans)sums.push(sums.at(-1)!+s.end-s.start);
 return (time:number)=>{let lo=0,hi=spans.length;while(lo<hi){const mid=(lo+hi)>>1;if(spans[mid].start<time)lo=mid+1;else hi=mid;}const i=lo-1;return i<0?0:sums[i]+Math.max(0,Math.min(time,spans[i].end)-spans[i].start);};}
function nextStart(spans:Span[],time:number):number{let lo=0,hi=spans.length;while(lo<hi){const mid=(lo+hi)>>1;if(spans[mid].start<=time)lo=mid+1;else hi=mid;}return spans[lo]?.start??Infinity;}
/** Calm offline director: retain recent participants, confirm changes, preview
 * upcoming speech before committing to a solo, and freeze during silence. */
export function schedule(t:Timeline,c:Director):Shot[]{
 const hold=c.inactivityHoldSec??2,soloDelay=c.soloConfirmSec??1.2,remaining=c.soloMinRemainingSpeechSec??2;
 for(const value of [c.minShotSec,c.switchDelaySec,c.overlapDelaySec,hold,soloDelay,remaining])if(!Number.isFinite(value)||value<0)throw Error('Invalid director timing');
 const recent=recentSpeech(t,hold),count=Object.fromEntries(ids.map(id=>[id,integral(t.speakers[id].speech)])) as Record<Id,ReturnType<typeof integral>>;
 const boundaries=[...new Set([0,t.durationSec,...ids.flatMap(id=>[...t.speakers[id].speech,...recent[id]].flatMap(s=>[s.start,s.end]))])].filter(x=>x>=0&&x<=t.durationSec).sort((a,b)=>a-b);
 let current:Shot['scene']='WIDE',since=0,candidate:Shot['scene']='WIDE',candidateSince=0;
 const shots:Shot[]=[];
 const cut=(time:number,scene:Shot['scene'])=>{if(scene===current)return;if(time>since)shots.push({start:since,end:time,scene:current});current=scene;since=time;};
 for(let i=0;i<boundaries.length-1;i++){
  const time=boundaries[i],end=boundaries[i+1],raw=activityMask(t,time),mask=recentActivityMask(t,time,hold);
  const wanted=sceneForMask(mask,current);
  if(wanted!==candidate){candidate=wanted;candidateSince=time;}
  // No camera decisions during silence, even if a grace timer expires now.
  if(!raw||wanted===(current as Shot['scene']))continue;
  const solo=wanted.startsWith('SOLO_');
  const delay=solo?soloDelay:wanted==='WIDE'?c.overlapDelaySec:c.switchDelaySec;
  const broadens=(mask&~sceneMask(current))!==0;
  const ready=Math.max(time,candidateSince+delay,broadens?time:since+c.minShotSec);
  if(ready>=end)continue;
  if(solo){
   const id=ids[Number(wanted.slice(5))-1];
   const episode=at(recent[id],ready);if(!episode)continue;
   // Stop at the next interruption: long speech later in the episode is not
   // evidence that this immediate solo would last. Do not count silence tails.
   const until=Math.min(episode.end,...ids.filter(p=>p!==id).map(p=>nextStart(t.speakers[p].speech,ready)));
   if(count[id](until)-count[id](ready)+1e-8<remaining)continue;
  }
  cut(ready,wanted);
 }
 if(t.durationSec>since)shots.push({start:since,end:t.durationSec,scene:current});return shots;
}
