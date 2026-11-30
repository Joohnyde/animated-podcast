import {z} from 'zod';
export const ids=['p1','p2','p3','p4'] as const;
export type Id=typeof ids[number];
export const sceneNames=['WIDE','PAIR_12','PAIR_23','PAIR_34','SOLO_1','SOLO_2','SOLO_3','SOLO_4'] as const;
export const interval=z.object({start:z.number().finite().nonnegative(),end:z.number().finite().positive()});
const timed=<T extends z.ZodRawShape>(s:T)=>interval.extend(s).refine(v=>v.end>v.start,'end must exceed start');
export const eventSchema=timed({id:z.string(),type:z.enum(['laughing','emphasis','expression']),expression:z.enum(['neutral','happy','sad','angry','surprised','skeptical']).optional(),confidence:z.number().min(0).max(1),source:z.string()});
export const shotSchema=timed({scene:z.preprocess(v=>v==='DIAGONAL_4'?'WIDE':v,z.enum(sceneNames))});
export const speakerSchema=z.object({audioPath:z.string(),speech:z.array(timed({confidence:z.number().optional(),source:z.string().optional()})),mouthCues:z.array(timed({value:z.enum(['A','B','C','D','E','F','G','H','X'])})),events:z.array(eventSchema),energy:z.array(z.object({t:z.number().nonnegative(),v:z.number().nonnegative()}))});
export const timelineSchema=z.object({schemaVersion:z.literal(1),sessionId:z.string(),durationSec:z.number().positive(),speakers:z.object({p1:speakerSchema,p2:speakerSchema,p3:speakerSchema,p4:speakerSchema}),shots:z.array(shotSchema),provenance:z.record(z.unknown()).optional()});
export type Timeline=z.infer<typeof timelineSchema>;export type Event=z.infer<typeof eventSchema>;export type Shot=z.infer<typeof shotSchema>;
export const overridesSchema=z.object({schemaVersion:z.literal(1),removeEventIds:z.array(z.string()).default([]),events:z.array(eventSchema.and(z.object({speaker:z.enum(ids)}))).default([]),shots:z.array(shotSchema).default([]),speech:z.array(timed({speaker:z.enum(ids),active:z.boolean()})).default([])}).strict();
export type Overrides=z.infer<typeof overridesSchema>;
export type Placement={x:number;y:number;scale:number;flipX:boolean;zIndex:number};
export type Layer={path:string;x:number;y:number;width:number;height:number;flipX?:boolean;fit?:'cover'|'contain'|'fill'};
export type Anchor={x:number;y:number;width:number;height:number;sprites:Record<string,string>};
export type Speaker={name:string;audio:string;offsetMs:number;gainDb:number;canvas:{width:number;height:number};base:string;head:string|null;body:string|null;faceMask:string|null;headPivot:{x:number;y:number};face:Record<'mouth'|'eyes'|'eyebrows',Anchor>};
export type CameraPreset={centerX:number;centerY:number;zoom:number;panX:number;panY:number};
export type SetLayout={background:Layer;chairs:Layer;avatars:Record<Id,Placement>;table:Layer};
export type Project={schemaVersion:3;defaultSession:string;fps:number;width:number;height:number;speakers:Record<Id,Speaker>;set:SetLayout;cameras:Record<typeof sceneNames[number],CameraPreset>;camera:{maxZoom:number;clampToSet:boolean;transitionSec:number};analysis:any;audio:any;render:any;rhubarb:string;ffmpeg:string;ffprobe:string};
export type Animation={motionEnabled?:boolean;talkBobPixels:number;laughBobPixels:number;emphasisPixels:number;maxTiltDegrees:number;activeScale:number;idlePixels:number;blinkPeriodSec:number;blinkDurationSec:number;emotionEnabled:boolean;laughterEnabled:boolean};
export type Director={inactivityHoldSec?:number;soloConfirmSec?:number;soloMinRemainingSpeechSec?:number;minShotSec:number;switchDelaySec:number;overlapDelaySec:number;stepSec:number};
export type Props={project:Project;animation:Animation;timeline:Timeline;startSec:number;durationSec:number;mixPath:string;forcedScene:string;debug:boolean};
export function validateTimeline(value:unknown){
 const t=timelineSchema.parse(value);
 for(const p of ids){for(const key of ['speech','mouthCues'] as const){let last=0;for(const x of t.speakers[p][key]){if(x.start<last-1e-6||x.end>t.durationSec+1e-6)throw Error(`${p}.${key}: overlap/order/duration`);last=x.end;}}
 const eventIds=new Set<string>();for(const e of t.speakers[p].events){if(e.end>t.durationSec+1e-6)throw Error('Event past session end');if(eventIds.has(e.id))throw Error('Duplicate event ID '+e.id);eventIds.add(e.id);}
 let lastTime=-1;for(const e of t.speakers[p].energy){if(e.t<=lastTime||e.t>t.durationSec)throw Error('Energy must be ordered and inside session');lastTime=e.t;}}
 if(t.shots.length){let last=0;for(const s of t.shots){if(Math.abs(s.start-last)>1e-5)throw Error('Shots must have contiguous coverage');last=s.end;}if(Math.abs(last-t.durationSec)>1e-5)throw Error('Shots must cover session');}
 return t;
}
