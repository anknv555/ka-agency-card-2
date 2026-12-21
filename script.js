(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const tau = Math.PI * 2;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const hero = $('.hero');
  const chrome = $('#chrome');
  const cards = all('.person');
  const sections = all('.chapter');
  const navigation = all('nav a');
  const story = $('.story');
  const stage = $('.stage');
  const tabs = all('[role="tab"]');
  const scenes = all('.scene');
  const reel = $('.ticker div');
  const canTween = Boolean(window.gsap && window.ScrollTrigger);
  const two = n => String(n).padStart(2, '0');
  const sound = $('.sound');
  const menu = $('.menu');
  const header = $('.masthead');

  // Generate a single small tile, shared by every section.
  function addGrain() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const texture = tile.getContext('2d');
    const image = texture.createImageData(128, 128);
    for (let i = 0; i < image.data.length; i += 4) {
      const shade = Math.random() * 255;
      image.data.set([shade, shade, shade, 255], i);
    }
    texture.putImageData(image, 0, 0);
    root.style.setProperty('--grain', 'url(' + tile.toDataURL() + ')');
  }
  addGrain();



  // Точки настройки. Время в секундах, длина закрепления в пикселях.
  const motion = {
    heading: .96, wordStep: .055, lineStep: .11, curtain: 1.14, cardStep: .085,
    scrub: 1, pinDistance: 1500, hover: .4, magnet: .18, cursorLag: .32
  };
  const services = $('#services');
  const serviceRows = all('.services details');
  const animatedTitles = new WeakSet();
  const originalTitles = new Map(all('[data-split]').map(el => [el, el.innerHTML]));
  const desktopQuery = '(min-width: 901px) and (min-height: 660px) and (hover: hover) and (pointer: fine)';
  let lenis, servicePin, cinematic = false, media, playHero;
  let refreshFrame = 0;
  if (canTween) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    gsap.ticker.lagSmoothing(0);
    if (!reduced.matches) root.classList.add('preparing');
  }
  reel.append(reel.firstElementChild.cloneNode(true));
  const banner = $('.event-strip div');
  banner.textContent = banner.textContent.repeat(4);

  // One clock: Lenis never owns a second requestAnimationFrame loop.
  function configureScroll() {
    if (!window.Lenis) return;
    const instance = new Lenis({ lerp: 0.08, smoothWheel: true, wheelMultiplier: 0.9, syncTouch: true });
    const advance = time => instance.raf(time * 1000);
    lenis = instance;
    instance.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(advance);
    return () => {
      gsap.ticker.remove(advance);
      instance.destroy();
      lenis = null;
    };
  }

  const counts = new WeakMap();
  function count(el) {
    cancelAnimationFrame(counts.get(el));
    const value = Number(el.dataset.count);
    const digits = Number(el.dataset.decimals || 0);
    const format = new Intl.NumberFormat('ru-RU', {minimumFractionDigits:digits, maximumFractionDigits:digits});
    const start = performance.now();
    const update = now => {
      const t = reduced.matches ? 1 : clamp((now-start)/990,0,1);
      const n = value * (1-(1-t)**4);
      el.textContent = format.format(digits ? n : Math.round(n));
      if (t < 1) counts.set(el, requestAnimationFrame(update));
    };
    update(start);
  }
  const numbers = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      count(target);
      numbers.unobserve(target);
    }
  }, { threshold: .35 });
  all('.team [data-count],.scene [data-count]').forEach(el => numbers.observe(el));

  // Measure real line breaks in the loaded typeface. Keep the accent and <br>
  // with their words, and expose one unbroken accessible name.
  function splitHeading(el) {
    const source = document.createElement('template');
    source.innerHTML = originalTitles.get(el);
    const words = [];
    let newLine = true;
    for (const node of source.content.childNodes) {
      if (node.nodeName === 'BR') {
        newLine = true;
      } else if (node.nodeType === Node.TEXT_NODE) {
        for (const token of node.textContent.trim().split(/\s+/).filter(Boolean)) {
          const word = document.createElement('span');
          word.className = 'word';
          word.textContent = token;
          words.push({ word, newLine });
          newLine = false;
        }
      } else if (words.length) {
        words.at(-1).word.append(node.cloneNode(true));
      }
    }
    el.setAttribute('aria-label', words.map(({word}) => word.textContent).join(' '));
    el.replaceChildren();
    words.forEach(({word,newLine},i) => {
      if (i) el.append(newLine ? document.createElement('br') : ' ');
      el.append(word);
    });
    let y;
    const rows = [];
    for (const {word,newLine} of words) {
      const top = word.offsetTop;
      if (newLine || Math.abs(top-y) > 2) rows.push([]);
      rows.at(-1).push(word);
      y = top;
    }
    el.replaceChildren();
    return rows.map(row => {
      const mask = document.createElement('span');
      mask.className = 'line-mask';
      mask.setAttribute('aria-hidden','true');
      const line = document.createElement('span');
      line.className = 'line-inner';
      row.forEach((word,i) => {
        if (i) line.append(' ');
        line.append(word);
      });
      mask.append(line);
      el.append(mask);
      return line;
    });
  }

  const startReveal = 'top 82%';
  // Entrance is one-shot. The independent camera fades below remain reversible.
  function once(trigger, animation, start = startReveal) {
    // Measure immediately. A deferred timeline refresh can otherwise remove
    // an earlier "once" trigger while GSAP measures a deep-linked page.
    return ScrollTrigger.create({
      trigger, start, end:'bottom top', once:true,
      onEnter:() => animation.play(),
      onLeave:() => animation.progress(1)
    });
  }
  const riseIn = { y:24, autoAlpha:0, force3D:true };
  const settled = { y:0, autoAlpha:1, duration:.85, ease:'power3.out', force3D:true };
  function reveal(target, trigger = target, delay = 0, stagger = 0) {
    const tween = gsap.fromTo(target, riseIn, {
      ...settled, delay, stagger, paused:true, clearProps:'opacity,visibility,transform'
    });
    once(trigger, tween);
  }

  function initTextReveals() {
    const title = $('#headline');
    const heroSequence = gsap.timeline({paused:true});
    const entered = root.classList.contains('entered');
    if (!entered) {
      // Media first, then the words, explanatory copy and finally the controls.
      heroSequence.fromTo('.art', {scale:cinematic ? .84 : .97, autoAlpha:0},
        {scale:1, autoAlpha:1, duration:1.28, ease:'power4.out', force3D:true, clearProps:'transform,opacity,visibility'},0)
        .fromTo('.eyebrow',riseIn,settled,.12);
    }
    for (const [el,html] of originalTitles) {
      if (animatedTitles.has(el) || (el === title && entered)) continue;
      const isHero = el === title;
      const tl = isHero ? heroSequence : gsap.timeline({paused:true});
      const at = isHero ? .23 : 0;
      if (cinematic) {
        const lines = splitHeading(el);
        // Power4, 0.96s. Each line starts 110ms later; words follow at 55ms.
        const end = {yPercent:0, autoAlpha:1, filter:'blur(0px)', duration:motion.heading,
          ease:'power4.out', force3D:true, clearProps:'transform,filter,opacity,visibility'};
        const start = {yPercent:100, autoAlpha:0, filter:'blur(8px)'};
        tl.fromTo(lines, start, {...end, stagger:motion.lineStep}, at);
        lines.forEach((line,i) => {
          tl.fromTo(line.children, {...start,yPercent:110}, {...end, stagger:motion.wordStep}, at+i*motion.lineStep);
        });
      } else {
        tl.fromTo(el,riseIn,{...settled,clearProps:'opacity,visibility,transform'},at);
      }
      tl.call(() => {
        animatedTitles.add(el);
        // Restore natural wrapping for resizing, zoom, selection and copy.
        if (cinematic) el.innerHTML = html;
      });
      if (!isHero) once(el,tl);
    }
    if (!entered) {
      heroSequence.fromTo('.hero-copy p',riseIn,settled,.52)
        .call(() => count($('.hero-copy [data-count]')),null,.54)
        .fromTo('.lead-cta',riseIn,settled,.69)
        .fromTo('.hero-foot',riseIn,settled,.82);
      playHero = () => heroSequence.play();
    }
  }

  function initScrollReveals() {
    for (const rule of all('.rule')) {
      const tl = gsap.timeline({paused:true});
      tl.fromTo(rule.children, {autoAlpha:0,y:14}, {...settled,stagger:.07,duration:.75},0)
        .fromTo(rule.querySelector('i'), {rotation:-110}, {rotation:0,duration:.9,ease:'power4.out'},0);
      once(rule,tl,'top 92%');
    }
    all('.section-head p').forEach(p => reveal(p,p,.13));
    all('.person figcaption').forEach(el => reveal(el,el,.04));
    reveal($('.tab-row'));
    // On short footers the last row can never reach 82% of the viewport.
    reveal($('.socials'),$('#contact-title'),.16);
    reveal($('.footline'),$('#contact-title'),.31);
    if (!cinematic) {
      serviceRows.forEach(row => reveal(row));
      reveal($('.ticker'));
      return;
    }

    // Crossfade the frames. Blur is limited to small labels, never an entire
    // photograph, canvas, or the interactive surface of a demo.
    const frames = [$('#about'),$('.service-frame'),$('#showcase'),$('.ticker'),$('.contact-frame')];
    const markers = [$('#about'),services,$('#showcase'),$('.ticker'),$('#contact')];
    const camera = (trigger, start, end) => ({
      trigger, start:'clamp(top '+start+'%)', end:'clamp(top '+end+'%)', scrub:.8
    });
    frames.forEach((frame,i) => {
      const marker = markers[i];
      const label = frame.querySelector('.rule');
      const enter = gsap.timeline({scrollTrigger:camera(marker,99,62),
        defaults:{duration:1,ease:'power2.out',force3D:true}});
      enter.fromTo(frame,{y:40,autoAlpha:0},{y:0,autoAlpha:1},0);
      if (label) enter.fromTo(label,{filter:'blur(6px)'},{filter:'blur(0px)',clearProps:'filter'},0);
      const next = markers[i+1];
      if (!next) return;
      const leave = gsap.timeline({scrollTrigger:camera(next,65,7),
        defaults:{duration:1,ease:'none',force3D:true,immediateRender:false}});
      leave.fromTo(frame,{y:0,autoAlpha:1},{y:-30,autoAlpha:.4},0);
      if (label) leave.fromTo(label,{filter:'blur(0px)'},{filter:'blur(4px)'},0);
    });
    const fadeHero = gsap.timeline({scrollTrigger:camera(markers[0],76,8),
      defaults:{duration:1,ease:'none',force3D:true}});
    fadeHero.fromTo(hero,{y:0,autoAlpha:1},{y:-30,autoAlpha:.4},0)
      .fromTo('.eyebrow',{filter:'blur(0px)'},{filter:'blur(4px)'},0);
  }

  // Clip the outside, zoom the inside. Separate targets keep parallax, tilt
  // and reveal from writing to the same transform.
  function initImageReveals() {
    const mediaCards = [...all('.portrait'),$('.theatre')];
    mediaCards.forEach((card,i) => {
      if (!cinematic) return reveal(card,card,.04);
      const inside = card.querySelector('picture,.screen');
      const tl = gsap.timeline({paused:true,delay:i === 1 ? motion.cardStep : 0,
        defaults:{duration:motion.curtain,ease:'power4.out',force3D:true}});
      tl.set(card,{willChange:'clip-path'},0)
        .set(inside,{willChange:'transform, opacity'},0)
        .fromTo(card,{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)',clearProps:'clipPath,willChange'},0)
        .fromTo(inside,{scale:1.08,autoAlpha:.75},{scale:1,autoAlpha:1,clearProps:'opacity,visibility,willChange'},0);
      once(card,tl);
    });
  }

  function initParallax() {
    if (!cinematic) return;
    const scrub = (trigger, start='top bottom', end='bottom top') =>
      ({trigger,start,end,scrub:true,invalidateOnRefresh:true});
    gsap.fromTo('#chrome',{yPercent:0,scale:1},{yPercent:-14,scale:1.15,
      ease:'none',force3D:true,scrollTrigger:scrub(story,'top top')});
    gsap.fromTo('.hero-copy',{yPercent:0},{yPercent:-3,ease:'none',
      scrollTrigger:scrub(story,'top top','bottom bottom')});
    cards.forEach((card,i) => {
      const image = card.querySelector('img');
      // Keep the crop covered at either end of the 8–10% travel.
      gsap.fromTo(image,{yPercent:4,scale:1.05},{
        yPercent:i ? -5 : -4,scale:1,ease:'none',force3D:true,scrollTrigger:scrub(card)
      });
    });
    gsap.fromTo('.theatre',{yPercent:3},{yPercent:-3,ease:'none',force3D:true,
      scrollTrigger:scrub($('#showcase'))});
  }
  function initPinnedScenes() {
    if (!cinematic) return;
    // The title never moves during the 1500px pin. One step per row with a
    // short hold. Dim rows remain legible and keyboard-accessible throughout.
    const tl = gsap.timeline({
      scrollTrigger:{trigger:services, start:'top top', end:'+='+motion.pinDistance,
        pin:true, pinSpacing:true, anticipatePin:1, scrub:motion.scrub, refreshPriority:2},
      defaults:{ease:'power3.out',force3D:true}
    });
    servicePin = tl.scrollTrigger;
    const quiet = {scale:.98,opacity:.64,color:'#ffffff','--focus':0};
    const active = {scale:1,opacity:1,color:'#86a7ff','--focus':1};
    // The first service is already selected when arriving via the menu.
    gsap.set(serviceRows[0],active);
    tl.fromTo(serviceRows.slice(1),{...quiet,yPercent:20,xPercent:1.45,opacity:.55},
      {...active,yPercent:0,xPercent:0,duration:.48,stagger:1},.94);
    serviceRows.forEach((row,i) => {
      if (i < serviceRows.length-1) {
        tl.to(row,{...quiet,duration:.42},i+.94);
      }
    });
    tl.to(serviceRows,{scale:1,color:'#ffffff',opacity:1,'--focus':0,
      duration:.55,stagger:motion.cardStep},serviceRows.length-.09);
  }

  function initProgress() {
    if (!cinematic) return;
    // Velocity changes only the playback rate. Never restart the marquee.
    const loop = gsap.fromTo(reel,{xPercent:0},{xPercent:-50,duration:40,ease:'none',repeat:-1,force3D:true});
    const rate = gsap.quickTo(loop,'timeScale',{duration:.56,ease:'power3.out'});
    const settle = gsap.delayedCall(.12,() => rate(1)).pause();
    gsap.fromTo('.scroll-progress',{scaleX:0},{scaleX:1,ease:'none',force3D:true,
      scrollTrigger:{start:0,end:'max',scrub:true,refreshPriority:-2,
        onUpdate(self) {
          rate(1+Math.min(Math.abs(self.getVelocity())/1250,2.4));
          settle.restart(true);
        }
      }
    });
  }

  // quickTo targets individual axes. The shorthand "scale" cannot be resetTo.
  function scaleTo(el,duration) {
    const sx = gsap.quickTo(el,'scaleX',{duration,ease:'power3.out'});
    const sy = gsap.quickTo(el,'scaleY',{duration,ease:'power3.out'});
    return (value,immediate=false) => {
      const x = sx(value), y = sy(value);
      if (immediate) { x.progress(1); y.progress(1); }
    };
  }
  function initMagnetic(signal) {
    // All pointer effects are reversible. The press response never takes
    // pointer capture away from native controls, including the demo tabs.
    const controls = all('a:not(.skip),button,summary > span');
    controls.forEach(item => {
      const area = item.closest('summary') || item;
      const magnetic = item.matches('.magnetic,nav a');
      const move = axis => gsap.quickTo(item,axis,{duration:.45,ease:'power3.out'});
      const x = move('x'), y = move('y');
      const scale = scaleTo(item,motion.hover);
      let over = false;
      area.addEventListener('pointerenter',ev => {
        if (!cinematic || ev.pointerType !== 'mouse') return;
        over = true;
        scale(1.03);
        y(-2);
      },{signal});
      if (magnetic) area.addEventListener('pointermove',ev => {
        if (!over) return;
        const r = item.getBoundingClientRect();
        x((ev.clientX-r.left-r.width/2)*motion.magnet);
        y(-2+(ev.clientY-r.top-r.height/2)*motion.magnet);
      },{signal});
      const release = () => scale(over ? 1.03 : 1);
      const reset = () => { over = false; x(0); y(0); release(); };
      area.addEventListener('pointerleave',reset,{signal});
      area.addEventListener('pointercancel',reset,{signal});
      area.addEventListener('pointerdown',ev => {
        if (ev.button !== 0) return;
        scale(.98,true);
      },{signal});
      area.addEventListener('pointerup',release,{signal});
    });
    if (!cinematic) return;
    [...cards,$('.theatre')].forEach(card => {
      const demo = card.matches('.theatre');
      const plane = card.querySelector('.portrait,.screen');
      const follow = axis => gsap.quickTo(plane,axis,{duration:.55,ease:'power3.out'});
      const rx = follow('rotationX'), ry = follow('rotationY');
      const zoom = demo ? null : scaleTo(plane,.55);
      const tilt = demo ? 4.5 : 6.4; // Max 2.25° / 3.2° per axis.
      const setAngle = (x,y) => {
        rx(-y*tilt);
        ry(x*tilt);
        if (!demo) return;
        card.style.setProperty('--px', x*13+'px');
        card.style.setProperty('--py', y*10+'px');
      };
      card.addEventListener('pointermove',event => {
        if (event.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        setAngle(clamp((event.clientX-r.left)/r.width-.5,-.5,.5),
          clamp((event.clientY-r.top)/r.height-.5,-.5,.5));
      },{signal});
      card.addEventListener('pointerenter',() => zoom?.(1.014),{signal});
      card.addEventListener('pointerleave',() => { setAngle(0,0); zoom?.(1); },{signal});
    });
  }

  function initCursor(signal) {
    if (!cinematic) return;
    // An unobtrusive follower. The system cursor stays visible and clickable.
    const dot = $('.pointer-dot');
    const move = key => gsap.quickTo(dot,key,{duration:motion.cursorLag,ease:'power3.out'});
    const x = move('x'), y = move('y'), scale = scaleTo(dot,motion.cursorLag);
    let visible = false, enlarged = false;
    const hide = () => {
      visible = false;
      dot.style.opacity = '0';
    };
    const rest = gsap.delayedCall(.8,hide).pause();
    document.addEventListener('pointermove',event => {
      rest.restart(true);
      if (event.pointerType !== 'mouse') return hide();
      const tx = x(event.clientX), ty = y(event.clientY);
      if (!visible) {
        tx.progress(1);
        ty.progress(1);
        dot.style.opacity = '1';
        visible = true;
      }
      const hover = Boolean(event.target.closest('a,button,summary,canvas,.person'));
      if (hover !== enlarged) {
        enlarged = hover;
        scale(hover ? 1.75 : 1);
      }
    },{passive:true,signal});
    root.addEventListener('pointerleave',hide,{signal});
    window.addEventListener('blur',hide,{signal});
    document.addEventListener('visibilitychange',hide,{signal});
    signal.addEventListener('abort',hide);
  }

  function refreshLayout() {
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      lenis?.resize();
      dirty = true;
      wake();
    });
  }

  // A refresh writes the scroll position. Delay image/font refreshes until
  // a wheel gesture, smooth anchor jump or touchscreen fling has settled.
  function refreshAfterScroll() {
    ScrollTrigger.removeEventListener('scrollEnd',refreshAfterScroll);
    if (ScrollTrigger.isScrolling()) {
      ScrollTrigger.addEventListener('scrollEnd',refreshAfterScroll);
    } else refreshLayout();
  }

  function initMotion() {
    if (!canTween) return;
    media = gsap.matchMedia();
    media.add({
      animate:'(prefers-reduced-motion: no-preference)', desktop:desktopQuery,
      reduced:'(prefers-reduced-motion: reduce)'
    },ctx => {
      if (!ctx.conditions.animate) return;
      cinematic = ctx.conditions.desktop;
      const controller = new AbortController();
      root.classList.add('motion');
      root.classList.toggle('cinema',cinematic);
      const stopScroll = cinematic ? configureScroll() : null;
      // Register the spacer first so every downstream trigger sees its height.
      initPinnedScenes();
      initTextReveals();
      initScrollReveals();
      initImageReveals();
      initParallax();
      initProgress();
      initMagnetic(controller.signal);
      initCursor(controller.signal);
      refreshLayout();
      return () => {
        controller.abort();
        stopScroll?.();
        servicePin = playHero = null;
        cinematic = false;
        root.classList.remove('motion','cinema');
        for (const [el,html] of originalTitles) el.innerHTML = html;
        $('.theatre').style.removeProperty('--px');
        $('.theatre').style.removeProperty('--py');
        dirty = true;
        wake();
      };
    });
    root.classList.remove('preparing');
    ScrollTrigger.refresh();
    lenis?.resize();
    all('img').forEach(img => {
      if (!img.complete) img.addEventListener('load',refreshAfterScroll,{once:true});
    });
    document.fonts.addEventListener('loadingdone',refreshAfterScroll);
    all('details').forEach(el => el.addEventListener('toggle', () => {
      // When a description exceeds the pinned frame, resume document flow
      // at its identical final position so the link is reachable immediately.
      if (el.open && servicePin?.isActive && services.scrollHeight > innerHeight) {
        const end = servicePin.end;
        if (lenis) lenis.scrollTo(end,{immediate:true});
        else scrollTo(0,end);
      }
      refreshLayout();
    }));
    addEventListener('load',refreshAfterScroll,{once:true});
  }

  // Read layout coordinates, ignoring live reveal transforms and the pin's
  // position:fixed. Deep links and menu clicks share this same destination.
  function anchorPosition(target) {
    if (target === story) return 0;
    if (target === services && servicePin) return servicePin.start;
    const top = node => {
      let y = 0;
      for (;node;node=node.offsetParent) y += node.offsetTop;
      return y;
    };
    if (target.id === 'showcase') {
      const heading = top($('#showcase .section-head')) - 102;
      const bottom = top($('.tab-row')) + $('.tab-row').offsetHeight + 22 + $('.screen').offsetHeight;
      return bottom - heading < innerHeight + 15 ? heading : top($('.tab-row')) - 98;
    }
    return top(target.querySelector('.rule')) - 104;
  }
  function setMenu(open) {
    header.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  document.addEventListener('pointerdown', () => root.classList.remove('keyboard'), {passive:true});
  menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') root.classList.add('keyboard');
    if (event.key === 'Escape' && header.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.menu')) setMenu(false);
    const link = event.target.closest('a[href^="#"]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      const target = $(link.hash);
      if (!target) return;
      event.preventDefault();
      if (link.dataset.demo) selectDemo(Number(link.dataset.demo));
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      const destination = anchorPosition(target);
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(destination, { duration:1.15 });
      } else scrollTo({top:destination,behavior:reduced.matches ? 'instant' : 'smooth'});
      target.tabIndex = -1;
      target.focus({preventScroll:true});
    }
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('.pill');
    if (!button || reduced.matches || !event.detail) return;
    const rect = button.getBoundingClientRect();
    const wave = document.createElement('i');
    wave.className = 'ripple';
    wave.style.left = event.clientX - rect.left + 'px';
    wave.style.top = event.clientY - rect.top + 'px';
    button.append(wave);
    setTimeout(() => wave.remove(), 750);
  });
  // Sound is synthesized locally, only after the visitor opts in.
  let audio;
  function chime(hz, level = .025) {
    if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
    const source = audio.createOscillator();
    const gain = audio.createGain();
    source.frequency.value = hz;
    source.connect(gain).connect(audio.destination);
    gain.gain.setValueAtTime(level, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .13);
    source.start();
    source.stop(audio.currentTime + .15);
  }
  if (!window.AudioContext) sound.hidden = true;
  sound.addEventListener('click', () => {
    audio ??= new AudioContext();
    audio.resume();
    const enabled = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', enabled);
    sound.querySelector('span').textContent = enabled ? 'Звук вкл' : 'Звук выкл';
    chime(700);
  });
  all('a, summary, button').forEach(item => {
    item.addEventListener('pointerenter', () => { if (fine.matches) chime(460, .009); });
    if (item !== sound) item.addEventListener('click', () => chime(350));
  });
  // Each tab is a live HTML layout. Only the current panel is interactive.
  const tabBar = $('.tabs');
  const tones = ['#22345c','#7488b1','#495276','#2f5bff','#244787'];
  let current = 0;
  let transition;
  function selectDemo(next, focus = false) {
    const index = (next + tabs.length) % tabs.length;
    const activeTab = tabs[index];
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
    });
    if (focus) activeTab.focus({preventScroll:true});
    const left = activeTab.getBoundingClientRect().left - tabBar.getBoundingClientRect().left;
    if (tabBar.scrollWidth > tabBar.clientWidth && (left < 3 || left + activeTab.offsetWidth > tabBar.clientWidth - 3)) {
      tabBar.scrollBy({ left:left + (activeTab.offsetWidth-tabBar.clientWidth)/2, behavior:reduced.matches ? 'instant' : 'smooth' });
    }
    if (index === current) return;
    if (transition) transition.progress(1).kill();
    const from = scenes[current];
    const to = scenes[index];
    from.inert = true;
    to.hidden = false;
    to.inert = false;
    to.classList.add('active');
    to.style.zIndex = '2';
    $('#site-name').textContent = to.dataset.name;
    $('.position').textContent = two(index+1) + ' / ' + two(scenes.length);
    $('#showcase').style.setProperty('--tint', tones[index]);
    current = index;
    if (index === 4) all('.kpi [data-count]').forEach(count);
    const finish = () => {
      from.hidden = true;
      from.classList.remove('active');
      to.style.removeProperty('z-index');
      transition = null;
    };
    if (reduced.matches || !canTween) return finish();
    transition = gsap.timeline({onComplete:finish});
    if (cinematic) {
      // The new layout opens behind a vertical mask; keep the old one under
      // it until the sheet covers the bottom edge (no flash between tabs).
      transition.to(from,{scale:.98,opacity:.46,duration:.72,ease:'power3.out'},0)
        .fromTo(to,{clipPath:'inset(0 0 100% 0)',scale:1.08,autoAlpha:.75},
          {clipPath:'inset(0 0 0% 0)',scale:1,autoAlpha:1,force3D:true,
            duration:motion.curtain,ease:'power4.out'},motion.cardStep);
    } else {
      transition.fromTo(to,{opacity:0,y:12},{opacity:1,y:0,duration:.45,ease:'power3.out'},0);
    }
    transition.set([from,to], {clearProps:'opacity,visibility,transform,clipPath'});
  }
  tabs.forEach((tab,i) => {
    tab.addEventListener('click', () => selectDemo(i));
    tab.addEventListener('keydown', event => {
      const keys = { ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:tabs.length-1 };
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      selectDemo(keys[event.key],true);
    });
  });
  all('.steps button').forEach((el,i) => el.addEventListener('click', () => selectDemo(current + (i ? 1 : -1))));
  let swipe;
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.target.closest('button')) return;
    swipe = { x:event.clientX, y:event.clientY, id:event.pointerId };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointerup', event => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX-swipe.x;
    if (Math.abs(dx) > 46 && Math.abs(dx) > 1.4*Math.abs(event.clientY-swipe.y)) {
      selectDemo(current + (dx > 0 ? -1 : 1));
    }
    swipe = null;
  });
  stage.addEventListener('pointercancel', () => { swipe = null; });
  // Villa floor plan
  const plan = $('#plan');
  const planToggle = $('.villa-copy button');
  function openPlan(open) {
    plan.hidden = !open;
    planToggle.setAttribute('aria-expanded',open);
    if (open) count(plan.querySelector('b'));
    (open ? $('.plan button') : planToggle).focus({preventScroll:true});
  }
  planToggle.addEventListener('click', () => openPlan(plan.hidden));
  $('.plan button').addEventListener('click', () => openPlan(false));
  plan.addEventListener('keydown', event => { if (event.key === 'Escape') openPlan(false); });
  // Photo series and local shopping cart
  const series = [
    ['portrait','Fashion','Чёрно-белый модный портрет'],
    ['arch','Architecture','Архитектурная съёмка виллы'],
    ['phones','Objects','Предметная съёмка наушников']
  ];
  let slide = 0;
  $('.folio-bottom button').addEventListener('click', () => {
    slide = (slide+1)%series.length;
    const [image, name, alt] = series[slide];
    const photo = $('.folio-photo img');
    photo.src = 'assets/showcase/'+image+'.webp';
    photo.alt = alt;
    $('.folio-bottom span').textContent = two(slide+1)+' / '+name;
    if (!reduced.matches) photo.animate([{clipPath:'inset(100% 0 0)'},{clipPath:'inset(0 0 0)'}],{duration:590,easing:'cubic-bezier(.16,.88,.25,1)'});
  });
  let quantity = 0;
  function order(q) {
    const prev = quantity;
    quantity = clamp(q,0,99);
    $('.shop .sim-top > span').textContent = 'Корзина (' + quantity + ')';
    $('.qty output').textContent = quantity;
    $('.qty').hidden = !quantity;
    $('.add').hidden = !!quantity;
    $('.price').textContent = (24990 * (quantity || 1)).toLocaleString('ru-RU')+' ₽';
    if (!prev || !quantity) $(quantity?'.qty button:last-child':'.add').focus({preventScroll:true});
  }
  $('.add').addEventListener('click', () => order(1));
  all('.qty button').forEach((b,i) => b.addEventListener('click', () => order(quantity+(i?1:-1))));
  // Kinetic poster and analytics demo
  for (let i=0;i<38;i++) {
    const line = document.createElement('i');
    line.style.setProperty('--i',i);
    $('.waves').append(line);
  }
  const program = $('.festival button');
  program.addEventListener('click', () => {
    const open = $('.lineup').hidden;
    program.setAttribute('aria-expanded',open);
    $('.festival h3').hidden = open;
    $('.lineup').hidden = !open;
    program.firstChild.nodeValue = open ? 'Афиша ' : 'Программа ';
  });
  const periods = [
    { total:468250, change:'18,6', axis:['Пн','Вт','Ср','Чт','Пт','Сб','Вс'], points:[116,71,87,42,61,23,10] },
    { total:1856400, change:'24,2', axis:['01','05','10','15','20','25','30'], points:[111,97,102,84,86,75,92,95,82,60,55,61,79,64,69,55,72,48,53,43,20,34,32,55,47,51,33,25,30,7] }
  ];
  function chart(i,animate=true) {
    const {total,change,axis,points} = periods[i];
    all('.chart-head button').forEach((button,j) => button.setAttribute('aria-pressed',j===i));
    $('.kpi b').dataset.count = total;
    const percentage = $('.kpi small span');
    percentage.dataset.count = change.replace(',','.');
    if (animate) all('.kpi [data-count]').forEach(count);
    $('.axis').innerHTML = axis.map(day => '<span>'+day+'</span>').join('');
    $('.board svg').setAttribute('aria-label','График выручки за '+points.length+' дней');
    const step = 640/(points.length-1);
    let path = 'M0 '+points[0];
    points.slice(1).forEach((y,k) => {
      const mid = (k+.5)*step;
      path += ' C'+mid+' '+points[k]+' '+mid+' '+y+' '+(k+1)*step+' '+y;
    });
    $('.curve').setAttribute('d',path);
    $('.area').setAttribute('d',path+'V140H0Z');
    if (!reduced.matches && animate) $('.curve').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:680,easing:'ease-out'});
  }
  all('.chart-head button').forEach((b,i) => b.addEventListener('click', () => chart(i)));
  chart(0,false);


  // A continuous swept knot with a twisted, rounded triangular cross-section.
  function spine(t) {
    return [
      (Math.sin(t) + 2 * Math.sin(2 * t)) * .61,
      (Math.cos(t) - 2 * Math.cos(2 * t)) * .61,
      -.73 * Math.sin(3 * t)
    ];
  }
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  function cross(a, b) {
    return [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  }
  const unit = a => {
    const length = Math.hypot(...a);
    return a.map(x => x / length);
  };
  function knotMesh(rows, cols) {
    const positions = [];
    const indices = [];
    const data = new Float32Array(rows * cols * 8);
    const index = (i, j) => ((i + rows) % rows) * cols + (j + cols) % cols;
    for (let i = 0; i < rows; i++) {
      const t = tau * i / rows;
      const center = spine(t);
      const tangent = unit(sub(spine(t + .001), spine(t - .001)));
      const normal = unit(cross(tangent, [0, 0, 1]));
      const side = cross(tangent, normal);
      for (let j = 0; j < cols; j++) {
        const angle = j * tau / cols;
        const twist = angle + t * 2 + .47 * Math.sin(3 * t);
        const radius = .52 + .072 * Math.cos(3 * twist) + .048 * Math.sin(3 * t + .7);
        const point = center.map((v, k) =>
          v + radius * (normal[k] * Math.cos(angle) + side[k] * Math.sin(angle)));
        positions.push(point);
        const a = index(i, j), b = index(i + 1, j), c = index(i, j + 1), d = index(i + 1, j + 1);
        indices.push(a, c, b, b, c, d);
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const k = index(i, j);
        const u = sub(positions[index(i+1, j)], positions[index(i-1, j)]);
        const v = sub(positions[index(i, j+1)], positions[index(i, j-1)]);
        const normal = unit(cross(v, u));
        const angle = j * tau / cols + i * tau / rows * 2;
        data.set([...positions[k], ...normal, Math.cos(angle), Math.sin(angle)], k * 8);
      }
    }
    return { data, indices: new Uint16Array(indices) };
  }

  const vertexSource = `
    attribute vec3 position, normal;
    attribute vec2 rib;
    uniform vec2 angle, fit;
    uniform float roll;
    varying vec3 vNormal, vPosition;
    varying vec2 vRib;
    mat2 turn(float t) { return mat2(cos(t),sin(t),-sin(t),cos(t)); }
    vec3 rotate(vec3 p) {
      p.xy = turn(roll) * p.xy;
      p.yz = turn(angle.y) * p.yz;
      p.xz = turn(angle.x) * p.xz;
      return p;
    }
    void main() {
      vPosition = rotate(position);
      vNormal = rotate(normal);
      vRib = rib;
      gl_Position = vec4(vPosition.xy * fit, -vPosition.z * .16, 1. - .06 * vPosition.z);
    }`;
  const fragmentSource = `
    precision highp float;
    varying vec3 vNormal, vPosition;
    varying vec2 vRib;
    uniform float time;
    float strip(float x, float center, float width, float feather) {
      return 1. - smoothstep(width, width + feather, abs(x - center));
    }
    void main() {
      vec3 n = normalize(vNormal);
      vec3 eye = normalize(vec3(0.,0.,16.7) - vPosition);
      vec3 r = reflect(-eye,n);
      float fresnel = pow(1. - max(0.,dot(n,eye)), 3.);
      float a = atan(vRib.y, vRib.x);
      // Cool studio strips reflected in a cobalt and polished titanium surface.
      float groove = sin(98. * a + 1.1 * sin(a * 3.));
      float drift = .11*sin(time*.45) + .065*sin(vPosition.x*2.+time*.42);
      float wall = .83*r.y - .38*r.x + .21*r.z + .08*vPosition.x + drift;
      float key = strip(wall,.39,.038,.29);
      float edge = strip(wall,.64,.018,.024);
      float soft = strip(r.x+.26*r.z,-.42,.015,.39);
      float cut = strip(r.y+.35*r.x,-.58,.027,.12);
      float side = strip(r.z-.38*r.x,-.42,.02,.055);
      float light = 1.06*key + .83*edge + .46*soft + .72*cut + .37*side;
      light *= .42 + .58*smoothstep(-1.3,1.3,vPosition.z);
      light *= .54 + .46*smoothstep(-.8,.8, r.z);
      float contour = strip(wall,-.19,.05,.35) + .8*strip(r.x+.24*r.y+drift,.65,.02,.25);
      float seam = strip(wall,-.27,.008,.033) + .6*strip(wall,-.33,.005,.012);
      float stripes = mix(.96,.81,.5+.5*sin(a*3.-vPosition.y));
      float silk = stripes+(1.-stripes)*groove;
      vec3 silver = mix(vec3(.44,.55,.84),vec3(.99,1.,1.),smoothstep(.0,.68,light));
      vec3 color = vec3(.016,.03,.075)+silver*light*silk;
      color += vec3(.06,.205,.78)*contour*(.83+.17*groove);
      color += vec3(.26,.46,1.)*seam;
      color += mix(vec3(.1,.24,.89), vec3(.9,.95,1.),smoothstep(-.65,.85,n.y)) * fresnel*.75;
      color += vec3(.013,.029,.105) * (1.-abs(n.y));
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
      gl_FragColor = vec4(color + (grain-.5) * .025, 1.);
    }`;

  function renderer(gl, small) {
    const program = gl.createProgram();
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER, vertexSource);
    compile(gl.FRAGMENT_SHADER, fragmentSource);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const mesh = small ? knotMesh(196, 72) : knotMesh(336, 128);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    for (const [name, size, offset] of [['position',3,0],['normal',3,12],['rib',2,24]]) {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 32, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    const uniform = key => gl.getUniformLocation(program, key);
    const angle = uniform('angle'), fit = uniform('fit'), roll = uniform('roll'), time = uniform('time');
    return (t, x, y, travel) => {
      const w = chrome.width, h = chrome.height;
      const size = Math.min(w * .352, h * (innerWidth <= 740 ? .35 : .337));
      gl.viewport(0, 0, w, h);
      gl.uniform2f(fit, size / w, size / h);
      gl.uniform2f(angle, x + .24 + .14 * Math.sin(t * .35) + travel * .87, y - .25 + .16 * Math.cos(t * .26));
      gl.uniform1f(roll, .43 + .19 * Math.sin(t * .2) + travel * .52);
      gl.uniform1f(time, t);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    };
  }

  let drawKnot;
  function initGL() {
    try {
      const gl = chrome.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
      if (!gl) throw Error('WebGL unavailable');
      drawKnot = renderer(gl, innerWidth < 741);
      chrome.classList.remove('fallback');
    } catch {
      drawKnot = null;
      chrome.classList.add('fallback');
    }
  }
  initGL();
  chrome.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    drawKnot = null;
    chrome.classList.add('fallback');
  });
  chrome.addEventListener('webglcontextrestored', () => { initGL(); wake(); });
  let drag = null;
  let spinX = 0, spinY = 0, angleX = 0, angleY = 0, aimX = 0, aimY = 0;
  hero.addEventListener('pointermove', event => {
    if (drag && drag.id === event.pointerId) {
      spinX = drag.spinX + (event.clientX - drag.x) * .009;
      spinY = drag.spinY + (event.clientY - drag.y) * .009;
    } else if (fine.matches && !reduced.matches) {
      aimX = (event.clientX / innerWidth - .5) * .52;
      aimY = (event.clientY / innerHeight - .5) * .45;
    } else return;
    wake();
  });
  chrome.addEventListener('pointerdown', event => {
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, spinX, spinY };
    chrome.setPointerCapture(event.pointerId);
  });
  chrome.addEventListener('lostpointercapture', () => { drag = null; });
  chrome.addEventListener('keydown', event => {
    const step = .19;
    switch (event.key) {
      case 'ArrowLeft': spinX -= step; break;
      case 'ArrowRight': spinX += step; break;
      case 'ArrowUp': spinY -= step; break;
      case 'ArrowDown': spinY += step; break;
      case 'Home': spinX = spinY = aimX = aimY = 0; break;
      default: return;
    }
    event.preventDefault();
    wake();
  });



  // Keep the expensive render loop asleep below the first screen.
  let frame = 0, last = 0, clock = 0, travel = 0, dirty = true, heroVisible = true;
  let currentSection;
  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function sizeCanvas() {
    const ratio = Math.min(devicePixelRatio || 1, innerWidth <= 740 ? 1.5 : 2);
    const factor = Math.min(ratio,1800/Math.max(chrome.clientWidth,chrome.clientHeight,1));
    chrome.width = Math.round(chrome.clientWidth*factor);
    chrome.height = Math.round(chrome.clientHeight*factor);
    dirty = true;
    wake();
  }
  function trackScroll() {
    const h = innerHeight;
    heroVisible = scrollY < story.offsetHeight;
    travel = cinematic ? clamp(scrollY/(hero.offsetHeight*.78),0,1.1) : 0;
    root.classList.toggle('past',scrollY > 50);
    const section = sections.filter(el => el.getBoundingClientRect().top < h*.38).pop();
    if (section !== currentSection) {
      currentSection = section;
      navigation.forEach(link => {
        if (section && link.hash === '#'+section.id) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
    }
    dirty = false;
  }
  function tick(now) {
    frame = 0;
    if (document.hidden) return;
    const delta = Math.min(2.4,(now-(last || now-16))*.06);
    last = now;
    if (dirty) trackScroll();
    const moving = !reduced.matches;
    if (heroVisible) {
      if (moving) clock += delta/60;
      angleX = lerp(angleX,spinX+aimX,moving ? .12*delta : 1);
      angleY = lerp(angleY,spinY+aimY,moving ? .12*delta : 1);
      if (drawKnot) drawKnot(clock,angleX,angleY,travel);
      else chrome.style.rotate = angleY+' '+angleX+' 0 '+Math.hypot(angleX,angleY)*.25+'rad';
    }
    if (moving && heroVisible) wake();
  }
  new ResizeObserver(sizeCanvas).observe(chrome);
  addEventListener('scroll', () => { dirty = true; wake(); },{ passive:true });
  addEventListener('resize',sizeCanvas);
  document.addEventListener('visibilitychange', () => { last=0; wake(); });
  function settingsChanged() {
    if (reduced.matches) {
      transition?.progress(1);
      aimX = aimY = 0;
    }
    dirty = true;
    wake();
  }
  reduced.addEventListener('change',settingsChanged);
  fine.addEventListener('change',settingsChanged);
  sizeCanvas();

  // Reveal the original logo in four masked passes, keeping the supplied artwork intact.
  const intro = $('.intro');
  const counter = $('.counter');
  const mark = $('.lockup .mark');
  if (!reduced.matches) {
    const cuts = ['0 61.5% 34% 0','0 42% 34% 38.5%','0 0 34% 58%','68% 0 0'];
    cuts.forEach((cut,i) => {
      const part = i ? mark.cloneNode(true) : mark;
      part.style.clipPath = 'inset('+cut+')';
      if (i) $('.lockup').append(part);
      part.animate([{opacity:0,translate:'0 28%'},{opacity:1,translate:'0 0'}],
        {duration:625,delay:100*i,easing:'cubic-bezier(.16,.88,.25,1)',fill:'backwards'});
    });
  }
  const started = performance.now();
  let ready = false;
  const setup = document.fonts.ready.then(() => {
    initMotion();
    const target = sections.find(el => location.hash === '#'+el.id);
    // Browser anchor positioning may run before ScrollTrigger adds the spacer.
    if (target && !root.classList.contains('entered')) {
      const destination = anchorPosition(target);
      if (lenis) lenis.scrollTo(destination,{immediate:true});
      else scrollTo(0,destination);
    }
  }).catch(error => {
    console.error('Motion setup failed',error);
    media?.revert();
    root.classList.remove('preparing','motion','cinema');
  });
  Promise.allSettled([setup,mark.querySelector('img').decode()]).then(() => { ready=true; });
  function enter(now) {
    const elapsed = Math.max(0,now-started);
    const phase = Math.min(1,elapsed/1250);
    const progress = reduced.matches ? 1 : Math.min(phase*(2-phase),ready || elapsed>2100 ? 1 : .945);
    counter.textContent = String(Math.floor(progress*100)).padStart(3,'0');
    $('.meter').style.setProperty('--progress',progress);
    if (progress < 1) return requestAnimationFrame(enter);
    root.classList.add('entered');
    root.classList.remove('preparing');
    playHero?.();
    setTimeout(() => intro.remove(),reduced.matches ? 0 : 930);
  }
  requestAnimationFrame(enter);
})();
