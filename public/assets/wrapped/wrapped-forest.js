import * as ART from "./wrapped-art.js";

export function makeForest(){
const FI=Object.fromEntries(Object.entries(ART.FI).map(([k,v])=>{const i=new Image();i.src=v;return[k,i]}));
const forest=c=>{const N=32,H=8,G=new Uint8Array(N*N*H),at=(x,z,y)=>x+z*N+y*N*N,rn=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)},put=(x,z,y,v)=>{if(x>=0&&z>=0&&x<N&&z<N&&y<H&&(!G[at(x,z,y)]||v===3))G[at(x,z,y)]=v};
const pathAt=(x,z)=>Math.abs(x-16-Math.round(Math.sin(z*0.4)*2.5))<2;
const boundary=(x,z)=>!x||!z||x===N-1||z===N-1;
const growGround=()=>{
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    G[at(x,z,0)]=pathAt(x,z)?2:rn(x>>1,z>>1)<0.45?6:1;
    if(boundary(x,z))for(let y=1;y<7;y++)G[at(x,z,y)]=(x+z)%3?4:3;
  }
};
const canopy=(x,z)=>{
  for(let y=1;y<6;y++)put(x,z,y,3);
  for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)for(let y=4;y<7;y++){
    if(Math.abs(a)+Math.abs(b)<(y===6?3:4))put(x+a,z+b,y,4);
  }
};
const growPlant=(x,z,q)=>{
  if(Math.hypot(x-16,z-16)<3.5||pathAt(x,z))return;
  if(q<0.14){put(x,z,1,5);return}
  if(q<0.24){put(x,z,1,7);if(q<0.19)put(x+1,z,1,7);return}
  canopy(x,z);
};
const growForest=()=>{
  for(let i=2;i<N-2;i+=4)for(let j=2;j<N-2;j+=4){
    const x=i+(rn(i,j)*3|0),z=j+(rn(j,i+9)*3|0);
    growPlant(x,z,rn(i+3,j+5));
  }
};
growGround();growForest();

