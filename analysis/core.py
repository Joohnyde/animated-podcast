"""Time normalization and score postprocessing; no model dependencies."""
import math

def merge(intervals, gap=0):
    out=[]
    for x in sorted(intervals,key=lambda x:x['start']):
        if x['end']<=x['start']:continue
        if out and x['start']<=out[-1]['end']+gap and x.get('value')==out[-1].get('value'):
            out[-1]['end']=max(out[-1]['end'],x['end'])
            if 'confidence' in x:out[-1]['confidence']=max(out[-1].get('confidence',0),x['confidence'])
        else:out.append(dict(x))
    return out

def crop(items,low,high,shift=0):
    return [{**x,'start':max(low,x['start'])+shift,'end':min(high,x['end'])+shift}
            for x in items if min(high,x['end'])>max(low,x['start'])]

def scores_to_events(scores,step,threshold,release,min_duration,gap,window=.96):
    """Window class scores are NOT calibrated probabilities. Hysteresis then merge."""
    events=[];start=None;peak=0
    for i,v in enumerate(scores):
        if start is None and v>=threshold:start=i*step;peak=v
        if start is not None:
            peak=max(peak,float(v))
            if v<release:
                events.append({'start':start,'end':(i-1)*step+window,'confidence':peak});start=None
    if start is not None:events.append({'start':start,'end':(len(scores)-1)*step+window,'confidence':peak})
    return [x for x in merge(events,gap) if x['end']-x['start']>=min_duration]

def fraction(intervals,start,end):
    return sum(max(0,min(end,x['end'])-max(start,x['start'])) for x in intervals)/max(.001,end-start)

def finite(value,label):
    if not isinstance(value,(int,float)) or not math.isfinite(value):raise ValueError(f'{label} must be finite')
