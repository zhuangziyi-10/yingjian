"""RONG | offscreen renderer. python film.py test / full / <time> ..."""
import sys,time,os,math,json,subprocess
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
import moderngl as gl
import imageio_ffmpeg as ff
import boat,captions
from math import sin,cos,exp
mode='app'
root=Path(__file__).resolve().parent
dataDir=Path(os.environ['RONG_DATA'])
W,H=(3840,1608) if mode in ['full','bench','still'] else (1920,804)
FPS=24
g=gl.create_standalone_context(require=330)
print(g.info['GL_RENDERER'],flush=True)
src=lambda s:(root/s).read_text('utf8')
vert="""#version 330
in vec2 uv;out vec2 st;
void main(){st=uv*.5+.5;gl_Position=vec4(uv,0.,1.);}"""
def prog(name,vs=None):
    return g.program(vertex_shader=src(vs+'.vert') if vs else vert,fragment_shader=src(name+'.frag'))
scene=prog('scene')
a=prog('boat','boat')
b=prog('spark','spark')
post=prog('post')
def params(prog,**kwargs):
    for k,v in kwargs.items():
        if k in prog: prog[k].value=v
buf=g.buffer(np.array([[-1,-1],[1,-1],[-1,1],[1,1]],'f'))
canvas=g.vertex_array(scene,[(buf,'2f','uv')])
fin=g.vertex_array(post,[(buf,'2f','uv')])
vessel=g.vertex_array(a,[(g.buffer(boat.model()),'4f','data')])
rng=np.random.default_rng(47)
dust=g.vertex_array(b,[(buf,'2f','uv'),(g.buffer(rng.random((12000,4),dtype='f')),'4f /i','randoms')])
def tex(image):
    im=Image.open(dataDir/(image+'.png')).convert('RGB')
    v=g.texture(im.size,3,im.tobytes(),alignment=1)
    v.repeat_x=v.repeat_y=False
    v.build_mipmaps()
    return v
