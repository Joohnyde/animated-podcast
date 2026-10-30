import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'analysis'))
from core import crop,merge,scores_to_events,fraction
class AnalysisTests(unittest.TestCase):
    def test_offsets_and_crop(self):
        self.assertEqual(crop([{'start':0,'end':2}],1,3,5),[{'start':6,'end':7}])
        self.assertEqual(crop([{'start':-2,'end':1}],0,3),[{'start':0,'end':1}])
    def test_boundary(self):self.assertEqual(crop([{'start':0,'end':1}],1,2),[])
    def test_merge(self):self.assertEqual(merge([{'start':1,'end':2},{'start':2.05,'end':3}],.1),[{'start':1,'end':3}])
    def test_visemes_not_merged(self):self.assertEqual(len(merge([{'start':0,'end':1,'value':'A'},{'start':1,'end':2,'value':'B'}])),2)
    def test_scores(self):
        x=scores_to_events([0,.9,.6,.1,0],.48,.7,.3,.5,.1);self.assertEqual(len(x),1);self.assertAlmostEqual(x[0]['start'],.48);self.assertEqual(x[0]['confidence'],.9)
    def test_no_laughter(self):self.assertEqual(scores_to_events([0,.1,.2],.48,.5,.3,.5,.1),[])
    def test_fraction(self):self.assertEqual(fraction([{'start':1,'end':2}],0,4),.25)
    def test_missing_assets(self):
        from assets import validate
        import json
        c=json.loads(Path('config/project.json').read_text());c['speakers']['p1']['base']='assets/definitely-missing-test-file.png';c['speakers']['p1']['head']=None;c['speakers']['p1']['body']=None;self.assertTrue(validate(c)['errors'])
if __name__=='__main__':unittest.main()
