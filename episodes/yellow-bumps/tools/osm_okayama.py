# Build the Okayama OSM extract from the downloaded API tiles (ODbL).
# usage: python3 -I tools/osm_okayama.py OSM_DIR
import sys, os
OSM=sys.argv[1]
import xml.etree.ElementTree as ET, glob, json
nodes={}; ways={}; rels=[]
for f in sorted(glob.glob(os.path.join(OSM,'t_*.osm'))):
    r=ET.parse(f).getroot()
    for n in r.iter('node'): nodes[n.get('id')]=(float(n.get('lon')),float(n.get('lat')))
    for w in r.iter('way'):
        tags={t.get('k'):t.get('v') for t in w.iter('tag')}
        ways[w.get('id')]=([nd.get('ref') for nd in w.iter('nd')],tags)
    for rl in r.iter('relation'):
        tags={t.get('k'):t.get('v') for t in rl.iter('tag')}
        if tags.get('natural')=='water' or tags.get('waterway')=='riverbank' or tags.get('water')=='river':
            rels.append(([m.get('ref') for m in rl.iter('member') if m.get('type')=='way' and m.get('role')=='outer'],tags))
def line(ids):
    pts=[nodes[i] for i in ids if i in nodes]
    out=[]
    for p in pts:
        q=[round(p[0],5),round(p[1],5)]
        if not out or abs(q[0]-out[-1][0])+abs(q[1]-out[-1][1])>0.00008: out.append(q)
    if pts: 
        q=[round(pts[-1][0],5),round(pts[-1][1],5)]
        if out[-1]!=q: out.append(q)
    return out
D={'trunk':[],'primary':[],'secondary':[],'tertiary':[],'rail':[],'river':[],'water':[]}
for wid,(nd,t) in ways.items():
    h=t.get('highway')
    if h in ('trunk','primary','secondary','tertiary'): D[h].append({'ref':t.get('ref'),'p':line(nd)})
    elif t.get('railway')=='rail' and t.get('service') is None: D['rail'].append({'p':line(nd)})
    elif t.get('waterway')=='river': D['river'].append({'p':line(nd)})
    elif t.get('natural')=='water' and t.get('water') in ('river',None) and len(nd)>20: D['water'].append({'p':line(nd)})
seen=set()
for mem,t in rels:
    for m in mem:
        if m in ways and m not in seen: seen.add(m); D['water'].append({'p':line(ways[m][0])})
school=[ (nd,t) for nd,t in ways.values() if t.get('name')=='岡山県立岡山盲学校'][0]
pts=[nodes[i] for i in school[0] if i in nodes]
D['school']=[round(sum(p[0] for p in pts)/len(pts),5),round(sum(p[1] for p in pts)/len(pts),5)]
D['schoolOutline']=line(school[0])
D['station']=[133.91783,34.66541]
D['monument']=[133.95204,34.66916]
D['signals']=[133.9524,34.6695]
D['castle']=[133.93627,34.66480]
D['bbox']=[133.905,34.6425,133.965,34.6925]
D['credit']='© OpenStreetMap contributors (ODbL), extract of 2026-12-20'
for k,v in D.items(): print(k, len(v) if isinstance(v,list) else v)
json.dump(D,open(os.path.join(OSM,'okayama.json'),'w'),separators=(',',':'))
import os;print(os.path.getsize(os.path.join(OSM,'okayama.json')))
# distances
import math
def km(a,b): 
    kx=math.cos(math.radians(34.67))*111.32; return math.hypot((a[0]-b[0])*kx,(a[1]-b[1])*110.57)
print('station->monument km',km(D['station'],D['monument']),'school->monument',km(D['school'],D['monument']))
