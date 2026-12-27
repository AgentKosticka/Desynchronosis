"""Build the bundled stop index from the Spojenka national GTFS archive."""
import csv, io, json, zipfile, collections, sys
from pathlib import Path
archive = zipfile.ZipFile(sys.argv[1])
def rows(table):
    return csv.DictReader(io.TextIOWrapper(archive.open(table+'.txt'),encoding='utf-8-sig'))

stops = {r['stop_id']:r for r in rows('stops')}
routes = {r['route_id']:int(r['route_type']) for r in rows('routes') if r['is_substitute_transport']!='1'}
trips = {r['trip_id']:r['route_id'] for r in rows('trips') if r['route_id'] in routes}
services = collections.defaultdict(set)
for row in csv.reader(io.TextIOWrapper(archive.open('stop_times.txt'),encoding='utf8')):
    trip, stop = row[:2]
    if trip in trips and stop in stops:
        parent=stops[stop]['parent_station'] or stop
        if not stops[parent]['stop_lat'] or not stops[parent]['stop_lon']: parent=stop
        if stops[parent]['stop_lat'] and stops[parent]['stop_lon']:
            services[parent].add(trips[trip])
data=[]
for key, lines in services.items():
    r=stops[key]
    lat,lon=round(float(r['stop_lat']),6),round(float(r['stop_lon']),6)
    if not (48.5<=lat<=51.06 and 12.08<=lon<=18.87): continue
    modes={routes[line] for line in lines}
    buses=sum(routes[line] in (3,11) for line in lines)
    level=3 if modes & {1,2} or buses>=8 else 2 if 0 in modes or buses>=3 else 1
    data.append([lat,lon,r['stop_name'][:60],level])
data.sort()
print(collections.Counter(p[3] for p in data))
Path('app/src/main/assets/cz.mjs').write_text('export default '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';',encoding='utf8')
