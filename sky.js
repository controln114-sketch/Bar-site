'use strict';
// A single sky for the entire page. Positions live in screen coordinates, even
// while scrolling. Only the velocity field settles after a gesture.
const sky = (() => {
  const view = document.getElementById('space');
  const ctx = view.getContext('2d',{alpha:false});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px), (pointer:coarse)');
  const limited = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 || navigator.connection?.saveData;
  const root = document.documentElement;
  const bound = (x,a,b) => Math.max(a,Math.min(x,b));
  const mask = document.createElement('canvas'), ink = mask.getContext('2d');
  let low = limited || mobile.matches, width = 0, height = 0, stars = [], screenRatio;
  let nx,ny,dx,dy,U,V,D,u1,v1,d1,pressure,temp,curl,divergence,image;
  let seed=68378, frame=0,stamp=0,seconds=0,activeUntil=0,adapted=false,lag=0;
  let pointer=null, prev=null,needsPaint=true;
  const traces=[];
  const rand=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296;
  const glows = ['#b2ffef','#cbf4ff','#edfff6','#79cfec'].map(tint=>{
    const c=document.createElement('canvas');
    c.width=c.height=64;
    const g=c.getContext('2d'),h=g.createRadialGradient(32,32,0,32,32,32);
    h.addColorStop(0,'#ffffff');h.addColorStop(.085,tint);
    h.addColorStop(.2,tint+'a0');h.addColorStop(.5,tint+'28');h.addColorStop(1,tint+'00');
    g.fillStyle=h;g.fillRect(0,0,64,64);return c;
  });
  function fit() {
    if(!ctx)return;
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    low = limited || mobile.matches || adapted;
    root.classList.toggle('economy',!!low);
    const ratio=Math.min(devicePixelRatio||1, low?1.18:1.55,Math.sqrt((low?1450000:2850000)/(w*h)));
    if(w===width&&h===height&&ratio===screenRatio&&!needsPaint)return;
    for(const s of stars){s.x*=w/width;s.y*=h/height}
    width=w;height=h;screenRatio=ratio;
    view.width=Math.round(width*ratio);view.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const count=Math.min(low?1040:2330,Math.round(w*h/(low?960:804)));
    stars.length=Math.min(stars.length,count);
    while(stars.length<count){
      const depth=rand()**3;
      stars.push({x:rand()*w,y:rand()*h,r:.43+depth*1.12,speed:3.6+depth*14.5+3*rand(),
        phase:rand()*6.28,alpha:.34+.58*rand(),tone:glows[Math.floor(rand()*4)]});
    }
    const cell=Math.max(low?10.3:6.25,Math.sqrt(w*h/(low?8700:34700)));
    nx=mask.width=Math.ceil(w/cell)+2;ny=mask.height=Math.ceil(h/cell)+2;
    dx=(nx-2)/w;dy=(ny-2)/h;
    const field=()=>new Float32Array(nx*ny);
    U=field();V=field();D=field();u1=field();v1=field();d1=field();
    pressure=field();temp=field();curl=field();divergence=field();
    image=ink.createImageData(nx,ny);
    activeUntil=0;prev=pointer=null;traces.length=0;needsPaint=false;
    paint(0,false);start();
  }
  // Semi-Lagrangian advection with bilinear sampling. One unit of velocity
  // is a grid cell per 1/60 s. A pressure solve removes local compression.
  function sample(a,x,y) {
    const xi=x|0, yi=y|0, i=xi+yi*nx, u=x-xi,v=y-yi;
    return (a[i]*(1-u)+a[i+1]*u)*(1-v)+(a[i+nx]*(1-u)+a[i+nx+1]*u)*v;
  }
  function inject(x,y,xSpeed,ySpeed,strength,r) {
    const x0=Math.max(1,Math.floor(x-r)), x1=Math.min(nx-2,Math.ceil(x+r));
    const y0=Math.max(1,Math.floor(y-r)), y1=Math.min(ny-2,Math.ceil(y+r));
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const a=i-x,b=j-y,d=(a*a+b*b)/(r*r);
      if(d>1)continue;
      const weight=(1-d)**3, p=i+j*nx;
      const twist=((a*ySpeed-b*xSpeed)/r)*.87;
      U[p]=bound(U[p]+weight*(xSpeed-b/r*twist),-2.05,2.05);
      V[p]=bound(V[p]+weight*(ySpeed+a/r*twist),-2.05,2.05);
      D[p]=Math.min(1.65,D[p]+strength*weight*(.81+.26*Math.cos(12*d)));
    }
  }
  function stir(now){
    if(!pointer||pointer===prev)return;
    const x=pointer.x*dx+1,y=pointer.y*dy+1;
    const tap=pointer.tap;
    if(prev&&pointer.time-prev.time<195){
      const x0=prev.x*dx+1,y0=prev.y*dy+1;
      const a=x-x0,b=y-y0,speed=Math.hypot(a,b);
      const r=Math.max(4,Math.min(13,(low?68:91)*dx));
      const steps=Math.min(36,Math.ceil(speed/(r*.38)));
      const impulse=Math.min(.226,.77/(speed||1));
      const threadCount=low?3:6;
      if(speed&&(!traces.length||now-traces.at(-1).time>130)){
        traces.push({time:now,lines:Array.from({length:threadCount},()=>[])});
        if(traces.length>5)traces.shift();
      }
      for(let n=1;n<=steps;n++){
        const f=n/steps;
        inject(x0+a*f,y0+b*f,a*impulse,b*impulse,Math.min(.88,.09+speed*.18),r);
        const bundle=traces.at(-1);
        bundle.time=now;
        for(let l=0;l<threadCount;l++){
          const offset=(l/(threadCount-1)-.5)*r*.8+Math.sin(seconds*4+l)*.37;
          bundle.lines[l].push({x:x0+a*f-b/speed*offset,y:y0+b*f+a/speed*offset,age:0});
        }
      }
    }
    if(tap){
      const r=Math.max(4,Math.min(11,83*dx));
      inject(x-.27*r,y,.45,-1.25,1.05,r);inject(x+.27*r,y,-.68,1.4,.84,r);
    }
    prev=pointer;
  }
  function fluid(dt){
    const t=Math.min(2.5,dt*60),damp=.967**t,fade=.981**t;
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=i+j*nx;
      const x=bound(i-U[k]*t,.5,nx-1.5), y=bound(j-V[k]*t,.5,ny-1.5);
      u1[k]=sample(U,x,y)*damp;v1[k]=sample(V,x,y)*damp;
      // The more viscous, luminous suspended dye trails the faster surface.
      d1[k]=sample(D,i+(x-i)*.41,j+(y-j)*.41)*fade;
    }
    [U,u1]=[u1,U];[V,v1]=[v1,V];[D,d1]=[d1,D];
    // Curl confinement keeps the rolls at the two sides of a stroke alive.
    for(let k=nx+1;k<U.length-nx-1;k++)curl[k]=(V[k+1]-V[k-1]-U[k+nx]+U[k-nx])*.5;
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=j*nx+i, a=Math.abs(curl[k+1])-Math.abs(curl[k-1]),b=Math.abs(curl[k+nx])-Math.abs(curl[k-nx]);
      const w=t*.245*curl[k]/(Math.sqrt(a*a+b*b)+.0001);
      U[k]+=w*b;V[k]-=w*a;
    }
    for(let k=nx+1;k<U.length-nx-1;k++)divergence[k]=(U[k+1]-U[k-1]+V[k+nx]-V[k-nx])*.5;
    pressure.fill(0);
    for(let it=0;it<(low?4:8);it++){
      for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
        const k=i+j*nx;
        temp[k]=(pressure[k-1]+pressure[k+1]+pressure[k-nx]+pressure[k+nx]-divergence[k])*.25;
      }
      [temp,pressure]=[pressure,temp];
    }
    const rgba=image.data;
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=i+j*nx;
      U[k]=bound(U[k]-(pressure[k+1]-pressure[k-1])*.5,-4,4);
      V[k]=bound(V[k]-(pressure[k+nx]-pressure[k-nx])*.5,-4,4);
      const h=D[k], slope=D[k-1]-D[k+1]+.65*(D[k-nx]-D[k+nx]);
      const light=Math.abs(slope)*.87+Math.abs(curl[k])*.43, glint=light*light;
      const d=k*4;
      rgba[d]=2+glint*70;rgba[d+1]=46*h+light*116+glint*41;
      rgba[d+2]=62*h+light*77+glint*42+Math.max(0,-slope)*36;
      rgba[d+3]=Math.min(168,h*225+light*155);
    }
    ink.putImageData(image,0,0);
  }
  // Fine, continuous filaments resolve detail below the dye grid. These are
  // material lines carried by the same velocity samples as the stars.
  function sheen(dt){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let b=traces.length-1;b>=0;b--){
      const bundle=traces[b];
      for(let j=0;j<bundle.lines.length;j++){
        const line=bundle.lines[j];
        if(line.length>110)line.splice(0,line.length-110);
        while(line.length&&line[0].age>1.16)line.shift();
        if(!line.length)continue;
        ctx.beginPath();
        let last=null;
        for(const p of line){
          const u=bound(p.x,1,nx-2),v=bound(p.y,1,ny-2);
          p.x+=dt*25*sample(U,u,v);p.y+=dt*25*sample(V,u,v);p.age+=dt;
          const x=(p.x-1)/dx,y=(p.y-1)/dy;
          if(!last||Math.abs(last.x-x)+Math.abs(last.y-y)>98)ctx.moveTo(x,y);
          else ctx.quadraticCurveTo(last.x,last.y,(last.x+x)*.5,(last.y+y)*.5);
          last={x,y};
        }
        ctx.lineWidth=j%3===0?1.55:.86;
        ctx.strokeStyle=j%2?'#91ffdc':'#68d2ff';
        ctx.globalAlpha=Math.max(0,1-line.at(-1).age/1.16)**2*(j%3===0?.23:.15);
        ctx.stroke();
      }
      if(!bundle.lines[0].length)traces.splice(b,1);
    }
    ctx.restore();
  }
  function paint(dt,flow){
    ctx.fillStyle='#010405';ctx.fillRect(0,0,width,height);
    if(flow){
      ctx.globalAlpha=bound((activeUntil-stamp)/540,0,1);
      ctx.drawImage(mask,1,1,nx-2,ny-2,0,0,width,height);
      sheen(dt);
      ctx.globalAlpha=1;
    }
    ctx.fillStyle='#c2fbf6';
    for(const s of stars){
      let glow=0;
      if(flow){
        const x=bound(s.x*dx+1,1,nx-2),y=bound(s.y*dy+1,1,ny-2);
        const vx=sample(U,x,y),vy=sample(V,x,y);
        glow=bound(Math.abs(vx)+Math.abs(vy),0,1.1);
        // Accumulate displacement in the world state. There is no spring back.
        const factor=dt*51*(.71+.14*s.r);
        s.x+=vx*factor/dx;s.y+=vy*factor/dy;
      }
      s.x+=dt*s.speed*(.6+.3*Math.cos(.49*seconds+s.phase));
      s.y-=dt*s.speed*(.69+.38*Math.sin(.53*seconds+s.phase));
      if(s.x>width+5)s.x=-4;if(s.x< -5)s.x=width+4;
      if(s.y>height+5)s.y=-4;if(s.y< -5)s.y=height+4;
      const flicker=.76+.24*Math.cos(s.phase+seconds*(.67+s.r*1.24));
      ctx.globalAlpha=Math.min(1,s.alpha*flicker+glow*.52);
      const r=s.r*(1+glow*.8);
      if(r>.82){
        const size=r*(7.1+1.6*flicker);
        ctx.drawImage(s.tone,s.x-size/2,s.y-size/2,size,size);
      }else ctx.fillRect(s.x,s.y,r*1.54,r*1.54);
    }
    ctx.globalAlpha=1;
  }
  function input(e){
    if(reduced.matches||root.classList.contains('opening')||e.target.closest?.('dialog,.rail')||e.isPrimary===false)return;
    const now=performance.now();
    if(now>activeUntil){U.fill(0);V.fill(0);D.fill(0);traces.length=0;prev=null}
    pointer={x:e.clientX,y:e.clientY,time:now,tap:e.type==='pointerdown'};
    activeUntil=now+3200;
  }
  function run(now){
    frame=0;
    if(document.hidden||reduced.matches)return;
    const flow=now<activeUntil,elapsed=now-stamp;
    const interval=low?(flow?32:40):(flow?15:31);
    if(elapsed>=interval){
      const dt=Math.min(.05,elapsed*.001);
      stamp=now;seconds+=dt;
      if(flow){stir(now);fluid(dt)}
      paint(dt,flow);
      if(!low){
        lag=elapsed>53&&elapsed<180?lag+1:Math.max(0,lag-.5);
        if(lag>15){adapted=needsPaint=true;fit()}
      }
    }
    start();
  }
  function start(){
    if(!document.hidden&&!frame&&!reduced.matches)frame=requestAnimationFrame(run);
  }
  if(ctx){
    for(const type of ['pointermove','pointerdown'])addEventListener(type,input,{passive:true});
    document.addEventListener('pointerout',e=>{if(!e.relatedTarget)prev=pointer=null});
    document.addEventListener('visibilitychange',()=>{stamp=performance.now();start()});
    reduced.addEventListener('change',()=>{needsPaint=true;fit()});
    new ResizeObserver(fit).observe(view);
    fit();
  }
  return {get low(){return !!low}};
})();
