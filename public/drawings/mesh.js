/* Orthographic preview. Geometry comes from the matching STEP/STP, never used for machining. */
function unpack(data) {
  const [n, count] = new Uint32Array(data,0,2);
  if (!n || !count || (8+n*10+(n%2)*2+count*4)!==data.byteLength) throw Error("无效模型");
  const p=new Int16Array(data,8,n*5), a=new Int8Array(data,8,n*10);
  const v=new Float32Array(n*7);
  for(let i=0;i<n;i++){
    for(let j=0;j<3;j++) {
      v[i*7+j]=p[i*5+j]/32767;
      v[i*7+3+j]=a[i*10+6+j]/127;
    }
    v[i*7+6]=(a[i*10+9]&255)/255;
  }
  return { v, idx:new Uint32Array(data,8+n*10+(n%2)*2,count) };
}
function renderMesh({v,idx},w,h,yaw,pitch,zoom=1,panX=0,panY=0) {
  const img=new Uint8ClampedArray(w*h*4), zBuffer=new Float32Array(w*h).fill(-Infinity);
  const u=new Float32Array(v.length/7*4);
  const c=Math.cos(yaw),s=Math.sin(yaw),C=Math.cos(pitch),S=Math.sin(pitch);
  const k=.52*Math.min(w,h)*zoom;
  for(let i=0,t=0;i<v.length;i+=7,t+=4) {
    const x=v[i],y=v[i+1],z=v[i+2], f=s*x+c*z;
    u[t]=w/2+panX+(c*x-s*z)*k;
    u[t+1]=h/2+panY-(C*y-S*f)*k;
    u[t+2]=S*y+C*f;
    const nx=c*v[i+3]-s*v[i+5], nf=s*v[i+3]+c*v[i+5];
    const ny=C*v[i+4]-S*nf, nz=S*v[i+4]+C*nf;
    const light=Math.max(0,ny*.66-nx*.46+nz*.59);
    u[t+3]=v[i+6]*(.24+.57*light+.11*Math.max(0,nx)+.08*Math.abs(nz)+.15*Math.pow(Math.max(0,.41*ny-.26*nx+.87*nz),18));
  }
  for(let i=0;i<idx.length;i+=3) {
    const a=idx[i]*4,b=idx[i+1]*4,d=idx[i+2]*4;
    const x=u[a], y=u[a+1], x1=u[b], y1=u[b+1], x2=u[d], y2=u[d+1];
    const dx1=x1-x,dy1=y1-y,dx2=x2-x,dy2=y2-y;
    const det=dx1*dy2-dx2*dy1;
    if(Math.abs(det)<1e-7) continue;
    const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(w-1,Math.floor(Math.max(x,x1,x2)));
    const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(h-1,Math.floor(Math.max(y,y1,y2)));
    for(let j=top;j<=bottom;j++) for(let l=left;l<=right;l++) {
      const q=((l-x)*dy2-(j-y)*dx2)/det;
      const r=((j-y)*dx1-(l-x)*dy1)/det;
      if(q<-.00001||r<-.00001||q+r>1.00001) continue;
      const p=1-q-r,zi=u[a+2]*p+u[b+2]*q+u[d+2]*r,offset=j*w+l;
      if(zi<=zBuffer[offset]) continue;
      zBuffer[offset]=zi;
      const L=u[a+3]*p+u[b+3]*q+u[d+3]*r, t=4*offset;
      img[t]=L*248-27;img[t+1]=L*258-8;img[t+2]=L*261+9;img[t+3]=255;
    }
  }
  return img;
}
