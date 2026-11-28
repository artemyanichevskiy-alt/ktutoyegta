/* Минимальный загрузчик/рендерер GLB на чистом WebGL2 (без внешних библиотек).
   Поза — статичная (bind pose), без анимаций. */
const Human=(()=>{
const m4={
 id:()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
 mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o},
 trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){const[x,y,z,w]=q,x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return[(1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,(xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0,(xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0,t[0],t[1],t[2],1]},
 persp(fov,asp,n,f){const t=1/Math.tan(fov/2),r=1/(n-f);return[t/asp,0,0,0,0,t,0,0,0,0,(f+n)*r,-1,0,0,2*f*n*r,0]},
 look(e,c,u){let zx=e[0]-c[0],zy=e[1]-c[1],zz=e[2]-c[2],l=Math.hypot(zx,zy,zz);zx/=l;zy/=l;zz/=l;
  let xx=u[1]*zz-u[2]*zy,xy=u[2]*zx-u[0]*zz,xz=u[0]*zy-u[1]*zx;l=Math.hypot(xx,xy,xz);xx/=l;xy/=l;xz/=l;
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  return[xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0,-(xx*e[0]+xy*e[1]+xz*e[2]),-(yx*e[0]+yy*e[1]+yz*e[2]),-(zx*e[0]+zy*e[1]+zz*e[2]),1]},
 roty(a){const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]},
 inv(m){const a=m,o=new Array(16);
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
  let d=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;d=1/d;
  o[0]=(a11*b11-a12*b10+a13*b09)*d;o[1]=(a02*b10-a01*b11-a03*b09)*d;o[2]=(a31*b05-a32*b04+a33*b03)*d;o[3]=(a22*b04-a21*b05-a23*b03)*d;
  o[4]=(a12*b08-a10*b11-a13*b07)*d;o[5]=(a00*b11-a02*b08+a03*b07)*d;o[6]=(a32*b02-a30*b05-a33*b01)*d;o[7]=(a20*b05-a22*b02+a23*b01)*d;
  o[8]=(a10*b10-a11*b08+a13*b06)*d;o[9]=(a01*b08-a00*b10-a03*b06)*d;o[10]=(a30*b04-a31*b02+a33*b00)*d;o[11]=(a21*b02-a20*b04-a23*b00)*d;
  o[12]=(a11*b07-a10*b09-a12*b06)*d;o[13]=(a00*b09-a01*b07+a02*b06)*d;o[14]=(a31*b01-a30*b03-a32*b00)*d;o[15]=(a20*b03-a21*b01+a22*b00)*d;return o}
};
const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
let gl,prog,loc,parts=[],H=1.8,ready=false;

function b64ToBuf(b64){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer}

function init(canvas){
 gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!gl)throw new Error('WebGL2 не поддерживается');
 const vs=`#version 300 es
 in vec3 p;in vec3 n;in vec2 t;uniform mat4 VP,M;out vec3 vn;out vec2 vt;
 void main(){vn=mat3(M)*n;vt=t;gl_Position=VP*M*vec4(p,1.);}`;
 const fs=`#version 300 es
 precision mediump float;in vec3 vn;in vec2 vt;uniform sampler2D tx;uniform vec4 col;uniform float hasTx;out vec4 o;
 void main(){vec4 c=col;if(hasTx>.5)c*=texture(tx,vt);if(c.a<.5)discard;
  vec3 N=normalize(vn);if(!gl_FrontFacing)N=-N;
  vec3 a=pow(c.rgb,vec3(2.2));
  float h=.5+.5*N.y;vec3 L=mix(vec3(.18,.16,.2),vec3(.55,.58,.65),h);
  L+=vec3(1.,.93,.85)*max(dot(N,normalize(vec3(.5,.8,.6))),0.)*.9;
  L+=vec3(1.,.3,.65)*max(dot(N,normalize(vec3(-.6,.3,-.7))),0.)*.45;
  o=vec4(pow(a*L,vec3(1./2.2)),1.);}`;
 const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
 prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,vs));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
 loc={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),t:gl.getAttribLocation(prog,'t')};
 ['VP','M','tx','col','hasTx'].forEach(k=>loc[k]=gl.getUniformLocation(prog,k));
 gl.enable(gl.DEPTH_TEST);
}

