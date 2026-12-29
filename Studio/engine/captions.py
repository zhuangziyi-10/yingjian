import json
from pathlib import Path
from PIL import ImageFont,Image,ImageDraw,ImageFilter
text=json.load(open(__import__('os').environ['RONG_DATA']+'/script.json',encoding='utf8'))
cues=[]
for i,(start,d,note,rows) in enumerate(text):
    for j,(a,b,txt) in enumerate(rows):
        def cue(s,e,t): cues.append([start+s,start+e,t.strip('。，')])
        split={(0,2):(7.7,4),(1,1):(4.35,6),(1,4):(17.55,10),(2,0):(3.6,12),(4,1):(4.47,4),(4,2):(10.9,7),(5,2):(7.25,6),(5,5):(18.2,6)}
        if (i,j) in split:
            sec,ix=split[i,j]
            if (i,j)==(1,4):sec,ix=18.03,txt.rfind('，')
            if (i,j)==(2,0):sec,ix=3.7,txt.rfind('，')
            if (i,j)==(5,5):sec,ix=18.14,txt.find('，')
            cue(a,sec,txt[:ix])
            cue(sec,b,txt[ix:])
        else: cue(a,b,txt)
def subtex(t,w,h,cache):
    size=(w,h//9)
    for i,(a,b,line) in enumerate(cues):
        a+=.0
        b=min(b+.29,cues[i+1][0] if i<len(cues)-1 else 126.04)
        if a<=t<b:
            if i in cache: return i,cache[i],min((t-a)*12,(b-t)*12,1.)
            k=2
            im=Image.new('L',(k*size[0],k*size[1]))
            draw=ImageDraw.Draw(im)
            font=ImageFont.truetype('C:/Windows/Fonts/NotoSerifSC-VF.ttf',round(h*.043*k))
            try: font.set_variation_by_axes([540])
            except Exception: pass
            box=draw.textbbox((0,0),line,font=font)
            pos=((im.width-box[0]-box[2])//2,(im.height-box[3]-box[1])//2)
            draw.text(pos,line,255,font=font)
            edge=im.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3.6))
            shadow=im.filter(ImageFilter.GaussianBlur(12.5)).point(lambda x:min(168,x*5))
            from PIL import ImageChops
            sh=ImageChops.lighter(edge,shadow)
            data=Image.merge('LA',(im,sh)).resize(size,Image.Resampling.LANCZOS).tobytes()
            cache[i]=data
            return i,data,min((t-a)*12,(b-t)*12,1.)
    return -1,None,0.
if __name__=='__main__':
    for i in cues:print(round(i[0],2),round(i[1],2),i[2])
