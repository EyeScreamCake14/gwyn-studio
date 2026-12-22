"""Decode a delivery, verify its frame clock and audio, and build review sheets."""
import json, subprocess as sp, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from motion import zones, observe, findings
def output(*args):
    return sp.check_output([str(a) for a in args])
def require(value, reason):
    if not value: raise ValueError(reason)
movie=Path(sys.argv[1])
plan=json.loads(Path(sys.argv[2] if len(sys.argv)>2 else 'assets/timing.json').read_text())
areas=zones(plan)
hands=None
if any('gesture' in z for z in plan.get('review', [])):
    import hand_review
    hands=hand_review.selections(plan)
n,fps=plan['durationInFrames'],plan['fps']
dest=Path('review')/movie.stem
dest.mkdir(exist_ok=True,parents=True)
s=json.loads(output('ffprobe','-v','error','-show_streams','-of','json',movie))['streams']
v=next(t for t in s if t['codec_type']=='video')
a=next(t for t in s if t['codec_type']=='audio')
require(v['width']*16==9*v['height'] and v['codec_name']=='h264' and v['pix_fmt']=='yuv420p','Picture format')
require(v['avg_frame_rate']==f'{fps}/1' and int(v['nb_frames'])==n,'Frame rate or count')
require(a['codec_name']=='aac' and abs(float(a['duration'])-n/fps)<=1/fps+.002,'Check audio tail')
pts=sorted(float(x) for x in output('ffprobe','-v','error','-select_streams','v:0','-show_packets','-show_entries','packet=pts_time','-of','csv=p=0',movie).decode().strip().splitlines())
require(len(pts)==n and max(abs(t-i/fps) for i,t in enumerate(pts))<.001,'Timestamp jump')
def sound_digest(p):
    return output('ffmpeg','-v','error','-xerror','-i',p,'-map','0:a:0','-f','hash','-hash','sha256','-').decode().strip()
digest=sound_digest(movie)
require(digest==sound_digest('assets/sound.m4a'),'Audio differs from approved mix')
cuts={q['cut'] for q in plan['scenes']} | set(plan.get('internalCuts',[]))
# Inspect a quarter second on both sides, including the entire six-frame blend.
pad=max(6,round(fps*.25))
review=[(max(0,k-pad),min(n,k+pad+1)) for k in sorted(cuts)]
review += [(max(0,r['start']-pad),min(n,r['end']+pad)) for r in plan.get('review',[])]
review.append((max(0,n-5),n))
selection=set(i for lo,hi in review for i in range(lo,hi))
flags=[]
metrics=[]
prev=None
prev2=None
sheet=None
count=page=0
def save():
    sheet.save(dest/('strip-%03d.jpg'%page),quality=93)
p=sp.Popen(['ffmpeg','-v','error','-xerror','-i',str(movie),'-map','0:v:0','-vf','scale=135:240','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
for i in range(n):
    raw=p.stdout.read(240*135*3)
    require(len(raw)==240*135*3,'Incomplete frame '+str(i))
    a8=np.frombuffer(raw,dtype=np.uint8).reshape(240,135,3)
    light=a8.mean(axis=2,dtype=np.float32)
    diff=float(abs(light-prev).mean()) if prev is not None else 0
    back=float(abs(light-prev2).mean()) if prev2 is not None else 0
    metrics.append(diff)
    observe(areas,i,light,prev)
    if light.std()<3: flags.append([i,'near-solid image'])
    if i not in cuts and i>0:
        if diff<.008:flags.append([i,'possible hold'])
        if i>1 and i-1 not in cuts and diff>3 and back<diff*.42:flags.append([i-1,'possible one-frame reversal'])
    prev2,prev=prev,light
    if i in selection:
        if count%40==0:
            if count:save()
            page+=1
            sheet=Image.new('RGB',(8*135,5*258))
        x,y=(count%8)*135,((count//8)%5)*258
        sheet.paste(Image.fromarray(a8),(x,y))
        ImageDraw.Draw(sheet).text((x+4,y+241),f'{i}   {i/fps:.2f}s',fill='white')
        count+=1
if sheet is not None:save()
require(not p.stdout.read(1) and p.wait()==0,'MP4 decode error or extra frame')
for i,d in enumerate(metrics):
    if i not in cuts and d>max(15,3.5*np.median(metrics[max(0,i-5):i+6])):flags.append([i,'possible abrupt motion'])
flags.extend(findings(areas,metrics))
# Keep every cut visible to reviewers even if it is an expected edit.
boundaries=[{'frame':i,'seconds':round(i/fps,4),'delta':metrics[i]} for i in sorted(cuts) if i]
report={'step8':{'state':'pending','fps':fps,'movie':movie.name},'windows':areas,'cuts':boundaries,'handleFrames':pad,'sheets':page,'sha256':hashlib.sha256(movie.read_bytes()).hexdigest(),'frames':n,'seconds':n/fps,'approvedAudio':digest,'reviewFrames':count,'flags':sorted(flags),'manual':'Pending visual and listening review. Inspect flagged frames with handles and document decisions separately.'}
if hands is not None:
    report['gestures']=hand_review.sheets(movie,dest,hands,report['sha256'])
    print(report['gestures']['sheets'],'hand sheets for manual review in',dest/'gestures.json')
(dest/'report.json').write_text(json.dumps(report,indent=2))
for f,issue in sorted(flags):print(f'{f/fps:.3f}s  frame {f}  {issue}')
print('Step 9 evidence ready in',dest/'report.json','· review decisions still pending')
print(movie,n,'frames verified.',len(flags),'review flags.',count,'review frames.',dest)
