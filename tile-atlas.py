"""Prepare data shared by Android and the Worker. Run after make-atlas.py and make-lines.py."""
from pathlib import Path
import json,collections
source=Path('atlas-build')
out=Path('app/src/main/assets/geo')
out.mkdir(exist_ok=True)
keys=[]
def write(key,data):
    (out/(key+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    keys.append(key)
for f in source.glob('*.mjs'):
    k=f.stem
    if k in ('index','lines'):continue
    data=json.loads(f.read_text('utf8').split('export default ')[1].rstrip(';'))
    if k not in ('a6','a8','a10'):
        write(k,data)
        continue
    tiles=collections.defaultdict(list)
    for i,(name,(y,x,Y,X),rings) in enumerate(data):
        for a in range(int(y*2),int(Y*2)+1):
            for b in range(int(x*2),int(X*2)+1):
                tiles[f'{k}_{a}_{b}'].append([name,[y,x,Y,X],rings,i])
    for key,features in tiles.items():write(key,features)
write('keys',keys)
print(len(keys),'files')
