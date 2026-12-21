import {initWaitlist} from "./waitlist.js";
import {mobileNav, swipe} from './mobile.js';
import {mountForm} from './forma.js';
import {mountDust} from './dust.js';
import {mountAudio} from './ambient.js';
const $=selector=>document.querySelector(selector), all=selector=>Array.from(document.querySelectorAll(selector));
const root=document.documentElement;
let english=false;
const t=(es,en)=>english?en:es;
const setLabel=(el,name)=>{el.setAttribute('aria-label',name);el.title=name};
const expanded=(el,state)=>el.setAttribute('aria-expanded',String(state));
const header=$('header'),burger=$('.burger'),language=$('.language'),langs=$('#idiomas'),menu=$('nav');
const pages=all('nav a').map(a=>[a,$(a.hash)]);
function scrollMenu(){
 header.classList.toggle('compact',scrollY>26);
 let active=null;
 for(const [a,region] of pages)if(region.getBoundingClientRect().top<innerHeight*.4)active=a;
 for(const [a] of pages){
   a.classList.toggle('active',active===a);
   if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
}
scrollMenu();addEventListener('scroll',scrollMenu,{passive:true});
const drawer=$('#drawer');
mobileNav(menu,burger,drawer,'(max-width:980px)');
function openLang(value){langs.hidden=!value;expanded(language,value)}
language.onclick=()=>openLang(langs.hidden);
for(const action of ['click','focusin'])document.addEventListener(action,e=>{
 if(!e.target.closest('.lang'))openLang(false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!langs.hidden){openLang(false);language.focus()}
});
matchMedia('(max-width:980px)').addEventListener('change',()=>openLang(false));
const shapes=all('[data-shape]');
const form=mountForm($('#form')),dust=mountDust($('#dust'));
const audio=mountAudio(all('[data-sound]'),()=>english?'en':'es');
shapes.forEach((el,idx)=>el.onclick=()=>{
 const wasOpen=el.getAttribute('aria-expanded')==='true';
 for(const button of shapes){
   const show=button===el&&!wasOpen;
   expanded(button,show);$('#'+button.getAttribute('aria-controls')).hidden=!show;
 }
 if(!wasOpen)form.select(idx);
});
const motion=all('#motion,.model-motion'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches;
function syncMotion(){
 const blocked=paused||!!$('dialog[open]');root.classList.toggle('paused',blocked);
 form.pause(blocked);dust.pause(blocked);
 for(const btn of motion){
   setLabel(btn,paused?t('Reanudar animación','Resume animation'):t('Pausar animación','Pause animation'));
   btn.querySelector('use').setAttribute('href',paused?'#play':'#pause');
 }
}
motion.forEach(btn=>btn.onclick=()=>{paused=!paused;syncMotion()});
reduced.addEventListener('change',()=>{paused=reduced.matches;syncMotion()});
const contact=$('#contact'), topic=$('#topic'), copy=$('#copy-btn'), copyCaption=copy.querySelector('span');
function draft(){$('#draft').href='mailto:hola@niumans.ai?subject='+encodeURIComponent(topic.value)}
topic.onchange=draft;
let copyTimer;
function resetCopy(){clearTimeout(copyTimer);copyCaption.textContent=t('Copiar','Copy')}
copy.onclick=async()=>{
 try{
   await navigator.clipboard.writeText('hola@niumans.ai');
   copyCaption.textContent=t('Copiado','Copied');
 }catch{
   const range=document.createRange();range.selectNodeContents($('.email>span'));
   getSelection().removeAllRanges();getSelection().addRange(range);copyCaption.textContent=t('Seleccionado','Selected');
 }
 clearTimeout(copyTimer);copyTimer=setTimeout(resetCopy,2400);
};
function openDialog(dialog){
 openLang(false);dialog.showModal();dialog.scrollTop=0;syncMotion();
}
initWaitlist(openDialog);
drawer.addEventListener('close',syncMotion);
drawer.addEventListener('toggle',syncMotion);
all('dialog:not(.drawer)').forEach(dialog=>{
 dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
  const r=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))dialog.close();
 });
 dialog.addEventListener('close',syncMotion);
});
all('[data-contact]').forEach(el=>el.onclick=()=>{resetCopy();draft();openDialog(contact)});
$('[data-values]').onclick=()=>openDialog($('#principles'));
// A visual reading of the manifesto. Each passage can be replayed or held.
const film=$('#film'),photo=$('.film-photo'),caption=$('.subtitle'),play=$('#playing');
const scenes=[
 ['presencia','Creemos en un futuro donde la inteligencia artificial nos ayude a ser más humanos.','We believe in a future where artificial intelligence helps us be more human.'],
 ['nosotros','Donde envejecer pueda significar seguir siendo independiente.','Where growing older can mean staying independent.'],
 ['charla','Donde una discapacidad encuentre cada vez menos barreras.','Where people with disabilities face fewer barriers.'],
 ['familia','Donde la distancia deje de ser un obstáculo para estar cerca.','Where distance no longer gets in the way of being close.'],
 ['mascotas','Donde cuidar a quienes amamos sea más sencillo.','Where caring for those we love is simpler.'],
 ['nosotros','Creemos que el verdadero progreso se mide en las vidas que logramos mejorar.','We believe true progress is measured by the lives we improve.'],
 ['portada','Por eso creamos inteligencia que escucha, aprende, acompaña y ayuda.','That’s why we create intelligence that listens, learns, keeps us company and helps.'],
 ['familia','Porque la tecnología más extraordinaria es aquella que hace posible una vida mejor.','Because the most extraordinary technology makes a better life possible.'],
 ['presencia','Somos Niumans.','We are Niumans.']
];
let index=0,elapsed=0,last=0,playing=false,request=0;
const duration=6500;
const progress=scenes.map((_,i)=>{
 const b=document.createElement('button');b.type='button';$('.frames').append(b);
 b.onclick=()=>showScene(i);return b;
});
function showScene(i){
 index=i;elapsed=0;last=0;const [img,es,en]=scenes[i];
 film.dataset.scene=img;photo.src='assets/'+img+'.webp';photo.style.objectPosition=img==='portada'?'82% 50%':'50% 43%';
 caption.textContent=t(es,en);
 $('#back-scene').disabled=i===0;
 $('#next-scene').disabled=i===scenes.length-1;
 progress.forEach((el,n)=>{el.style.setProperty('--progress',n<i?1:0);el.setAttribute('aria-current',String(n===i))});
 if(i<scenes.length-1){const next=new Image();next.src='assets/'+scenes[i+1][0]+'.webp'}
}
function tick(now){
 if(!playing||!film.open)return;
 if(last&&!document.hidden)elapsed+=Math.min(300,now-last);
 last=now;progress[index].style.setProperty('--progress',Math.min(1,elapsed/duration));
 if(elapsed>=duration){
  if(index===scenes.length-1){setPlay(false);return}
  showScene(index+1);
 }
 request=requestAnimationFrame(tick);
}
function setPlay(value){
 cancelAnimationFrame(request);playing=value;last=0;
 film.classList.toggle("is-playing", value);
 setLabel(play,value?t('Pausar','Pause'):t('Reproducir','Play'));
 play.querySelector('use').setAttribute('href',value?'#pause':'#play');
 if(value){if(elapsed>=duration)showScene(0);request=requestAnimationFrame(tick)}
}
play.onclick=()=>setPlay(!playing);
document.addEventListener('visibilitychange',()=>{if(film.open&&document.hidden)setPlay(false)});
film.addEventListener('close',()=>setPlay(false));
function moveScene(step){
 const next=index+step;
 if(next>=0&&next<scenes.length)showScene(next);
}
$('#back-scene').onclick=()=>moveScene(-1);
$('#next-scene').onclick=()=>moveScene(1);
swipe($('.frame'),moveScene);
film.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight')moveScene(1);
 if(e.key==='ArrowLeft')moveScene(-1);
});
all('[data-watch]').forEach(btn=>btn.onclick=()=>{showScene(0);openDialog(film);setPlay(!reduced.matches&&!paused)});
const texts=all('[data-en]').map(el=>[el,el.textContent]),alts=all('[data-alt-en]').map(el=>[el,el.alt]);
function translate(code){
 english=code==='en';root.lang=t('es-MX','en');
 for(const [el,es] of texts)el.textContent=t(es,el.dataset.en);
 for(const [el,es] of alts)el.alt=t(es,el.dataset.altEn);
 all('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===code)));
 language.querySelector('span').textContent=code.toUpperCase();setLabel(language,t('Cambiar idioma','Change language'));
 menu.setAttribute('aria-label',t('Navegación principal','Main navigation'));
 film.setAttribute('aria-label',t('Manifiesto de Niumans','Niumans manifesto'));
 all('[data-dismiss]').forEach(btn=>setLabel(btn,t('Cerrar','Close')));
 progress.forEach((el,n)=>setLabel(el,t(scenes[n][1],scenes[n][2])));
 openLang(false);
 setLabel(burger,t('Abrir menú','Open menu'));setLabel($('.drawer-close'),t('Cerrar menú','Close menu'));
 drawer.setAttribute('aria-label',t('Menú principal','Main menu'));
 setLabel($('#back-scene'),t('Escena anterior','Previous scene'));
 setLabel($('#next-scene'),t('Escena siguiente','Next scene'));
 syncMotion();audio.translate();resetCopy();draft();scrollMenu();
}
all('[data-lang]').forEach(el=>el.onclick=()=>{translate(el.dataset.lang);if(!el.closest('.drawer'))language.focus()});
translate('es');
