import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawnSync} from 'node:child_process';
import {ids,sceneNames,validateTimeline,overridesSchema,type Project,type Props,type Timeline} from '../src/model';
import {projectSchema,animationSchema,directorSchema} from '../src/config-schema';
import {applyOverrides,overrideShots,sliceTimeline} from '../src/timeline';import {schedule,activityMask,sceneMask,recentActivityMask,recentSpeech} from '../src/director';
import {at} from '../src/timeline';
const [command,...args]=process.argv.slice(2);const flag=(s:string)=>args.includes('--'+s);const opt=(s:string,fallback?:string)=>{const i=args.indexOf('--'+s);return i<0?fallback:args[i+1];};
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));const write=(p:string,v:unknown)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const base=read('config/project.json');let session=opt('session',base.defaultSession)!;
if(!/^[A-Za-z0-9_-]+$/.test(session))throw Error('Use letters, numbers, _ and - for session names.');
function run(exe:string,a:string[],capture=false){const r=spawnSync(exe,a,{stdio:capture?'pipe':'inherit',encoding:'utf8'});if(r.error||r.status!==0)throw Error(`${exe} failed (${r.status}): ${r.error??r.stderr??''}`);return r.stdout??'';}
function python(){if(process.env.PYTHON_PATH)return process.env.PYTHON_PATH;for(const p of ['.venv/Scripts/python.exe','.venv/bin/python'])if(fs.existsSync(p))return path.resolve(p);return process.platform==='win32'?'python':'python3';}
function py(script:string,a:string[]=[]){return run(python(),[script,...a]);}
function validateProject(c:Project){
 projectSchema.parse(c); animationSchema.parse(read('config/animation.json')); directorSchema.parse(read('config/director.json'));
 if(c.schemaVersion!==3||Object.keys(c.speakers).sort().join(',')!=='p1,p2,p3,p4')throw Error('project requires schemaVersion=3 and p1,p2,p3,p4');
 if(![24,25,30,60].includes(c.fps))throw Error('fps must be 24,25,30,60');
 if(c.width/c.height!==16/9||c.width%2||c.height%2)throw Error('Use even 16:9 output dimensions (1920x1080 or 1280x720)');
 for(const name of sceneNames)if(!c.cameras[name])throw Error(`Missing scene ${name}`);
 const walk=(o:any,key='project')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number'&&(!Number.isFinite(v)||(['width','height','scale','chunkSec'].includes(k)&&v<=0)))throw Error(`Invalid ${key}.${k}`);if(v&&typeof v==='object')walk(v,key+'.'+k);}};walk(c);
 for(const p of Object.values(c.set.avatars))if(p.zIndex>=100||p.zIndex<=2)throw Error('Avatar zIndex must be 3..99, between chairs and table');
 if(c.render.chunkSec<1||c.render.concurrency<1)throw Error('Invalid render settings');
}
function project(){const c:Project=read(session==='demo'?'config/demo.json':'config/project.json');const f=`public/sessions/${session}/session.json`;if(fs.existsSync(f)){const o=read(f);for(const [p,x] of Object.entries(o.speakers??{}))Object.assign(c.speakers[p as keyof typeof c.speakers],x);}
 validateProject(c);return c;}
