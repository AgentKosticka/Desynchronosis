"""Build offline Android data from the Czech Geofabrik OSM extract. Requires osmium and shapely."""
from pathlib import Path
import collections,json,sys
import osmium as osm
from shapely import wkb
from shapely.geometry import LineString
out=Path('atlas-build')
out.mkdir(exist_ok=True)
def write(name,value):
    f=out/(str(name)+'.mjs')
    f.write_text('// © OpenStreetMap contributors · ODbL 1.0\nexport default '+json.dumps(value,separators=(',',':'),ensure_ascii=False)+';',encoding='utf8')
tags={('aeroway','aerodrome'):0,('natural','peak'):8,('leisure','park'):10,
 ('tourism','theme_park'):11,('tourism','zoo'):12,('tourism','aquarium'):13,('leisure','golf_course'):14,
 ('tourism','museum'):15,('amenity','cinema'):16,('amenity','hospital'):17,('amenity','library'):18,
 ('diplomatic','consulate'):19,('railway','station'):22,('railway','halt'):22,('railway','tram_stop'):22,
 ('natural','water'):27,('waterway','river'):27,('railway','subway_entrance'):22}
points=collections.defaultdict(list)
regions=collections.defaultdict(list)
roads=collections.defaultdict(list)
factory= osm.geom.WKBFactory()
def coords(ring):
    return [[round(y,5),round(x,5)] for x,y in ring.coords]
def tiles(bounds):
    x,y,X,Y=bounds
    for a in range(int(y*4),int(Y*4)+1):
        for b in range(int(x*4),int(X*4)+1):
            yield f'{a}_{b}'
def contour(poly):
    return [coords(poly.exterior)]+[coords(r) for r in poly.interiors]
def save():
    for k,v in points.items():write('p'+str(k),sorted(v))
    for k,v in regions.items():write('a'+str(k),v)
    for k,v in roads.items():write('s'+k,v)
    write('index',{'points':list(points),'regions':list(regions),'roads':list(roads)})
    print('points', {k:len(v) for k,v in points.items()},'admin',{k:len(v) for k,v in regions.items()},'street tiles',len(roads),flush=True)
def extract():
    f= osm.FileProcessor(sys.argv[1]).with_locations('sparse_mem_array').with_areas(osm.filter.TagFilter(*tags,('boundary','administrative')))
    f.with_filter(osm.filter.TagFilter(*tags,('boundary','administrative'),*[('highway',k) for k in ('residential','service','pedestrian','primary','secondary','tertiary','unclassified','living_street','footway','path','cycleway','steps','trunk')]))
    for o in f:
        t=o.tags
        name=t.get('name:cs') or t.get('name') or ''
        if o.is_relation():continue
        if o.is_area() and t.get('boundary')=='administrative':
            level=t.get('admin_level')
            if level not in ('2','4','6','8','10') or not name:continue
            try:g=wkb.loads(factory.create_multipolygon(o),hex=True).simplify(.00012)
            except Exception:continue
            for poly in getattr(g,'geoms',[g]):
                x,y,X,Y=poly.bounds
                regions[int(level)].append([name,[y,x,Y,X],contour(poly)])
            continue
        if o.is_way() and t.get('highway') and name and len(o.nodes)>1:
            try:line=wkb.loads(factory.create_linestring(o),hex=True).simplify(.00004)
            except Exception:continue
            for key in tiles(line.bounds):roads[key].append([name,coords(line)])
            continue
        k=next((tags[(key,t.get(key))] for key in ('amenity','tourism','leisure','railway','natural','waterway','aeroway','diplomatic') if (key,t.get(key)) in tags),None)
        if k is None:continue
        if k==0 and not (t.get('iata') and t.get('aerodrome:type')!='military'):continue
        if k==27 and (not name or t.get('water')=='pool'):continue
        if k==22 and t.get('station')=='subway':pass
        try:
            if o.is_area():
                p=wkb.loads(factory.create_multipolygon(o),hex=True).representative_point()
                lat,lon=p.y,p.x
            elif o.is_node():lat,lon=o.location.lat,o.location.lon
            elif o.is_way() and not o.is_closed():
                p=wkb.loads(factory.create_linestring(o),hex=True).interpolate(.5,normalized=True)
                lat,lon=p.y,p.x
            else:continue
        except Exception:continue
        points[k].append([round(lat,6),round(lon,6),name or 'OSM '+o.type_str()+str(o.id)])
    save()
if __name__=='__main__':extract()

