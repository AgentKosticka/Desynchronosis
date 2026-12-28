"""Offline boundaries from czech.osm.pbf. © OpenStreetMap contributors, ODbL 1.0."""
import osmium as osm,json,collections
from shapely import wkb
from pathlib import Path
out=Path('app/src/main/assets/borders')
out.mkdir(exist_ok=True)
factory=osm.geom.WKBFactory()
groups=collections.defaultdict(list)
for o in osm.FileProcessor('czech.osm.pbf').with_locations('sparse_mem_array').with_areas(osm.filter.TagFilter(('boundary','administrative'))).with_filter(osm.filter.EntityFilter(osm.osm.AREA)):
 t=o.tags
 if t.get('boundary')!='administrative' or not t.get('name') or not t.get('admin_level','').isdigit():continue
 try:g=wkb.loads(factory.create_multipolygon(o),hex=True).simplify(.00012)
 except Exception:continue
 if g.is_empty:continue
 x,y,X,Y=g.bounds
 if X<12 or x>19 or y>51.1 or Y<48.5:continue
 coords=lambda r:[[round(b,5),round(a,5)] for a,b in r.coords]
 polys=[[coords(p.exterior)]+[coords(r) for r in p.interiors] for p in getattr(g,"geoms",[g])]
 groups[int(t['admin_level'])].append([t.get('name:cs') or t['name'],[y,x,Y,X],polys])
index=[]
def write(file,data): (out/(file+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
for level,items in sorted(groups.items()):
 print(level,len(items),[r[0] for r in items[:4]],flush=True)
 for j in range(0,len(items),60):
  key=f'{level}-{j//60}'
  chunk=items[j:j+60]
  write(key,[p for n,b,p in chunk])
  for i,(name,box,_) in enumerate(chunk):index.append([name,level,key,i,box])
write('index',index)