function prepared(c:Project){
 let t=validateTimeline(read(`data/${session}/timeline.json`));const o=overridesSchema.parse(read(`data/${session}/overrides.json`));
 t=applyOverrides(t,o);t.shots=overrideShots(schedule(t,read('config/director.json')),o);validateTimeline(t);
 write(`data/${session}/shots.json`,t.shots);write(`data/${session}/resolved-timeline.json`,t);
 // Optional sprites safely fall back when a mapping exists but its file does not.
 for(const s of Object.values(c.speakers))for(const a of Object.values(s.face))for(const [k,p] of Object.entries(a.sprites))if(!fs.existsSync(path.join('public',p)))delete a.sprites[k];
 return t;
}
function props(c:Project,t:Timeline,start:number,duration:number):Props{
 const animation=read('config/animation.json');animation.emotionEnabled=animation.emotionEnabled&&c.analysis.emotion.enabled;
 animation.laughterEnabled=animation.laughterEnabled&&c.analysis.laughter.enabled;
 // Synthetic events are intentionally visible in demo without installing models.
 if(session==='demo'){animation.emotionEnabled=true;animation.laughterEnabled=true;}
 return {project:c,animation,timeline:sliceTimeline(t,start,start+duration),startSec:start,durationSec:duration,mixPath:`generated/${session}/mix.flac`,forcedScene:opt('scene','AUTO')!,debug:flag('debug')};
}
function assetCheck(){py('analysis/assets.py',['--config',session==='demo'?'config/demo.json':'config/project.json']);}
function collectFiles(dir:string):string[]{return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?collectFiles(path.join(dir,d.name)):[path.join(dir,d.name)]);}
function hashFiles(files:string[]){const h=crypto.createHash('sha256');for(const f of files.sort()){h.update(f);const fd=fs.openSync(f,'r');const b=Buffer.alloc(1024*1024);let n;while((n=fs.readSync(fd,b,0,b.length,null))>0)h.update(b.subarray(0,n));fs.closeSync(fd);}return h.digest('hex');}
function assertRange(t:Timeline,c:Project,isSample:boolean){const start=Number(opt('start','0'));const duration=Number(opt('duration',isSample?'30':String(t.durationSec-start)));if(!Number.isFinite(start)||!Number.isFinite(duration)||start<0||start>=t.durationSec||duration<=0)throw Error('start must be within session, duration must be positive');return {start:Math.round(start*c.fps)/c.fps,frames:Math.min(Math.ceil(duration*c.fps),Math.ceil(t.durationSec*c.fps)-Math.round(start*c.fps))};}
async function render(smoke=false){
 const c=project();assetCheck();const t=prepared(c);const sample=command==='render:sample'||smoke;const range=assertRange(t,c,sample);if(smoke){range.start=9;range.frames=5*c.fps;}
 const frames=range.frames,begin=range.start;const first=props(c,t,begin,Math.min(frames/c.fps,c.render.chunkSec));first.mixPath='';write('src/preview-props.json',first);
 const {bundle}=await import('@remotion/bundler');const {selectComposition,renderMedia}=await import('@remotion/renderer');
 const assetPaths=new Set<string>();const scan=(o:any)=>{if(typeof o==='string'&&/\.(png|jpg|jpeg|webp)$/i.test(o)&&fs.existsSync(path.join('public',o)))assetPaths.add(path.join('public',o));else if(o&&typeof o==='object')Object.values(o).forEach(scan);};scan(c);
 const staged=path.resolve('data/render-public');fs.rmSync(staged,{recursive:true,force:true});fs.mkdirSync(staged,{recursive:true});for(const source of assetPaths){const relative=path.relative('public',source);if(relative.startsWith('..'))throw Error('Artwork must be inside public/');const dest=path.join(staged,relative);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(source,dest);}
 const bundleUrl=await bundle({entryPoint:path.resolve('src/Root.tsx'),publicDir:staged});
 const codeHash=hashFiles([...collectFiles('src').filter(f=>f.endsWith('.tsx')||f.endsWith('.ts')),...assetPaths,'package-lock.json']);
 const chunkFrames=Math.max(1,Math.round(c.render.chunkSec*c.fps));const paths:string[]=[];
 for(let index=0;index<frames;index+=chunkFrames){const count=Math.min(chunkFrames,frames-index),p=props(c,t,begin+index/c.fps,count/c.fps);p.mixPath='';
 const key=crypto.createHash('sha256').update(codeHash+JSON.stringify(p)+String(opt('scale',String(c.render.scale)))).digest('hex');const dir=`output/.chunks/${session}`;fs.mkdirSync(dir,{recursive:true});const out=path.resolve(dir,key+'.mp4'),marker=out+'.done';
 let cached=false;if(fs.existsSync(out)&&fs.existsSync(marker)){try{const m=JSON.parse(run(c.ffprobe,['-v','error','-show_streams','-of','json',out],true));cached=Number(m.streams.find((x:any)=>x.codec_type==='video')?.nb_frames)===count;}catch{cached=false;}}
 if(!cached){console.log(`Rendering ${p.startSec.toFixed(2)}s + ${(count/c.fps).toFixed(2)}s`);const composition=await selectComposition({serveUrl:bundleUrl,id:'Podcast',inputProps:p});await renderMedia({serveUrl:bundleUrl,composition,inputProps:p,codec:'h264',outputLocation:out,muted:true,concurrency:c.render.concurrency,crf:c.render.crf,scale:Number(opt('scale',String(c.render.scale)))});fs.writeFileSync(marker,key);}else console.log('Resuming verified chunk',out);
 paths.push(out);
 }
 const dir=`output/.chunks/${session}`;const list=path.resolve(dir,'concat.txt');fs.writeFileSync(list,paths.map(p=>`file '${p.replaceAll('\\','/').replaceAll("'","'\\''")}'`).join('\n'));
 const joined=path.resolve(dir,'joined.mp4');run(c.ffmpeg,['-y','-v','error','-f','concat','-safe','0','-i',list,'-c','copy',joined]);
 const out=path.resolve('output',smoke?'demo-smoke.mp4':sample?`${session}-sample-${begin.toFixed(2)}.mp4`:`${session}.mp4`);
 // Encode audio ONCE after concatenation: no AAC priming gaps between video chunks.
 run(c.ffmpeg,['-y','-v','error','-i',joined,'-ss',String(begin),'-i',`public/generated/${session}/mix.flac`,'-map','0:v:0','-map','1:a:0','-c:v','copy','-af',`apad,atrim=duration=${frames/c.fps}`,'-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-t',String(frames/c.fps),'-movflags','+faststart',out]);
 const result=JSON.parse(run(c.ffprobe,['-v','error','-show_streams','-show_format','-of','json',out],true));if(!result.streams.some((x:any)=>x.codec_type==='audio')||Math.abs(Number(result.format.duration)-frames/c.fps)>.12)throw Error('Final media validation failed');
 write(out+'.validation.json',{duration:Number(result.format.duration),expectedDuration:frames/c.fps,startSec:begin,streams:result.streams.map((s:any)=>({type:s.codec_type,codec:s.codec_name,width:s.width,height:s.height,channels:s.channels})),chunks:paths.length});console.log('Saved',out);
}
async function main(){
 switch(command){
 case 'demo':py('analysis/demo.py');session='demo';{const c=project(),t=prepared(c);write('src/preview-props.json',props(c,t,0,t.durationSec));}console.log('Run npm run preview -- --session demo, or npm run test:smoke');break;
 case 'setup:check':{
 console.log('Node',process.version,'Python',python());run(python(),['--version']);run(base.ffmpeg,['-version'],true);run(base.ffprobe,['-version'],true);run(python(),['-c','import numpy,soundfile,PIL,jsonschema; print("Base Python packages OK")']);
 const rh=process.env.RHUBARB_PATH??base.rhubarb;try{console.log(run(rh,['--version'],true));}catch(e){if(!flag('demo'))throw e;console.log('Rhubarb absent: demo-only checks requested');}
 if(!flag('demo'))run(python(),['-c','from silero_vad import load_silero_vad; load_silero_vad(onnx=True); print("Silero OK")']);console.log('Checks complete. Emotion/laughter status is reported during analyze.');break;}
 case 'director:report':{
 const c=project(),t=prepared(c),o=overridesSchema.parse(read(`data/${session}/overrides.json`));
 const dc=read('config/director.json'),recentSpans=recentSpeech(t,dc.inactivityHoldSec??2);
 const times=[...new Set([0,t.durationSec,...ids.flatMap(p=>[...t.speakers[p].speech,...recentSpans[p]].flatMap(s=>[s.start,s.end])),...t.shots.flatMap(s=>[s.start,s.end])])].sort((a,b)=>a-b);
 const rows=['startSec,endSec,speakingNow,recentlyActive,camera,status'];
 for(let i=0;i<times.length-1;i++){
  const time=times[i],mask=activityMask(t,time),shot=at(t.shots,time)!;
  const manual=o.shots.some(s=>s.start<=time&&time<s.end);
  const recent=recentActivityMask(t,time,dc.inactivityHoldSec??2);
  rows.push([time,times[i+1],ids.filter((_,j)=>mask&(1<<j)).join('+')||'silence',ids.filter((_,j)=>recent&(1<<j)).join('+')||'none',shot.scene,manual?'MANUAL_OVERRIDE':!mask?'SILENCE_HOLD':(mask&~sceneMask(shot.scene))!==0?'CONFIRMING_NEW_SPEAKER':'auto'].join(','));
 }
 const dest=`data/${session}/camera-report.csv`;fs.writeFileSync(dest,rows.join('\n')+'\n');
 for(const id of ids)console.log(`${id}: ${c.speakers[id].name} <- ${c.speakers[id].audio}, offset ${c.speakers[id].offsetMs} ms`);
 console.log(`Saved ${dest}. speakingNow is resolved VAD; recentlyActive includes the configured grace period. Manual camera overrides: ${o.shots.length}.`);
 console.log('Verify each WAV contains the person shown by its avatar. Check session.json overrides and forcedScene=AUTO. Wrong VAD requires speech corrections or reanalysis; a scheduler cannot identify bleed from timing alone.');break;}
 case 'assets:validate':validateProject(project());assetCheck();break;
 case 'analyze':validateProject(project());py('analysis/pipeline.py',['--session',session,...(flag('force')?['--force']:[])]);{const c=project();prepared(c);}break;
 case 'models:download':py('analysis/download_models.py',args);break;
 case 'preview:layout':{
 const c=project();assetCheck();const empty=()=>({audioPath:'',speech:[],mouthCues:[],events:[],energy:[]});
 const t:Timeline={schemaVersion:1,sessionId:session,durationSec:30,speakers:{p1:empty(),p2:empty(),p3:empty(),p4:empty()},shots:[{start:0,end:30,scene:'WIDE'}]};
 const p=props(c,t,0,30);p.mixPath='';p.forcedScene=opt('scene','WIDE')!;p.debug=true;write('src/preview-props.json',p);
 console.log('Layout-only preview: no WAVs, analysis or models needed. Save config then restart to apply.');
 run(process.execPath,['node_modules/@remotion/cli/remotion-cli.js','studio','src/Root.tsx']);break;}
 case 'preview':{const c=project();assetCheck();const t=prepared(c);const start=Number(opt('start','0')),duration=Math.min(Number(opt('duration','120')),t.durationSec-start);if(start<0||duration<=0||!Number.isFinite(start+duration))throw Error('Invalid preview range');const p=props(c,t,start,duration);write('src/preview-props.json',p);console.log('Preview uses a window; timestamps remain absolute. Edit config then rerun this command.');run(process.execPath,['node_modules/@remotion/cli/remotion-cli.js','studio','src/Root.tsx']);break;}
 case 'render':case 'render:sample':await render();break;
 case 'test:python':run(python(),['-m','unittest','discover','-s','tests','-p','test_*.py','-v']);break;
 case 'smoke':py('analysis/demo.py');session='demo';await render(true);break;
 default:throw Error('Unknown command: '+command);
 }
}
main().catch(e=>{console.error(e.stack??e);process.exit(1);});