async function load(b64,opt={}){
 const hide=opt.hide||(()=>false);
 const buf=b64ToBuf(b64),dv=new DataView(buf);
 const jl=dv.getUint32(12,true);
 const J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl)));
 const bin=buf.slice(20+jl+8);
 const acc=i=>{const a=J.accessors[i],bv=J.bufferViews[a.bufferView],T=CT[a.componentType],n=NC[a.type],
   off=(bv.byteOffset||0)+(a.byteOffset||0),stride=bv.byteStride||n*T.BYTES_PER_ELEMENT;
   if(stride===n*T.BYTES_PER_ELEMENT)return new T(bin,off,a.count*n);
   const o=new T(a.count*n),src=new DataView(bin);
   for(let k=0;k<a.count;k++)for(let c=0;c<n;c++){const q=off+k*stride+c*T.BYTES_PER_ELEMENT;
    o[k*n+c]=T===Float32Array?src.getFloat32(q,true):T===Uint16Array?src.getUint16(q,true):src.getUint8(q)}
   return o};
 // мировые матрицы узлов
 const W=new Array(J.nodes.length);
 const walk=(i,par)=>{const n=J.nodes[i],l=n.matrix?n.matrix:m4.trs(n.translation,n.rotation,n.scale);W[i]=m4.mul(par,l);(n.children||[]).forEach(c=>walk(c,W[i]))};
 J.scenes[J.scene||0].nodes.forEach(r=>walk(r,m4.id()));
 // текстуры
 const texCache={};
 const getTex=async ti=>{if(texCache[ti])return texCache[ti];
  const T=J.textures[ti],im=J.images[T.source],bv=J.bufferViews[im.bufferView];
  const blob=new Blob([new Uint8Array(bin,bv.byteOffset||0,bv.byteLength)],{type:im.mimeType});
  const bmp=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bmp);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  bmp.close&&bmp.close();return texCache[ti]=t};
 parts=[];const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
 for(let ni=0;ni<J.nodes.length;ni++){const nd=J.nodes[ni];if(nd.mesh==null)continue;
  let JM=null;
  if(nd.skin!=null){const sk=J.skins[nd.skin],ibm=acc(sk.inverseBindMatrices);
   JM=sk.joints.map((j,k)=>m4.mul(W[j],Array.from(ibm.subarray(k*16,k*16+16))))}
  for(const pr of J.meshes[nd.mesh].primitives){
   if(pr.mode!=null&&pr.mode!==4)continue;
   const mat=J.materials[pr.material]||{};
   if(hide(mat.name||'',nd.name||''))continue;
   const P=acc(pr.attributes.POSITION),N=pr.attributes.NORMAL!=null?acc(pr.attributes.NORMAL):null,
     UV=pr.attributes.TEXCOORD_0!=null?acc(pr.attributes.TEXCOORD_0):new Float32Array(P.length/3*2);
   const cnt=P.length/3,po=new Float32Array(cnt*3),no=new Float32Array(cnt*3);
   if(JM&&pr.attributes.JOINTS_0!=null){
    const JI=acc(pr.attributes.JOINTS_0),WT=acc(pr.attributes.WEIGHTS_0),wa=J.accessors[pr.attributes.WEIGHTS_0],wn=wa.componentType===5126?1:(wa.componentType===5121?255:65535);
    for(let v=0;v<cnt;v++){const x=P[v*3],y=P[v*3+1],z=P[v*3+2],nx=N?N[v*3]:0,ny=N?N[v*3+1]:1,nz=N?N[v*3+2]:0;let X=0,Y=0,Z=0,A=0,B=0,C=0;
     for(let k=0;k<4;k++){const w=WT[v*4+k]/wn;if(!w)continue;const m=JM[JI[v*4+k]];
      X+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);Y+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);Z+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);
      A+=w*(m[0]*nx+m[4]*ny+m[8]*nz);B+=w*(m[1]*nx+m[5]*ny+m[9]*nz);C+=w*(m[2]*nx+m[6]*ny+m[10]*nz)}
     po.set([X,Y,Z],v*3);const l=Math.hypot(A,B,C)||1;no.set([A/l,B/l,C/l],v*3)}
   }else{const m=W[ni];
    for(let v=0;v<cnt;v++){const x=P[v*3],y=P[v*3+1],z=P[v*3+2],nx=N?N[v*3]:0,ny=N?N[v*3+1]:1,nz=N?N[v*3+2]:0;
     po.set([m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]],v*3);
     const A=m[0]*nx+m[4]*ny+m[8]*nz,B=m[1]*nx+m[5]*ny+m[9]*nz,C=m[2]*nx+m[6]*ny+m[10]*nz,l=Math.hypot(A,B,C)||1;no.set([A/l,B/l,C/l],v*3)}}
   for(let v=0;v<cnt;v++)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],po[v*3+k]);mx[k]=Math.max(mx[k],po[v*3+k])}
   const idx=pr.indices!=null?acc(pr.indices):Uint32Array.from({length:cnt},(_,i)=>i);
   const mk=(t,d,tgt)=>{const b=gl.createBuffer();gl.bindBuffer(tgt,b);gl.bufferData(tgt,d,gl.STATIC_DRAW);return b};
   const pb=mk(0,po,gl.ARRAY_BUFFER),nb=mk(0,no,gl.ARRAY_BUFFER),ub=mk(0,UV,gl.ARRAY_BUFFER);
   const i32=idx instanceof Uint32Array?idx:Uint32Array.from(idx),ib=mk(0,i32,gl.ELEMENT_ARRAY_BUFFER);
   const pbr=mat.pbrMetallicRoughness||{},bt=pbr.baseColorTexture;
   parts.push({pb,nb,ub,ib,n:i32.length,tex:bt?await getTex(bt.index):null,col:pbr.baseColorFactor||[1,1,1,1],name:mat.name||''})}}
 // нормализуем: ноги на y=0, центр по XZ, рост H
 const sc=H/(mx[1]-mn[1]);
 const model=m4.mul(m4.trs([0,0,0],[0,0,0,1],[sc,sc,sc]),m4.trs([-(mn[0]+mx[0])/2,-mn[1],-(mn[2]+mx[2])/2]));
 parts.base=model;ready=true;return {height:H,names:parts.map(p=>p.name)}}

