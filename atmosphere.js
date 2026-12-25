// A quiet, user-initiated rain bed and slowly shifting open fifth.
(() => {
  const button = document.querySelector('#ambience');
  const Context = window.AudioContext || window.webkitAudioContext;
  let context, master, active = false;
  const sample = document.querySelector('#chapter-audio');
  const viewer = document.querySelector('#theater');
  const clips = [
    ['Charles Howardson','09','stone','Charles fits a stone into the hearth at Tenkiller, his gold Knights Templar ring visible on his right hand.','charles'],
    ['Pauline Howardson','10','blessing','Gold light runs through the ground Pauline blessed at Tenkiller.','pauline']
  ];
  const field = id => document.getElementById(id);
  function show(index, portrait = false) {
    const [name, id, file, description, photo] = clips[index];
    sample.pause();
    sample.dataset.character='BW-'+id;
    sample.src='/samples/'+file+'.mp3';
    field('still').src=portrait ? '/portraits/'+photo+'.webp' : document.querySelectorAll('.lake-art img')[index].src;
    field('still').alt=portrait ? name : description;
    field('still-name').textContent=name;
    field('still-count').textContent=(index+1)+' / 2';
    field('still-description').textContent=portrait ? '' : description;
    field('still-chapter').textContent=portrait ? 'Portrait' : 'Book I · Ch. 26 · The First Resonance';
    field('family-sample').hidden=portrait;
    field('switch-still').textContent=portrait ? 'Show scene' : 'Show portrait';
    field('switch-still').onclick=()=>show(index,!portrait);
    field('next-still').onclick=field('back-still').onclick=()=>show(1-index);
    viewer.onkeydown=e=>{if(e.target!==sample && ['ArrowLeft','ArrowRight'].includes(e.key)) show(1-index)};
    viewer.scrollTop=0;
  }
  document.querySelector('.lake-listen').hidden=!viewer.showModal;
  document.querySelectorAll('[data-listen]').forEach((btn,i)=>btn.onclick=()=>{
    show(i);
    viewer.showModal();
    sample.play().catch(()=>sample.focus());
  });
  viewer.onclose=()=>sample.pause();
  sample.onplay=()=>{
    stop();
    window.trackReader('audio_sample',{character_id:sample.dataset.character});
  };
  function stop() {
    if (!active) return;
    active = false;
    const old = context;
    master.gain.setTargetAtTime(0, old.currentTime, .06);
    setTimeout(() => old.close(), 400);
    button.lastElementChild.textContent = 'Play ambience';
    button.setAttribute('aria-pressed','false');
  }
  if (!Context) return;
  button.hidden = false;
  button.onclick = async () => {
    if (active) return stop();
    sample.pause();
    const ctx = context = new Context();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    active = true;
    button.setAttribute('aria-pressed','true');
    button.lastElementChild.textContent = 'Stop ambience';
    try {
      await ctx.resume();
      if (!active || ctx !== context) return;
      const rain = ctx.createBuffer(2,ctx.sampleRate*8,ctx.sampleRate);
      for (let ch=0;ch<2;ch++) {
        const data=rain.getChannelData(ch);
        for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*.19;
      }
      const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
      source.buffer=rain;
      source.loop=true;
      filter.type='lowpass';
      filter.frequency.value=1650;
      source.connect(filter).connect(master);
      source.start();
      [110,164.81,220.4,329.63].forEach((hz,i)=>{
        const tone=ctx.createOscillator(), level=ctx.createGain(), wave=ctx.createOscillator(), depth=ctx.createGain();
        tone.frequency.value=hz;
        level.gain.value=.064/(i+1);
        wave.frequency.value=.041+i*.013;
        depth.gain.value=level.gain.value*.85;
        wave.connect(depth).connect(level.gain);
        tone.connect(level).connect(master);
        wave.start(); tone.start();
      });
      master.gain.setTargetAtTime(.5,ctx.currentTime,.65);
    } catch { if (context===ctx) stop(); }
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
  window.addEventListener('pagehide',stop);
})();
