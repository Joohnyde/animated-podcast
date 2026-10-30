import {ids,overridesSchema,type Timeline,type Overrides,type Shot} from './model';
export function at<T extends {start:number;end:number}>(a:T[],t:number):T|undefined{let lo=0,hi=a.length-1;while(lo<=hi){const m=(lo+hi)>>1;if(a[m].start<=t)lo=m+1;else hi=m-1;}const x=a[hi];return x&&t<x.end?x:undefined;}
export function energyAt(a:{t:number;v:number}[],t:number){let lo=0,hi=a.length-1;while(lo<=hi){const m=(lo+hi)>>1;if(a[m].t<=t)lo=m+1;else hi=m-1;}if(hi<0)return 0;const x=a[hi],y=a[hi+1];return y?x.v+(y.v-x.v)*Math.max(0,Math.min(1,(t-x.t)/(y.t-x.t))):x.v;}
export function replaceInterval<T extends {start:number;end:number}>(a:T[],x:{start:number;end:number},replacement:T[]){return [...a.flatMap(e=>e.end<=x.start||e.start>=x.end?[e]:[...(e.start<x.start?[{...e,end:x.start}]:[]),...(e.end>x.end?[{...e,start:x.end}]:[])]),...replacement].sort((a,b)=>a.start-b.start);}
export function applyOverrides(t:Timeline,raw:unknown):Timeline{
 const o=overridesSchema.parse(raw);const out=structuredClone(t);
 for(const x of [...o.events,...o.shots,...o.speech])if(x.end>t.durationSec)throw Error('Override exceeds session duration');
 for(const p of ids)out.speakers[p].events=out.speakers[p].events.filter(e=>!o.removeEventIds.includes(e.id));
 for(const {speaker,...e} of o.events)out.speakers[speaker].events.push({...e,source:'manual'});
 for(const x of o.speech)out.speakers[x.speaker].speech=replaceInterval(out.speakers[x.speaker].speech,x,x.active?[{start:x.start,end:x.end,confidence:1,source:'manual'}]:[]);
 for(const p of ids)out.speakers[p].events.sort((a,b)=>a.start-b.start);
 return out;
}
export function overrideShots(shots:Shot[],o:Overrides){for(const s of o.shots)shots=replaceInterval(shots,s,[s]);return shots;}
export function sliceTimeline(t:Timeline,start:number,end:number):Timeline{
 const o=structuredClone(t);for(const p of ids){for(const k of ['speech','mouthCues','events'] as const)(o.speakers[p][k] as any)=t.speakers[p][k].filter(x=>x.end>start&&x.start<end);
 const a=t.speakers[p].energy;let lo=a.findIndex(x=>x.t>=start);if(lo<0)lo=a.length;o.speakers[p].energy=a.slice(Math.max(0,lo-1)).filter((x,i,arr)=>x.t<=end||(i>0&&arr[i-1].t<end));}
 // Keep the small complete shot track for exact in-flight camera transitions at window boundaries.
 o.shots=t.shots;return o;
}
