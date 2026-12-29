#version 330
in vec2 v;
in vec3 color;
in float h;
uniform float tim;
uniform int fx;
uniform sampler2D noiseTex,actor;
uniform int shot;
uniform vec4 vessel;
out vec4 outcol;
void main(){
 float r=length(v);
 float m;
 if(fx==4){
 vec2 u=abs(v*vec2(1.,1.04));
 float e=length(max(u-vec2(.104,.13),0.));
 m=exp(-3.9*r)*.62+1.11*(1.-smoothstep(.047,.112,e))*(.946+.053*cos(v.x*82.));
 m+=exp(-r*r*58.)*1.12;
 }else if(fx==5){
 float n=texture(noiseTex,vec2(gl_FragCoord.y*.087,tim*.038)).g;
 m=exp(-abs(v.x+n*.51-.255)*6.-abs(v.y)*2.)*(.4+n*n*2.);
 }else if(fx==2||fx==6)m=exp(-5.*r*r);
 else if(fx==1||fx==7){m=.2*exp(-4.*r*r)+.65*exp(-abs(r-.49)*16.)*(.6-.57*v.y)+.79*exp(-85.*dot(v+vec2(.2,.32),v+vec2(.2,.32)));}
 else m=mix(1.82*exp(-14.*r*r)+.34*exp(-4.*r),.34*(1.-smoothstep(.62,.95,r)),smoothstep(1.55,3.7,h));
 if(shot==21&&fx>=4){
 vec2 st=gl_FragCoord.xy/vec2(textureSize(actor,0));
 m*=1.-texture(actor,st).a*(1.-smoothstep(vessel.y,vessel.y+.025,st.y));
 }
 outcol=vec4(color*m,1.);
}
