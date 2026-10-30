import React from 'react';
import {Img,staticFile} from 'remotion';
import {Avatar} from './Avatar';
import {ids,type Props,type Layer} from './model';
import {cameraAt} from './camera';
const canvas={position:'absolute' as const,width:1920,height:1080,left:0,top:0};
function Plate({layer,z}:{layer:Layer;z:number}){
 return <Img
  src={staticFile(layer.path)}
  style={{position:'absolute',left:layer.x,top:layer.y,width:layer.width,height:layer.height,objectFit:layer.fit??'contain',transform:layer.flipX?'scaleX(-1)':undefined,zIndex:z}}
 />;
}
/** One permanent set. The only shot-dependent transform belongs to its parent. */
export function Scene({props,time}:{props:Props;time:number;scene?:string}){
 const set=props.project.set,camera=cameraAt(props.project,props.timeline.shots,time,props.forcedScene);
 return <div style={{...canvas,transformOrigin:'0 0',transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`}}>
  <Plate layer={set.background} z={0}/>
  <Plate layer={set.chairs} z={2}/>
  {ids.map(id=><Avatar key={id} id={id} speaker={props.project.speakers[id]} placement={set.avatars[id]} timeline={props.timeline} time={time} animation={props.animation} debug={props.debug}/>)}
  <Plate layer={set.table} z={3}/>
 </div>;
}
