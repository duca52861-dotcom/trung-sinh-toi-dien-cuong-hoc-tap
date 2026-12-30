#!/usr/bin/env python3
"""Decode the entire loop. Inspect timing, neighboring steps, direction and local discontinuities."""
import argparse, collections, json, statistics, subprocess as sp, sys
from fractions import Fraction
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('movie',type=Path)
p.add_argument('--frames',type=int)
p.add_argument('--roi',action='append',default=[],metavar='LABEL:X,Y,W,H',help='Named region, normalized to the displayed image. Repeatable.')
p.add_argument('--sheet',type=Path,help='New JPEG or PNG contact sheet with the wrap in playback order')
p.add_argument('--allow-holds',action='store_true',help='Permit intentional repeated steps inside the loop')
a=p.parse_args()
if a.sheet and (a.sheet.exists() or a.sheet.suffix.lower() not in ('.png','.jpg','.jpeg')): p.error('Choose a new .jpg or .png sheet path')
meta=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
        'stream=width,height,avg_frame_rate,codec_name,pix_fmt,nb_frames,duration:frame=best_effort_timestamp_time',
        '-of','json',str(a.movie)]))
if not meta.get('streams'):sys.exit('No video stream')
s=meta['streams'][0]
w,h=int(s['width']),int(s['height'])
fps=float(Fraction(s['avg_frame_rate']))
pts=[float(f['best_effort_timestamp_time']) for f in meta['frames']]
def diff(x,y):return sum(abs(a-b) for a,b in zip(x,y))/len(x)
sw=min(256,w,round(320*w/h));sw=max(sw,4)
sh=max(4,round(sw*h/w))
def box(label,x,y,r,s):
    if not (label and 0<=x<1 and 0<=y<1 and 0<r<=1 and 0<s<=1 and x+r<=1.00001 and y+s<=1.00001):
        p.error('Invalid normalized ROI')
    left,top=int(x*sw),int(y*sh)
    return (label,3*left,top,3*max(left+1,round((x+r)*sw)),max(top+1,round((y+s)*sh)))
regions=[]
for val in a.roi:
    try:
        name,coords=val.split(':',1)
        regions.append(box(name,*map(float,coords.split(','))))
    except (ValueError,TypeError):p.error('--roi format is label:x,y,width,height, each between 0 and 1')
grid=[box(f'{j+1},{k+1}',j/8,k/6,1/8,1/6) for j in range(8) for k in range(6)]
frame_size=sw*sh*3
cmd=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-i',str(a.movie),'-map','0:v:0',
    '-vf',f'scale={sw}:{sh}:flags=area,format=rgb24','-fps_mode','passthrough','-f','rawvideo','pipe:1']
head=[]; tail=collections.deque(maxlen=6)
with sp.Popen(cmd,stdout=sp.PIPE) as proc:
    first=prev=proc.stdout.read(frame_size)
    if len(first)!=frame_size:sys.exit('No full frame')
    head.append(first);tail.append(first);changes=[]
    while True:
        frame=proc.stdout.read(frame_size)
        if not frame:break
        if len(frame)!=frame_size:sys.exit('Incomplete frame')
        if len(head)<6:head.append(frame)
        tail.append(frame)
        # Sparse RGB samples during playback, complete spatial coverage at the boundary.
        changes.append(diff(prev[::7],frame[::7]))
        prev=frame
    if proc.wait():sys.exit('Decoder error')
n=len(changes)+1
if n<3:sys.exit('Need at least three frames')
if (a.frames is not None and n!=a.frames) or n!=len(pts):sys.exit(f'Unexpected count {n}')
if max(abs(pts[i]-pts[0]-i/fps) for i in range(n))>max(.0002,.024/fps):sys.exit('Cadence error')
def extract(frame,region):
    if not region:return frame
    _,x0,y0,x1,y1=region
    return b''.join(frame[y*sw*3+x0:y*sw*3+x1] for y in range(y0,y1))
issues=[]
def local(region=None):
    half=min(6,max(2,n//2))
    clip=[extract(f,region) for f in list(tail)[-half:]+head[:half]]
    steps=[diff(x,y) for x,y in zip(clip,clip[1:])]
    seam=steps.pop(half-1)
    near=statistics.median(steps)
    # Compare the seam's change in velocity against changes one step earlier/later.
    def bend(i):
        return sum(abs(x-2*y+z) for x,y,z in zip(clip[i-1],clip[i],clip[i+1]))/len(clip[i])
    curv=max(bend(half-1),bend(half))
    flank=[bend(j) for j in range(1,len(clip)-1) if j not in (half-1,half)]
    base=statistics.median(flank) if flank else curv
    return dict(seam=round(seam,4),near=round(near,4),ratio=round(seam/max(.001,near),4),
        bend=round(curv,4),neighbor_bend=round(base,4))
whole=local()
med=statistics.median(changes);p95=sorted(changes)[int(.95*len(changes))]
seam=whole['seam'];near=whole['near']
duplicates=[i for i,x in enumerate(changes,1) if x==0]
if not any(changes) or seam==0:issues.append('still or duplicate endpoint')
if duplicates and not a.allow_holds:issues.append('repeated interior frames')
if seam>max(near*1.9,p95*1.5,.75) or (near>.3 and seam<.23*near):issues.append('unusual wrap speed')
if n>=12 and whole['bend']>max(whole['neighbor_bend']*3,.95) and whole['bend']>near*.8:issues.append('abrupt change of direction')
if n>=12 and max(changes)>max(4.5*p95,5.):issues.append('interior spike at frame '+str(changes.index(max(changes))+1))
def jumped(r):
    return (r['seam']>max(3*r['near']+1.0,2.5) or
            r['bend']>max(3.6*r['neighbor_bend']+1.3,3.8) and r['bend']>r['near']*1.4)
named={v[0]:local(v) for v in regions}
alerts=[]
if n>=12:
    for v in grid:
        r=local(v)
        if jumped(r): alerts.append((v[0],r))
    if alerts:issues.append('local discontinuity in 8x6 grid')
    for name,r in named.items():
        if jumped(r):issues.append('region '+name)
if a.sheet:
    # Concat the last three frames and first three without reordering either segment.
    count=min(3,n//2)
    scale='scale=360:-2:flags=lanczos'
    fx=f'[0:v]split=2[t][h];[t]trim=start_frame={n-count},setpts=PTS-STARTPTS,{scale}[a];[h]trim=end_frame={count},setpts=PTS-STARTPTS,{scale}[b];[a][b]concat=n=2:v=1:a=0,tile={count}x2'
    sp.run(['ffmpeg','-nostdin','-v','error','-n','-i',str(a.movie),'-filter_complex',fx,'-frames:v','1','-q:v','2',str(a.sheet)],check=True)
print(json.dumps(dict(size=[w,h],frames=n,fps=fps,seconds=round(n/fps,4),codec=s['codec_name'],pixels=s['pix_fmt'],
      median=round(med,4),p95=round(p95,4),peak=round(max(changes),4),seam=seam,near=near,seam_ratio=whole['ratio'],
      bend=whole['bend'],neighbor_bend=whole['neighbor_bend'],duplicate_steps=len(duplicates)+int(seam==0),
      duplicate_indices=duplicates[:12],regions=named,grid_alerts=alerts[:8],issues=issues),ensure_ascii=False))
if issues:sys.exit('Review required: '+', '.join(issues))
