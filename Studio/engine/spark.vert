#version 330
uniform int fx,shot;
uniform float tim,lake,local,weight,fov,wild;
in vec2 uv;
in vec4 randoms;
out vec2 v;
out vec3 color;
out float h;
#define T tim
#define S smoothstep
const vec3 gold=vec3(1.,.507,.104),blue=vec3(.56,.89,.96);
void main(){
 vec4 r=randoms;vec2 q=r.xy;
 float z=r.z,s=r.w;
 float b=.5+.5*sin(T*(.77+z*2.4)+s*48.);
 vec2 sz=vec2(.003);
 v=uv;h=s;
 color=gold;
 if(fx==0||fx==1){
 z=fract(z+T*.025);
 float sc=1./(.24+z*2.2);
 q=vec2(fract(r.x+.018*T*sc+.029*sin(T*.81+s*55.)),fract(r.y-(fx==1?.098:.028)*T*sc+.023*cos(T*1.1+z*9.5)));
 q=(q-.5)*1.16+.5;
 sz=vec2((.0024+s*s*.0078)*sc);
 color=(fx==0?gold:blue)*(.22+.76*b)*S(.0,.09,z)*(1.-S(.9,1.,z))*weight;
 h=sc;
 }
 if(fx==2){
 float sp=(.29+z)*(.7+wild);
 q=vec2(fract(r.x+T*.046*sp),fract(r.y+T*.75*sp));
 sz=vec2(.00087+.0012*s,.016+.072*z*z);
 color=mix(blue,gold,s)*weight*(.06+.25*z)*(.32+b);
 }
 if(fx==3){
 float a=r.x*6.283185+T*(.25+.48*r.z);
 float rad=.105+.938*r.y;
 float k=fract(s-.112*T);
 vec3 p=vec3(rad*cos(a),.4-k,rad*sin(a));
 float iz=1./(1.38+p.z);
 q=.5+vec2(p.x*.58,p.y*.92)*iz;
 sz=vec2(.0018+.008*r.z*r.z)*iz;
 h=iz;
 color=gold*weight*(.6+b*1.2)*S(.0,.11,k)*(1.-S(.84,1.,k));
 }
 if(fx==4||fx==5){
 float rise=S(114.9,125.1,T);
 float speed=(.015+.015*r.y);
 float x=fract(r.x+.024*sin(2.7*z+.61*T)+.018*T);
 float y=fract(r.y+speed*(T-115.));
 float d=pow(r.z,2.);
 float scale=(.0024+d*.016)*fov;
 float strength=S(115.+7.4*s,116.+7.4*s,T);
 if(shot==20)strength=S(110.+4.2*s,111.+4.2*s,T);
 if(shot==18)strength=.17;
 if(shot==19)strength=S(103.+6.*s,104.2+6.*s,T);
 float yy=lake-.024-y*y*(.033+.745*rise)+.028*sin(6.28*x*3.+T*.5)-.014*d;
 if(shot==19||shot==20)yy=.52-y*y*.446;
 q=vec2(x,yy);
 if(shot==19)q.x=.553+x*.458;
 if(shot==20)q.x=.725+x*.289;
 float limit=(1.-S(.87,.996,y))*S(.01,.145,y);
 float flick=1.-.83*(S(122.1,122.43,T)-S(122.9,123.15,T)+S(124.,124.34,T)-S(124.8,125.1,T));
 float guard=.24+.76*S(.036,.126,abs(x-.49)+abs(yy-.72)*.48);
 sz=vec2(scale*2.09,scale*2.82);
 h=d;
 color=vec3(1.,.28+.23*r.y,.042+.11*r.y)*weight*strength*guard*(.69+.42*b)*flick*limit;
 if(fx==5){
 q.y=lake+(lake-yy)*.68;
 sz=vec2(scale*1.99,scale*5.2);
 color*=.47;
 }
 }
 if(fx==6){
 float a=r.y*4.2+T*.68;
 float phase=fract(r.w+T*(.12+.16*r.y));
 q=vec2(.52+.38*(r.x-.5)+.028*sin(a),-.06+phase*1.25);
 sz=vec2(.002,.005+.014*r.x)*(.52+z);
 color=gold*(.44+b)*weight;
 }
 if(fx==7){
 float phase=fract(s+.31*T);
 q=vec2(.5+(.11+.23*r.z)*phase*cos(6.28*r.x),.75+phase*phase*.98-phase*(.76+r.y*.55));
 sz=vec2(.003+.0055*z);
 color=blue*weight*(1.-phase)*(.5+.61*b);
 }
 if(fx==9){
 float k=floor(r.w*16.);
 float seed=fract(sin((k+11.)*331.)*2123.);
 float w=fract(r.x+T*(.15+seed*.035)+r.z*.036);
 float a=w*5.98+seed*6.283;
 float side=k<8.?-1.:1.;
 float height=.05+.8*seed;
 float depth=1.-w;
 vec2 target=shot==11?vec2(.52,.49):vec2(.50,lake-.053);
 vec2 src=vec2(.5+side*(.48+.6*seed),height-.38);
 q=mix(src,target,w);
 q+=vec2(sin(a+T*.73)*.095,cos(a+T*.64)*.256)*sin(w*3.14159);
 q+=vec2(.015*cos(r.z*18.+T*.6),.021*sin(r.y*8.+T))*depth*depth;
 q.y+=.007*sin(a*5.+T+3.*r.z);
 float glow=.36+.64*pow(.5+.5*cos(19.*w-7.*T+seed*3.),5.);
 sz=vec2(.00135+.0033*r.y*r.y)*(.65+depth*1.51);
 color=gold*weight*(.35+1.4*b)*glow*(1.-S(.90,1.,w));
 if(shot==11)color*=S(57.42,58.21,T);
 if(shot==13)color*=1.-S(70.,73.91,T);
 }
 if(fx==8){
 float rad=.148+1.23*fract(r.x-T*.121);
 float phi=r.y*6.283+rad*3.5+T*(1.02+.27*s);
 q=.5+rad*vec2(cos(phi)/2.39,sin(phi));
 sz=vec2(.0025+.005*s*s);
 color=mix(gold,blue,r.z*r.z)*weight*(.27+b)*S(.148,.35,rad)*(1.-S(.78,1.365,rad));
 }
 vec2 xy=uv*sz;
 if(fx==2)xy.x+=.146*xy.y;
 gl_Position=vec4((q+xy/vec2(2.39,1.))*2.-1.,0.,1.);
}
