import os,sys,hashlib,json,zipfile,re,io,uuid,shutil,math,time,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parent
ENG=ROOT/'engine'
DATA=ROOT/'data'
DATA.mkdir(exist_ok=True)
sys.path[:0]=[str(ROOT/'lib'),str(ENG)]
from PIL import Image,ImageOps
import imageio_ffmpeg
FF=imageio_ffmpeg.get_ffmpeg_exe()
Image.MAX_IMAGE_PIXELS=36000000
SHOTS=json.loads((ENG/'shots.json').read_text('utf8'))
TEX=dict(morning='晨雾山水',cave='金脉洞窟',heaven='倒悬金海',night='月夜灯屋',storm='风暴群山',face='人物侧脸',back='提灯背影',hands='掌心',deep='深水',vortex='漩涡',eye='眼睛特写',calligraphy='片名书法')
HASH=json.loads((ENG/'hashes.json').read_text())
N=3216
def jsonfile(path,default=None):
    return json.loads(path.read_text('utf8')) if path.exists() else default
def write(path,obj):
    tmp=path.with_suffix('.'+uuid.uuid4().hex+'.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False),'utf8')
    tmp.replace(path)
def require(ok,msg):
    if not ok:raise ValueError(msg)
def fmt(t):return f'{t//1440:02d}:{t//24%60:02d}:{t%24:02d}'
def tiny(src,dst):
    with Image.open(src) as im:
        im.thumbnail((345,171))
        im.convert('RGB').save(dst,'JPEG',quality=88)
def initproject(folder,archive,mp4=None,name='容'):
    dst=DATA/folder
    if dst.exists():return dst
    tmp=DATA/('tmp_'+uuid.uuid4().hex)
    tmp.mkdir()
    try:
        for part in ['thumb','textures','output']:(tmp/part).mkdir()
        with zipfile.ZipFile(archive) as z:
            entries=z.infolist()
            require(len(entries)<500,'工程文件太多')
            ids={Path(i.filename).name:i for i in entries if not i.is_dir()}
            def get(n,limit):
                require(n in ids and ids[n].file_size<=limit,'缺少或无法读取 '+n+'，请选择《容》原版代码 ZIP')
                return z.read(ids[n])
            for n,h in HASH.items():
                raw=get(n,200000).decode('utf-8-sig').replace('\r','').encode()
                require(hashlib.sha256(raw).hexdigest()==h,'此版本代码尚未适配，未执行导入的脚本。请使用《容》原版工程。')
            for n in TEX:
                src=tmp/(n+'.png')
                src.write_bytes(get(n+'.png',25000000))
                tiny(src,tmp/'thumb'/(n+'.jpg'))
            (tmp/'mix.wav').write_bytes(get('mix.wav',110000000))
            (tmp/'script.json').write_bytes(get('script.json',100000))
            jsonfile(tmp/'script.json')
        if mp4:
            raw=subprocess.run([FF,'-hide_banner','-i',str(mp4)],capture_output=True).stderr.decode('utf8','replace')
            dur=re.search(r'Duration: (\d+):(\d+):([\d.]+)',raw)
            require(dur and abs(int(dur[1])*3600+int(dur[2])*60+float(dur[3])-134)<.05 and re.search('Video: h264.*24 fps',raw),'附带视频须为同版《容》134 秒、24 fps、H.264 MP4。也可只导入 ZIP。')
            if folder!='rong':shutil.copyfile(mp4,tmp/'source.mp4')
        write(tmp/'project.json',dict(name=name[:45],created=time.time(),version=1))
        tmp.rename(dst)
        return dst
    except Exception:
        shutil.rmtree(tmp,ignore_errors=True)
        raise
def source(d):
    p=ROOT.parent/'容_轻量版.mp4' if d.name=='rong' else d/'source.mp4'
    return p if p.exists() else None
def default():
    return initproject('rong',ROOT.parent/'容_代码与素材.zip',ROOT.parent/'容_轻量版.mp4' if (ROOT.parent/'容_轻量版.mp4').exists() else None)
def upload(d,buf):
    with Image.open(io.BytesIO(buf),formats=['PNG','JPEG','WEBP']) as im:
        require(im.width*im.height<=36000000,'贴图过大，建议长边不超过 4096 像素')
        a=ImageOps.exif_transpose(im).convert('RGBA')
        a.thumbnail((4096,4096),Image.Resampling.LANCZOS)
        id=uuid.uuid4().hex
        loc=d/'textures'/(id+'.png')
        a.save(loc,compress_level=2)
        tiny(loc,d/'thumb'/(id+'.jpg'))
        return dict(id=id,w=a.width,h=a.height)
LIMITS={'zoom':(.65,2.4),'cx':(-.45,.45),'cy':(-.45,.45),'size':(.1,2.7),'boatX':(-.7,.7),'angle':(-1.6,1.6),'lamp':(0,3),'particles':(0,3),'spark':(0,3),'wind':(0,3),'light':(.1,2.5),'sub':(0,1),'texX':(-1,1),'texY':(-1,1),'texSize':(.05,4),'opacity':(0,1)}
def validate(d,edits):
    require(isinstance(edits,list) and len(edits)<=500,'最多支持 500 个片段')
    for e in edits:
        a,b,fade=e['a'],e['b'],e['fade']
        require(all(type(v)==int for v in (a,b,fade)) and 0<=a<=b<N and 0<=fade<=240,'区间无效')
        values=e['v']
        for k,x in values.items():
            require(k in LIMITS and LIMITS[k][0]-.00001<=float(x)<=LIMITS[k][1]+.00001 and type(x) in (float,int),'参数错误 '+k)
        if e.get('id'):
            id=e['id']
            require(re.fullmatch('[a-f0-9]{32}',id) and (d/'textures'/(id+'.png')).is_file(),'未找到贴图')
            require(e['texture'] in TEX and e['fit'] in ['cover','contain','stretch'],'贴图设置无效')
    return edits
def values(d,edits,i):
    v={}
    for e in edits:
        a,b=e['a'],e['b']
        if i<a or i>b:continue
        f=min(e['fade'],(b-a)//2)
        x=min(i-a,b-i)/f if f else 1
        w=x*x*(3-2*x) if x<1 else 1
        if e.get('id'):
            v.update(path=str(d/'textures'/(e['id']+'.png')),texture=e['texture'],fit=e['fit'],opacity=w*e['v'].get('opacity',1))
            for k in ('texSize','texX','texY'):v[k]=e['v'].get(k,0 if k!='texSize' else 1)
        for k,t in e['v'].items():
            if k.startswith('tex') or k=='opacity':continue
            u=v.get(k,0 if k in ('cx','cy','angle','boatX') else 1)
            v[k]=u+(t-u)*w
    return v

