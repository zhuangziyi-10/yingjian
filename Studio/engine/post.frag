#version 330
uniform sampler2D img,caption,seal,noiseTex;
uniform float tim,fade,sub,flash;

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

uniform float exposure;
in vec2 st;
out vec4 result;
#define S smoothstep
float hash(vec2 n){vec3 p=fract(vec3(n.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec2 q=st-.5;
 float grain=hash(gl_FragCoord.xy+48.*fract(tim*.057))-.5;
 vec3 col=textureLod(img,st,0.).rgb;
 vec3 gl=textureLod(img,st,3.4).rgb*.39+textureLod(img,st,4.8).rgb*.35+textureLod(img,st,6.4).rgb*.26;
 col+=.245*pow(gl,vec3(2.25))+.045*gl;
 col+=vec3(.84,.68,.47)*flash;
 col*=1.-.69*dot(q*vec2(1.02,.88),q);
 col=(col-.31)*1.077+.316;
 col=mix(col,vec3(.81,.84,.83)+.21*(1.-exp(-max(col-.81,0.)*4.8)),S(.76,1.17,col));
 col=clamp(col,0.,1.);
 col*=fade;
 if(tim>126.0){
 float a=S(126.1,127.8,tim)*(1.-S(132.37,133.8,tim));
 vec2 uv=(q+vec2(.0,.015))*vec2(2.39,1.)/(.64+.029*(tim-128.)*.36)+.5;
 if(max(abs(uv.x-.5),abs(uv.y-.5))<.499){
 vec3 title=layer(texture(seal,uv).rgb,uv,0.);
 float m=texture(noiseTex,uv*.061+.02*tim).x;
 float near=abs(uv.x-.22-.49*(tim-127.)+uv.y*.3);
 title*=.93+.17*m+.68*exp(-near*21.);
 col+=a*title;
 }}
 col*=exposure;
 col+=grain*.028*max(fade,.44);
 if(sub>0.){
 vec2 f=(st-vec2(.5,.912))*vec2(1.,9.)+.5;
 if(f.y>0.&&f.y<1.){
 vec2 d=texture(caption,f).rg;
 col=mix(col,vec3(.009,.016,.017),sub*d.g*.84);
 col=mix(col,vec3(1.,.959,.863),sub*d.r);
 }}
 result=vec4(col,1.);
}
