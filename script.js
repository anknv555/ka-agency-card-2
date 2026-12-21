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
  // The browser stores raw pixels, which have different meanings with pins.
  // Restore the requested chapter (or the opening frame) after measuring it.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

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



  // Five 1800px pins. Neighbours share 300px for a hand-off in the same
  // window: 4 × 1500 + 1800 = 7800px from the hero to the contact footer.
  const motion = {
    heading:.96, wordStep:.055, lineStep:.11, curtain:1.14, cardStep:.085,
    scrub:.85, pinDistance:1800, handoff:300, hover:.4, magnet:.18, cursorLag:.32
  };
  const stride = motion.pinDistance - motion.handoff;
  const services = $('#services');
  const serviceRows = all('.services details');
  const originalTitles = new Map(all('[data-split]').map(el => [el,el.innerHTML]));
  const desktopQuery = '(min-width: 901px) and (min-height: 660px) and (hover: hover) and (pointer: fine)';
  const frames = [story,...sections].map((panel,index) => {
    const surface = index ? panel.querySelector('.film-surface') : hero;
    return {
      panel, index, slot:panel.parentElement, surface,
      content:index ? surface.firstElementChild : hero,
      // Menu destinations are settled, fully readable frames (0...6).
      stop:[0,4.2,3.76,4.22,5.25][index]
    };
  });
  let lenis, cinematic = false, media, playHero;
  let refreshFrame = 0;
  if (canTween) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ignoreMobileResize:true});
    gsap.ticker.lagSmoothing(0);
    if (!reduced.matches) root.classList.add('preparing');
  }
  reel.append(reel.firstElementChild.cloneNode(true));
  const banner = $('.event-strip div');
  banner.textContent = banner.textContent.repeat(4);

  // Lenis 1.3 prioritises duration over lerp. Keep lerp for wheel/touch,
  // pass duration only to programmatic jumps so both settings take effect.
  const scrollOptions = {lerp:.07, wheelMultiplier:.65, smoothWheel:true,
    touchMultiplier:1, syncTouch:true, duration:1.2};
  function configureScroll() {
    if (!window.Lenis) return;
    const {duration, ...wheel} = scrollOptions;
    const instance = new Lenis({...wheel,allowNestedScroll:true});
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

  // Render the number at the current film position, including when a hidden
  // demo is opened or the user changes its data. No separate animation clock.
  const numbers = new Map(all('[data-count]').map(el => {
    const digits = Number(el.dataset.decimals || 0);
    // ScrollTrigger can seek silently during refresh, skipping onUpdate.
    // Render on property assignment so a resize never leaves a stale zero.
    let value = 1;
    return [el,{
      get fraction() { return value; },
      set fraction(next) { value = next; count(el); },
      format:new Intl.NumberFormat('ru-RU',{
      minimumFractionDigits:digits,maximumFractionDigits:digits
    })}];
  }));
  function count(el) {
    const {fraction,format} = numbers.get(el);
    const formatted = format.format(Number(el.dataset.count) * fraction);
    if (el.textContent !== formatted) el.textContent = formatted;
  }
  function countTrack(tl,scope,at,duration=1.1) {
    scope.querySelectorAll('[data-count]').forEach(el => {
      tl.fromTo(numbers.get(el),{fraction:0},{fraction:1,duration,ease:'power2.out'},at);
    });
  }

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

  // Timelines use six equal units per pin, i.e. 300px per unit. Gaps between
  // tweens are reading pauses. No play-once callbacks on the desktop path.
  const unitLength = 6;
  const pxPerUnit = motion.pinDistance / unitLength;
  const shown = {y:0,autoAlpha:1,filter:'blur(0px)',force3D:true};
  function detail(tl,targets,at,y=32,duration=.88) {
    tl.fromTo(targets,{y,autoAlpha:0,filter:'blur(10px)'},
      {...shown,duration,stagger:motion.cardStep,ease:'power3.out'},at);
  }
  function titleTrack(tl,el,at) {
    const lines = splitHeading(el);
    const start = {autoAlpha:0,yPercent:100,filter:'blur(8px)'};
    const end = {autoAlpha:1,yPercent:0,filter:'blur(0px)',duration:motion.heading,
      ease:'power4.out',force3D:true};
    tl.fromTo(lines,start,{...end,stagger:motion.lineStep},at);
    lines.forEach((line,i) => {
      // The line already travels its full height. Keep the extra word offset small.
      tl.fromTo(line.children,{...start,yPercent:22},{...end,stagger:motion.wordStep},
        at+i*motion.lineStep);
    });
  }
  function initTextReveals(frame,tl) {
    const {panel,index} = frame;
    detail(tl,panel.querySelector('.rule'),.02,24,.8);
    titleTrack(tl,panel.querySelector('h2'),.27);
    const copy = panel.querySelector('.section-head p');
    if (copy) detail(tl,copy,.82);
  }
  function curtain(tl,mask,media,at) {
    const timing = {duration:motion.curtain,ease:'power4.out',force3D:true};
    tl.fromTo(mask,{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)',...timing},at)
      .fromTo(media,{scale:1.08,autoAlpha:.75},{scale:1,autoAlpha:1,...timing},at);
  }
  function drawThreads() {
    // Rasterise the 32 strands once at 2x. Scrub only their shared transform.
    const canvas = $('.threads');
    const ctx = canvas.getContext('2d');
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,1200,400);
    const gradient = ctx.createLinearGradient(0,0,1200,0);
    gradient.addColorStop(0,'#173dca');
    gradient.addColorStop(.18,'#90b6ff');
    gradient.addColorStop(.5,'#3059ff');
    gradient.addColorStop(.82,'#90b6ff');
    gradient.addColorStop(1,'#173dca');
    ctx.strokeStyle = gradient;
    for (let i=0;i<32;i++) {
      const y = i*4, curve = i*9;
      ctx.globalAlpha = .25+.46*Math.cos(i*.11)**2;
      ctx.beginPath();
      ctx.moveTo(-20,130+y);
      ctx.bezierCurveTo(180,560-curve,235,-155+curve,600,180);
      ctx.bezierCurveTo(965,490-curve,1010,530-curve,1220,95+y);
      ctx.stroke();
    }
  }
  function initImageReveals(frame,tl) {
    if (frame.index === 1) {
      drawThreads();
      tl.fromTo('.threads',{scaleX:.35,scaleY:.1,opacity:0},{
        scaleX:1,scaleY:1,opacity:.85,duration:1.55,ease:'power3.out',force3D:true
      },.84).fromTo('.threads',{rotation:-4},{
        rotation:4,duration:4.7,ease:'none',force3D:true
      },1);
      cards.forEach((card,i) => {
        const at = 1.42 + i*motion.cardStep;
        const portrait = card.querySelector('.portrait');
        curtain(tl,portrait,card.querySelector('picture'),at);
        tl.fromTo(card,{xPercent:i ? 32 : -32,rotationY:i ? -22 : 22,transformPerspective:1250},
          {xPercent:0,rotationY:0,duration:1.55,ease:'power3.out',force3D:true},at-.22)
          .fromTo(portrait,{'--scan':'0px','--beam':1},{
            '--scan':()=>portrait.clientHeight+'px','--beam':0,duration:motion.curtain,ease:'power4.out'
          },at);
        titleTrack(tl,card.querySelector('h3'),at+1);
        detail(tl,card.querySelectorAll('figcaption p,figcaption .mono'),at+1.12);
        countTrack(tl,card,at+1.15);
      });
    } else if (frame.index === 3) {
      detail(tl,all('.tab-row > *'),1.08);
      // Separate backing sheets fan out, then settle behind the live HTML.
      tl.fromTo('.sheets i',{autoAlpha:0,yPercent:52,rotationX:38,scale:.76},{
        autoAlpha:1,yPercent:0,rotationX:0,scale:1,duration:1.12,stagger:.13,
        ease:'power3.out',force3D:true
      },1.21).fromTo('.sheets',{opacity:1},{opacity:0,duration:.32,immediateRender:false},2.68);
      curtain(tl,$('.screen'),$('.stage'),1.77);
      tl.fromTo('.screen',{rotationX:12,yPercent:16,scale:.91},
        {rotationX:0,yPercent:0,scale:1,duration:1.23,ease:'power3.out',force3D:true},1.7);
      countTrack(tl,stage,2.1,1.45);
    }
  }

  // This is the only autonomous reveal: the first screen must be readable
  // before the first wheel event. Its exit scrubs this same sequence backwards.
  function initHero(tl) {
    const entry = gsap.timeline({paused:true});
    entry.fromTo('.art',{scale:1.08,autoAlpha:0,clipPath:'inset(0 0 100% 0)'},
      {scale:1,autoAlpha:1,clipPath:'inset(0 0 0% 0)',duration:1.14,ease:'power4.out',force3D:true},0);
    detail(entry,'.eyebrow',.12,24,.82);
    titleTrack(entry,$('#headline'),.24);
    detail(entry,'.hero-copy p',.56);
    countTrack(entry,hero,.56,.92);
    detail(entry,'.lead-cta',.78);
    detail(entry,'.hero-foot',.92,20);
    entry.progress(1);
    const entrance = gsap.fromTo(entry,{progress:0},{
      progress:1,duration:entry.duration(),ease:'none',immediateRender:false,paused:true
    });
    playHero = () => {
      if (scrollY < 10) entrance.restart();
    };
    tl.fromTo(entry,{progress:1},{progress:0,duration:1.72,ease:'power2.in',immediateRender:false},4.28);
    // Let a fast first gesture take over directly from the preloader.
    tl.eventCallback('onUpdate',() => {
      if (tl.time() > 1 && entrance.isActive()) entrance.progress(1).pause();
    });
  }

  function initServices(tl) {
    const normal = {scale:.98,opacity:.66,color:'#ffffff','--focus':0};
    const active = {scale:1,opacity:1,color:'#86a7ff','--focus':1};
    // Rows travel together briefly, then the accent moves with the playhead.
    tl.fromTo(serviceRows,{y:32,opacity:0,scale:.98,filter:'blur(10px)'},
      {...normal,y:0,filter:'blur(0px)',duration:.8,stagger:motion.cardStep,ease:'power4.out',force3D:true},1.03);
    serviceRows.forEach((row,i) => {
      const t = 1.91 + i*.72;
      if (i) tl.fromTo(serviceView,{index:i-1},{index:i,duration:.52,
        ease:'power2.inOut',immediateRender:false},t-.18);
      tl.fromTo(row,normal,{...active,duration:.3,ease:'power3.out',immediateRender:false},t)
        .fromTo(row,active,{...normal,duration:.31,ease:'power2.out',immediateRender:false},t+.56);
    });
    tl.fromTo(serviceRows,normal,{opacity:1,scale:1,duration:.27,
      stagger:.06,ease:'power3.out',immediateRender:false},4.96);
  }

  function initParallax(frame,tl) {
    const object = exhibits.find(item=>item.index===frame.index);
    if (object) {
      tl.fromTo(object,{phase:0},{phase:6,duration:6,ease:'none'},0)
        .fromTo(object.canvas.parentElement,{yPercent:-34,scale:.45,autoAlpha:0},
          {yPercent:-50,scale:1,autoAlpha:1,duration:1.55,ease:'power3.out',force3D:true},.88);
    }
    const dial = frame.panel.querySelector('.dial');
    if (dial) tl.fromTo(dial,{rotation:-30,scale:.92},{
      rotation:106,scale:1.08,duration:6,ease:'none',force3D:true
    },0);
    if (frame.index === 0) {
      // The WebGL camera reads this same scrubbed track in tick().
      const camera = {
        get travel() { return travel; },
        set travel(next) { travel = next; wake(); }
      };
      tl.fromTo(camera,{travel:0},{travel:1.12,duration:5.7,ease:'none'},0)
        .fromTo(chrome,{yPercent:0,scale:1},{yPercent:-3,scale:.94,duration:5.8,ease:'none',force3D:true},0)
        .fromTo('.hero-copy',{yPercent:0},{yPercent:-2,duration:5,ease:'none',force3D:true},0);
    } else if (frame.index === 1) {
      cards.forEach((card,i) => {
        tl.fromTo(card.querySelector('img'),{yPercent:4,scale:1.05},{
          yPercent:i ? -5 : -4,scale:1,duration:3.85,ease:'none',force3D:true
        },1.3);
      });
    } else if (frame.index === 3) {
      tl.fromTo('.theatre',{yPercent:3},{yPercent:-1.5,duration:3.78,ease:'none',force3D:true},1.43);
    }
  }

  // Account for short and ultrawide viewports without cutting off a caption
  // or a demo button. Translate the inner composition, never the pinned box.
  function overflow(frame) {
    if (frame.index !== 1 && frame.index !== 3) return 0;
    const css = getComputedStyle(frame.surface);
    return Math.max(0, frame.content.offsetHeight + parseFloat(css.paddingTop)
      + parseFloat(css.paddingBottom) - frame.surface.clientHeight);
  }
  function initScrollReveals(frame,tl) {
    const {index,content,panel} = frame;
    const rest = {y:0,scale:1,opacity:1};
    if (index) {
      tl.fromTo(content,{y:60,scale:.96},{y:0,scale:1,duration:1.04,ease:'power2.out',force3D:true},0);
      // The largest surfaces stay sharp. Only the small, moving text blurs.
      if (index === 1 || index === 3) {
        tl.fromTo(content,{y:0},{y:() => -overflow(frame),duration:1.24,
          ease:'power2.inOut',immediateRender:false,force3D:true},index === 1 ? 1.97 : 1.8);
      }
    }
    if (index < frames.length-1) {
      const start = index === 3 ? 4.65 : 5;
      tl.fromTo(content,{...rest,y:() => -overflow(frame)},{
        opacity:.4,y:() => -overflow(frame)-40,scale:.96,ease:'none',duration:6-start,
        immediateRender:false,force3D:true
      },start);
      // Defocus just the departing typography, not the WebGL/video-sized layer.
      const small = panel.querySelectorAll('.rule, .section-head p, h1 .line-mask, h2 .line-mask');
      tl.fromTo(small,{filter:'blur(0px)'},{filter:'blur(6px)',duration:6-start,
        immediateRender:false,ease:'none'},start);
    } else {
      detail(tl,$('.socials'),1.56);
      // A single strip under the contact buttons, always part of the footer.
      tl.fromTo('.ticker',{yPercent:30,autoAlpha:0,clipPath:'inset(0 50%)'},
        {yPercent:0,autoAlpha:1,clipPath:'inset(0 0%)',duration:1.28,ease:'power3.out',force3D:true},2.35);
      detail(tl,$('.footline'),3.56);
    }
  }

  function initPinnedScenes() {
    root.style.setProperty('--step',stride+'px');
    root.style.setProperty('--hold',motion.pinDistance+'px');
    frames.forEach(frame => {
      const {index,panel,surface,slot} = frame;
      const tl = gsap.timeline({paused:true});
      // Fix the timeline length independently of the duration of its last cue.
      tl.fromTo({position:0},{position:0},{position:1,duration:unitLength,ease:'none'},0);
      if (index === 0) initHero(tl);
      else initTextReveals(frame,tl);
      initScrollReveals(frame,tl);
      initImageReveals(frame,tl);
      initParallax(frame,tl);
      if (index === 2) initServices(tl);
      frame.pin = ScrollTrigger.create({
        trigger:panel,start:'top top',end:'+='+motion.pinDistance,pin:true,pinSpacing:false,
        anticipatePin:1,scrub:motion.scrub,animation:tl,invalidateOnRefresh:true
      });
      // Match the compositing layer to physical scroll, so a fast flick can
      // never leave a departing pin drifting underneath the next window.
      // Resolve the crossfade before the new headline leaves its mask.
      if (index) gsap.fromTo(surface,{opacity:0},{opacity:1,ease:'power2.inOut',
        scrollTrigger:{trigger:slot,start:'top top',end:'+='+motion.handoff*.68,scrub:true}
      });
    });
    updateStage();
  }

  function updateStage() {
    const y = scrollY;
    const active = clamp(Math.floor((y-motion.handoff/2)/stride),0,frames.length-1);
    frames.forEach(({panel,slot,index}) => {
      const local = y-index*stride;
      const visible = (index===0 || local>=0) && (index===frames.length-1 || local<=motion.pinDistance);
      slot.classList.toggle('on-stage',visible);
      if (panel.inert !== (active!==index)) panel.inert = active!==index;
    });
    return frames[active].panel;
  }

  function initMobile() {
    // No smooth scroller, pin, scrub, bitmap filters or horizontal travel.
    // These lightweight transitions also reverse on leaving through the bottom.
    const items = all('.chapter .rule,.chapter h2,.section-head p,.person,.services details,.tab-row,.theatre,.ticker,.socials,.footline');
    items.forEach(el => {
      const anim = gsap.fromTo(el,{y:20,opacity:0},{y:0,opacity:1,duration:.72,
        ease:'power3.out',paused:true,force3D:true});
      const nearEnd = el.closest('footer');
      ScrollTrigger.create({trigger:nearEnd ? $('#contact-title') : el,
        start:nearEnd ? 'top 96%' : 'top 82%',end:'bottom top',
        onEnter:() => anim.play(),onLeaveBack:() => anim.reverse(),onLeave:() => anim.progress(1)
      });
    });
    if (!root.classList.contains('entered')) {
      const opening = gsap.fromTo(['.art','.eyebrow','#headline','.hero-copy p','.lead-cta','.hero-foot'],
        {y:16,opacity:0},{y:0,opacity:1,duration:.72,stagger:.07,ease:'power3.out',paused:true});
      playHero = () => opening.play();
    }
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
      if (cinematic) {
        initExhibits(controller.signal);
        initPinnedScenes();
        initProgress();
      } else initMobile();
      initMagnetic(controller.signal);
      initCursor(controller.signal);
      refreshLayout();
      return () => {
        controller.abort();
        stopScroll?.();
        playHero = null;
        travel = 0;
        root.style.removeProperty('--step');
        root.style.removeProperty('--hold');
        for (const frame of frames) {
          frame.panel.inert = false;
          frame.slot.classList.remove('on-stage');
          frame.pin = null;
        }
        for (const number of numbers.values()) number.fraction=1;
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
      if (cinematic && el.open) {
        const surface = services.querySelector('.services');
        const space = surface.getBoundingClientRect();
        const row = el.getBoundingClientRect();
        const amount = Math.min(row.top-space.top,row.bottom-space.bottom+12);
        if (amount > 0) surface.scrollBy({top:amount,behavior:'smooth'});
      }
      if (!cinematic) refreshLayout();
    }));
    addEventListener('load',refreshAfterScroll,{once:true});
  }

  // Menu links seek to a readable moment, never a blank entrance mask.
  function anchorPosition(target) {
    if (target === story) return 0;
    if (cinematic) {
      const frame = frames.find(item => item.panel === target);
      if (frame) return frame.index*stride + frame.stop*pxPerUnit;
    }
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
      target.tabIndex = -1;
      const focus = () => target.focus({preventScroll:true});
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(destination, {duration:scrollOptions.duration,onComplete:focus});
      } else {
        scrollTo({top:destination,behavior:reduced.matches ? 'instant' : 'smooth'});
        focus();
      }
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
  // Sweep a closed profile along a 3D path. Shared vertices give continuous
  // normals, including the seam of the coil and the bent browser frames.
  function knotMesh(rows, cols, path = spine, thickness) {
    const positions = [];
    const indices = [];
    const data = new Float32Array(rows * cols * 8);
    const index = (i, j) => ((i + rows) % rows) * cols + (j + cols) % cols;
    for (let i = 0; i < rows; i++) {
      const t = tau * i / rows;
      const center = path(t);
      const tangent = unit(sub(path(t + .001), path(t - .001)));
      const normal = unit(cross(tangent, [0, 0, 1]));
      const side = cross(tangent, normal);
      for (let j = 0; j < cols; j++) {
        const angle = j * tau / cols;
        const twist = angle + t * 2 + .47 * Math.sin(3 * t);
        const radius = thickness || .52 + .072 * Math.cos(3 * twist) + .048 * Math.sin(3 * t + .7);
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

  function sphereMesh(rows, cols) {
    const data = new Float32Array((rows+1) * cols * 8);
    const indices = [];
    for (let i=0; i<=rows; i++) {
      const a = Math.PI * (i / rows - .5);
      for (let j=0; j<cols; j++) {
        const b = tau*j/cols, k = i*cols+j;
        const p = [Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)];
        data.set([...p,...p,Math.cos(b),Math.sin(b)],k*8);
        if (i===rows) continue;
        const next = i*cols+(j+1)%cols;
        indices.push(k,k+cols,next,next,k+cols,next+cols);
      }
    }
    return {data,indices:new Uint16Array(indices)};
  }
  const circle = t => [Math.cos(t),Math.sin(t),0];
  const roundedFrame = t => {
    const x = Math.cos(t), y = Math.sin(t);
    const r = (x**8 + y**8)**(-1/8);
    return [x*r,y*r,0];
  };
  const spring = t => {
    const radius = 1.24+.52*Math.cos(12*t);
    return [radius*Math.cos(t),radius*Math.sin(t),.52*Math.sin(12*t)];
  };
  const loopPath = t => [1.73*Math.cos(t),.9*Math.sin(2*t),.55*Math.sin(t)];

  const vertexSource = `
    attribute vec3 position, normal;
    attribute vec2 rib;
    uniform vec2 angle, fit;
    uniform vec3 extent, shift;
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
      vPosition = rotate(position * extent + shift);
      vNormal = rotate(normal / extent);
      vRib = rib;
      gl_Position = vec4(vPosition.xy * fit, -vPosition.z * .16, 1. - .06 * vPosition.z);
    }`;
  const fragmentSource = `
    precision highp float;
    varying vec3 vNormal, vPosition;
    varying vec2 vRib;
    uniform float time, coat;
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
      vec3 enamel = vec3(.018,.075,.39) * (.5 + .8*light)
        + vec3(.035,.18,.94) * (contour+.5*fresnel)
        + vec3(.46,.71,1.) * (seam + .66*pow(min(1.,light),3.));
      color = mix(color,enamel,coat);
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
    const uniform = key => gl.getUniformLocation(program, key);
    const angle = uniform('angle'), fit = uniform('fit'), roll = uniform('roll'), time = uniform('time');
    const extent = uniform('extent'), shift = uniform('shift'), coat = uniform('coat');
    const attributes = [['position',3,0],['normal',3,12],['rib',2,24]]
      .map(([name,size,offset]) => [gl.getAttribLocation(program,name),size,offset]);
    for (const [slot] of attributes) gl.enableVertexAttribArray(slot);
    const buffers = {};
    function add(name,mesh) {
      const vertices = gl.createBuffer(), indices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      buffers[name] = {vertices,indices,count:mesh.indices.length};
    }
    const primary = gl.canvas===chrome;
    const service = gl.canvas.closest('.service-object');
    add('orb', sphereMesh(32,56));
    if (primary) {
      add('rim', knotMesh(144,20,circle,.033));
      add('knot',small ? knotMesh(196,72) : knotMesh(288,96));
      add('thread',knotMesh(176,10,circle,.0045));
    } else if (service) {
      add('frame',knotMesh(144,24,roundedFrame,.066));
      add('coil',knotMesh(420,24,spring,.115));
      add('knot',knotMesh(196,60));
    } else {
      add('infinity',knotMesh(220,22,loopPath,.058));
    }
    const origin = [0,0,0];
    let lastMesh;
    // A draw changes uniforms only. No rebuilding geometry on the scroll path.
    function draw(name,ax,ay,az,scale,offset=origin,blue=0) {
      if (typeof scale==='number' && scale<.002) return;
      const mesh = buffers[name];
      if (lastMesh!==mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
        for (const [slot,size,byte] of attributes) {
          gl.vertexAttribPointer(slot,size,gl.FLOAT,false,32,byte);
        }
        lastMesh = mesh;
      }
      gl.uniform2f(angle,ax,ay);
      gl.uniform1f(roll,az);
      gl.uniform1f(coat,blue);
      if (typeof scale==='number') gl.uniform3f(extent,scale,scale,scale);
      else gl.uniform3fv(extent,scale);
      gl.uniform3fv(shift,offset);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    }
    return (t,x,y,progress,selection=0) => {
      const {width:w,height:h} = gl.canvas;
      const size = primary ? Math.min(w*.35,h*(innerWidth<=740 ? .35 : .335)) : w*.418;
      gl.viewport(0,0,w,h);
      gl.uniform2f(fit,size/w,size/h);
      gl.uniform1f(time,t);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (primary) {
        // A rotating knot contracts into the heart of a three-axis gyroscope.
        const p = progress;
        const open = .5-.5*Math.cos(Math.PI*clamp((p-.08)/.65,0,1));
        const turn = x+.24+.14*Math.sin(t*.35)+p*1.6;
        const pitch = y-.25+.16*Math.cos(t*.26)+p*.72;
        const spin = .43+.19*Math.sin(t*.2)+p*.94;
        draw('knot',turn,pitch,spin,cinematic ? .91-.38*open : 1);
        if (!cinematic) return;
        for (let i=0;i<3;i++) {
          const ax = .32*turn+.7*Math.sin(t*.23+i*2.7)+i*.5;
          const ay = pitch*.43+1.07-.66*open+i*.98*open+.12*Math.sin(t*.4+i);
          const az = -.52+i*1.13+open*1.2;
          const radius = 2.54-.24*i-.32*open;
          const a = i*2.1-.45+t*(i===1 ? -.22 : .19)+p*(i+2);
          const center = [radius*Math.cos(a),radius*Math.sin(a),0];
          draw('thread',ax,ay,az,radius,origin,i===2 ? .86 : .22);
          draw('orb',ax,ay,az,(i===1 ? .155 : .092)*(1+.83*open),center,i===0 ? .97 : .05);
          if (open>.002) draw('rim',ax,ay,az,[radius,radius,4.4*open],origin,i===1 ? .86 : .1);
        }
        return;
      }
      if (service) {
        // One form per service. Interpolate the size and yaw on each change.
        const a = .34*Math.sin(t*.46)+x, b = .21*Math.cos(t*.4)+y;
        for (let i=0;i<4;i++) {
          const delta = selection-i;
          if (Math.abs(delta)>=.995) continue;
          const k = .5+.5*Math.cos(Math.PI*delta);
          const yaw = a+1.6*delta;
          if (i===0) {
            for (let j=-2;j<=2;j++) {
              const gap = .42+.13*Math.cos(t*.65+progress);
              draw('frame',yaw-.6,b+.46,-.19,[1.34*k,1.05*k,1.6*k],[0,0,gap*j*k],(2-j)*.23);
            }
          } else if (i===1) {
            draw('coil',yaw+.38,b-.3,t*.27+progress,1.07*k,origin,.16);
            draw('orb',yaw,b,0,.49*k,origin,.96);
          } else if (i===2) {
            draw('knot',yaw+.5,b+.14,t*.2+progress*.5,.86*k,origin,.32);
          } else {
            for (let j=-4;j<=4;j++) {
              const phase = t*1.45+j*.66+progress;
              const h = (.93+.43*Math.cos(phase))*k;
              draw('orb',yaw+.51,b-.2,.24,[.165*k,h,.53*k],[j*.405*k,0,0],(j+4)*.12);
            }
          }
        }
        return;
      }
      // Eight chrome strands open out from one figure-eight in the footer.
      const bloom = .5-.5*Math.cos(Math.PI*clamp((progress-1.1)/3.45,0,1));
      const tilt = x+.18*Math.sin(t*.49)+(1-bloom)*1.24;
      const pitch = y+.2*Math.cos(t*.35);
      const spin = -.37+.13*Math.sin(.51*t)+.18*bloom;
      for (let i=0;i<8;i++) {
        const d = i-3.5;
        draw('infinity',tilt+d*.034*bloom,pitch+d*.13*bloom,spin+d*.062*bloom,
          1.03+d*.047*bloom,origin,i/8);
      }
      for (let i=0;i<3;i++) {
        const a = t*.5 + i*tau/3 + progress;
        draw('orb',tilt,pitch,spin,.09+i*.036,loopPath(a).map(v=>v*1.29),i===2 ? .1 : 1);
      }
    };
  }

  // Secondary canvases sleep off stage. They share the same shader, motion
  // clock and light palette as the hero. Only upload buffers once per context.
  const exhibits = [2,4].map(index => {
    const {panel,slot} = frames[index];
    const canvas = panel.querySelector('canvas');
    const exhibit = {canvas,slot,index,draw:null,phase:0,x:0,y:0};
    const mount = () => {
      const gl = canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
      if (!gl) return;
      try {
        exhibit.draw = renderer(gl,false);
        canvas.parentElement.parentElement.classList.add('has-model');
      } catch (error) {
        console.warn('Sculpture unavailable',error);
      }
    };
    canvas.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      exhibit.draw = null;
      canvas.parentElement.parentElement.classList.remove('has-model');
    });
    canvas.addEventListener('webglcontextrestored',() => { mount(); wake(); });
    exhibit.mount = mount;
    return exhibit;
  });
  const serviceView = {index:0,hover:0,weight:0};
  function resizeExhibits() {
    if (!cinematic) return;
    for (const {canvas} of exhibits) {
      const size = Math.min(880,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,1.75)));
      if (canvas.width!==size || canvas.height!==size) canvas.width=canvas.height=size;
    }
  }
  function initExhibits(signal) {
    for (const exhibit of exhibits) {
      if (!exhibit.draw) exhibit.mount();
      const {canvas} = exhibit;
      const panel = canvas.closest('.chapter');
      const axis = key=>gsap.quickTo(exhibit,key,{duration:.78,ease:'power3.out'});
      const x = axis('x'), y = axis('y');
      panel.addEventListener('pointermove',ev => {
        x((ev.clientX/innerWidth-.5)*.8);
        y((ev.clientY/innerHeight-.5)*.8);
      },{signal,passive:true});
      panel.addEventListener('pointerleave',()=>{x(0);y(0);},{signal});
    }
    resizeExhibits();
    const weight = gsap.quickTo(serviceView,'weight',{duration:.5,ease:'power3.out'});
    const hover = gsap.quickTo(serviceView,'hover',{duration:.56,ease:'power3.out'});
    // On the first hover start at the current scroll pose. Only the local
    // object changes; never move the user's scroll position to select a row.
    const choose = index => {
      if (serviceView.weight<.01) hover(serviceView.index).progress(1);
      hover(index);
      weight(1);
    };
    let inspected = -1;
    const reset = () => {
      if (inspected<0) return;
      inspected = -1;
      weight(0);
    };
    serviceRows.forEach((row,i)=>{
      const inspect = () => {
        if (inspected===i) return;
        inspected = i;
        choose(i);
      };
      row.addEventListener('pointermove',inspect,{signal,passive:true});
      row.addEventListener('focusin',inspect,{signal});
    });
    const list = $('.services');
    list.addEventListener('pointerleave',reset,{signal});
    list.addEventListener('focusout',reset,{signal});
    addEventListener('scroll',reset,{signal,passive:true});
    signal.addEventListener('abort',()=>{ serviceView.weight=0; });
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
    resizeExhibits();
    const ratio = Math.min(devicePixelRatio || 1, innerWidth <= 740 ? 1.5 : 2);
    const factor = Math.min(ratio,1800/Math.max(chrome.clientWidth,chrome.clientHeight,1));
    chrome.width = Math.round(chrome.clientWidth*factor);
    chrome.height = Math.round(chrome.clientHeight*factor);
    dirty = true;
    wake();
  }
  function trackScroll() {
    const h = innerHeight;
    heroVisible = scrollY < (cinematic ? motion.pinDistance : story.offsetHeight);
    root.classList.toggle('past',scrollY > 50);
    const section = cinematic ? updateStage() : sections.filter(el => el.getBoundingClientRect().top < h*.38).pop();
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
    const displays = cinematic && !heroVisible && exhibits.some(item=>item.draw && item.slot.classList.contains('on-stage'));
    if (moving && (heroVisible || displays)) clock += delta/60;
    if (heroVisible) {
      angleX = lerp(angleX,spinX+aimX,moving ? .12*delta : 1);
      angleY = lerp(angleY,spinY+aimY,moving ? .12*delta : 1);
      if (drawKnot) drawKnot(clock,angleX,angleY,travel);
      else chrome.style.rotate = angleY+' '+angleX+' 0 '+Math.hypot(angleX,angleY)*.25+'rad';
    }
    if (displays) {
      const selection = lerp(serviceView.index,serviceView.hover,serviceView.weight);
      for (const item of exhibits) {
        if (item.draw && item.slot.classList.contains('on-stage')) item.draw(clock,item.x,item.y,item.phase,selection);
      }
    }
    if (moving && (heroVisible || displays)) wake();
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
  function restoreChapter() {
    const target = sections.find(el => location.hash === '#'+el.id) || story;
    const destination = anchorPosition(target);
    if (lenis) lenis.scrollTo(destination,{immediate:true});
    else scrollTo(0,destination);
  }
  const setup = document.fonts.ready.then(() => {
    initMotion();
    restoreChapter();
    addEventListener('popstate',restoreChapter);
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
