"""Clearly synthetic geometric fixture; never substitutes for production art."""
from pathlib import Path
import json,math,wave,struct,copy
from PIL import Image,ImageDraw
import numpy as np
from pipeline import write,mix

def make_demo():
    c=json.loads(Path('config/project.json').read_text());c['defaultSession']='demo';c['analysis']['emotion']['enabled']=False;c['analysis']['laughter']['enabled']=False
    root=Path('public/demo-assets');root.mkdir(exist_ok=True)
    def save(name,size,draw,bg=(0,0,0,0)):
        im=Image.new('RGBA',size,bg);draw(ImageDraw.Draw(im));im.save(root/name);return 'demo-assets/'+name
    save('background.png',(1920,1080),lambda d:d.text((40,45),'ONE SET / SYNTHETIC DEMO',fill='white'),'#293c50')
    save('table.png',(1920,370),lambda d:d.rounded_rectangle((0,0,1919,369),40,fill='#785544'))
    save('chair.png',(1920,1080),lambda d:[d.rounded_rectangle((x-175,350,x+175,940),45,fill='#19202b') for x in [390,770,1150,1530]])
    for i,pid in enumerate(c['speakers']):
        s=c['speakers'][pid];color=['#eaa673','#74b9cc','#bb99d4','#93c786'][i]
        s['base']=save(f'{pid}.png',(600,800),lambda d:d.rounded_rectangle((70,60,530,799),90,fill=color));s['head']=None;s['body']=None;s['faceMask']=None
        for kind,anchor in s['face'].items():
            for key in list(anchor['sprites']):
                name=f'{kind}-{key}.png';w,h=anchor['width'],anchor['height']
                def draw(d,kind=kind,key=key,w=w,h=h):
                    if kind=='mouth':
                        height={'A':5,'X':5,'B':18,'C':38,'D':65,'E':45,'F':22}.get(key,20);d.ellipse((15,(h-height)//2,w-15,(h+height)//2),fill='#39252c')
                    elif kind=='eyes':
                        for x in [60,w-60]:
                            if key in ['closed','happy']:d.line((x-20,h//2,x+20,h//2),fill='#20202b',width=8)
                            else:d.ellipse((x-12,h//2-16,x+12,h//2+16),fill='#20202b')
                    else:
                        for x in [60,w-60]:d.line((x-27,h//2,x+27,h//2-(12 if key=='raised' else 0)),fill='#20202b',width=8)
                anchor['sprites'][key]=save(name,(w,h),draw)
    c['set']['background']['path']='demo-assets/background.png'
    c['set']['chairs']['path']='demo-assets/chair.png'
    c['set']['table'].update(path='demo-assets/table.png',x=0,y=680,width=1920,height=370)
    write('config/demo.json',c)
    duration=20;sr=16000;speakers={};spans={'p1':[(.5,5),(9,13),(15,18)],'p2':[(3,5),(5.5,7),(15,18)],'p3':[(5.5,8.5),(10,13),(15,18)],'p4':[(7,8.5),(15,18)]}
    folder=Path('public/sessions/demo');folder.mkdir(parents=True,exist_ok=True)
    for i,(pid,s) in enumerate(c['speakers'].items()):
        speech=[{'start':a,'end':b,'confidence':1,'source':'synthetic'} for a,b in spans[pid]];mouth=[];samples=np.zeros(sr*duration,dtype=np.float32)
        for a,b in spans[pid]:
            for n,start in enumerate(np.arange(a,b,.12)):mouth.append({'start':float(start),'end':min(float(start+.12),b),'value':'BCDEFA'[n%6]})
            x=np.arange(int((b-a)*sr))/sr;env=np.minimum(1,x*20)*np.minimum(1,(b-a-x)*20)
            samples[int(a*sr):int(a*sr)+len(x)]=.12*np.sin(2*np.pi*(180+i*65)*x)*env
        import soundfile as sf
        sf.write(folder/s['audio'],samples,sr)
        events=[{'id':f'{pid}-happy','start':10,'end':12,'type':'expression','expression':'happy','source':'synthetic','confidence':1}]
        if pid=='p2':events.append({'id':'demo-laugh','start':13,'end':14.5,'type':'laughing','source':'synthetic','confidence':1})
        speakers[pid]={'audioPath':f'sessions/demo/{s["audio"]}','speech':speech,'mouthCues':mouth,'events':events,'energy':[{'t':float(t),'v':.8 if any(a<=t<b for a,b in spans[pid]) else 0} for t in np.arange(0,duration,.05)]}
    write('data/demo/timeline.json',{'schemaVersion':1,'sessionId':'demo','durationSec':duration,'speakers':speakers,'shots':[],'provenance':{'synthetic':True}})
    if not Path('data/demo/overrides.json').exists():write('data/demo/overrides.json',{'schemaVersion':1,'removeEventIds':[],'events':[],'shots':[],'speech':[]})
    mix(c,'demo',duration);print('Demo prepared. This is a tone/geometry test, not real speech or phonetic validation.')
if __name__=='__main__':make_demo()