images=[tex(s) for s in 'morning cave heaven night storm face back hands deep cave vortex eye calligraphy'.split()]
noise=g.texture((512,512),2,rng.integers(0,256,(512,512,2),dtype='u1').tobytes())
noise.filter=gl.LINEAR,gl.LINEAR
actorTex=g.texture((W,H),4,dtype='f2')
actorTex.repeat_x=actorTex.repeat_y=False
boatbuf=g.framebuffer([actorTex])
ms=g.framebuffer([g.renderbuffer((W,H),4,samples=4,dtype='f2')],g.depth_renderbuffer((W,H),samples=4))
color=g.texture((W,H),4,dtype='f2')
color.repeat_x=color.repeat_y=False
stage=g.framebuffer([color])
final=g.framebuffer([g.texture((W,H),4)])
sub=g.texture((W,H//9),2)
cache={}
params(scene,plate=0,noiseTex=1,actor=2,second=3)
params(a,noiseTex=1)
params(b,noiseTex=1,actor=2)
params(post,img=4,caption=5,seal=6,noiseTex=1)
# time, plate, lens and framing, boat x, scale & angle, weather, particles
cuts=[
(0,9,(1.12,.5,.5),(1.43,.5,.46),None,.0,[(0,162,.51)]),
(6.16,1,(1.85,.51,.35),(1.105,.5,.48),None,.2,[(0,390,.47)]),
(11.17,1,(1.72,.516,.712),(2.31,.501,.782),None,.18,[(1,138,.27),(0,265,.51)]),
(14.07,0,(1.03,.50,.502),(1.29,.54,.595),(.227,.431,.082,.13,.075,.671),.05,[(0,96,.37)]),
(20.0,6,(1.03,.504,.488),(1.14,.536,.498),None,0.,[(0,118,.42)]),
(23.22,3,(1.47,.65,.573),(1.11,.536,.518),(.296,.395,.164,.114,.34,1.09),.02,[(0,176,.35)]),
(29.92,8,(1.04,.49,.486),(1.31,.53,.606),None,0.,[(1,510,.61),(0,620,.41)]),
(36.73,8,(1.68,.64,.44),(1.41,.63,.525),None,0.,[(1,195,.56),(0,921,.58)]),
(42.44,7,(1.17,.472,.525),(1.03,.51,.50),None,0.,[(0,112,.51)]),
(47.78,0,(1.46,.54,.646),(1.77,.596,.692),(.41,.507,.106,.152,.32,.06),.22,[(0,188,.52)]),
(52.1,2,(1.92,.491,.575),(1.23,.5,.427),None,.53,[(0,1833,.84),(2,1600,.24)]),
(57.41,7,(1.61,.526,.49),(1.28,.505,.522),None,.32,[(0,397,.76),(6,667,.56),(9,6600,.78)]),
(62.36,4,(1.047,.51,.496),(1.31,.473,.542),(.62,.53,.088,.152,.13,.78),1.,[(2,3700,.61),(0,895,.9)]),
(67.38,2,(1.55,.502,.657),(1.012,.50,.505),(.476,.506,.186,.085,.69,1.06),.77,[(9,8000,.94),(3,5601,.64),(2,1929,.28),(0,1540,.79)]),
(74.23,10,(1.21,.5,.5),(2.46,.5,.50),None,.91,[(8,4051,.91)]),
(78.4,8,(1.31,.55,.389),(1.72,.601,.607),None,.42,[(0,2617,.54),(1,691,.76)]),
(85.81,10,(2.44,.50,.50),(1.48,.50,.5),None,1.,[(8,3880,.77)]),
(91.96,2,(1.063,.494,.521),(1.636,.501,.678),(.463,.52,.092,.154,.61,.047),.85,[(9,8900,.83),(3,5170,.75),(2,1175,.23)]),
(98.02,3,(1.83,.718,.513),(1.356,.613,.53),None,.14,[(0,187,.41)]),
(103.37,5,(1.027,.504,.498),(1.536,.419,.379),None,0.,[(4,102,.32),(2,331,.18),(0,154,.32)]),
(109.12,11,(1.004,.50,.50),(1.58,.532,.452),None,.0,[(0,42,.17)]),
(114.83,3,(1.79,.535,.596),(1.014,.504,.5),(.413,.469,.168,.092,.22,.79),.048,[(5,1520,.73),(4,1520,.90),(0,391,.65)]),
(129.9,3,(1.014,.504,.5),(1.014,.504,.5),None,0.,[]),
(134.,0,None,None,None,None,None)]
def ease(x):
    x=max(0,min(x,1));return x*x*(3-2*x)
replacement=None
active=None
def frame(t,ed=None):
    global replacement,active
    ed=ed or {}
    def val(name,default=0):return ed.get(name,default)
    j=max(i for i,shot in enumerate(cuts) if shot[0]<=t)
    start,kind,c1,c2,boatdata,wild,effects=cuts[j]
    local=t-start;dur=cuts[j+1][0]-start
    p=local/dur
    f=.35*p+.65*ease(p)
    mix=lambda v,w:v*(1-f)+w*f
    z,x,y=[mix(u,v) for u,v in zip(c1,c2)]
    z*=val('zoom',1)
    x+=val('cx')
    y+=val('cy')
    wild*=val('wind',1)
    y+=.0034*sin(1.17*t)+wild*.0029*sin(5.3*t)
    h=[.824,.809,.811,.682,.73,.67,.523,.52,.65,.65,.65,.65][kind]
    lake=.5+(h-y)*z
    if boatdata:
        xl,xr,sl,sr,al,ar=boatdata
        bx,scale,theta=mix(xl,xr),mix(sl,sr),mix(al,ar)
        bx+=val('boatX')
        scale*=val('size',1)
        theta+=val('angle')
        by=min(.859,lake+.051+scale*.375)+(.0025+.012*wild)*sin(t*2.3)+.0014*cos(t*4.9)
    else:bx,by,scale,theta=0.,0.,0.,0.
    flick=1.-.84*(ease((t-21.)/.19)-ease((t-21.53)/.23)+ease((t-22.09)/.22)-ease((t-22.58)/.23)+ease((t-112.36)/.21)-ease((t-113.)/.27)+ease((t-113.53)/.25)-ease((t-114.)/.2))
    lamp=flick*(.94+.075*sin(t*6.06)+.037*sin(14.3*t))
    lamp*=val('lamp',1)
    prop=dict(kind=kind,shot=j,tim=t,progress=p,local=local,zoom=z,center=(x,y),shore=h,lake=lake,wild=wild,angle=theta,vessel=(bx,by,scale,0.),rock=(.013+.079*wild)*sin(t*2.3+.71)+.012*sin(3.88*t),pitch=.087+.032*sin(1.43*t),lamp=lamp,arm=-.064+.094*sin(t*1.47)+.05*wild)
    if j==10:prop["center"]=(x,max(y,.5/z+.001))
    path=ed.get('path')
    if path and path!=active:
        if replacement is not None: replacement.release()
        with Image.open(path) as source:
            rep=source.convert("RGBA")
            replacement=g.texture(rep.size,4,rep.tobytes(),alignment=1)
            replacement.repeat_x=replacement.repeat_y=False
            replacement.build_mipmaps()
        active=path
    texture=ed.get('texture','')
    strength=val('opacity',1) if path else 0.
    idxTex=12 if texture=='calligraphy' else kind
    ratio=(replacement.width/replacement.height)/(images[idxTex].width/images[idxTex].height) if path else 1.
    sc=val("texSize",1)
    if val('fit')=='contain':sx,sy=min(1.,ratio),min(1.,1./ratio)
    elif val('fit')=='stretch':sx,sy=1.,1.
    else:sx,sy=max(1.,ratio),max(1.,1./ratio)
    (replacement if path else images[0]).use(7)
    for shader,on in [(scene,idxTex!=12),(post,idxTex==12)]:
        params(shader,extraImg=7,extraMix=strength if on else 0.,extraRect=(.5+val("texX"),.5+val("texY"),sx*sc,sy*sc))
    noise.use(1)
    if scale>0.:
        ms.use();ms.clear(0.,0.,0.,0.,depth=1.0)
        g.enable_only(gl.DEPTH_TEST)
        params(a,**prop);vessel.render()
        g.copy_framebuffer(boatbuf,ms)
    g.enable_only(0)
    images[kind].use(0);actorTex.use(2);images[0].use(3)
    stage.use()
    params(scene,**prop)
    canvas.render(gl.TRIANGLE_STRIP)
    g.enable_only(gl.BLEND);g.blend_func=gl.ONE,gl.ONE
    params(b,**prop,fov=z)
    for fx,count,w in effects:
        count=min(12000,round(count*val('particles',1)))
        if count<1:continue
        params(b,fx=fx,weight=w*val('spark',1))
        dust.render(gl.TRIANGLE_STRIP,instances=count)
    if 5.47<t<6.15:
        params(b,fx=7,weight=1-ease((t-5.61)/.51))
        dust.render(gl.TRIANGLE_STRIP,instances=447)
    g.enable_only(0)
    color.build_mipmaps(max_level=7);color.use(4)
    idx,data,opacity=captions.subtex(t,W,H,cache)
    if data:sub.write(data)
    sub.use(5);images[-1].use(6)
    final.use()
    fade=ease(t/1.08)*(1.-ease((t-125.53)/2.94))
    fade*=1.-.875*exp(-abs(t-78.43)*6.4)
    flash=.72*exp(-abs(t-6.15)*8.5)+.95*exp(-abs(t-67.36)*9.8)+.33*exp(-abs(t-52.1)*10.)+.27*exp(-abs(t-91.963)*8.)
    params(post,tim=t,fade=fade,sub=opacity*val("sub",1),flash=flash,exposure=val("light",1))
    fin.render(gl.TRIANGLE_STRIP)
    return final.read(components=4,alignment=1)
