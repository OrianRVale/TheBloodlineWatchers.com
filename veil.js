(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector('#cipher');
  let schedule = () => {};
  if (button) {
  const letters = document.querySelector('#letters');
  const hint = document.querySelector('#cipher-hint');
  const orbit = document.querySelector('.orbital');
  // Letter substitutions for English words, not reconstructed Old Norse.
  const words = [['ᚱᛖᛗᛖᛗᛒᛖᚱ','REMEMBER'],['ᚨᚹᚨᚲᛖᚾ','AWAKEN'],['ᛒᛚᛟᛟᛞᛚᛁᚾᛖ','BLOODLINE']];
  let word = 0, plain = false, visible = true, timer;
  function display() {
    const value = words[word][Number(plain)];
    letters.replaceChildren(...Array.from(value, (glyph,i) => {
      const slot = document.createElement('span');
      slot.textContent = glyph;
      if (!motion.matches && slot.animate) slot.animate([
        {transform:'perspective(140px) rotateY(100deg)', opacity:0},
        {transform:'perspective(140px) rotateY(0deg)', opacity:1}
      ],{duration:600,delay:i*64,fill:'backwards'});
      return slot;
    }));
    hint.textContent = plain ? 'Next inscription' : 'Reveal the word';
    document.querySelector('#decoded').textContent = plain ? value : '';
  }
  schedule = function () {
    clearTimeout(timer);
    const play = visible && !document.hidden && !motion.matches && !plain;
    orbit.style.animationPlayState = play ? 'running' : 'paused';
    if (play) timer = setTimeout(next, 7200);
  }
  function next() {
    plain = false;
    word = (word+1)%words.length;
    display();
    schedule();
  }
  button.onclick = () => {
    if (plain) return next();
    plain = true;
    display();
    schedule();
    window.trackReader('rune_reveal',{inscription:words[word][1]});
  };
  button.hidden = false;
  display();
  schedule();
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(document.querySelector('.hero'));

  const excerpt = document.querySelector('#excerpt');
  const trigger = document.querySelector('.sample-trigger');
  if (excerpt.showModal) {
    trigger.hidden = false;
    trigger.onclick = () => {
      excerpt.showModal();
      excerpt.scrollTop = 0;
      window.trackReader('read_excerpt',{book:'awakening'});
    };
    excerpt.querySelector('a').onclick = () => {
      excerpt.close();
      window.trackReader('excerpt_to_book',{book:'awakening'});
    };
  }

  }
  const canvas = document.querySelector('#star-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let frame, last = 0, w, h, stars;
  function resize() {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    stars = Array.from({length:Math.max(55, Math.min(220, w*h/6700))}, () =>
      [Math.random()*w,Math.random()*h,Math.random()*6.28,Math.random()*1.35+.3]);
    paint(performance.now());
  }
  function paint(now) {
    ctx.clearRect(0,0,w,h);
    for (const [x,y,seed,r] of stars) {
      const glow = .53 + .45*Math.sin(seed + now*(.00045+r*.00057));
      const top = (y+h-now*r*.002%h)%h;
      ctx.fillStyle = seed>3 ? '#efc575' : '#c0e6eb';
      ctx.globalAlpha = glow*.82;
      ctx.beginPath();
      ctx.arc(x,top,r,0,2*Math.PI);
      ctx.fill();
      if (r>1.35) {
        ctx.globalAlpha = glow**3*.55;
        ctx.fillRect(x-5,top,10,1);
        ctx.fillRect(x,top-5,1,10);
      }
    }
  }
  function loop(now) {
    if (now-last >= 40) { paint(now); last = now; }
    frame = requestAnimationFrame(loop);
  }
  function resume() {
    cancelAnimationFrame(frame);
    schedule();
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(loop);
  }
  resize();
  resume();
  addEventListener('resize', resize, {passive:true});
  motion.addEventListener('change', resume);
  document.addEventListener('visibilitychange', resume);
})();

(() => {
  const toggle = document.querySelector('#menu-switch');
  toggle.hidden = false;
  const set = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close ×' : 'Menu ☰';
  };
  toggle.onclick = () => set(toggle.getAttribute('aria-expanded') === 'false');
  document.addEventListener('click', e => {
    if (e.target !== toggle && toggle.getAttribute('aria-expanded') === 'true') set(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      set(false);
      toggle.focus();
    }
  });
  document.querySelector('nav').addEventListener('focusout',e => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) set(false);
  });
})();
