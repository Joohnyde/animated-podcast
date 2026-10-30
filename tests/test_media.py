import unittest,sys,tempfile,os,copy,json,subprocess
from pathlib import Path
import numpy as np
import soundfile as sf
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'analysis'))
from pipeline import mix
class MediaTests(unittest.TestCase):
    def test_positive_negative_offsets_and_stereo_mix(self):
        root=Path.cwd();c=json.loads((root/'config/project.json').read_text())
        with tempfile.TemporaryDirectory() as td:
            try:
                os.chdir(td);d=Path('public/sessions/test');d.mkdir(parents=True)
                rate=48000;a=np.zeros(rate*3);x=np.arange(rate//2)/rate;a[rate:rate+len(x)]=.1*np.sin(2*np.pi*300*x)
                for i,s in enumerate(c['speakers'].values()):sf.write(d/s['audio'],a if i==0 else np.zeros(len(a)),rate)
                for offset,expected in [(250,1.25),(-250,.75)]:
                    c['speakers']['p1']['offsetMs']=offset
                    p=mix(c,'test',3.25);samples,sr=sf.read(p,always_2d=True)
                    self.assertEqual(samples.shape[1],2);self.assertEqual(sr,48000);self.assertAlmostEqual(len(samples)/sr,3.25,places=3)
                    onset=np.flatnonzero(np.abs(samples[:,0])>.001)[0]/sr
                    self.assertAlmostEqual(onset,expected,delta=.005);self.assertLess(np.max(np.abs(samples)),1)
            finally:os.chdir(root)
    def test_audio_mux_contains_aac_and_duration(self):
        with tempfile.TemporaryDirectory() as td:
            out=str(Path(td)/'mux.mp4')
            subprocess.run(['ffmpeg','-y','-v','error','-f','lavfi','-i','color=size=320x180:rate=30:duration=1','-f','lavfi','-i','sine=frequency=300:duration=1','-c:v','libx264','-c:a','aac','-t','1',out],check=True)
            r=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',out]))
            self.assertEqual({s['codec_type'] for s in r['streams']},{'audio','video'});self.assertAlmostEqual(float(r['format']['duration']),1,delta=.05)
