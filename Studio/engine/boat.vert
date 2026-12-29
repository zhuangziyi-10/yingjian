#version 330
in vec4 data;
uniform float tim,angle,pitch,rock,lamp,wild,arm;
uniform vec4 vessel;
out vec3 world,loc;
flat out int mat;
void main(){
 vec3 p=data.xyz;
 mat=int(data.w+.5);
 if(mat==6){float w=clamp(-p.x-.09,0.,1.1);p.y+=w*(.119*sin(10.*w-tim*6.)+.09*sin(4.*w-tim*4.)+wild*.4);p.z+=.1*w*sin(8.*w-4.*tim);}
 if(mat==3){float k=max(0.,1.08-p.y);p.x-=.11*k*sin(p.z*13.+tim*3.+p.y*5.)+.22*k*wild;}
 if((p.z>.172&&p.y>1.18&&p.x>.124&&mat!=7&&mat!=2)||mat>=8){
 float a=arm*smoothstep(.17,.52,p.x);
 p.y+=a;
 if(mat>=8)p.x+=(1.63-p.y)*.104*sin(tim*3.);
 }
 loc=p;
 float c=cos(angle),s=sin(angle);
 p.xz=mat2(c,-s,s,c)*p.xz;
 c=cos(rock);s=sin(rock);p.xy=mat2(c,s,-s,c)*p.xy;
 c=cos(pitch);s=sin(pitch);p.yz=mat2(c,s,-s,c)*p.yz;
 world=p;
 vec2 st=vessel.xy+vec2(p.x/2.39,-p.y)*vessel.z;
 gl_Position=vec4(st*2.-1.,-.1*p.z,1.);
}
