"""Archive comparable May–August Labour Force Survey rates for students aged 15–24."""
import argparse
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import zipfile

from public_download import download_bytes

ROOT=Path(__file__).resolve().parents[1]
SETTINGS=json.loads((ROOT/'summer.json').read_text())
OUTPUT=ROOT/'web/data'
MEASURES=['Unemployment rate','Employment rate','Participation rate']
FIELDS=['Estimate','Standard error of estimate','Standard error of year-over-year change']
HEADERS=['REF_DATE','GEO','DGUID','Labour force characteristics','Students','Gender','Age group',
         'Statistics','UOM','UOM_ID','SCALAR_FACTOR','SCALAR_ID','VECTOR','COORDINATE','VALUE',
         'STATUS','SYMBOL','TERMINATED','DECIMALS']


def require(ok,msg):
    if not ok:
        raise ValueError(msg)


def cell(value,status):
    if not value:
        require(status in ['x','F','..','...'],'Unexpected missing rate')
        return status
    require(status in ['','E','p','r','A','B','C','D'],'New quality flag')
    n=float(value)
    require(0<=n<=100,'Out-of-range rate')
    return [n,status] if status else n


def extract(stream):
    require(next(csv.reader([next(stream).decode('utf-8-sig')]))==HEADERS,'Review student table schema')
    months=tuple(m.encode() for m in SETTINGS['months'])
    metrics=tuple(('"' + k + '"').encode() for k in MEASURES)
    records={}
    for raw in stream:
        if raw[6:8] not in months or b'"Total - Gender","15 to 24 years"' not in raw:
            continue
        if not any(key in raw for key in metrics):
            continue
        r=next(csv.reader([raw.decode()]))
        date,place,_,measure,group,gender,age,kind,units=r[:9]
        require(len(r)==len(HEADERS) and units=='Percent' and r[10]=='units' and not r[16] and not r[17]
                and r[18]=='1' and gender=='Total - Gender' and age=='15 to 24 years','Unexpected series')
        slot=MEASURES.index(measure)*len(FIELDS)+FIELDS.index(kind)
        point=records.setdefault(place,{}).setdefault(group,{}).setdefault(date,[None]*9)
        require(point[slot] is None,'Duplicate observation')
        point[slot]=cell(r[14],r[15])
    require('Canada' in records and 'New Brunswick' in records and len(records)>=11,'Missing province')
    groups=sorted(records['Canada'])
    require({'Returning students','Other students','Non-students'}.issubset(groups),'Missing group')
    latest=max(records['Canada']['Returning students'])
    dates=[f'{year}-{m}' for year in range(SETTINGS['start'],int(latest[:4])+1)
           for m in SETTINGS['months'] if f'{year}-{m}'<=latest]
    for source in records.values():
        require(sorted(source)==groups,'Missing population')
        for series in source.values():
            require(sorted(series)==dates,'Incomplete history')
            require(all(None not in point[::3] for point in series.values()),'Missing indicator')
    return {'through':latest,'dates':dates,'groups':groups,'measures':MEASURES,'fields':FIELDS,'records':records}


def save(data,archive,output,checked=None):
    path=output/'summer.json'
    previous=json.loads(path.read_text()) if path.exists() else {}
    editions=list(previous.get('editions',[]))
    content=(json.dumps(data,separators=(',',':'),ensure_ascii=False,sort_keys=True)+'\n').encode()
    filename='summer/'+hashlib.sha256(content).hexdigest()[:20]+'.json'
    if editions:
        require(editions[-1]['through']<=data['through'],'Source regressed')
    if not editions or filename!=editions[-1]['file']:
        editions.append({'file':filename,'captured':datetime.now(timezone.utc).date().isoformat(),
                         'through':data['through'],'start':data['dates'][0],'sha256':hashlib.sha256(archive).hexdigest(),
                         'download':SETTINGS['zip']})
    record={**SETTINGS,'through':data['through'],'editions':editions,'checked':checked or previous.get('checked')}
    target=output/filename
    target.parent.mkdir(exist_ok=True,parents=True)
    if target.exists():
        require(target.read_bytes()==content,'Edition hash mismatch')
    else:
        tmp=target.with_suffix('.tmp')
        tmp.write_bytes(content)
        tmp.replace(target)
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(record,indent=2)+'\n')
    tmp.replace(path)
    print(len(data['dates']),'summer months through',data['through'],'|',len(editions),'saved editions')


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--zip',type=Path)
    args=cli.parse_args()
    blob=args.zip.read_bytes() if args.zip else download_bytes(SETTINGS['zip'],limit=120_000_000,timeout=180)
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        require(z.getinfo('14100286.csv').file_size<2_500_000_000,'Review input size')
        with z.open('14100286.csv') as stream:
            data=extract(stream)
    save(data,blob,OUTPUT,None if args.zip else datetime.now(timezone.utc).date().isoformat())
