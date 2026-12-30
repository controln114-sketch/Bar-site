'use strict';
(() => {
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const rail=document.querySelector('.rail'),thumb=rail.querySelector('.thumb');
  const bound=(x,min,max)=>Math.min(max,Math.max(min,x));
  let trackTop=0,travel=1,maxY=0,drag=null,raf=0;
  // The thumb controls document scroll. Wheel, inertia, search and keyboard stay native.
  function sync(){
    raf=0;
    const t=bound(scrollY/Math.max(1,maxY),0,1);
    rail.style.setProperty('--progress',t.toFixed(5));
    rail.style.setProperty('--travel',(travel*t).toFixed(2)+'px');
    rail.setAttribute('aria-valuenow',String(Math.round(t*100)));
  }
  function measure(){
    maxY=Math.max(0,root.scrollHeight-root.clientHeight);
    rail.hidden=maxY===0;
    trackTop=rail.getBoundingClientRect().top;travel=Math.max(1,rail.clientHeight-thumb.offsetHeight);
    sync();
  }
  function move(e){
    if(drag===null||e.pointerId!==drag.id)return;
    scrollTo(0,maxY*bound((e.clientY-trackTop-drag.y)/travel,0,1));
  }
  function release(){
    root.classList.remove('rail-drag');drag=null;
  }
  rail.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();
    measure();
    drag={id:e.pointerId,y:thumb.contains(e.target)?e.clientY-thumb.getBoundingClientRect().top:thumb.offsetHeight/2};
    rail.setPointerCapture(e.pointerId);root.classList.add('rail-drag');
    move(e);
  });
  rail.addEventListener('pointermove',move);
  for(const name of ['pointerup','lostpointercapture','pointercancel'])rail.addEventListener(name,release);
  rail.addEventListener('keydown',e=>{
    const jump={Home:0,End:maxY,ArrowDown:scrollY+58,ArrowUp:scrollY-58,PageDown:scrollY+innerHeight*.82,PageUp:scrollY-innerHeight*.82}[e.key];
    if(jump===undefined)return;
    e.preventDefault();scrollTo(0,jump);
  });
  addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(sync)},{passive:true});
  addEventListener('resize',measure);
  new ResizeObserver(measure).observe(document.body);
  root.classList.add('has-rail');measure();

  // Tilt relative to each surface. A button can be inside an independently tilting dialog.
  const surfaces='button:not(:disabled),a[href]:not(.skip-link),dialog.window,.glass:not(.wave)';
  const active=new Set(),timeouts=new WeakMap();
  let pointer,update=0,releaseTouch=0;
  function reset(node){
    if(!active.has(node))return;
    active.delete(node);
    node.classList.add('returning');
    node.style.removeProperty('--tx');node.style.removeProperty('--ty');
    node.style.removeProperty('--x');node.style.removeProperty('--y');
    timeouts.set(node,setTimeout(()=>node.classList.remove('returning','angled'),390));
  }
  function leave(){
    pointer=null;
    for(const node of active)reset(node);
  }
  function tilt(){
    update=0;
    if(!pointer||reduced.matches)return;
    const e=pointer,targets=e.composed;
    const data=[];
    for(const node of targets){
      if(!(node instanceof Element)||!node.matches(surfaces)||!node.isConnected||node.classList.contains('in-transit'))continue;
      const rect=node.getBoundingClientRect();
      if(!rect.width||!rect.height)continue;
      if(node.matches('dialog')&&(e.x<rect.left||e.x>rect.right||e.y<rect.top||e.y>rect.bottom))continue;
      const u=bound((e.x-rect.left)/rect.width,0,1),v=bound((e.y-rect.top)/rect.height,0,1);
      const power=(e.touch ? .62 : 1)*(node.matches('dialog')?1.65:node.matches('.item-card,.recipe')?5:10);
      data.push({node,u,v,power});
    }
    for(const node of active)if(!data.some(d=>d.node===node))reset(node);
    for(const {node,u,v,power} of data){
      if(!active.has(node)){
        clearTimeout(timeouts.get(node));node.classList.remove('returning');
        node.classList.add('angled');active.add(node);
      }
      node.style.setProperty('--x',(u*100).toFixed(1)+'%');
      node.style.setProperty('--y',(v*100).toFixed(1)+'%');
      node.style.setProperty('--tx',((u*2-1)*power).toFixed(2)+'deg');
      node.style.setProperty('--ty',((1-v*2)*power).toFixed(2)+'deg');
    }
  }
  function point(e){
    if(reduced.matches||drag||e.isPrimary===false)return;
    if(e.pointerType==='touch'&&e.type!=='pointerdown')return;
    clearTimeout(releaseTouch);
    pointer={composed:e.composedPath(),x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
    if(!update)update=requestAnimationFrame(tilt);
  }
  for(const type of ['pointermove','pointerdown','pointerover'])document.addEventListener(type,point,{passive:true});
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget&&e.pointerType!=='touch')leave()});
  document.addEventListener('pointerup',e=>{if(e.pointerType==='touch')releaseTouch=setTimeout(leave,120)});
  document.addEventListener('pointercancel',leave);
  document.addEventListener('close',leave,true);
  addEventListener('blur',leave);
  addEventListener('scroll',leave,{passive:true});
  reduced.addEventListener('change',leave);
})();
