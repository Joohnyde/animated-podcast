"""Optional local ML adapters. Missing models produce a reported neutral fallback."""
import os,csv,io
from pathlib import Path
import numpy as np
from core import scores_to_events,fraction

class Models:
    def __init__(self,config):
        self.c=config;self.warnings=[];self.vad=None;self.emotion=None;self.yamnet=None
        os.environ['HF_HUB_OFFLINE']='1';os.environ['TRANSFORMERS_OFFLINE']='1'
        if config['vad']['engine']=='silero':
            try:
                import torch
                from silero_vad import load_silero_vad,get_speech_timestamps
                torch.set_num_threads(1)
                self.vad=(load_silero_vad(onnx=True),get_speech_timestamps)
            except Exception as e:raise RuntimeError('Silero unavailable. Install requirements-vad.txt and CPU torch/torchaudio; or explicitly set vad.engine="energy" for lower-quality fallback.') from e
        elif config['vad']['engine']!='energy':raise ValueError('vad.engine must be silero or energy')
        if config['emotion']['enabled']:
            try:
                p=Path(config['emotion']['modelPath']).resolve()
                if not p.exists():raise FileNotFoundError('Run npm run models:download -- --emotion first')
                from funasr import AutoModel
                self.emotion=AutoModel(model=str(p),device='cpu',disable_update=True)
            except Exception as e:self.warnings.append(f'Emotion unavailable; neutral fallback: {e}')
        if config['laughter']['enabled']:
            try:
                p=Path(config['laughter']['modelPath']).resolve()
                if not (p/'saved_model.pb').exists():raise FileNotFoundError('Run npm run models:download -- --laughter first')
                import tensorflow_hub as hub
                self.yamnet=hub.load(str(p))
                rows=list(csv.DictReader(Path(self.yamnet.class_map_path().numpy().decode()).read_text().splitlines()))
                self.laugh_ids=[i for i,r in enumerate(rows) if r['display_name'].lower() in ['laughter','chuckle, chortle','giggle','snicker','belly laugh','baby laughter']]
                if not self.laugh_ids:raise ValueError('No laughter labels in model vocabulary')
            except Exception as e:self.yamnet=None;self.warnings.append(f'Laughter unavailable; no automatic laughs: {e}')
    def speech(self,a):
        c=self.c['vad']
        if self.vad:
            import torch
            model,fn=self.vad
            return [{**x,'source':'silero'} for x in fn(torch.from_numpy(a),model,sampling_rate=16000,threshold=c['threshold'],min_speech_duration_ms=c['minSpeechMs'],min_silence_duration_ms=c['minSilenceMs'],return_seconds=True)]
        rms=np.array([np.sqrt(np.mean(a[i:i+320]**2)) for i in range(0,len(a),320)])
        threshold=max(.008,float(np.percentile(rms,20))*3)
        return [{**x,'source':'energy-fallback'} for x in scores_to_events((rms>threshold).astype(float),.02,.5,.5,c['minSpeechMs']/1000,c['minSilenceMs']/1000,window=.02)]
    def events(self,a,speech):
        events=[];raw={}
        if self.yamnet:
            try:
                scores,_,_=self.yamnet(a);values=np.max(scores.numpy()[:,self.laugh_ids],axis=1);raw['laughterScores']=values.tolist()
                c=self.c['laughter']
                events += [{**e,'type':'laughing','source':'yamnet'} for e in scores_to_events(values,.48,c['threshold'],c['releaseThreshold'],c['minDurationSec'],c['mergeGapSec'])]
            except Exception as e:self.warnings.append(f'YAMNet inference failed: {e}');self.yamnet=None
        if self.emotion:
            c=self.c['emotion'];step=c['windowSec'];raw['emotion']=[]
            for start in np.arange(0,len(a)/16000,step):
                end=min(start+step,len(a)/16000)
                if end-start<2 or fraction(speech,start,end)<c['minSpeechFraction']:continue
                try:
                    res=self.emotion.generate(a[int(start*16000):int(end*16000)],granularity='utterance',extract_embedding=False)
                    r=res[0];labels=r.get('labels',[]);scores=r.get('scores',[])
                    raw['emotion'].append({'start':float(start),'end':float(end),'labels':labels,'scores':[float(v) for v in scores]})
                    if not scores:continue
                    i=int(np.argmax(scores));label=str(labels[i]).split('/')[-1].lower().strip();score=float(scores[i])
                    label={'happiness':'happy','sadness':'sad','anger':'angry','surprise':'surprised'}.get(label,label)
                    if label in ['happy','sad','angry','surprised'] and score>=c['threshold']:
                        events.append({'start':float(start),'end':float(end),'confidence':score,'type':'expression','expression':label,'source':'emotion2vec'})
                except Exception as e:self.warnings.append(f'Emotion inference failed; neutral fallback: {e}');self.emotion=None;break
        return events,raw
