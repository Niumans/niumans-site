'use strict';
const find=(q,root=document)=>root.querySelector(q);
const list=(q,root=document)=>[...root.querySelectorAll(q)];
const header=find('header');
const nav=find('nav');
const burger=find('.burger');
const links=list('nav a');
function menu(open){
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open?'Cerrar menú':'Abrir menú');
  nav.classList.toggle('visible',open);
}
burger.addEventListener('click',()=>menu(!nav.classList.contains('visible')));
document.addEventListener('click',e=>{if(!burger.contains(e.target))menu(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && nav.classList.contains('visible')){menu(false);burger.focus();}
});
document.addEventListener('focusin',e=>{if(!header.contains(e.target))menu(false);});
function checkNav(){
  header.classList.toggle('scrolled',window.scrollY>5);
  const y=header.offsetHeight+window.innerHeight*.22;
  links.forEach(link=>{
    const rect=find(link.hash).getBoundingClientRect();
    const current=rect.top<=y&&rect.bottom>=y;
    link.classList.toggle('current',current);
    if(current)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
checkNav();
window.addEventListener('scroll',checkNav,{passive:true});
window.addEventListener('resize',()=>{checkNav();if(window.innerWidth>930)menu(false)});

const scenes=list('.scene img');
const steps=list('[data-scene]');
steps.forEach((control,index)=>control.addEventListener('click',()=>{
  const wasOpen=control.getAttribute('aria-expanded')==='true';
  steps.forEach((other,i)=>{
    const active=index===i && !wasOpen;
    other.setAttribute('aria-expanded',String(active));
    other.closest('.story').classList.toggle('active',active);
    find('#'+other.getAttribute('aria-controls')).hidden=!active;
    scenes[i].classList.toggle('active',index===i);
    scenes[i].setAttribute('aria-hidden',String(index!==i));
  });
}));
list('[data-detail]').forEach(button=>button.addEventListener('click',()=>{
  const selected=button.dataset.detail;
  list('[data-detail]').forEach(el=>{
    const active=el.dataset.detail===selected;
    el.classList.toggle('selected',active);
    el.setAttribute('aria-pressed',String(active));
  });
  list('.detail-description p').forEach((p,i)=>p.hidden=i!==Number(selected));
}));

const contact=find('#contacto');
const topic=find('#tema');
const address=find('.email span').textContent;
function draft(){
  const subject=topic.selectedOptions[0].textContent;
  const body='Hola, equipo de Niumans.\n\n'+topic.value+'\n\n';
  find('#mailto').href='mailto:'+address+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
topic.addEventListener('change',draft);
list('[data-contact]').forEach(btn=>btn.addEventListener('click',()=>{
  if(btn.closest('details'))topic.selectedIndex=0;
  draft();
  contact.showModal();
}));
let copiedTimer;
find('#copy-btn').addEventListener('click',async()=>{
  const label=find('#copy-btn span');
  try{
    await navigator.clipboard.writeText(address);
    label.textContent='Copiado';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(find('.email span'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    label.textContent='Seleccionado';
  }
  clearTimeout(copiedTimer);
  copiedTimer=setTimeout(()=>label.textContent='Copiar',2400);
});
list('[data-close]').forEach(el=>el.addEventListener('click',()=>el.closest('dialog').close()));
list('dialog').forEach(el=>el.addEventListener('click',evt=>{
  if(evt.target!==el)return;
  const box=el.getBoundingClientRect();
  if(evt.clientX<box.left||evt.clientX>box.right||evt.clientY<box.top||evt.clientY>box.bottom)el.close();
}));

const reel=find('#historia');
const frames=[
  ['charla','La mañana empieza con un café y una pregunta. «¿De qué te gustaría platicar hoy?»','Una conversación durante el desayuno'],
  ['familia','Por la tarde, una videollamada. Tu papá tiene algo que contarte y quiere ver tu cara.','Una llamada familiar'],
  ['mascotas','Antes de volver a casa, le dejas un saludo a quien te espera moviendo la cola.','NiuBot y un perro en casa'],
  ['portada','Imaginamos una inteligencia que nos ayude a estar más cerca. Somos Niumans.','NiuBot en una sala soleada']
];
const screen=find('.reel-photo img');
const toggle=find('.toggle');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=true,at=0,start=0,elapsed=0,frameId=0;
const duration=7000;
const bars=frames.map(([src,caption,alt],i)=>{
  const b=document.createElement('button');
  b.type='button'; b.setAttribute('aria-label',alt);
  b.addEventListener('click',()=>show(i));
  find('.lines').append(b);
  return b;
});
function show(i){
  at=i;elapsed=0;start=performance.now();
  const [src,caption,alt]=frames[i];
  screen.src='../assets/'+src+'.webp';screen.alt=alt;
  screen.style.objectPosition=src==='portada'?'89% center':'50% 38%';
  find('#caption').textContent=caption;
  bars.forEach((bar,n)=>{
    bar.style.setProperty('--progress',n<i?1:0);
    if(n===i)bar.setAttribute('aria-current','step');else bar.removeAttribute('aria-current');
  });
}
function play(yes){
  cancelAnimationFrame(frameId);
  if(yes&&elapsed>=duration)show(0);
  paused=!yes;
  start=performance.now()-elapsed;
  find('use',toggle).setAttribute('href',paused?'#play':'#pause');
  toggle.setAttribute('aria-label',paused?(elapsed>=duration?'Volver a ver':'Reproducir'):'Pausar');
  if(yes)frameId=requestAnimationFrame(advance);
}
function advance(now){
  elapsed=Math.max(0,now-start);
  bars[at].style.setProperty('--progress',Math.min(elapsed/duration,1));
  if(elapsed>=duration){
    if(at===frames.length-1){play(false);return;}
    show(at+1);
  }
  frameId=requestAnimationFrame(advance);
}
find('[data-watch]').addEventListener('click',()=>{
  reel.showModal();
  show(0); play(!reduced.matches);find('[data-close]',reel).focus();
});
toggle.addEventListener('click',()=>play(paused));
reel.addEventListener('close',()=>play(false));
reel.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight')show((at+1)%frames.length);
  if(e.key==='ArrowLeft')show((at+frames.length-1)%frames.length);
});
document.addEventListener('visibilitychange',()=>{if(reel.open&&document.hidden)play(false)});
