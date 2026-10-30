from pathlib import Path
import argparse,json,subprocess,os,hashlib,sys,tempfile,math,importlib.metadata
import numpy as np
import soundfile as sf
from core import merge,crop,fraction,finite
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)

def read(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def write(p,obj):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_suffix(p.suffix+'.tmp');tmp.write_text(json.dumps(obj,indent=2,ensure_ascii=False),encoding='utf-8');tmp.replace(p)
def run(args):
    p=subprocess.run([str(x) for x in args],capture_output=True,text=True)
    if p.returncode:raise RuntimeError(f'Command failed: {args[0]}\n{p.stderr[-6000:]}')
    return p.stdout

def digest(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()

def config(session):
    c=read('config/project.json');s=Path('public/sessions')/session/'session.json'
    if s.exists():
        overrides=read(s)
        for p,values in overrides.get('speakers',{}).items():c['speakers'][p].update(values)
    for p,v in c['speakers'].items():
        finite(v['offsetMs'],p+'.offsetMs');finite(v['gainDb'],p+'.gainDb')
    if c['analysis']['chunkSec']<10:raise ValueError('analysis.chunkSec must be >=10')
    return c

def probe(c,path):return json.loads(run([c['ffprobe'],'-v','error','-show_streams','-show_format','-of','json',path]))
def source(session,s):
    p=Path('public/sessions')/session/s['audio']
    if not p.is_file():raise FileNotFoundError(f'Missing {p}. Copy the synchronized WAV here or remap speakers audio in session.json.')
    return p

def mix(c,session,duration):
    args=[c['ffmpeg'],'-y','-v','error'];filters=[]
    for i,s in enumerate(c['speakers'].values()):
        args+=['-i',source(session,s)];off=s['offsetMs']/1000
        f=f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,'
        f+=f'atrim=start={-off},asetpts=PTS-STARTPTS,' if off<0 else f'adelay={round(off*48000)}S:all=1,'
        filters.append(f+f"volume={s['gainDb']}dB,apad,atrim=duration={duration}[a{i}]")
    filters.append(''.join(f'[a{i}]' for i in range(4))+f"amix=inputs=4:normalize=0:dropout_transition=0,volume={c['audio']['masterGainDb']}dB"+(',alimiter=limit=0.95:level=false:latency=true' if c['audio']['limiter'] else '')+'[out]')
    dest=Path('public/generated')/session/'mix.flac';dest.parent.mkdir(parents=True,exist_ok=True)
    run(args+['-filter_complex',';'.join(filters),'-map','[out]','-c:a','flac','-sample_fmt','s16',dest]);return dest

def analyze(session,force=False):
    import re
    if not re.fullmatch(r'[A-Za-z0-9_-]+',session):raise ValueError('Session name: letters/numbers/_/- only')
    c=config(session);folder=Path('data')/session;folder.mkdir(parents=True,exist_ok=True)
    rh=os.environ.get('RHUBARB_PATH',c['rhubarb'])
    helptext=run([rh,'--help'])
    if 'phonetic' not in helptext:raise RuntimeError('Installed Rhubarb does not advertise phonetic recognizer')
    from models import Models
    models=Models(c['analysis']);warnings=list(models.warnings);speakers={};metas={};baselines={};duration=0
    versions={}
    for pkg in ['numpy','silero-vad','funasr','tensorflow','tensorflow-hub']:
        try:versions[pkg]=importlib.metadata.version(pkg)
        except importlib.metadata.PackageNotFoundError:versions[pkg]='unavailable'
    fingerprint={'config':c['analysis'],'rhubarb':run([rh,'--version']).strip(),'versions':versions,'code':digest(__file__)+digest('analysis/models.py')+digest('analysis/core.py'),'modelStatus':[models.emotion is not None,models.yamnet is not None]}
    # Include model files' stats so replacing local weights invalidates cache.
    fingerprint['modelFiles']=[(str(p),p.stat().st_size,p.stat().st_mtime_ns) for key in ['emotion','laughter'] for p in Path(c['analysis'][key]['modelPath']).rglob('*') if p.is_file()]
    source_hashes={}
    for pid,s in c['speakers'].items():
        path=source(session,s);meta=probe(c,path);streams=[x for x in meta['streams'] if x['codec_type']=='audio']
        if len(streams)!=1:raise ValueError(f'{path}: expected one audio stream')
        seconds=float(meta['format']['duration']);off=s['offsetMs']/1000
        if seconds+off<=0:raise ValueError(f'{pid}: offset removes whole recording')
        duration=max(duration,seconds+off);metas[pid]={'durationSec':seconds,'offsetSec':off,'sampleRate':streams[0]['sample_rate'],'channels':streams[0]['channels']}
        source_hashes[pid]=digest(path)
    if max(x['durationSec'] for x in metas.values())-min(x['durationSec'] for x in metas.values())>.1:warnings.append('Unequal input lengths: shorter tails are padded. Confirm common start and end synchronization by listening; alignment/drift cannot be inferred from duration alone.')
    for pid,s in c['speakers'].items():
        path=source(session,s);seconds=metas[pid]['durationSec'];off=s['offsetMs']/1000;cfg=c['analysis'];chunk=cfg['chunkSec'];overlap=cfg['overlapSec']
        key=hashlib.sha256(json.dumps([source_hashes[pid],fingerprint],sort_keys=True).encode()).hexdigest()[:24]
        cache=folder/'cache'/pid/key;cache.mkdir(parents=True,exist_ok=True)
        speech=[];mouth=[];events=[];energy=[];peak=0;clipped=0;sample_count=0;first_sound=None
        for n,start in enumerate(np.arange(0,seconds,chunk)):
            start=float(start);end=min(seconds,start+chunk);lo=max(0,start-overlap);hi=min(seconds,end+overlap);cp=cache/f'{n:05}.json'
            print(f'{pid} {start:.0f}–{end:.0f}s '+('cache' if cp.exists() and not force else 'analyzing'),flush=True)
            if cp.exists() and not force:r=read(cp)
            else:
                with tempfile.TemporaryDirectory() as td:
                    wav=Path(td)/'audio.wav';out=Path(td)/'mouth.json'
                    run([c['ffmpeg'],'-y','-v','error','-ss',lo,'-i',path,'-t',hi-lo,'-ac','1','-ar','16000','-c:a','pcm_s16le',wav])
                    a,sr=sf.read(wav,dtype='float32');sp=models.speech(a)
                    run([rh,'-r','phonetic','-f','json','--extendedShapes','GHX','-o',out,wav])
                    raw=read(out);ev,raw_models=models.events(a,sp)
                    en=[{'t':i/16000,'v':float(np.sqrt(np.mean(a[i:i+800]**2)))} for i in range(0,len(a),800)]
                    r={'speech':sp,'mouthCues':raw['mouthCues'],'events':ev,'energy':en,'rawRhubarb':raw,'rawModels':raw_models,'peak':float(np.max(np.abs(a))), 'clipped':int(np.sum(np.abs(a)>=.999)), 'samples':len(a)}
                    write(cp,r)
            # Crop to the non-overlapping core; translate once to session absolute time.
            for dest,field in [(speech,'speech'),(mouth,'mouthCues'),(events,'events')]:
                normalized=crop(r[field],start-lo,end-lo,lo+off)
                dest.extend(crop(normalized,0,duration))
            for x in r['energy']:
                absolute=x['t']+lo+off
                if start+off<=absolute<end+off and absolute>=0:
                    energy.append({'t':absolute,'v':x['v']})
                    if first_sound is None and x['v']>.01:first_sound=absolute
            peak=max(peak,r['peak']);clipped+=r['clipped'];sample_count+=r['samples']
        speech=merge(speech,.08);mouth=merge(mouth)
        # A robust recording-wide speech baseline prevents relative energy drifting by chunk.
        active=[]; cursor=0
        for e in energy:
            while cursor<len(speech) and speech[cursor]['end']<=e['t']:cursor+=1
            active.append(cursor<len(speech) and speech[cursor]['start']<=e['t']<speech[cursor]['end'])
        vals=[e['v'] for e,is_active in zip(energy,active) if is_active]
        baseline=max(.005,float(np.median(vals)) if vals else .005)
        baselines[pid]=baseline
        for e in energy:e['v']=min(3,e['v']/baseline)
        if cfg['emphasis']['enabled']:
            last=-100
            for e,is_active in zip(energy,active):
                if is_active and e['v']>=cfg['emphasis']['ratio'] and e['t']-last>=cfg['emphasis']['cooldownSec']:
                    last=e['t'];events.append({'start':e['t'],'end':min(duration,e['t']+.55),'type':'emphasis','confidence':min(1,e['v']/3),'source':'prosody'})
        groups={}
        for event in events:groups.setdefault((event['type'],event.get('expression'),event['source']),[]).append(event)
        events=sorted([e for group in groups.values() for e in merge(group,.05)],key=lambda e:e['start'])
        for i,e in enumerate(events):e['id']=f'{pid}-{e["source"]}-{i:06}'
        speakers[pid]={'audioPath':str(path.relative_to('public')).replace('\\','/'),'speech':speech,'mouthCues':mouth,'events':events,'energy':energy}
        metas[pid].update({'peakMono':peak,'clippedFraction':clipped/max(1,sample_count),'firstSoundSec':first_sound,'sourceSha256':source_hashes[pid]})
        if clipped:warnings.append(f'{pid}: near-full-scale samples found in mono analysis; inspect original for clipping.')
    if c['analysis']['bleed']['enabled']:
        from bisect import bisect_left
        ratio=10**(c['analysis']['bleed']['relativeDb']/20)
        prefixes={}
        for pid,s in speakers.items():
            ts=[e['t'] for e in s['energy']]
            sums=np.concatenate(([0],np.cumsum([e['v']*baselines[pid] for e in s['energy']])))
            prefixes[pid]=(ts,sums)
        def mean_energy(pid,x):
            ts,sums=prefixes[pid];lo=bisect_left(ts,x['start']);hi=bisect_left(ts,x['end'])
            return float((sums[hi]-sums[lo])/max(1,hi-lo))
        for pid,s in speakers.items():
            def keep(x):
                return mean_energy(pid,x)>=max(mean_energy(q,x) for q in speakers if q!=pid)*ratio
            s['speech']=[x for x in s['speech'] if keep(x)]
            s['events']=[x for x in s['events'] if x['type']!='laughing' or keep(x)]
        warnings.append('Bleed filter enabled: energy heuristic can remove quiet genuine overlap. Review and use speech overrides.')
    warnings+=models.warnings
    timeline={'schemaVersion':1,'sessionId':session,'durationSec':duration,'speakers':speakers,'shots':[],'provenance':fingerprint}
    write(folder/'timeline.json',timeline);write(folder/'diagnostics.json',{'inputs':metas,'warnings':sorted(set(warnings))})
    for pid,s in speakers.items():write(folder/f'mouth-{pid}.json',{'mouthCues':s['mouthCues']})
    op=folder/'overrides.json'
    if not op.exists():write(op,{'schemaVersion':1,'removeEventIds':[],'events':[],'shots':[],'speech':[]})
    mix(c,session,duration)
    print('\n'.join(sorted(set(warnings))));print(f'Analysis saved: {folder}/timeline.json',flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--session',required=True);p.add_argument('--force',action='store_true');args=p.parse_args()
    try:analyze(args.session,args.force)
    except Exception as e:print(f'ERROR: {e}',file=sys.stderr);sys.exit(1)
