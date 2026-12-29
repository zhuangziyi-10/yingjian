from project import *
import jobs,webbrowser,secrets,threading,traceback,mimetypes,urllib.parse
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
PORT=18763
HOST='127.0.0.1:'+str(PORT)
ORIGIN='http://'+HOST
secret=secrets.token_hex(24)
lock=threading.Lock()
def waveform(d):
    import numpy as np,wave
    try:
        with wave.open(str(d/'mix.wav')) as w:
            x=np.frombuffer(w.readframes(6432000),dtype='<i2').reshape(3216,-1)
            return (np.abs(x.astype(np.int32)).max(axis=1)/32768).round(3).tolist()
    except Exception:return []
def index():
    return [dict(id=d.name,**jsonfile(d/'project.json')) for d in DATA.iterdir() if re.fullmatch('rong|[a-f0-9]{32}',d.name) and (d/'project.json').is_file()]
def project(pid):
    require(re.fullmatch('rong|[a-f0-9]{32}',pid) and (DATA/pid/'project.json').is_file(),'找不到工程')
    return DATA/pid
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,data,status=200,mime='application/json; charset=utf-8'):
        if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def file(self,p,download=False):
        if not p.is_file():return self.send({},404)
        n=p.stat().st_size
        a,b=0,n-1
        ranges=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
        if ranges:
            a=int(ranges[1]);b=min(int(ranges[2] or b),b)
            if a>b:return self.send({},416)
        self.send_response(206 if ranges else 200)
        if ranges:self.send_header('Content-Range',f'bytes {a}-{b}/{n}')
        self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Length',str(b-a+1))
        self.send_header('Content-Type',mimetypes.guess_type(str(p))[0] or 'application/octet-stream')
        self.send_header('Cache-Control','no-cache')
        if download:self.send_header('Content-Disposition','attachment; filename="'+p.name+'"')
        self.end_headers()
        with open(p,'rb') as f:
            f.seek(a)
            while a<=b:
                part=f.read(min(256*1024,b-a+1))
                if not part:break
                self.wfile.write(part);a+=len(part)
    def do_GET(self):
        try:
            require(self.headers.get('Host')==HOST,'请从本机启动')
            path=self.path.partition('?')[0]
            if path=='/':
                return self.send((ROOT/'web/index.html').read_text('utf-8-sig').replace('@TOKEN@',secret).encode(),mime='text/html; charset=utf-8')
            if path in ['/app.js','/actions.js','/style.css']:return self.file(ROOT/'web'/path[1:])
            if path=='/favicon.ico':return self.send(b'',204,'image/x-icon')
            if path=='/health':return self.send(dict(app='RongDirectorV01'))
            if self.headers.get('Sec-Fetch-Site','same-origin') not in ('same-origin','none'):return self.send({},403)
            parts=path.strip('/').split('/')
            d=project(parts[0])
            if len(parts)==2 and parts[1]=='source.mp4' and source(d):return self.file(source(d))
            if len(parts)==2 and parts[1] in [n+'.png' for n in TEX]:return self.file(d/parts[1],True)
            if len(parts)==3:
                _,k,n=parts
                if (k=='thumb' and re.fullmatch('[a-z0-9]+.jpg',n)) or (k=='textures' and re.fullmatch('[a-f0-9]{32}.png',n)) or (k=='output' and re.fullmatch(r'Rong_[0-9a-f_-]+\.mp4',n)):
                    return self.file(d/k/n,'download' in self.path)
            self.send({},404)
        except (ConnectionError,BrokenPipeError):pass
        except Exception as e:self.send(dict(error=str(e)),400)
    def do_POST(self):
        try:
            require(self.headers.get('Host')==HOST and self.headers.get('X-Director')==secret and self.headers.get('Origin',ORIGIN)==ORIGIN,'请重新打开本地编辑器')
            size=int(self.headers['Content-Length'])
            action=self.path.partition('?')[0]
            require(0<=size<=({'/import':420,'/texture':35}.get(action,2)*1024**2),'上传文件过大')
            if action=='/import':
                k=int(self.headers['X-Zip'])
                require(0<k<=130*1024**2 and k<=size,'ZIP 大小无效')
                archive=io.BytesIO(self.rfile.read(k))
                pid=uuid.uuid4().hex
                video=DATA/(pid+'.tmp') if size>k else None
                try:
                    if video:
                        with video.open('wb') as w:
                            left=size-k
                            while left:
                                part=self.rfile.read(min(left,1024**2))
                                if not part:raise ValueError('上传中断')
                                w.write(part);left-=len(part)
                    initproject(pid,archive,video,urllib.parse.unquote(self.headers['X-Title']) or '新工程')
                finally:
                    if video:video.unlink(missing_ok=True)
                return self.send(dict(pid=pid))
            body=self.rfile.read(size)
            if action=='/texture':return self.send(upload(project(self.headers['X-Project']),body))
            o=json.loads(body)
            if action=='/projects':return self.send(index())
            d=project(o['pid'])
            if action=='/load':
                return self.send(dict(wave=waveform(d),name=jsonfile(d/'project.json')['name'],shots=SHOTS,tex=TEX,video=bool(source(d)),stills=(d/'thumb/s22.jpg').is_file(),edits=jsonfile(d/'edits.json',[]),active=jobs.running if jobs.busy() else None,files=sorted([p.name for p in (d/'output').glob('*.mp4')],reverse=True)))
            if action=='/job':
                job=jobs.jobs[o['key']]
                if o.get('cancel'):job['cancel']=True
                return self.send(job)
            edits=validate(d,o.get('edits',[]))
            if action=='/save':
                with lock:write(d/'edits.json',edits)
                return self.send(dict(ok=True))
            if action=='/frame':
                i=int(o['i'])
                require(0<=i<N,'无效帧号')
                with lock:
                    if jobs.busy():return self.send(dict(error='导出结束后可刷新预览'),409)
                    pending=jobs.pool.submit(jobs.preview,d,edits,i)
                return self.send(pending.result(),mime='image/jpeg')
            if action=='/export':
                a,b=int(o['a']),int(o['b'])
                require(0<=a<=b<N,'时间范围有误')
                with lock:return self.send(jobs.submit(d,edits,a,b))
            self.send({},404)
        except ConnectionError:pass
        except Exception as e:
            traceback.print_exc()
            self.send(dict(error=str(e)[:450]),400)
def run():
    if (ROOT.parent/'容_代码与素材.zip').is_file():default()
    import urllib.request
    try:srv=ThreadingHTTPServer(('127.0.0.1',PORT),Handler)
    except OSError:
        with urllib.request.urlopen(ORIGIN+'/health',timeout=2) as r:require(json.load(r).get('app')=='RongDirectorV01','本机 18763 端口正被其他软件占用')
        webbrowser.open(ORIGIN);return
    print('Director V0.1  '+ORIGIN+'  |  Ctrl+C to stop',flush=True)
    if '--silent' not in sys.argv:webbrowser.open(ORIGIN)
    try:srv.serve_forever()
    except KeyboardInterrupt:pass
if __name__=='__main__':run()



