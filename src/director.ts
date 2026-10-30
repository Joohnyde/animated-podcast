import {ids,type Timeline,type Director,type Shot} from './model';
import {at} from './timeline';
export function sceneForMask(mask:number,previous:Shot['scene']='WIDE'):Shot['scene']{
 if(!mask)return previous;
 if((mask&(mask-1))===0)return `SOLO_${Math.log2(mask)+1}` as Shot['scene'];
 if(mask===3)return 'PAIR_12';
 if(mask===6)return 'PAIR_23';
 if(mask===12)return 'PAIR_34';
 return 'WIDE';
}
export function schedule(t:Timeline,c:Director):Shot[]{
 if(c.stepSec<=0||c.minShotSec<0)throw Error('Invalid director timing');
 let current:Shot['scene']='WIDE',since=0,candidate=current as Shot['scene'],candidateSince=0;
 const shots:Shot[]=[];
 for(let n=0;n*c.stepSec<t.durationSec;n++){
  const time=Number((n*c.stepSec).toFixed(6));
  const mask=ids.reduce((m,p,i)=>m|(at(t.speakers[p].speech,time)?1<<i:0),0);
  const wanted=sceneForMask(mask,current);
  if(wanted!==candidate){candidate=wanted;candidateSince=time;}
  // A sustained overlap must reveal the other participants even during a solo hold.
  const overlap=mask!==0&&(mask&(mask-1))!==0;
  if(wanted!==current&&time-candidateSince+1e-6>=(overlap?c.overlapDelaySec:c.switchDelaySec)&&(time-since>=c.minShotSec||overlap)){
   if(time>since)shots.push({start:since,end:time,scene:current});
   current=wanted;since=time;
  }
 }
 shots.push({start:since,end:t.durationSec,scene:current});return shots;
}
