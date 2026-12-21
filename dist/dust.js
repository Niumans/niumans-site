// Particle filaments in perspective, aligned with the light sculpture.
export function mountDust(canvas) {
  const c=canvas.getContext('2d'), hero=canvas.closest('.hero'), subject=canvas.previousElementSibling;
  if(!c) return {pause(){}};
  const {cos,sin,PI,min,max,pow}=Math, turn=PI*2;
  let seed=493;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let w,h,cx,cy,size,small,visible=true,frozen=false,raf=0,last=0,time=0,px=-300,py=-300,pulse=-3;
  let aimX=-300,aimY=-300,hitX=0,hitY=0;
  const field=Array.from({length:1950},()=>[rand(),rand(),rand(),rand()]);
  // Build reusable light sprites for soft glows with a sharp central point.
  const lights=['103,245,231','255,145,95','255,244,219','64,200,194'].map(tint=>{
    const lamp=document.createElement('canvas');lamp.width=lamp.height=40;
    const b=lamp.getContext('2d'),g=b.createRadialGradient(20,20,0,20,20,20);
    for(const [d,f] of [[0,1],[.16,.98],[.24,.48],[.4,.16],[1,0]])g.addColorStop(d,'rgba('+tint+','+f+')');
    b.fillStyle=g;b.fillRect(0,0,40,40);return lamp;
  });
  function light(x,y,s,a,k) {
    if(x<0||y<0||x>w||y>h||a<.028)return;
    const dx=px-x,dy=py-y, near=max(0,1-(dx*dx+dy*dy)/15000);
    if(near>0){
      const pull=near*near*.32;
      x+=dx*pull;y+=dy*pull;a+=near*.45;s+=near*2.2;
    }
    c.globalAlpha=min(1,a);
    c.drawImage(lights[k],x-s*.5,y-s*.5,s,s);
  }
  function draw() {
    c.clearRect(0,0,w,h);
    const y0=cy+.0075*size*cos(time*turn/7);
    // A volumetric cloud of luminous points orbiting a tilted superellipse.
    const n=small?410:810;
    for(let i=0;i<n;i++){
      const [a,b,d,e]=field[i],phi=a*turn+time*(.04+.085*e);
      const u=cos(phi),v=sin(phi),z=sin(b*turn+time*.2);
      const grow=1+(d*d-.12)*.46+z*.035;
      const x=cx+size*.364*grow*Math.sign(u)*pow(Math.abs(u),.81);
      const y=y0+size*(.232*grow*Math.sign(v)*pow(Math.abs(v),.8)*(1+.17*u)+z*.018);
      const blink=pow(.5+.5*cos(time*(.6+e*2.8)+19*d),2);
      light(x,y,(3+e*6)*(1+.3*z),(.1+blink*.72)*(1-d*.46),b<.12?2:u>.32?1:0);
    }
    // Interlaced current below the face, with depth from the perspective divide.
    for(let i=0;i<(small?630:1140);i++){
      const [a,b,d,e]=field[i+810],t=(a+time*(.025+.03*d))%1;
      const z=.7*cos(t*turn*1.4+time*.34+b*1.2);
      const f=1/(1-.14*z),u=(t-.5)*1.95*f, x=cx+size*u;
      const phase=t*8-time*.23+b*1.8;
      const y=y0+size*(.271+sin(phase)*(.042+.026*d)+.042*cos(t*16+time*.33+d)+.055*(d-.5)+.01*(b-.5))*f;
      const fade=min(1,t*10,(1-t)*10)*(small?.82:max(0,min(1,x/w*2-.46)));
      light(x,y,(2+e*4.6)*f,fade*(.09+.63*pow(.5+.5*sin(time*2.25+b*27),4)),i%11===0?2:3);
    }
    // An expanding spark wave follows a tap.
    const t=(time-pulse)/1.65;
    if(t>=0&&t<1)for(let i=0;i<210;i++){
      const [a,b,d,e]=field[i+271],angle=turn*a+t*.4;
      const radius=(.3+.12*d)*size*(1-pow(1-t,2));
      light(hitX+cos(angle)*radius,hitY+sin(angle)*radius,3+e*9,(1-t)*(.4+.6*b),b>.6?1:0);
    }
    c.globalAlpha=1;
  }
  function fit(){
    const box=canvas.getBoundingClientRect(),art=subject.getBoundingClientRect();
    w=box.width;h=box.height;small=innerWidth<760||h<innerHeight*.65;
    const dpr=min(devicePixelRatio||1,small?1.45:1.75);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);
    size=art.width;cx=art.left-box.left+size*.51;cy=art.top-box.top+art.height*.478;
    draw();
  }
  function frame(now){
    if(!last||now-last>=27){
      time+=last?min(.08,(now-last)*.001):0; last=now;
      px+=(aimX-px)*.24;py+=(aimY-py)*.24;draw();
    }
    raf=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(raf);last=0;
    if(visible&&!frozen&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function point(event) {
    const area=canvas.getBoundingClientRect();
    aimX=event.clientX-area.left;aimY=event.clientY-area.top;
    if(event.type==='pointerdown'&&!event.target.closest('a,button')&&!frozen){
      hitX=aimX;hitY=aimY;pulse=time;
    }
  }
  hero.addEventListener('pointermove',point,{passive:true});
  hero.addEventListener('pointerdown',point,{passive:true});
  const leave=()=>{aimX=px=-300;aimY=py=-300};
  hero.addEventListener('pointerleave',leave);
  hero.addEventListener('pointercancel',leave);
  hero.addEventListener('pointerup',e=>{if(e.pointerType==='touch')leave()});
  const resize=new ResizeObserver(fit);resize.observe(canvas);resize.observe(subject);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(canvas);
  document.addEventListener('visibilitychange',sync);fit();sync();
  return {pause(flag){frozen=flag;sync()}};
}
