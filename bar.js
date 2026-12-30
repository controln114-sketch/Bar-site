'use strict';
(() => {
  const $ = sel=>document.querySelector(sel);
  const $$ = sel=>Array.from(document.querySelectorAll(sel));
  const html=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=n=>Math.min(1,Math.max(0,n));
  const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
  const price=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' ₽';
  const unit=item=>item.time ? item.time+' мин' : item.size+' мл';
  const menu=$('#menu'),tabs=$('#categories'),cards=$('#cards'),detail=$('#detail'),booking=$('#reservation');
  const nav=$('.nav'),toggle=$('.hamburger'),links=$$('.navigation a'),pin=$('.pin'),stage=$('.hero'),cover=$('.transition');
  const sound=$('.sound'), muteAway=$('.mute-away');
  const approach=$('.approach'),contacts=$('#contacts'),intro=$('#intro');
  
  let active=0, selected=0, typing=0, lastMark='', intent='', revealReady=true, inMenu=false;
  const birdAsset=new Image();birdAsset.src='media/bird.webp';
  const setTone=(node,cat)=>node.style.setProperty('--tone',cat.color);
  function picture(box,cat,num){
    box.style.backgroundImage='url("'+cat.image+'")';
    box.style.setProperty('--px',num%2?'100%':'0%');
    box.style.setProperty('--py',num>=2?'100%':'0%');
  }
  function markNavigation(){
    const atBottom=contacts.getBoundingClientRect().top<=innerHeight*.44;
    const mark=atBottom?'#contacts':!inMenu?'#home':catalog[active].id==='hookah'?'#hookah':'#menu';
    if(lastMark===mark)return;
    lastMark=mark;
    for(const a of links){
      if(a.hash===mark)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    nav.classList.toggle('solid',mark!=='#home');
    muteAway.hidden=!inMenu||sound.getAttribute('aria-pressed')!=='true';
  }
  function category(index,animate=true){
    if(index===active && cards.childElementCount)return;
    effects.clearDelivery();active=index;
    const cat=catalog[index];
    setTone(menu,cat);
    Array.from(tabs.children).forEach((tab,i)=>{
      tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=i===index?0:-1;
    });
    cards.setAttribute('aria-labelledby',tabs.children[index].id);
    const children=cat.items.map((item,i)=>{
      const btn=document.createElement('button');
      btn.type='button';btn.className='item-card glass';
      btn.setAttribute('aria-haspopup','dialog');
      btn.innerHTML='<span class="drink-picture" aria-hidden="true"></span><span class="drink-name"></span><span class="drink-foot"><b data-assumed></b><small></small><svg aria-hidden="true"><use href="#i-up"/></svg></span>';
      btn.querySelector('.drink-name').textContent=item.name;
      btn.querySelector('b').textContent=price(item.price);
      btn.querySelector('small').textContent=unit(item);
      picture(btn.firstElementChild,cat,i);
      btn.addEventListener('click',()=>showItem(i));
      return btn;
    });
    cards.replaceChildren(...children);
    if(animate)effects.deliver();
    markNavigation();
  }
  catalog.forEach((cat,i)=>{
    const tab=document.createElement('button');
    tab.type='button';tab.setAttribute('role','tab');tab.className='tab glass';tab.id=cat.id==='hookah'?'hookah':'cat-'+cat.id;
    tab.setAttribute('aria-controls','cards');tab.textContent=cat.label;setTone(tab,cat);
    tab.addEventListener('click',()=>category(i));
    tabs.append(tab);
  });
  tabs.addEventListener('keydown',e=>{
    const limit=catalog.length;
    const pos={ArrowRight:(active+1)%limit,ArrowLeft:(active+limit-1)%limit,Home:0,End:limit-1}[e.key];
    if(pos===undefined)return;
    e.preventDefault();category(pos);tabs.children[pos].focus({preventScroll:true});
  });
  category(location.hash==='#hookah'?catalog.length-1:0,false);

  // The untyped part is kept in the layout, so the dialog has its final size from the first letter.
  function printPanel(){
    cancelAnimationFrame(typing);
    let total=0;
    const rows=$$('#detail-copy .type').map(node=>{
      const value=node.textContent;
      node.setAttribute('aria-label',value);
      const typed=document.createTextNode(''), rest=document.createElement('span');
      rest.style.visibility='hidden';rest.textContent=value;rest.setAttribute('aria-hidden','true');
      const caret=document.createElement('span');
      node.replaceChildren(typed,caret,rest);
      const start=total;total+=value.length;
      return {node,value,start,typed,rest,caret,done:false};
    });
    const first=performance.now();
    function draw(now){
      const progress=reduced.matches?1:clamp((now-first)/Math.min(total*8.9,2200));
      const count=Math.floor(total*progress);
      for(const row of rows){
        if(row.done || count<row.start)continue;
        const cursor=count-row.start;
        if(cursor>=row.value.length){
          row.done=true;row.node.textContent=row.value;
        }else{
          row.typed.data=row.value.slice(0,cursor);row.rest.textContent=row.value.slice(cursor);
          row.caret.className='cursor';
        }
      }
      if(progress<1)typing=requestAnimationFrame(draw);
    }
    draw(first);
  }
  function modal(d){
    if(d.open)return;
    html.style.setProperty('--sb',(innerWidth-html.clientWidth)+'px');
    d.showModal();
  }
  function showItem(index){
    effects.clearDelivery();
    const cat=catalog[active];
    selected=(index+cat.items.length)%cat.items.length;
    const item=cat.items[selected],art=detail.querySelector('.drink-picture'),feature=active===0&&selected===0;
    setTone(detail,cat);
    $('#detail-kind').textContent=cat.label;
    $('#detail-title').textContent=item.name;
    $('.tasting').textContent=item.taste;$('.ingredients').textContent=item.mix;
    $('.item-info').textContent=item.strength?item.strength+'   ·   '+unit(item)+'   ·   18+':unit(item)+'   ·   '+(item.abv?'Крепость '+item.abv+'%':'0% алкоголя');
    $('.detail-price').textContent=price(item.price);
    $('#item-number').textContent='0'+(selected+1)+' / 0'+cat.items.length;
    art.parentElement.classList.toggle('featured',feature);
    picture(art,cat,selected);
    if(feature)art.style.backgroundImage='url("media/negroni.webp")';
    if(!reduced.matches)art.animate([{transform:'translateY(16%) scale(.92)',opacity:0},{transform:'none',opacity:1}],{duration:760,easing:'cubic-bezier(.19,.8,.2,1)'});
    printPanel();
    modal(detail);
    detail.scrollTop=0;
  }
  $('.prev').addEventListener('click',()=>showItem(selected-1));
  $('.next').addEventListener('click',()=>showItem(selected+1));
  detail.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showItem(selected+(e.key==='ArrowRight'?1:-1))}
  });
  detail.addEventListener('close',()=>cancelAnimationFrame(typing));
  for(const d of [detail,booking]){
    d.querySelector('.close').addEventListener('click',()=>d.close());
    d.addEventListener('click',e=>{
      const b=d.getBoundingClientRect();
      if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))d.close();
    });
    d.addEventListener('close',()=>html.style.removeProperty('--sb'));
  }
  for(const button of $$('[data-book]')){
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click',()=>{navigation(false);modal(booking)});
  }
  let copyTimer;
  for(const button of $$('.copy'))button.addEventListener('click',async()=>{
    const phone=button.parentElement.querySelector('a[href^="tel"]');
    let copied=false;
    try{await navigator.clipboard.writeText(phone.textContent);copied=true}catch{
      const range=document.createRange(),selection=getSelection();
      range.selectNodeContents(phone);selection.removeAllRanges();selection.addRange(range);
      try{copied=document.execCommand('copy')}catch{}
      if(copied)selection.removeAllRanges();
    }
    clearTimeout(copyTimer);
    const toast=$('.toast');(booking.open?booking:document.body).append(toast);
    toast.textContent=copied?'Номер скопирован':'Номер выделен для копирования';
    toast.classList.add('show');
    copyTimer=setTimeout(()=>toast.classList.remove('show'),2100);
  });

  // Scroll progress is measured on the approach, never by swallowing scroll events.
  const recipe=$('.recipe');
  let recipeExpanded=false, passedRecipe=false;
  function showRecipe(expanded){
    recipeExpanded=expanded;
    recipe.setAttribute('aria-pressed',String(expanded));
    recipe.setAttribute('aria-describedby',expanded?'proportions':'negroni-note');
    recipe.setAttribute('aria-label',expanded?'Показать объём, крепость и цену Негрони':'Показать пропорции Негрони');
    recipe.style.setProperty('--front',expanded?'0':'1');
    recipe.style.setProperty('--back',expanded?'1':'0');
    $('#proportions').hidden=!expanded && reduced.matches;
    $('#proportions').setAttribute('aria-hidden',String(!expanded));
  }
  showRecipe(false);
  recipe.addEventListener('click',()=>showRecipe(!recipeExpanded));
  let startTime=0, idleFrame=0, ready=!html.classList.contains('opening'),startedByScroll=false, photo=ready?1:0,copy=photo;
  let previousY=scrollY,approachHeight=0,scrollFrame=0;
  function redraw(now){
    idleFrame=0;
    const progress=clamp(scrollY/Math.max(approachHeight,1));
    const auto=ready?clamp((now-startTime)/(startedByScroll?1900:2450)):0;
    if(reduced.matches || (ready&&startTime===0)){photo=1;copy=1}
    else{
      const next=Math.max(1-(1-smooth(auto/.94))**2.25,smooth(progress/.34));
      const text=Math.max(smooth((auto-.32)/.64),smooth((progress-.15)/.33));
      photo=Math.max(photo,next);copy=Math.max(copy,text);
    }
    stage.style.setProperty('--rise',photo.toFixed(4));
    stage.style.setProperty('--copy',copy.toFixed(4));
    if(ready&&copy<1)idleFrame=requestAnimationFrame(redraw);
    else if(ready)stage.classList.add('settled');
  }
  function skip(byScroll){
    if(ready)return;
    ready=true;startedByScroll=byScroll;
    intro.classList.add('finished');stage.classList.add('presenting');
    html.classList.remove('opening');startTime=performance.now();
    cancelAnimationFrame(idleFrame);idleFrame=requestAnimationFrame(redraw);
  }
  if(!ready){
    redraw(performance.now());
    intro.addEventListener('click',()=>skip(false));
    addEventListener('wheel',()=>skip(true),{passive:true,once:true});
    addEventListener('touchmove',()=>skip(true),{passive:true,once:true});
    document.addEventListener('keydown',e=>{if(!ready){skip(false);if(['Enter','Escape',' '].includes(e.key))e.preventDefault()}},{capture:true});
    setTimeout(()=>skip(false),8200);
  }
  function scrollUpdate(){
    scrollFrame=0;
    const y=scrollY,progress=clamp(y/approachHeight);
    const plain=reduced.matches;
    if(!ready&&y>4)skip(true);
    if(!plain){
      const lift=smooth(progress/.52);
      const dusk=smooth((progress-.56)/.44);
      stage.style.setProperty('--lift',lift.toFixed(4));
      stage.style.setProperty('--dusk',(dusk*.99).toFixed(4));
      if(passedRecipe !== (progress>.19)){
        passedRecipe=progress>.19;showRecipe(passedRecipe);
      }
      if(ready&&copy<1){cancelAnimationFrame(idleFrame);redraw(performance.now())}
    }else{
      stage.style.setProperty('--dusk','0');stage.style.setProperty('--lift','0');
    }
    const below=y>=approachHeight*(plain?1:.97)-2;
    const reverse=!revealReady||previousY>y;
    const overlap=plain||below?1:reverse?smooth((progress-.74)/.23):0;
    menu.parentElement.style.opacity=String(overlap);
    menu.parentElement.style.pointerEvents=below?'':'none';
    if(!plain && below && !inMenu && revealReady && intent!=='#contacts' && !html.classList.contains('rail-drag') && y<approachHeight+innerHeight*.7){
      effects.uncover();revealReady=false;
    }
    if(y<approachHeight*.55)revealReady=true;
    if((!below&&inMenu)||y>approachHeight+innerHeight*.76||plain)effects.stopCloth();
    if(!plain && !below && reverse){
      stage.style.opacity=String(1-overlap);
    }else if(!below||plain)stage.style.opacity='';
    inMenu=below;
    pin.classList.toggle('off',below&&!plain);pin.inert=below&&!plain;
    previousY=y;markNavigation();
  }
  function queueScroll(){if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollUpdate)}
  function reflow(){approachHeight=Math.max(approach.offsetHeight,1);queueScroll()}
  addEventListener('scroll',queueScroll,{passive:true});
  addEventListener('pointerdown',()=>{if(!cover.hidden)effects.stopCloth()},{passive:true});
  addEventListener('resize',reflow,{passive:true});
  reduced.addEventListener('change',()=>{skip(false);effects.clearDelivery();showRecipe(false);passedRecipe=false;reflow()});
  menu.addEventListener('focusin',event=>{
    if(!event.target.matches(':focus-visible'))return;
    if(!inMenu){
      revealReady=false;
      window.scrollTo({top:approach.offsetHeight,behavior:'instant'});
      scrollUpdate();
    }
    effects.stopCloth();
    if(event.target.getBoundingClientRect().top<nav.offsetHeight){
      event.target.scrollIntoView({block:'center',behavior:'instant'});
    }
  });
  reflow();
  const portrait=$('.portrait');
  if(!reduced.matches)portrait.classList.add('waiting');
  const watcher=new IntersectionObserver(([event])=>{
    if(event.isIntersecting){portrait.classList.remove('waiting');watcher.disconnect()}
  },{threshold:.18});
  watcher.observe(portrait);

  function navigation(open){
    nav.classList.toggle('is-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Закрыть навигацию':'Открыть навигацию');
    $('main').inert=open;contacts.inert=open;
    if(open)links[0].focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>navigation(!nav.classList.contains('is-open')));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){navigation(false);toggle.focus()}});
  matchMedia('(min-width:961px)').addEventListener('change',e=>{if(e.matches)navigation(false)});

  let intentTimer;
  function visit(hash,instant=false,keyboard=false){
    skip(false);navigation(false);
    clearTimeout(intentTimer);intent=hash;
    const isMenu=hash==='#menu'||hash==='#hookah';
    if(isMenu){
      const target=hash==='#hookah'?catalog.length-1:(active===catalog.length-1?0:active);
      category(target,inMenu&&contacts.getBoundingClientRect().top>innerHeight*.5&&!instant);
    }
    if(instant || !isMenu)effects.stopCloth();
    const y=isMenu?approach.offsetHeight+(reduced.matches?0:Math.min(48,innerHeight*.055)):hash==='#contacts'?contacts.offsetTop:0;
    if(instant||keyboard)revealReady=false;
    if(keyboard){
      const dest=isMenu?tabs.children[active]:hash==='#contacts'?$('.line a'):$('.main-cta');
      dest.focus({preventScroll:true});
    }
    window.scrollTo({top:y,behavior:reduced.matches||instant||keyboard?'instant':'smooth'});
    intentTimer=setTimeout(()=>{intent=''},1500);
  }
  $$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{
    if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
    e.preventDefault();visit(a.hash,false,e.detail===0);
    if(location.hash!==a.hash){
      try{history.pushState(null,'',a.hash)}catch{}
    }
  }));
  history.scrollRestoration='manual';
  const deepLink=()=>visit(['#contacts','#hookah','#menu'].includes(location.hash)?location.hash:'#home',true);
  addEventListener('popstate',deepLink);
  if(location.hash)addEventListener('load',deepLink,{once:true});
  $('.year').textContent=new Date().getFullYear();

  // The stereo loop is decoded only on request. Leave the playhead in place on pause.
  const music=$('#music');
  let playing=false, fadeFrame=0, version=0;
  const setSound=on=>{
    playing=on;sound.setAttribute('aria-pressed',String(on));
    sound.setAttribute('aria-label',on?'Выключить музыку':'Включить музыку');
    $('.sound-label').textContent=on?'Звук вкл.':'Звук выкл.';
    muteAway.hidden=!inMenu||!on;
  };
  function fade(to,duration){
    cancelAnimationFrame(fadeFrame);
    const start=performance.now(),from=music.volume;
    function frame(t){
      const k=clamp((t-start)/duration);
      music.volume=from+(to-from)*smooth(k);
      if(k<1)fadeFrame=requestAnimationFrame(frame);
      else if(!to)music.pause();
    }
    fadeFrame=requestAnimationFrame(frame);
  }
  muteAway.addEventListener('click',()=>sound.click());
  sound.addEventListener('click',async()=>{
    const request=++version;
    if(playing){setSound(false);fade(0,400);return}
    try{
      cancelAnimationFrame(fadeFrame);
      if(music.paused)music.volume=0;
      setSound(true);
      await music.play();
      if(version===request&&playing)fade(.43,950);
    }catch{
      if(version!==request)return;
      setSound(false);$('.sound-label').textContent='Звук недоступен';
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(fadeFrame);music.pause()}
    else if(playing){
      music.volume=0;
      music.play().then(()=>{if(playing)fade(.43,500)}).catch(()=>setSound(false));
    }
  });
})();
