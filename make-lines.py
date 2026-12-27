"""Extract service patterns and metro segments from Spojenka GTFS."""
import zipfile,io,csv,sys,json,collections
from pathlib import Path
archive=zipfile.ZipFile(sys.argv[1])
def rows(table):
    return csv.DictReader(io.TextIOWrapper(archive.open(table+'.txt'),encoding='utf-8-sig'))
stops={r['stop_id']:r for r in rows('stops')}
routes={r['route_id']:r for r in rows('routes') if r['is_substitute_transport']!='1'}
trips={r['trip_id']:r['route_id'] for r in rows('trips') if r['route_id'] in routes}
ids={}
stations=[]
for key,r in stops.items():
    if not r['stop_lat'] or not r['stop_lon']:continue
    ids[key]=len(stations)
    stations.append([round(float(r['stop_lat']),6),round(float(r['stop_lon']),6),r['stop_name'][:60]])
patterns=collections.Counter()
last=None
def flush():
    if last in trips and len(seq)>1:patterns[(trips[last],tuple(seq))]+=1
for row in csv.reader(io.TextIOWrapper(archive.open('stop_times.txt'),encoding='utf-8-sig')):
    trip,stop=row[:2]
    if trip!=last:
        flush()
        seq=[]
        last=trip
    if trip not in trips or stop not in stops:continue
    key=stops[stop]['parent_station'] or stop
    if key not in ids:key=stop
    if key in ids and (not seq or ids[key]!=seq[-1]):seq.append(ids[key])
flush()
used=sorted(set(x for _,seq in patterns for x in seq))
index={k:i for i,k in enumerate(used)}
lines=[]
for (rid,seq),count in patterns.most_common():
    r=routes[rid]
    lines.append([r['route_short_name'] or rid,int(r['route_type']),[index[x] for x in seq]])
out=Path('atlas-build')
out.mkdir(exist_ok=True)
metro={}
for name,mode,seq in lines:
    if mode==1:
        for i,j in zip(seq,seq[1:]):
            a,b=sorted([i,j])
            metro[(name,a,b)]=[name,[stations[used[a]][:2],stations[used[b]][:2]]]
(out/'metro.mjs').write_text('export default '+json.dumps(list(metro.values()),ensure_ascii=False,separators=(',',':'))+';',encoding='utf8')