let L=null;try{L=c.getContext('webgl2',{antialias:false,alpha:false})}catch{/* optional */}if(!L)return null;const S=(t,q)=>{const o=L.createShader(t);L.shaderSource(o,q);L.compileShader(o);if(!L.getShaderParameter(o,L.COMPILE_STATUS))console.error('forest',L.getShaderInfoLog(o));return o},P=L.createProgram();
L.attachShader(P,S(L.VERTEX_SHADER,["#version 300 es","void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}"].join('\n')));
L.attachShader(P,S(L.FRAGMENT_SHADER,["#version 300 es","precision highp float;precision highp int;uniform highp usampler2D G;uniform sampler2D A,W,E,B;uniform vec2 R;uniform vec3 O;uniform vec2 Y;uniform vec4 M;uniform vec4 Q;out vec4 C;","int cell(ivec3 c){if(c.x<0||c.z<0||c.x>31||c.z>31||c.y<0||c.y>7)return 0;return int(texelFetch(G,ivec2(c.x,c.z+c.y*32),0).r);}","float lit(vec3 c){vec3 d=abs(floor(c)-floor(O));float l=clamp(14.-(d.x+d.y+d.z)*1.1,0.,15.);l=floor(l)/15.;float b=l/(4.-3.*l);return mix(b,1.-pow(1.-b,4.),.75)*1.4*(1.+Q.w);}","vec4 spr(sampler2D s,float f,vec2 u){if(u.x<0.||u.y<0.||u.x>=1.||u.y>=1.)return vec4(0);return texelFetch(s,ivec2(int(f)*250+int(u.x*250.),int(u.y*390.)),0);}","vec2 rot(vec2 u,vec2 o,float a){vec2 p=(u-o)*vec2(250,390);float s=sin(a),c=cos(a);return vec2(c*p.x+s*p.y,-s*p.x+c*p.y)/vec2(250,390)+o;}","void main(){vec2 u=(gl_FragCoord.xy*2.-R)/R.y*.7;float a=Y.x,p=Y.y;vec3 f=vec3(sin(a)*cos(p),sin(p),-cos(a)*cos(p)),r=vec3(cos(a),0,sin(a)),d=normalize(f+r*u.x+cross(r,f)*u.y);","ivec3 c=ivec3(floor(O)),s=ivec3(sign(d));vec3 iv=1./max(abs(d),vec3(1e-5)),t=(vec3(s)*(vec3(c)-O)+max(vec3(s),0.))*iv,n=vec3(0);float T=99.;vec3 col=vec3(.006,.007,.016);","for(int i=0;i<56;i++){if(t.x<t.y&&t.x<t.z){T=t.x;c.x+=s.x;t.x+=iv.x;n=vec3(-s.x,0,0);}else if(t.y<t.z){T=t.y;c.y+=s.y;t.y+=iv.y;n=vec3(0,-s.y,0);}else{T=t.z;c.z+=s.z;t.z+=iv.z;n=vec3(0,0,-s.z);}","if(T>22.||c.y>7||c.y<0){T=99.;break;}int b=cell(c);if(b==0)continue;vec3 h=fract(O+d*T-n*.001);vec2 q=n.y!=0.?h.xz:n.x!=0.?vec2(h.z,1.-h.y):vec2(h.x,1.-h.y);bool top=n.y!=0.;","int k=b==1?(top?0:1):b==2?2:b==3?(top?4:3):b==4?5:b==5?(top?11:n.z>0.?9:8):b==6?(top?6:10):7;vec4 x=texelFetch(A,ivec2(k*16+min(15,int(q.x*16.)),min(15,int(q.y*16.))),0);if(x.a<.5)continue;","float sh=n.y>0.?1.:n.y<0.?.5:n.z!=0.?.8:.6;col=x.rgb*sh*(lit(vec3(c)+n+.5)*vec3(1.15,.86,.58)+vec3(.012,.014,.028));break;}","if(Q.y>.5){vec3 w=vec3(M.x,1.,M.y),m=normalize(vec3(O.x-w.x,0,O.z-w.z));float z=dot(w-O,m)/dot(d,m);if(z>0.&&z<T){vec3 h=O+d*z-w;vec2 v=vec2(dot(h,vec3(m.z,0,-m.x))/1.35+.5+sin(M.w*45.)*.003,1.-h.y/2.1);float l=lit(vec3(w.x,2.5,w.z));vec4 x=spr(W,M.z,v);","for(int i=0;i<3;i++){float g=Q.x,e=float(i);vec2 o=i==0?vec2(.2,.65):i==1?vec2(.84,.29):vec2(.34,.92),q=i==0?vec2(-.2,.05):i==1?vec2(.16,-.09):vec2(-.24,-.03);float y=i==0?-.87:i==1?1.13:-1.31;vec2 k=v-q*g-vec2(0,sin(M.w*(1.1-.12*e)+e*2.)*.011);vec4 b=spr(B,e,rot(k,o,y*g+sin(M.w*(1.1-.12*e)+e)*.05));if(b.a>.5)x=b;}","if(x.a>.5)col=x.rgb*(l*vec3(1.25,1.,.76)+.01);vec4 e=spr(E,M.z,v);float D=distance(O.xz,w.xz),k=clamp((11.5-D)/6.,.16,1.);if(D>6.&&fract(M.w*.31)<.3)k=0.;if(M.z<2.5&&e.a>.5)col=max(col,vec3(.92*k));}}","C=vec4(min(col,vec3(1)),1);}"].join('\n')));L.linkProgram(P);if(!L.getProgramParameter(P,L.LINK_STATUS)){console.error('forest',L.getProgramInfoLog(P));return null}L.useProgram(P);
const U=n=>L.getUniformLocation(P,n),tx=(i,n,f)=>{L.activeTexture(L.TEXTURE0+i);L.bindTexture(L.TEXTURE_2D,L.createTexture());for(const q of [L.TEXTURE_MIN_FILTER,L.TEXTURE_MAG_FILTER])L.texParameteri(L.TEXTURE_2D,q,L.NEAREST);for(const q of [L.TEXTURE_WRAP_S,L.TEXTURE_WRAP_T])L.texParameteri(L.TEXTURE_2D,q,L.CLAMP_TO_EDGE);f();L.uniform1i(U(n),i)};L.pixelStorei(L.UNPACK_ALIGNMENT,1);
tx(0,'G',()=>L.texImage2D(L.TEXTURE_2D,0,L.R8UI,N,N*H,0,L.RED_INTEGER,L.UNSIGNED_BYTE,G));[['A','at'],['W','w'],['E','e'],['B','b']].forEach((q,i)=>tx(i+1,q[0],()=>L.texImage2D(L.TEXTURE_2D,0,L.RGBA,L.RGBA,L.UNSIGNED_BYTE,FI[q[1]])));
L.bindVertexArray(L.createVertexArray());const uR=U('R'),uO=U('O'),uY=U('Y'),uM=U('M'),uQ=U('Q');let q=1;
return{solid:(x,z)=>x<0||z<0||x>=N||z>=N||!!G[at(x|0,z|0,1)]||!!G[at(x|0,z|0,2)],lower(){q=Math.max(0.35,q*0.75)},free(){const e=L.getExtension('WEBGL_lose_context');e&&e.loseContext()},
draw(o){const w=Math.max(1,c.clientWidth*q|0),h=Math.max(1,c.clientHeight*q|0);if(c.width!==w||c.height!==h){c.width=w;c.height=h}L.viewport(0,0,w,h);L.uniform2f(uR,w,h);L.uniform3f(uO,o.x+Math.cos(o.yaw)*o.bx,2.62-o.by,o.y+Math.sin(o.yaw)*o.bx);L.uniform2f(uY,o.yaw,o.pit);L.uniform4f(uM,o.he[0],o.he[1],o.fr,o.t);L.uniform4f(uQ,o.gl,o.sh,0,o.fl);L.drawArrays(L.TRIANGLES,0,3)}}};
return forest;
}
