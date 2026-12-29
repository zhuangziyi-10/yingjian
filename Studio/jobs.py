from project import *
import concurrent.futures,threading,importlib,traceback
pool=concurrent.futures.ThreadPoolExecutor(1)
running=None
renderer=None
current=None
jobs={}
def engine(d):
    global renderer,current
    if current!=d:
        os.environ['RONG_DATA']=str(d)
        if renderer:
            renderer.g.release()
            sys.modules.pop('captions',None)
            sys.modules.pop('render',None)
        renderer=importlib.import_module('render')
        current=d
    return renderer
def preview(d,edits,i):
    img=engine(d).frame(i/24,values(d,edits,i))
    b=io.BytesIO()
    Image.frombytes('RGBA',(1920,804),img).convert('RGB').save(b,'JPEG',quality=94,subsampling=0)
    return b.getvalue()
def stills(d):
    for index,s in enumerate(SHOTS):
        t=(s['start']+s['end'])//2
        im=Image.open(io.BytesIO(preview(d,[],t)))
        im.resize((320,134),Image.Resampling.LANCZOS).save(d/'thumb'/('s%d.jpg'%index),quality=88)
def export(d,edits,lo,hi,key):
    j=jobs[key]
    filename=time.strftime('Rong_%m%d_%H%M%S_')+f'{lo}-{hi}_{key[:5]}.mp4'
    file=d/'output'/filename
    temp=d/(key+'.mp4')
    original=source(d)
    proc=decoder=None
    log=d/(key+'.log')
    try:
        with open(log,'wb') as err:
            count=hi-lo+1
            use_source=bool(original and lo==0 and hi==N-1 and edits)
            j['phase']='载入渲染引擎'
            r=engine(d)
            if use_source:
                decoder=subprocess.Popen([FF,'-loglevel','error','-i',str(original),'-an','-vf','scale=1920:804:in_color_matrix=bt709:out_range=pc','-f','rawvideo','-pix_fmt','rgba','-'],stdout=subprocess.PIPE,stderr=err)
            cmd=[FF,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1920x804','-framerate','24','-i','-',
                 '-ss',str(lo/24),'-t',str(count/24),'-i',str(d/'mix.wav'),'-map','0:v','-map','1:a',
                 '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','16','-threads','6','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
                 '-c:a','aac','-b:a','224k','-movflags','+faststart',str(temp)]
            proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=err)
            j['phase']='正在生成画面'
            for idx in range(lo,hi+1):
                if j.get('cancel'):raise ValueError('已取消导出')
                ed=values(d,edits,idx)
                raw=None
                if decoder:
                    raw=decoder.stdout.read(1920*804*4)
                    require(len(raw)==1920*804*4,'原片帧数不匹配')
                if ed or raw is None:raw=r.frame(idx/24,ed)
                proc.stdin.write(raw)
                j.update(done=idx-lo+1)
            j['phase']='封装音画'
            proc.stdin.close()
            require(proc.wait()==0,'视频编码失败')
            if decoder:require(decoder.wait()==0,'原片解码失败')
            temp.replace(file)
            write(file.with_suffix('.json'),dict(edits=edits,start=lo,end=hi))
            j.update(phase='导出完成',file=filename)
    except Exception as e:
        traceback.print_exc()
        detail=log.read_text('utf8',errors='replace')[-230:] if log.exists() else ''
        j.update(error=str(e)+' '+detail)
    finally:
        for p in (proc,decoder):
            if p and p.poll() is None:p.kill();p.wait()
        temp.unlink(missing_ok=True)
        if not j.get('error'):log.unlink(missing_ok=True)
        j['finished']=True
def submit(d,edits,a,b):
    global running
    require(not busy(),'已有渲染任务')
    key=uuid.uuid4().hex
    jobs[key]=dict(phase='准备导出',done=0,total=b-a+1,pid=d.name,key=key)
    running=key
    pool.submit(export,d,edits,a,b,key)
    return jobs[key]
def busy():return running and not jobs[running].get('finished')

