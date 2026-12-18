"""Review a promised continuous action or fixed background in decoded frames."""
import math
import numpy as np

def zones(plan):
    n=plan['durationInFrames']
    cuts={s['cut'] for s in plan['scenes']} | set(plan.get('internalCuts',[]))
    result=[]
    for item in plan.get('review',[]):
        start,end=item['start'],item['end']
        if type(start)!=int or type(end)!=int or not 0<=start<end<=n:
            raise ValueError('Check review range')
        if 'continuous' in item and type(item['continuous'])!=bool:
            raise ValueError('continuous must be a boolean')
        zone={'start':start,'end':end,'reason':item.get('reason','Review'),
              'continuous':item.get('continuous',False),
              'cutsInside':sorted(c for c in cuts if start<c<end)}
        if 'still' in item:
            spec=item['still']
            left,top,right,bottom=spec['box']
            limit=spec.get('maxDelta',3.0)
            if not (all(type(f) in (float,int) and math.isfinite(f) for f in (left,top,right,bottom,limit))
                    and 0<=left<right<=1 and 0<=top<bottom<=1 and limit>0 and end-start>=2):
                raise ValueError('Invalid still background box or threshold')
            zone['still']={'box':spec['box'],'maxDelta':limit,'peak':0.0,'peakFrame':None}
        result.append(zone)
    return result

def observe(areas,frame,light,prev):
    if prev is None: return
    h,w=light.shape
    for zone in areas:
        if not (zone['start']<frame<zone['end']) or 'still' not in zone: continue
        spec=zone['still']
        l,t,r,b=spec['box']
        roi=np.s_[int(t*h):math.ceil(b*h),int(l*w):math.ceil(r*w)]
        value=float(np.mean(np.abs(light[roi].astype(np.float32)-prev[roi])))
        if spec['peakFrame'] is None or value>spec['peak']:
            spec.update(peak=value,peakFrame=frame)

def findings(areas,metrics):
    flags=[]
    for zone in areas:
        if zone['continuous']:
            for frame in zone['cutsInside']:
                flags.append([frame,'cut inside continuous action'])
        lo,hi=zone['start']+1,zone['end']
        if lo<hi:
            peak=max(range(lo,hi),key=metrics.__getitem__)
            zone.update(peakFrame=peak,peakDelta=metrics[peak])
        spec=zone.get('still')
        if spec and spec['peak']>spec['maxDelta']:
            flags.append([spec['peakFrame'],'motion in a planned still region'])
    return flags
