export const fieldVertex = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  uv=vec2(p.x,1.0-p.y);
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`;

// The low-dimensional model field is interpolated continuously. Fine optical
// details and contour highlights are evaluated per display pixel, not enlarged.
export const fieldFragment = `#version 300 es
precision highp float;
uniform sampler2D field;
uniform vec2 grid;
in vec2 uv;
out vec4 fragColor;
float hash(vec2 p) {
  p=fract(p*vec2(123.34,345.45));
  p+=dot(p,p+34.345);
  return fract(p.x*p.y);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float band(float x,float center,float width){
  return exp(-pow((x-center)/width,2.0));
}
void main(){
  vec4 f=texture(field,uv);
  vec2 px=1.0/grid;
  vec4 left=texture(field,uv-vec2(px.x,0));
  vec4 right=texture(field,uv+vec2(px.x,0));
  vec4 top=texture(field,uv-vec2(0,px.y));
  vec4 bottom=texture(field,uv+vec2(0,px.y));
  float u=f.r, v=f.g, d=f.b*3.2, food=f.a;
  vec2 gradient=vec2(right.r-left.r,bottom.r-top.r);
  float slope=length(gradient);
  vec2 gd=vec2(right.b-left.b,bottom.b-top.b)*3.2;
  float detail=noise(uv*vec2(490,294));
  float grain=hash(gl_FragCoord.xy);
  float haze=noise(uv*vec2(15,9));
  vec3 black=vec3(.008,.015,.025);
  vec3 petrol=vec3(.012,.13,.16);
  vec3 jade=vec3(.075,.52,.46);
  vec3 aqua=vec3(.33,.86,.75);
  vec3 amber=vec3(1.0,.62,.22);
  vec3 muted=vec3(.065,.14,.18);
  float collective=smoothstep(.27,2.1,d);
  float edge=smoothstep(.07,.55,length(gd));
  float front=band(u,.46,.115)*smoothstep(.06,.68,slope);
  float line=band(u,.43,.037+fwidth(u)*.6)*smoothstep(.1,.6,slope);
  float secondary=band(u,.76,.045+fwidth(u)*.45)*smoothstep(.1,.65,slope);
  float trail=smoothstep(.10,.62,v)*(1.0-u*.62);
  float illumination=clamp(.65-dot(normalize(gd+vec2(.0001)),vec2(.52,.61))*.28,0.0,1.0);
  vec3 col=black+muted*(.10+.16*haze)+petrol*food*.35;
  col+=jade*collective*(.14+.51*illumination)*(.57+.43*detail);
  col+=aqua*edge*collective*.22;
  col+=petrol*trail*.65;
  col+=jade*u*(.06+.10*collective);
  col+=mix(aqua,amber,collective*.42)*front*.21;
  col+=mix(aqua,amber,smoothstep(.3,.8,collective))*line*(.09+.20*collective);
  col+=amber*secondary*(.035+.13*collective);
  // Fine striations in the concentration gradient, illuminated only near a
  // true front. Their optical frequency is in logical units, not grid cells.
  float striation=band(fract(u*9.0+detail*.055),.5,.075);
  col+=aqua*striation*front*(.07+.10*collective);
  // A thin optical fiber texture is confined to the actual high-density
  // attractant ridges and continuously reorients with their gradient.
  vec2 tang=normalize(vec2(-gd.y,gd.x)+vec2(.0001));
  float flecks=noise(vec2(dot(uv*vec2(1200.,720.),tang)*.14,dot(uv*vec2(1200.,720.),vec2(-tang.y,tang.x))*.72));
  col+=aqua*pow(flecks,5.0)*edge*collective*.33;
  col+=amber*pow(detail,11.0)*u*collective*.24;
  float vignette=1.0-.49*pow(clamp(length((uv-.5)*vec2(1.25,1.0)),0.0,1.0),2.0);
  col*=vignette*(.97+.06*grain);
  fragColor=vec4(clamp(col,0.0,1.0),1.0);
}`;

export const cellVertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 position;
layout(location=1) in vec2 velocity;
layout(location=2) in vec3 state;
uniform vec2 worldSize;
uniform float scale;
out vec3 biology;
out float theta;
out float speed;
flat out float individual;
void main(){
  vec2 p=position/worldSize;
  gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0);
  individual=fract(sin(float(gl_VertexID)*12.9898+0.723)*43758.5453);
  theta=atan(velocity.y,velocity.x+.00001);
  speed=clamp(length(velocity)/45.0,0.0,1.0);
  float radius=2.45+individual*1.68+state.z*.85;
  gl_PointSize=max(2.0,radius*3.55*scale);
  biology=vec3(state.x,state.y,state.z);
}`;

export const cellFragment = `#version 300 es
precision highp float;
in vec3 biology;
in float theta;
in float speed;
flat in float individual;
out vec4 fragColor;
float hash(vec2 p){
  p=fract(p*vec2(127.1,311.7));p+=dot(p,p+19.19);
  return fract(p.x*p.y);
}
void main(){
  vec2 p=gl_PointCoord*2.0-1.0;
  float ca=cos(theta),sa=sin(theta);
  vec2 q=vec2(p.x*ca+p.y*sa,-p.x*sa+p.y*ca);
  q.x*=.91-.28*speed+.09*individual;
  q.y*=1.02+speed*.32+biology.z*.13;
  float angle=atan(q.y,q.x);
  float lobes=.52+.045*sin(angle*3.0+individual*17.0)+.025*cos(angle*5.0-individual*9.0);
  float r=length(q);
  float aa=max(.012,fwidth(r)*.75);
  float body=1.0-smoothstep(lobes-aa,lobes+aa,r);
  float rim=exp(-pow((r-lobes+.035)/(.035+aa*.65),2.0))*body;
  float inner=exp(-pow((r-lobes*.7)/(.047+aa),2.0))*body;
  float nucleus=exp(-dot(q-vec2(-.12,.025),q-vec2(-.12,.025))*29.0);
  float nucleolus=exp(-dot(q-vec2(-.16,-.035),q-vec2(-.16,-.035))*160.0);
  float granule=hash(floor((q+1.0)*12.0)+individual*92.0);
  float cytoplasm=.66+.24*granule+.19*clamp(-q.y-q.x,0.0,1.0);
  float excited=smoothstep(.10,.76,biology.y);
  float bonded=biology.z;
  vec3 teal=mix(vec3(.12,.43,.44),vec3(.35,.76,.65),biology.x);
  vec3 warm=vec3(1.0,.73,.32);
  vec3 membrane=mix(vec3(.28,.78,.70),vec3(1.0,.83,.44),excited);
  vec3 base=mix(teal,warm,excited*.88);
  base=mix(base,vec3(.43,.66,.54),bonded*.19);
  vec3 col=base*cytoplasm+membrane*(rim*.40+inner*.08);
  col=mix(col,base*.22+vec3(.16,.29,.26),nucleus*.65);
  col+=membrane*nucleolus*.28;
  float halo=exp(-r*r*4.4)*(.10+excited*.16+bonded*.07);
  float alpha=max(body*(.65+excited*.24+bonded*.10),halo);
  if(alpha<.014)discard;
  fragColor=vec4(mix(base*.75,col,body),alpha);
}`;
