import React from 'react';import {Img,staticFile} from 'remotion';import {type Speaker,type Placement,type Animation,type Timeline,type Id} from './model';import {resolveState,sprite} from './animation';
export function Avatar({speaker:s,placement:p,timeline,id,time,animation,debug}:{speaker:Speaker;placement:Placement;timeline:Timeline;id:Id;time:number;animation:Animation;debug:boolean}){
 const state=resolveState(timeline,id,time,animation);const full={position:'absolute' as const,left:0,top:0,width:s.canvas.width,height:s.canvas.height,objectFit:'contain' as const};
 const face=<>{s.faceMask&&<Img src={staticFile(s.faceMask)} style={full}/ >}{(['eyes','eyebrows','mouth'] as const).map(k=>{const a=s.face[k],key=k==='eyes'?state.eyes:k==='eyebrows'?state.brows:state.mouth;const path=sprite(a.sprites,key,k);return path?<Img
   key={k}
   src={staticFile(path)}
   style={{position:'absolute',left:a.x,top:a.y,width:a.width,height:a.height,objectFit:'contain',outline:debug?'2px solid lime':undefined}}
  />:null;})}</>;
 const motion={...full,transformOrigin:`${s.headPivot.x}px ${s.headPivot.y}px`,transform:`translateY(${state.y}px) rotate(${state.rotation}deg)`};
 return <div style={{...full,left:p.x,top:p.y,zIndex:p.zIndex,transformOrigin:'50% 100%',transform:`scale(${p.scale*state.scale}) scaleX(${p.flipX?-1:1})`,outline:debug?'2px solid cyan':undefined}}>
 {s.head&&s.body?<><Img src={staticFile(s.body)} style={full}/><div style={motion}><Img src={staticFile(s.head)} style={full}/>{face}</div></>:<div style={motion}><Img src={staticFile(s.base)} style={full}/>{face}</div>}
 {debug&&<div style={{position:'absolute',top:0,color:'white',background:'#000',fontSize:24}}>{id} x={p.x} y={p.y} {state.mouth}</div>}
 </div>;
}
