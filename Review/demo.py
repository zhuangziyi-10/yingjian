from pathlib import Path
import sys
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'lib'))
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg
v=imageio_ffmpeg.write_frames(str(root/'demo.mp4'),(1280,720),fps=10,codec='libx264',output_params=['-movflags','+faststart'])
v.send(None)
for i,(title,line) in enumerate([('季度项目回顾','客户名称   明川科技'),('工作进展','本月已完成首轮测试'),('下一步计划','项目代号   青松计划'),('联系方式','demo@example.com')]):
    im=Image.new('RGB',(1280,720),'#102e36')
    d=ImageDraw.Draw(im)
    def label(x,y,t,size,color='white'):
        d.text((x,y),t,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',size),fill=color)
    label(80,65,'STUDIO   /   0'+str(i+1),28,'#79e6bc')
    label(80,225,title,76)
    label(82,370,line,42,'#d3f8eb')
    for j in range(6):
        x=770+j*74
        y=450-55*j
        d.rounded_rectangle((x,y,x+52,590),26,fill=['#20505a','#27646b','#338080','#4ba298','#6bcaaf','#a6f2c4'][j])
    label(80,610,'内部演示     /     虚构数据',24,'#a4c7ce')
    for _ in range(30): v.send(im.tobytes())
v.close()
