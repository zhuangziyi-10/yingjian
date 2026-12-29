#version 330
in vec2 st;
out vec4 result;
uniform sampler2D plate,noiseTex,actor,second;

uniform sampler2D extraImg;
uniform float extraMix;
uniform vec4 extraRect;
vec3 layer(vec3 orig,vec2 uv,float lod){
 if(extraMix<0.0001)return orig;
 vec2 samplePt=(uv-extraRect.xy)/extraRect.zw+.5;
 if(any(lessThan(samplePt,vec2(0)))||any(greaterThan(samplePt,vec2(1))))return orig;
 vec4 pixel=textureLod(extraImg,samplePt,lod);
 return mix(orig,pixel.rgb,pixel.a*extraMix);
}

vec4 samplePlate(vec2 uv,float lod){
 return vec4(layer(textureLod(plate,uv,lod).rgb,uv,lod),1.);
}
uniform int kind,shot;
uniform float tim,local,progress,zoom,shore,lake,wild,angle,rock,pitch,lamp,arm;
uniform vec2 center;
uniform vec4 vessel;
#define T tim
#define S smoothstep
const float A=2.39;
const vec2 aspect=vec2(2.39,1.);
const vec3 G=vec3(1.,.529,.135),blue=vec3(.45,.88,1.);
vec2 co(vec2 p){return center+(p-.5)/zoom;}
vec2 view(vec2 p){return .5+(p-center)*zoom;}
float n(vec2 p){return textureLod(noiseTex,p/512.,0.).r;}
float n2(vec2 p){return textureLod(noiseTex,p/512.,0.).g;}
float fb(vec2 p){return .5*n(p)+.26*n(p*2.14)+.14*n2(p*4.43)+.074*n(p*9.03)+.043*n2(p*19.01);}
float cloud(vec2 p){float w=fb(p);return fb(p+vec2(4.3*w,1.8*fb(p+31.1)));}
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float gauss(vec2 a){return exp(-dot(a,a));}
mat2 rot(float v){return mat2(cos(v),sin(v),-sin(v),cos(v));}
float wave(vec2 p){
 vec2 q=p*vec2(2.,6.5);
 float z=.45*n(q+vec2(.31*T,-1.4*T))+.234*n2(q*1.95-vec2(.83*T,-2.*T))+.15*n(q*4.+T*vec2(-1.,2.3))+.087*n(q*7.9+T*vec2(.8,-2.73))+.055*n2(q*13.4+T*vec2(-1.2,-2.76));
 return z;
}
vec3 sky(vec2 p,float blur){
 vec2 uv=co(p);
 vec3 col=samplePlate(uv,blur).rgb;
 if(kind==1||kind==2||kind==3||kind==4||kind==0){
 vec2 m=uv*vec2(8.,12.)-vec2(.46*T,.1*T);
 float haze=cloud(m*vec2(.72,1.76));
 float f=1.-S(.01,.39,abs(uv.y-shore));
 col+=vec3(.144,.183,.167)*(haze-.29)*f;
 if(kind==1||kind==2||kind==4){
 float pro=kind==2?S(.56,.69,uv.x):S(.5,.7,1.-length(uv-vec2(.5,.34)));
 float vein=S(.03,.32,col.r-col.b)*S(.35,.77,col.r);
 float glow=sin(T*2.3+uv.x*9.+uv.y*5.)*.13+.023;
 col+=G*vein*(glow+.43*pow(n(uv*vec2(184.,50.)-vec2(0.,T*7.)),7.));
 if(kind==1){
 float fall=(1.-S(.003,.012,abs(uv.x-.509)))*S(.176,.212,uv.y);
 col+=blue*fall*(.34*n(uv*vec2(1830.,87.)-vec2(0.,T*21.))+.36*n(uv*vec2(880.,17.)-vec2(0.,T*5.))-.27);
 col+=blue*gauss((uv-vec2(.507,.796))*vec2(14.,16.))*.32*haze;
 }
 if(kind==2){
 float stre=fb(uv*vec2(230.,9.)-vec2(.13*T,T*3.));
 float rain=pow(n(uv*vec2(1270.,36.)-vec2(.03*T,11.*T)),4.);
 float gate=S(.18,.34,uv.y+abs(uv.x-.5)*.53)*(1.-S(.68,.81,uv.y));
 float msk=S(.02,.25,col.r-col.b)*S(.3,.68,col.r);
 col+=G*(stre-.44+rain*.53)*gate*msk*.69;
 float ray=(uv.x-.505)/(uv.y+.095);
 float rays=pow(fb(vec2(ray*12.,T*.48)),3.)*(.18+1.15*n(vec2(ray*79.,T*.43)));
 col+=G*(.034+.52*rays)*gate*exp(-abs(ray)*1.7);
 }
 if(kind==4){col+=vec3(.62,.8,.77)*(cloud(uv*vec2(18.,22.)-vec2(T*.55,T*.47))-.5)*.49*(1.-pro);}
 }
 if(kind==3||kind==0){
 vec2 house=kind==3?vec2(.836,.493):vec2(.639,.796);
 float blink=kind==3?S(23.4,24.,T)*(1.-S(24.8,25.,T))+.78*S(25.4,25.65,T)*(1.-S(26.4,26.7,T)):S(19.,19.5,T)*(1.-S(20.,20.42,T));
 vec2 q=(uv-house)*aspect;
 col+=G*((.36+blink)*exp(-length(q)*23.)+blink*exp(-length(q)*66.)*2.);
 col+=G*blink*gauss(q*vec2(6.5,365.))*.42;
 }
 }
 if(kind==2)col*=shot==17?vec3(.851,.639,.475):vec3(.883,.854,.818);
 if(kind==0)col*=.934;
 if(kind==3&&shot==21)col*=mix(.93,.556,S(114.,123.5,T));
 return max(col,0.);
}
vec3 river(vec2 p){
 vec3 col;
 float delta=p.y-lake;
 vec2 uv=co(p);
 if(delta<=0.)col=sky(p,0.);
 else{
 float d=delta+.022;
 float mag=(.46+.79*wild);
 vec2 proj=vec2((p.x-.5)*A,.68)*(.56/d);
 float w=wave(proj);
 float sx=wave(proj+vec2(.037,0.))-w;
 float sy=wave(proj+vec2(0.,.013))-w;
 vec2 dv=mag*vec2(sx*.39,sy*1.66+(w-.5)*.23)*S(0.,.19,delta);
 vec2 q=vec2(p.x,2.*lake-p.y)+dv;
 q.y=min(lake-.001,q.y);
 vec3 ref=samplePlate(co(q),min(4.,1.25+delta*5.)).rgb;
 vec3 nearCol=vec3(.013,.083,.087);
 col=mix(ref,nearCol,clamp(.04+d*1.24+.18*w,.02,.88));
 vec3 env=samplePlate(vec2(uv.x+dv.x*.32,clamp(shore+delta*.52+dv.y*.19,shore+.002,.998)),.3).rgb;
 col=mix(col,env,.36+.44*(1.-S(0.,.08,delta)));
 float spec=pow(sat(1.-abs(sy+.068)*4.6),9.)*S(.0,.065,delta);
 float track=exp(-45.*abs(uv.x-(kind==3?.585:kind==4?.71:.51)+dv.x));
 col+=mix(blue,G,float(kind==2||kind==4))*spec*(.026+track*.74)*(.7+wild);
 col+=vec3(.078,.133,.146)*sq(w)*(.29+.54*wild);
 if(kind==3){
 float signal=1.+2.*S(23.4,24.,T)*(1.-S(24.8,25.,T))+2.*S(25.4,25.65,T)*(1.-S(26.4,26.7,T));
 col+=G*signal*exp(-abs(uv.x+dv.x-.836)*138.)*exp(-delta*5.5)*(.27+spec*.71);}
 if(vessel.z>0.){
 float by=p.y-vessel.y;
 float bx=(p.x-vessel.x)*A;
 float cut=by+(w-.52)*.014*mag;
 if(cut>0.){
 vec2 b=vec2(p.x,2.*vessel.y-p.y)+dv*.68*S(0.,.08,by);
 vec4 a=texture(actor,b);
 col=mix(col,a.rgb*.63+nearCol*.5,a.a*exp(-by*3.)*.99);
 }
 float trace=abs(by)/vessel.z;
 col*=1.-exp(-trace*16.)*.52*(1.-S(1.8,3.4,abs(bx)/vessel.z));
 float cir=length(vec2(bx*.48,by*4.8))/vessel.z;
 col+=vec3(.19,.246,.226)*exp(-cir*.81)*S(.98,1.68,cir)*S(.35,.99,sin(cir*16.-T*4.+w*2.))*1.08;
 }}
 if(vessel.z>0.){
 vec4 a=texture(actor,p);
 float cut=S(-.001,.003,vessel.y-p.y+.0009*sin(p.x*100.+T*2.6));
 col=mix(col,a.rgb+.015,a.a*cut);
 float x=.646*cos(angle)+.26*sin(angle),y=1.282+arm;
 vec2 flen=vec2(x*cos(rock)-y*sin(rock),-y*cos(rock)-x*sin(rock))*vessel.z;
 vec2 dif=(p-vessel.xy)*aspect-flen;
 col+=lamp*G*(.56*exp(-length(dif)/vessel.z*2.95)+.26*gauss(dif/vec2(.099,.0029)));
 if(p.y>vessel.y)col+=G*lamp*.39*exp(-abs(dif.x+.012*(n(vec2(p.y*300.,T*3.))-.5))*155.-(p.y-vessel.y)*12.);
 }
 return col;
}
vec3 bubble(vec3 col,vec2 p,float r){
 vec2 a=p/r;float rad=dot(a,a);
 if(rad>1.)return col;
 vec3 no=vec3(a,sqrt(1.-rad)),rd=vec3(0.,0.,-1.);
 vec3 v=reflect(rd,no);
 vec3 refr=refract(rd,no,.749);
 vec2 u=vec2(.5,.56)-vec2(.51,1.18)*refr.xy;
 vec3 inside=textureLod(second,u,.7).rgb*vec3(.82,.93,.95);
 vec3 skycol=samplePlate(vec2(.5)+v.xy*vec2(.42,.5),1.).rgb;
 float f=pow(1.-no.z,2.1);
 vec3 diff=inside*(.78-.38*rad)+skycol*(.21+.9*f);
 diff+=G*pow(sat(dot(v,normalize(vec3(.65,-.84,.42)))),88.)*2.3;
 diff+=blue*pow(sat(dot(v,normalize(vec3(-.5,.73,-.72)))),48.)*1.7;
 diff+=blue*(.27+.24*v.x)*S(.89,.998,rad);
 return mix(col,diff,1.-S(.965,1.,rad));
}
vec3 drop(vec2 p){
 float time=T;
 vec2 pos=(p-.5)*aspect;
 float h=.676;float y= .085+.070*T+.217*sq(max(T-4.57,0.));
 vec3 col=samplePlate(co(p),5.6).rgb*.37;
 vec2 q=pos+vec2(0.,.5-y);
 float r=.102+.008*T;
 if(T<5.96 &&p.y<.765)col=bubble(col,q,r);
 if(p.y>h){
 vec2 a=vec2(pos.x,p.y-.776);a.y*=3.55;
 float dist=length(a);
 float wav=dist-max(T-5.49,0.)*.89;
 float rip=sin(wav*42.)*exp(-abs(wav+.21)*5.)*S(5.45,5.66,T);
 float wavelet=fb(a*vec2(5.,13.)-T*.51);
 vec2 samp=vec2(.5+.31*a.x,.5-a.y*.56)+vec2(.18,.33)*(rip+.32*(wavelet-.5));
 col=samplePlate(samp,3.).rgb*.53+blue*max(.0,rip)*.56;
 col+=G*exp(-abs(a.x)*6.)*(.18+.18*wavelet+.61*rip);
 if(T<5.64)col=bubble(col,vec2(pos.x+.006*(wavelet-.5),1.514-y-p.y+.07*(wavelet-.5)),r)*.75;
 }
 if(p.y>h&&p.y<.766&&T<5.75)col=bubble(col,q,r);
 col+=G*.36*exp(-abs(T-5.64)*5.)*gauss((p-vec2(.5,.76))*vec2(2.,3.));
 return col;
}
vec3 abyss(vec2 p){
 vec2 uv=co(p);
 vec3 col=samplePlate(uv,.0).rgb;
 vec2 u=(p-.5)*aspect;
 float ray=(p.x-.61)/(p.y+.56);
 float shafts=.33*sq(fb(vec2(ray*34.,T*.47)))+.09*n(vec2(ray*160.,T*.4));
 col+=blue*shafts*exp(-p.y*2.8);
 col+=vec3(.14,.28,.29)*pow(1.-S(.01,.28,uv.y),2.)*(wave(uv*19.7)-.53);
 float fill=shot==6?S(32.4,37.8,T):shot==15?S(79.1,86.2,T):0.;
 if(fill>.0){
 vec2 ph=vec2(u.x*3.,p.y*3.-fill*3.95);
 float val=cloud(ph+T*.08);
 float edge=val*1.65+fill*1.91-.72-p.y-abs(u.x)*.45;
 float dust=cloud(ph*1.75+val*3.7);
 vec3 mud=mix(vec3(.028,.037,.047),vec3(.65,.42,.166),sq(dust)*1.2);
 col=mix(col,mud,S(-.22,.23,edge)*.93);
 col+=G*exp(-abs(edge)*24.)*pow(dust,2.)*.91;
 }
 if(shot==6){
 float t=T-30.28;
 vec2 b=u-vec2(.08*sin(t*1.6),-.68+.36*t+.13*(1.-exp(-max(0.,t)*5.)));
 b=rot(t*1.8)*b/vec2(.085,.063);
 float h=length(b);
 if(h<1.){
 vec3 no=normalize(vec3(b,sqrt(1.-h*h)));
 vec3 v=reflect(vec3(0,0,-1),no);
 float ns=fb(b*4.8);
 col=vec3(.043,.061,.055)+vec3(.44,.66,.71)*pow(max(0.,dot(no,normalize(vec3(.8,-1.4,.27)))),3.)*(ns+.11);
 col+=G*S(.69,.74,ns)*1.2;
 col+=vec3(.23,.54,.6)*S(.92,1.,h)*.7;
 }
 }
 if(shot==7){
 float ti=T-38.12;
 vec2 z=u-vec2(-.437+.048*sin(6.*ti),-.72+ti*.58);
 vec2 sm=rot(ti*3.4)*z;
 float e0=abs(sm.x)/.079+abs(sm.y)/(.011+.013*(1.+cos(ti*7.)));
 if(e0<1.)col=mix(vec3(.011,.043,.048),vec3(.82,.86,.91),.076+.83*pow(.5+.5*cos(ti*7.),7.)+.37*S(.69,.98,e0));
 float age=T-39.42;
 vec2 b=u-vec2(.366-.068*sin(age*1.5),.77-age*.367);
 float radius=.054+.025*sin(.7*age);
 float l=length(b)/radius;
 if(l<1.&&age>0.){
 vec3 no=normalize(vec3(b/radius,sqrt(1.-l*l)));
 vec3 v=reflect(vec3(0.,0.,-1.),no);
 vec3 refl=samplePlate(vec2(.5)+v.xy*vec2(.39,.48),1.).rgb;
 col=refl*.34+(.51+.49*cos(vec3(1.,1.3,1.57)*v.z*7.+age*1.7))*.24;
 col+=blue*pow(sat(dot(v,normalize(vec3(.4,-.84,.3)))),37.)*2.4;
 col+=vec3(.61,.84,.94)*S(.937,1.,l)*.63;
 }
 vec2 p0=u-vec2(.15*sin(local*.95),-.31+local*.132);
 vec2 e=rot(.7+.58*sin(local*1.72))*p0/vec2(.145,.049+.027*sin(local*2.1));
 float k=abs(e.y-.15*sin(e.x*3.))+.82*pow(abs(e.x),1.58);
 if(k<.86){
 float str=abs(e.y-.15*sin(e.x*3.));
 float ve=abs(sin((e.x-str*.281)*27.));
 col=mix(vec3(.765,.21,.048),vec3(1.25,.786,.176),sat(.46*fb(e*6.)+.25*S(.91,.99,ve)+.7*S(.65,.86,k)+.72*(1.-S(.03,.075,str))));
 }
 }
 return col;
}
vec3 vortex(vec2 p){
 vec2 q=(p-.5)*aspect;
 float r=length(q);
 float ang=atan(q.y,q.x);
 float roll=shot==14?.03+.20*progress:-.19+.364*progress;
 vec2 uv=rot(roll)*q/(aspect*zoom)+.5;
 vec3 c=samplePlate(uv,0.).rgb;
 vec2 f=vec2(cos(ang),sin(ang));
 float current=fb(rot(T*-.54-r*4.)*f*vec2(11.,23.)+r*vec2(28.,13.)+T*.97);
 float current2=fb(rot(-T*.79-r*3.4)*f*39.+r*vec2(74.,117.)+T*1.12);
 float m=S(.09,.26,r)*S(.045,.36,c.r+c.b);
 c+=G*pow(max(0.,current-.22),3.)*m*.97;
 c+=vec3(.78,.91,.87)*(current2-.5)*m*.29;
 c*=.85+current*.28;
 if(shot==16)c=mix(vec3(.063,.046,.027),c,S(0.,.14,progress));
 return c;
}
vec3 closeup(vec2 p){
 vec2 uv=co(p);
 vec3 col=samplePlate(uv,0.).rgb;
 if(kind==6){
 vec2 q=(uv-vec2(.638,.652))*aspect;
 float l=lamp+.12*sin(T*8.)+.08*sin(T*12.47);
 col+=G*gauss(q*vec2(3.1,2.8))*.4*(l-.2);
 col*=1.-.31*(1.-l)*gauss(q*vec2(7.4,5.));
 if(uv.x>.746&&uv.y>.52)col+=blue*(wave(vec2(uv.x*13.,uv.y*17.))-.5)*.087;
 }
 if(kind==7){
 vec2 q=(uv-vec2(.524,.493))*vec2(5.9,8.);
 float fl=wave(uv*13.);
 col+=G*gauss(q)*(.32*(fl-.3)+.65*pow(fl,4.));
 float mask=S(.18,.45,col.r-col.b)*S(.64,.9,col.r);
 if(uv.y>.61)col+=G*mask*(n(uv*vec2(370.,29.)-vec2(.0,T*22.))-.39)*.52;
 }
 if(kind==11){
 vec2 d=(uv-vec2(.534,.411))*aspect;
 float lights=pow(fb(d*vec2(48.,26.)+vec2(-T*2.,T*.6)),2.);
 float gold=S(.08,.45,col.r-col.b);
 col+=G*gold*(lights*1.7-.5)*exp(-dot(d,d)*5.);
 col+=G*gauss((d-vec2(.13,-.1))*vec2(4.,108.))*.24*(.55+.43*sin(3.4*T));
 col*=.89+.14*sin(T*2.56);
 }
 if(kind==5){
 vec2 q=(uv-vec2(.378,.22))*aspect;
 col+=G*gauss(q*vec2(144.,173.))*(.31+.46*sq(sin(T*1.8)));
 col+=G*gauss(q*vec2(2.8,1.))*S(100.,112.,T)*.073;
 }
 return max(col,0.);
}
void main(){
 vec3 c;
 if(kind<5)c=river(st);
 else if(kind==8)c=abyss(st);
 else if(kind==9)c=drop(st);
 else if(kind==10)c=vortex(st);
 else c=closeup(st);
 result=vec4(max(c,0.),1.);
}
