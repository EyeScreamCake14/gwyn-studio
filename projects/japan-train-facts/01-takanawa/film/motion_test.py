import unittest
import numpy as np
from motion import zones, observe, findings

class MotionTests(unittest.TestCase):
    def plan(self,**extra):
        return dict(durationInFrames=10,scenes=[{'cut':0},{'cut':2},{'cut':4},{'cut':8}],
                    internalCuts=[6],review=[dict(start=2,end=8,**extra)])
    def test_boundaries_and_internal_cuts(self):
        bounds=zones(self.plan(continuous=True))
        metrics=[0]*10
        metrics[4]=31
        self.assertEqual([item[0] for item in findings(bounds,metrics)],[4,6])
        self.assertEqual(bounds[0]['peakFrame'],4)
        self.assertEqual(findings(zones(self.plan()),metrics),[])
    def test_foreground_is_allowed_and_previous_shot_is_excluded(self):
        areas=zones(self.plan(still=dict(box=[0,0,.5,1])))
        a=np.zeros((8,8),dtype=np.uint8)
        b=a.copy()
        b[:,4:]=255
        observe(areas,2,b,255-b)
        observe(areas,3,b,a)
        self.assertEqual(findings(areas,[0]*10),[])
        observe(areas,4,a,255-b)
        self.assertEqual(findings(areas,[0]*10),[[4,'motion in a planned still region']])
    def test_reject_bad_boxes(self):
        for box in [[-.01,0,.5,1],[.5,0,.3,1],[0,1,.25,1],[0,0,1,1.1]]:
            with self.assertRaises(ValueError):zones(self.plan(still=dict(box=box)))
    def test_compression_tolerance_and_custom_limit(self):
        areas=zones(self.plan(still=dict(box=[0,0,1,1],maxDelta=5)))
        a=np.zeros((8,8))
        observe(areas,4,a,a+5)
        self.assertEqual(findings(areas,[0]*10),[])
        observe(areas,5,a,a+5.1)
        self.assertEqual(findings(areas,[0]*10)[0][0],5)
if __name__=='__main__': unittest.main()
