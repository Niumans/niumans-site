// Niumans • optical point sculptures. Supply a canvas with a CSS-sized parent.
export function mountForm(canvas) {
  const context = canvas.getContext('2d', {alpha:true});
  if (!context) return {select(){},pause(){},destroy(){}};
  const {sin,cos,PI,max,min}=Math, tau=2*PI;
  const small = canvas.getBoundingClientRect().width < 460;
  const rings = small ? 36 : 48, samples=small ? 112 : 152;
  const band=rings/4, n=rings*samples;
  const xyz=new Float32Array(n*3), previous=new Float32Array(xyz.length);
  const px=new Float32Array(n), py=new Float32Array(n), power=new Float32Array(n);
  const pulse=new Float32Array(n), palettes=new Uint8Array(rings);
  const angles=new Float32Array(samples), ca=new Float32Array(samples), sa=new Float32Array(samples);
  const heartX=new Float32Array(samples),heartY=new Float32Array(samples);
  for(let i=0;i<samples;i++){
    const a=tau*i/(samples-1);
    angles[i]=a;
    sa[i]=sin(a);ca[i]=cos(a);
    heartX[i]=sa[i]**3;
    heartY[i]=(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)+2.5)/16;
  }
  for(let j=0;j<rings;j++){
    const q=j/rings;
    palettes[j]=Math.abs(q-.25)<.024||Math.abs(q-.75)<.024?1:0;
    for(let i=0;i<samples;i++){
      pulse[j*samples+i]=.44+.56*((((i+13)*727 + j*4513+i*j*61)%127)/127)**2;
    }
  }
  // A small atlas lets additive luminance and depth of field share a single draw call per point.
  const light=canvas.ownerDocument.createElement('canvas');
  const cell=40,levels=12;
  light.width=levels*cell;light.height=cell*2;
  const lc=light.getContext('2d');
  for(let k=0;k<2;k++){
    const rgb=k?'255,117,93':'99,245,223';
    for(let i=0;i<levels;i++){
      const u=(i+1)/levels, r=cell/2, x=i*cell+r,y=k*cell+r;
      const grad=lc.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,'rgba('+(k?'255,210,175':'202,255,249')+','+u+')');
      grad.addColorStop(.104,'rgba('+rgb+','+u*.95+')');
      grad.addColorStop(.142,'rgba('+rgb+','+u*.41+')');
      grad.addColorStop(.27,'rgba('+rgb+','+u*.1+')');
      grad.addColorStop(.52,'rgba('+rgb+','+u*.035+')');
      grad.addColorStop(1,'rgba('+rgb+',0)');
      lc.fillStyle=grad;lc.fillRect(x-r,y-r,cell,cell);
    }
  }
  let state=0,clock=0,blend=1,prevTime=0,raf=0,visible=true,frozen=false,closed=false;
  let w=0,h=0,scale=0,dot=0,dpr=1;
  function shape(j){
    const q=(j+.5)/rings;
    const surge=sin(PI*blend)*.11;
    const t=clock,theta=q*tau;
    let ay=.22*sin(.43*t+.4),ax=.14*cos(.53*t),az=.05*sin(.3*t),cx=0,cy=0,cz=0;
    let radius=0,tube=0;
    if(state===1){
      const slot=Math.floor(j/band);
      const arc=tau*(j%band)/band;
      tube=.062+.008*sin(.5*t);
      radius=[.915,.78,.69,.23][slot];
      ax=[.56,-.84,.25,.12][slot]+.26*sin(.6*t+slot);
      ay=[.21,.56,1.17,.1][slot]+.29*sin(.45*t+slot);
      az=.34*t+slot*.4;
      if(slot===3){
        const lat=((j%band+.5)/band-.5)*PI;
        cz=radius*sin(lat);
        radius*=cos(lat);
      } else {
        radius+=tube*cos(arc);
        cz=tube*sin(arc);
      }
    } else if(state===2){
      const phi=2.48*(q-.5);
      radius=cos(phi)*(.96+.023*sin(t*2.5));
      cz=.47*sin(phi);
      ax+=.02;ay+=.21;az+=.06;
    }
    const sx=sin(ax),xx=cos(ax),sy=sin(ay),xy=cos(ay),sz=sin(az),xz=cos(az);
    const offset=j*samples, k0=offset*3;
    const f=min(1,max(0,(blend-.13*q)/.87)),ease=f*f*(3-2*f);
    const dynamic=.46*sin(t*.87),twist=.48*sin(.45*t);
    for(let i=0;i<samples;i++){
      const index=offset+i,b=k0+i*3;
      if(state===0){
        const u=2*i/(samples-1)-1;
        const env=.14+.86*(1-u*u);
        const a=theta+u*3.7+twist+.7*sin(u*4.8+t*.7);
        cx=1.07*u;
        cy=env*(.51*sin(u*4.65+dynamic)+.38*sin(a)+.115*cos(theta*2+2*u+.6*t));
        cz=.57*env*cos(a)+.12*sin(u*4+t*.67);
      }else if(state===1){
        cx=radius*ca[i];cy=radius*sa[i];
      }else{
        cx=radius*heartX[i];cy=radius*heartY[i];
      }
      // Independent rotations per ring, then a perspective camera in model space.
      const a=cy*xx-cz*sx,d=cy*sx+cz*xx,x=cx*xy+d*sy,z=d*xy-cx*sy;
      let X=x*xz-a*sz,Y=a*xz+x*sz,Z=z;
      if(blend<1){
        X=previous[b]+(X-previous[b])*ease+surge*sin(angles[i]+theta);
        Y=previous[b+1]+(Y-previous[b+1])*ease+surge*cos(angles[i]+theta);
        Z=previous[b+2]+(Z-previous[b+2])*ease;
      }
      xyz[b]=X;xyz[b+1]=Y;xyz[b+2]=Z;
      const p=scale/(1-.115*Z);
      px[index]=w/2+X*p;py[index]=h*.5-Y*p;
      const gleam=max(0,cos(angles[i]*2-t*1.6+theta));
      power[index]=(.52+.5*Z)*pulse[index]+.41*gleam**8 + (palettes[j]?.18:0);
    }
  }
  function draw(){
    context.clearRect(0,0,w,h);
    context.globalCompositeOperation='lighter';
    for(let j=0;j<rings;j++){
      shape(j);
      const hot=palettes[j];
      const b=j*samples;
      context.lineWidth=max(.58,scale*.0026);
      context.strokeStyle=hot?'rgba(255,118,80,.42)':'rgba(65,222,205,.19)';
      context.beginPath();
      for(let i=b;i<b+samples;i++)context.lineTo(px[i],py[i]);
      context.stroke();
      for(let i=b;i<b+samples;i++){
        const alpha=power[i],lightLevel=max(0,min(levels-1,Math.floor(alpha*levels)));
        const r=dot*(.67+min(1,alpha)*.53);
        context.drawImage(light,lightLevel*cell,hot*cell,cell,cell,px[i]-r,py[i]-r,r*2,r*2);
      }
    }
  }
  function fit(){
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    dpr=min(2,canvas.ownerDocument.defaultView?.devicePixelRatio||1);
    w=canvas.width=Math.round(box.width*dpr);
    h=canvas.height=Math.round(box.height*dpr);
    scale=min(.40*w,.445*h);
    dot=scale*(small?.038:.031);
    draw();
  }
  function frame(time){
    if(closed||!visible||frozen)return;
    const dt=time-prevTime;
    if(dt>=29||!prevTime){
      const step=prevTime?min(.08,dt/1000):0;
      prevTime=time;clock+=step;
      blend=min(1,blend+step/.92);
      if(dpr!==min(2,canvas.ownerDocument.defaultView?.devicePixelRatio||1))fit();else draw();
    }
    raf=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(raf);prevTime=0;
    if(!closed&&visible&&!frozen)raf=requestAnimationFrame(frame);
  }
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;sync();
  }):null;
  observer?.observe(canvas);
  resize?.observe(canvas);
  fit();sync();
  return {
    select(index){
      const next=Number(index);
      if(closed||![0,1,2].includes(next)||next===state)return;
      previous.set(xyz);state=next;
      blend=frozen||!visible?1:0;
      if(blend===1)draw();
    },
    pause(value){
      if(closed)return;
      frozen=!!value;
      if(frozen&&blend<1){blend=1;draw();}
      sync();
    },
    destroy(){closed=true;sync();resize?.disconnect();observer?.disconnect();}
  };
}
