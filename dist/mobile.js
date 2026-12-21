// Reuse the same links on every screen. A native dialog keeps keyboard
// focus and background taps inside the mobile navigation while it is open.
export function mobileNav(nav, opener, sheet, media) {
  const anchor=document.createComment('navigation');
  nav.before(anchor);
  const mediaQuery=matchMedia(media);
  const close=()=>{if(sheet.open) sheet.close()};
  function restore(){
    if(sheet.open)return;
    anchor.after(nav);
    opener.setAttribute('aria-expanded','false');
  }
  opener.setAttribute('aria-haspopup','dialog');
  opener.setAttribute('aria-controls',sheet.id);
  opener.addEventListener('click',()=>{
    if(!mediaQuery.matches)return;
    sheet.querySelector('.drawer-body').prepend(nav);
    opener.setAttribute('aria-expanded','true');
    sheet.showModal();
    sheet.scrollTop=0;
    nav.querySelector('a')?.focus({preventScroll:true});
  });
  sheet.addEventListener('close',restore);
  sheet.addEventListener('click',event=>{
    if(event.target.closest('a, [data-lang], .drawer-close'))close();
    else if(event.target===sheet){
      const b=sheet.getBoundingClientRect();
      if(event.clientY>b.bottom||event.clientX<b.left||event.clientX>b.right)close();
    }
  });
  mediaQuery.addEventListener('change',close);
  window.addEventListener('pagehide',close);
}
// Follow a deliberate horizontal swipe. Leave vertical scrolling, pinch to
// zoom, and control taps to the browser.
export function swipe(node, step) {
  let start=null;
  node.addEventListener('touchstart',e=>{
    start=e.touches.length===1&&!e.target.closest('button, a, select') ? e.touches[0] : null;
  },{passive:true});
  node.addEventListener('touchmove',e=>{if(e.touches.length>1)start=null},{passive:true});
  node.addEventListener('touchcancel',()=>{start=null});
  node.addEventListener('touchend',e=>{
    if(!start||e.touches.length)return;
    const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.7)step(dx<0?1:-1);
  },{passive:true});
}