function draw(w,h,pos,yaw,cam){
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(!ready)return;
 const eye=cam.eye,tg=cam.target;
 const VP=m4.mul(m4.persp(cam.fov||.9,w/h,.05,100),m4.look(eye,tg,[0,1,0]));
 const M=m4.mul(m4.mul(m4.trs([pos[0],0,pos[1]]),m4.roty(yaw)),parts.base);
 gl.useProgram(prog);gl.uniformMatrix4fv(loc.VP,false,VP);gl.uniformMatrix4fv(loc.M,false,M);gl.uniform1i(loc.tx,0);
 gl.disable(gl.CULL_FACE);
 for(const p of parts){
  gl.bindBuffer(gl.ARRAY_BUFFER,p.pb);gl.enableVertexAttribArray(loc.p);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,p.nb);gl.enableVertexAttribArray(loc.n);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,p.ub);gl.enableVertexAttribArray(loc.t);gl.vertexAttribPointer(loc.t,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.ib);
  gl.uniform4fv(loc.col,p.col);gl.uniform1f(loc.hasTx,p.tex?1:0);
  if(p.tex){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.tex)}
  gl.drawElements(gl.TRIANGLES,p.n,gl.UNSIGNED_INT,0)}
}
return{init,load,draw,isReady:()=>ready,H}
})();
