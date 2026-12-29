#version 330
in vec3 world,loc;
flat in int mat;
out vec4 res;
uniform float tim,lamp,arm;
uniform sampler2D noiseTex;
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 if(n.z<0.)n=-n;
 vec3 wood=vec3(.124,.071,.043),robe=vec3(.047,.103,.11);
 vec3 alb=mat==0?wood:mat==1?wood*.57:mat==2?wood*1.51:mat==3?robe:mat==4?vec3(.184,.099,.055):mat<7?vec3(.38,.056,.027):mat==7?vec3(.178,.123,.064):wood;
 vec2 uv=(loc.xy+vec2(loc.z*.43,0.))*vec2(.2,2.);
 if(mat==3)uv=loc.xy*vec2(1.82,.24)+loc.z*.31;
 float grain=texture(noiseTex,uv*.35).x;
 vec3 light=vec3(.646,1.286+arm,.26);
 float d=length(loc-light);
 vec3 col=alb*(.43+max(dot(n,normalize(vec3(.6,.75,.1))),0.)*.86)*(.65+grain*.6);
 col+=vec3(.92,.48,.16)*(.04+.085*grain)*pow(1.-n.z,3.)*smoothstep(.05,.6,n.y+n.x*.36);
 col+=lamp*vec3(.68,.24,.051)*(.036/(.091+pow(d,2.)))*(.37+.7*grain);
 if(mat==9)col=vec3(1.69,.937,.175)*lamp*(.73+.3*n.z+.08*sin(284.*loc.y));
 res=vec4(col,1.);
}
