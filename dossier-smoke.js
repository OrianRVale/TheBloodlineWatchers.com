// A shared, seamless scalar field. Each card samples a different part of it.
// Rendering only visible edges avoids a separate WebGL context for every dossier.
(() => {
  const cards = document.querySelectorAll('.dossier-card');
  if (!cards.length || !('IntersectionObserver' in window)) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const width = 168, height = 270;
  const smooth = t => t*t*(3-2*t);
  const clamp = n => Math.min(1, Math.max(0, n));
  const mix = (a,b,t) => a+(b-a)*t;
  let smoke, flow, mask, frame, last = 0;

  // Smooth periodic sampling, even when a curl crosses a tile boundary.
  function sample(field,x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = i&511, v = (i+1)&511, a = (j&511)<<9, b = ((j+1)&511)<<9;
    return mix(mix(field[a+u],field[a+v],x-i),mix(field[b+u],field[b+v],x-i),y-j);
  }

  function prepare() {
    smoke = new Uint8Array(512*512);
    flow = new Float32Array(smoke.length);
    let seed = 7727;
    for (let cell=64;cell>=2;cell/=2) {
      const side = 512/cell;
      const grid = Float32Array.from({length:side*side}, () => {
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        return seed/2147483648-1;
      });
      const strength = (cell/64)**1.34;
      for (let y=0; y<512; y++) {
        const j = Math.floor(y/cell), a = j*side, b = (j+1)%side*side;
        const f = smooth(y/cell-j);
        for (let x=0; x<512; x++) {
          const i = Math.floor(x/cell), n = (i+1)%side;
          const dx = smooth(x/cell-i);
          flow[y*512+x] += strength*mix(mix(grid[a+i],grid[a+n],dx),mix(grid[b+i],grid[b+n],dx),f);
        }
      }
    }
    // Fold thin layers of vapor through two successive turbulent currents.
    for (let y=0; y<512; y++) for (let x=0; x<512; x++) {
      const a=x+38*flow[y*512+x], b=y+38*sample(flow,x+145,y+89);
      const u=a+29*sample(flow,b,a), v=b+29*sample(flow,a-163,b+94);
      const d=sample(flow,u+219,v+88);
      const ridge=1/(1+d*d*460);
      smoke[y*512+x]=Math.min(255, (110*ridge+105/(1+d*d*16))*(.77+.45*sample(flow,a,b+209)));
    }
    mask = new Float32Array(width*height);
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const edge=Math.min(x,width-1-x), end=Math.min(y,height-1-y);
      const corner=(x/width-.5)*(y/height-.5);
      mask[y*width+x]=smooth(clamp(1-Math.min(edge/42,end/40))) * (.39-.9*corner);
    }
  }

  function paint(state,dt) {
    const {ctx, pixels, card} = state;
    const ease=1-Math.exp(-dt*6);
    const px=state.px=mix(state.px,state.x,ease);
    const py=state.py=mix(state.py,state.y,ease);
    state.force=mix(state.force,state.energy,ease);
    const portrait = card.dataset.view && card.dataset.view !== 'profile';
    state.energy *= Math.exp(-dt*1.6);
    const t = state.time += dt*(6+state.force*30);
    const rgba=pixels.data;
    for (let y=0,i=0; y<height; y++) {
      const dy = y-py;
      for (let x=0; x<width; x++,i++) {
        if (!mask[i]) continue;
        let u=x+state.seed, v=y+t;
        if (state.force>.01) {
          const dx=x-px, r=(dx*dx+dy*dy)/3800;
          const angle=state.force*1.65/(1+r*r);
          const c=Math.cos(angle), s=Math.sin(angle);
          u+=dx*(c-1)-dy*s;
          v+=dy*(c-1)+dx*s;
        }
        const a=u+13*sample(flow,u*1.4,v*1.4+t*.53);
        const b=v+13*sample(flow,v*1.3,u*1.3-t*.36);
        const thin=sample(smoke,a*1.23,b*1.23);
        const haze=sample(smoke,370-a*.92,b*.85+t*.52);
        rgba[i*4+3]=mask[i]*(thin*.65+haze*.4)*(portrait ? .47 : 1);
      }
    }
    ctx.putImageData(pixels,0,0);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now-last < (active.size>4 ? 62 : 40)) return;
    const dt = Math.min(.09,(now-last)/1000);
    last = now;
    if (!smoke) prepare();
    active.forEach(state => paint(state,dt));
  }

  const toggle=document.getElementById('mist');
  let enabled=true;
  toggle.addEventListener('click',()=>{ enabled=!enabled; sync(); });
  document.addEventListener('archive-change',sync);
  function sync() {
    toggle.hidden=motion.matches;
    toggle.textContent=enabled?'Smoke on':'Smoke off';
    toggle.setAttribute('aria-pressed',String(enabled));
    const paused=!enabled || motion.matches || document.getElementById('theater').open;
    cancelAnimationFrame(frame);
    active.forEach(({ctx}) => ctx.canvas.hidden=paused);
    if (active.size && !paused && !document.hidden) frame=requestAnimationFrame(tick);
  }

  function stir(event) {
    const card=event.target.closest('.dossier-card');
    const state=active.get(card);
    if (!state || motion.matches) return;
    const rect=card.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width*width;
    const y=(event.clientY-rect.top)/rect.height*height;
    state.energy=clamp(state.energy+(event.type==='pointerdown' ? .8 : Math.hypot(x-state.x,y-state.y)*.018));
    state.x=x;
    state.y=y;
  }

  const observer = new IntersectionObserver(entries => {
    for (const {target:card,isIntersecting} of entries) {
      if (!isIntersecting) {
        active.get(card)?.ctx.canvas.remove();
        active.delete(card);
      } else if (!active.has(card)) {
        const canvas=document.createElement('canvas');
        canvas.width=width;
        canvas.height=height;
        canvas.setAttribute('aria-hidden','true');
        canvas.style.cssText='position:absolute;inset:1px;width:calc(100% - 2px);height:calc(100% - 2px);pointer-events:none;border-radius:5px;';
        const ctx=canvas.getContext('2d');
        if (!ctx) continue;
        const pixels=ctx.createImageData(width,height);
        for (let i=0;i<pixels.data.length;i+=4) {
          pixels.data[i]=177; pixels.data[i+1]=214; pixels.data[i+2]=204;
        }
        card.append(canvas);
        active.set(card,{ctx,pixels,card,seed:Math.random()*512,time:Math.random()*512,force:0,energy:0,x:width/2,y:height/2,px:width/2,py:height/2});
      }
    }
    sync();
  });
  cards.forEach(card=> {
    observer.observe(card);
    card.addEventListener('pointermove',stir,{passive:true});
    card.addEventListener('pointerdown',stir,{passive:true});
  });
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
})();
