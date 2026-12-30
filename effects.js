'use strict';
const effects = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { n = clamp(n); return n * n * (3 - 2 * n); };
  const mix = (a, b, t) => a + (b - a) * t;
  const byId = id => document.getElementById(id);
  const once = (parent, tag, className) => {
    const node = document.createElement(tag);
    node.className = className;
    parent.append(node);
    return node;
  };

  // Each drop falls along the smooth part of the glass, with pauses from surface tension.
  const drops = document.querySelector('.condensation');
  [27,29.3,31.8,34,37,39.2,42.4,45,48.2,50,53,56.2,58,60.9,63.8,66,68.3,70.5].forEach((left,i) => {
    const d = once(drops,'i','drop'), size = .5 + ((i*11)%7)*.084;
    d.style.cssText = 'left:'+left+'%;top:'+(37.5+(i*19%14))+'%;--size:'+ size + '%;--fall:'+(1300 + i*911%760)+'%;--duration:'+(5.8+i*47%8)+'s;--delay:-'+(i*7%11 +.4)+'s';
  });

  // Match toe position between the upstroke and downstroke rows of the atlas.
  const cycle=[0,0,1,2,3,4,4,5,2,1];
  function position(bird,x,y,angle,cycles,depth=1){
    const frame=cycle[Math.floor(cycles*cycle.length)%cycle.length];
    if(frame!==bird.frame){
      bird.frame=frame;
      bird.style.setProperty('--sx',(frame%3*50)+'%');
      bird.style.setProperty('--sy',frame>=3?'100%':'0%');
      bird.style.setProperty('--dy',frame>=3?'22.6%':'0%');
      bird.style.setProperty('--dx',[0,.4,-1.7,-.1,-.4,-1.6][frame]+'%');
    }
    bird.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-39%,-78%) rotate('+angle+'deg) scale('+depth+')';
    bird.style.transformOrigin='39% 78%';
  }
  const cover=document.querySelector('.transition'),silk=byId('silk'),puller=byId('puller');
  const cloth=silk.getContext('2d',{alpha:true});
  const hand=once(cover,'div','grip'),pin=once(cover,'div','eyelet');
  // Claws open on descent, then curl over the two sides of the metal eyelet.
  hand.innerHTML='<svg viewBox="0 0 56 48" fill="none" stroke-linecap="round"><defs><linearGradient id="toe-metal" x2="0.35" y2="1"><stop stop-color="#081315"/><stop offset=".54" stop-color="#486163"/><stop offset="1" stop-color="#9bc5b9"/></linearGradient></defs><path d="M22 3Q18 14 26 23M35 3Q29 15 34 22" stroke="#010705" stroke-width="8"/><path d="M22 4Q18 14 26 23M35 5Q29 15 34 22" stroke="url(#toe-metal)" stroke-width="4"/><g stroke="url(#toe-metal)" stroke-width="3.3"><path d="M27 21Q12 23 19 36 M23 23Q6 28 15 38"/><path d="M26 21Q39 23 33 37 M33 20Q49 23 43 34 M32 21Q44 26 38 38"/></g></svg>';
  const bits=once(cover,'div','wakes');
  const plumes=Array.from({length:6},(_,i)=>{
    const el=once(bits,'img','loose');
    el.src=document.querySelector('.f-left img').src;el.alt='';
    el.style.width=(i%2===0?8:5.5)+'%';return el;
  });
  const sine=Float32Array.from({length:4096},(_,i)=>Math.sin(i*Math.PI/2048));
  const sin=n=>sine[(n*651.8986469|0)&4095];
  let clothFrame=0,raster;
  const grain=Float32Array.from({length:4096},(_,i)=>1.37*Math.sin(i*31.09)+.72*Math.sin(i*.153));
  function paintCloth(t,grabX,grabY,shimmer,tension,time) {
    const w=silk.width,h=silk.height,data=raster.data;
    const taut=ease(t*4.2),pull=ease(t*7.8),lift=.83*taut;
    const aspect=w/h,deltaX=grabX-.014;
    const phase=time*.0022, opening=1-pull;
    const line=new Path2D();
    for(let row=0;row<h;row++){
      const v=row/h,dv=v-grabY,dist=Math.abs(dv);
      // The leading edge follows the grip. The bottom has more slack than the top.
      const sway=sin(15*dist-10*t+2)*.07+sin(25*dist-t*16)*.027;
      const lag=lift*(Math.pow(dist,.66)*(.65+.26*dv)+sway*dist);
      const edge=w*(deltaX-(.38+t*.13)*opening-lag);
      const start=Math.max(0,Math.ceil(edge)),k=row*w*4;
      data.fill(0,k,Math.min(k+w*4,k+start*4));
      if(!row)line.moveTo(edge,row);else line.lineTo(edge,row);
      if(start>=w)continue;
      const vertical=dv*dv+.0011;
      const hang=sin(v*4+phase)*.31+sin(12*v+phase)*.046;
      const flood=.57+.65/(1+vertical*6);
      const depth=.56+.44*sin(3*v+phase*.57+.13);
      for(let i=start;i<w;i++){
        const d=(i-edge)/w,u=i/w,rx=(u-grabX)*aspect;
        const r=Math.sqrt(rx*rx+vertical);
        const radial=(1+1.3*tension)/(.4+5.6*r);
        const curl=(u-.56*grabX)*Math.min(aspect,1.9);
        const verticalFold=31*curl+hang+sin(curl*12+v*5)*.8;
        const folds=dv/(r+.045)*17+23*r+sin(12*r-6*t+dv*5)*.84;
        const weight=Math.min(.99,radial*.28+taut*.82+tension*.13);
        const wave=verticalFold*(1-weight)+folds*weight-1.6*t+sin(10*t-d*6)*taut;
        const ridge=.5+.5*sin(wave+sin(wave*.58+v*5)*.82);
        const secondary=.5+.5*sin(2.6*wave+.7*phase+dv*7);
        const peak=ridge*ridge*ridge, detail=secondary*secondary;
        const specular=peak*(12+8*detail+21*peak+radial*26)+detail*4;
        const hem=taut*(d<.014?.6:1)*(9+4*sin(110*d))*Math.max(0,1-d*9);
        const lum=2+shimmer*((3+specular*flood+7*ridge+hem)*(.58+depth*.46)+grain[(i*9+row*5)&4095]);
        const p=k+i*4;data[p]=lum*.64;data[p+1]=lum*.92;data[p+2]=lum;data[p+3]=255;
      }
    }
    cloth.putImageData(raster,0,0);
    if(pull>0){
      cloth.save();cloth.lineJoin='round';
      cloth.lineWidth=2;cloth.strokeStyle='rgba(117,181,164,.74)';cloth.stroke(line);
      cloth.translate(4,0);cloth.lineWidth=.85;cloth.setLineDash([2.4,1.6]);cloth.strokeStyle='rgba(145,199,192,.65)';cloth.stroke(line);cloth.restore();
    }
  }
  function stopCloth(){
    cancelAnimationFrame(clothFrame);cover.hidden=true;clothFrame=0;
    cover.classList.remove('caught');raster=null;
  }
  function uncover(){
    if(reduced.matches||!cloth)return;
    stopCloth();
    cover.hidden=false;cover.style.opacity='1';
    const w=cover.clientWidth,h=cover.clientHeight,span=puller.offsetWidth;
    const density=Math.min(.85,Math.sqrt((sky.low?73000:169000)/(w*h)));
    silk.width=Math.round(w*density);silk.height=Math.round(h*density);
    raster=cloth.createImageData(silk.width,silk.height);
    const start=performance.now(),restX=w<630?.28:.206,restY=.545;
    hand.style.width=span*.145+'px';pin.style.width=span*.101+'px';
    let prev=-100;
    function tick(now){
      const dt=now-start,approach=clamp(dt/870),catching=ease((dt-765)/225);
      const pull=clamp((dt-1080)/1860),tension=ease((dt-720)/495);
      if(pull>=1||reduced.matches){stopCloth();return}
      // Draw the cloth and its grip at the same instant, even at a lower frame rate.
      if(dt-prev<(sky.low?31:15)){clothFrame=requestAnimationFrame(tick);return}
      prev=dt;
      const arrival=1-(1-approach)**1.85;
      const jump=.037*ease((dt-870)/370);
      const flightX=1.98*(.47*pull*pull+.53*ease(pull));
      const gripX=restX+jump+flightX;
      const gripY=restY-.087*ease((dt-830)/390)-.34*pull+.055*Math.sin(pull*9.5)+.013*pull*Math.sin(dt/69);
      const x=w*mix(-.67*span/w,gripX,arrival);
      const y=h*gripY-h*.31*(1-ease(approach))-.04*span+Math.sin(dt/77)*span*.022*(1-catching);
      const angle=11*(1-arrival)-12*Math.sin(approach*Math.PI)-11*tension+7*pull+2.6*Math.sin(dt/87);
      paintCloth(pull,gripX,gripY,ease(dt/425),tension,dt);
      const beat=dt/485+.35*ease((dt-585)/505)+.72*ease((dt-1110)/605);
      position(puller,x,y,angle,beat,.86+.14*arrival+.045*Math.sin(pull*4.9));
      hand.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-20%) rotate('+angle*.4+'deg) scale('+(.52+.48*ease((dt-390)/440))+')';
      hand.style.opacity=String(ease((dt-420)/295));
      pin.style.transform='translate3d('+(gripX*w)+'px,'+(gripY*h)+'px,0) translate(-50%,-42%) rotate('+(-22*pull)+'deg)';
      pin.style.opacity=String(ease((dt-190)/355));
      if(dt>=865&&!cover.classList.contains('caught'))cover.classList.add('caught');
      for(let i=0;i<plumes.length;i++){
        const t=clamp((dt-1010-i*167)/1210);
        const el=plumes[i];
        el.style.opacity=String(Math.sin(t*Math.PI)*.92);
        if(t===0||t===1)continue;
        const px=w*(restX+i*.06+.1*t+Math.sin(t*6+i)*.04);
        const py=h*(.47+(i%3)*.008+.39*t*t-.11*Math.sin(t*3+i*1.1));
        el.style.transform='translate3d('+px+'px,'+py+'px,0) rotate('+(i*48-53+t*208)+'deg) scale('+(1-.46*t)+')';
      }
      cover.style.opacity=String(1-ease((pull-.78)/.22));
      clothFrame=requestAnimationFrame(tick);
    }
    tick(start);
  }

  // A glass tray hangs from the toes. Each photograph is carried only once.
  // Its landing position is measured from the real grid (including the second row).
  const courier=byId('courier'),cards=byId('cards');
  const deck=once(cards.parentElement,'div','service');
  deck.setAttribute('aria-hidden','true');
  deck.innerHTML='<div class="sling"><i></i><i></i><b></b></div><div class="cargo"></div>';
  const sling=deck.firstElementChild,cargo=deck.lastElementChild;
  let deliveryFrame=0;
  function clearDelivery(){
    cancelAnimationFrame(deliveryFrame);deliveryFrame=0;
    courier.classList.remove('delivering');
    deck.classList.remove('active');cargo.replaceChildren();
    for(const node of cards.children){
      node.classList.remove('in-transit','landed');
      for(const prop of ['opacity','transform','transition','--land'])node.style.removeProperty(prop);
      node.firstElementChild.style.removeProperty('opacity');
    }
  }
  function deliver(){
    clearDelivery();
    if(reduced.matches)return;
    const w=cards.offsetWidth,h=cards.offsetHeight;
    const nodes=Array.from(cards.children),span=courier.offsetWidth;
    const two=nodes[2].offsetTop>nodes[0].offsetTop;
    const trayWidth=span*1.03,drop=span*.36,small=span*.322;
    const from=-span*.81,dist=w+span*1.52;
    const duration=two?1870:2080;
    const route=nodes.map((node,i)=>{
      const pic=node.firstElementChild,mini=pic.cloneNode();
      cargo.append(mini);
      const side=trayWidth*(i-1.5)*.242;
      const x=node.offsetLeft+pic.offsetLeft+pic.offsetWidth/2;
      const y=node.offsetTop+pic.offsetTop+pic.offsetHeight/2;
      const release=duration*((x-from-side)/dist)+(two?(i<2?-98:133):0);
      mini.style.width=pic.offsetWidth+'px';
      return {node,pic,mini,side,release,x,y,scale:small/pic.offsetWidth,fall:two&&i>=2?790:622,landed:false};
    });
    for(const {node,pic} of route){
      node.classList.add('in-transit');
      node.style.opacity='0';node.style.transition='none';pic.style.opacity='0';
    }
    deck.classList.add('active');courier.classList.add('delivering');
    sling.style.width=trayWidth+'px';sling.style.height=drop+'px';
    const start=performance.now();
    const flightAt=ms=>{
      const t=ms/duration;
      const x=from+dist*t,y=h*(two?.106:.126)-span*.09*Math.sin(t*7)+span*.022*Math.cos(ms/78);
      const angle=Math.cos(ms/221)*4.3;
      return {x,y,angle};
    };
    const positionOnTray=(p,side)=>({x:p.x+side-p.angle*drop*.01745, y:p.y+drop-small*.37+side*p.angle*.01745});
    for(const r of route){
      const startPose=flightAt(r.release);
      r.from=positionOnTray(startPose,r.side);
      r.angle=startPose.angle;
    }
    const end=Math.max(duration,...route.map(r=>r.release+r.fall))+180;
    function tick(now){
      const dt=now-start,progress=dt/duration;
      if(dt>end||reduced.matches){clearDelivery();return}
      const p=flightAt(dt);
      position(courier,p.x,p.y,-5.4*Math.cos(progress*Math.PI)+2.4*Math.sin(dt/81),dt/475+.04*Math.sin(dt/79));
      sling.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translateX(-50%) rotate('+p.angle+'deg)';
      for(const r of route){
        const {node,pic,mini,side,release,x,y,scale,fall}=r;
        const t=clamp((dt-release)/fall);
        if(t===1){
          if(!r.landed){
            r.landed=true;mini.remove();
            pic.style.removeProperty('opacity');node.style.removeProperty('opacity');node.style.removeProperty('transform');
            node.style.removeProperty('transition');node.classList.remove('in-transit');node.classList.add('landed');
          }
          continue;
        }
        const t2=ease(t),t3=1-(1-t)**3;
        const a=t>0?r.from:positionOnTray(p,side);
        const mx=mix(a.x,x,t2)+Math.sin(Math.PI*t)*span*.14*(1-t);
        const my=mix(a.y,y,t2)-span*.145*Math.sin(t*3.14159);
        const s=mix(scale,1,t2)+.052*Math.sin(Math.PI*t)*t;
        const angle=(1-t)*(t===0?p.angle:r.angle);
        mini.style.transform='translate3d('+mx+'px,'+my+'px,0) translate(-50%,-50%) scale('+s+') rotate('+angle+'deg)';
        mini.style.opacity=String(1-ease((t-.85)/.15));
        pic.style.opacity=String(ease((t-.85)/.15));
        node.style.opacity=String(ease((t-.06)/.62));
        node.style.transform='translate3d(0,'+((1-t3)*32)+'px,0) scale('+(.885+.115*t3+.013*Math.sin(t*Math.PI))+')';
        node.style.setProperty('--land',String(Math.sin(t2*Math.PI)));
      }
      deliveryFrame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  let pageWidth=innerWidth;
  addEventListener('resize',()=>{
    if(pageWidth===innerWidth)return;
    pageWidth=innerWidth;
    if(clothFrame)stopCloth();
    clearDelivery();
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearDelivery();stopCloth()}
  });
  return {uncover,stopCloth,deliver,clearDelivery};
})();

