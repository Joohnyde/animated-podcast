import React from 'react';import {AbsoluteFill,Audio,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';import {Scene} from './Scenes';import {at} from './timeline';import {ids,type Props} from './model';import {activityMask} from './director';
export const Podcast:React.FC<Props>=(props)=>{const f=useCurrentFrame(),{fps,width}=useVideoConfig();const time=props.startSec+f/fps;const scene=props.forcedScene!=='AUTO'?props.forcedScene:at(props.timeline.shots,time)?.scene??'WIDE';return <AbsoluteFill style={{background:'#202026',overflow:'hidden'}}>
 <div style={{position:'absolute',width:1920,height:1080,transformOrigin:'0 0',transform:`scale(${width/1920})`}}><Scene props={props} time={time} scene={scene}/></div>
 {props.mixPath&&<Audio src={staticFile(props.mixPath)} startFrom={Math.round(props.startSec*fps)}/>}
 {props.debug&&<div style={{position:'absolute',left:16,top:16,color:'white',background:'#000c',fontFamily:'monospace',fontSize:22,padding:8}}>{time.toFixed(3)}s · {scene} · active: {ids.filter((_,i)=>activityMask(props.timeline,time)&(1<<i)).join('+')||'silence'} · {props.forcedScene==='AUTO'?'AUTO':'FORCED CAMERA'}</div>}
 </AbsoluteFill>;};
