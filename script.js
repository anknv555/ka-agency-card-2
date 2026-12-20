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
  const mouse = { x: 0, y: 0, ringX: 0, ringY: 0 };
  const pointer = $('.pointer');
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


  // Preserve ordinary text, punctuation and explicit line breaks for screen readers.
  function split(el) {
    const title = el.innerHTML.replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,'').replaceAll('&amp;', '&');
    el.setAttribute('aria-label', title);
    const bits = el.innerHTML.split(/(<br\s*\/?>|\s+(?![^<]*>))/gi);
    el.replaceChildren();
    let index = 0;
    for (const bit of bits) {
      if (!bit) continue;
      if (bit.startsWith('<br')) { el.append(document.createElement('br')); continue; }
      if (!bit.trim()) { el.append(' '); continue; }
      const word = document.createElement('span');
      word.className = 'word';
      word.setAttribute('aria-hidden', 'true');
      word.style.setProperty('--n', index++);
      word.innerHTML = '<span>' + bit + '</span>';
      el.append(word);
    }
  }
  all('[data-split]').forEach(split);
  tabs.forEach((tab,i) => tab.style.setProperty('--delay', i*.055 + 's'));
  reel.append(reel.firstElementChild.cloneNode(true));
  const banner = $('.event-strip div');
  banner.textContent = banner.textContent.repeat(4);

  const counts = new WeakMap();
  function count(el) {
    cancelAnimationFrame(counts.get(el));
    const value = Number(el.dataset.count);
    const start = performance.now();
    const format = new Intl.NumberFormat('ru-RU');
    const animate = now => {
      const t = reduced.matches ? 1 : clamp((now-start)/990,0,1);
      el.textContent = format.format(Math.round(value * (1-(1-t)**4)));
      if (t < 1) counts.set(el, requestAnimationFrame(animate));
    };
    animate(start);
  }
  const reveals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      const delay = el.matches('details') ? all('.services details').indexOf(el) * 70 : 0;
      setTimeout(() => {
        el.classList.add('in');
        if (el.matches('.person')) count(el.querySelector('[data-count]'));
      }, reduced.matches ? 0 : delay);
      reveals.unobserve(el);
    }
  }, { rootMargin:'0px 0px -4% 0px' });
  all('.reveal,.rule,.person,h2[data-split],.services details,.tabs').forEach(el => reveals.observe(el));
  root.classList.add('motion');

  let lenis, media;
  if (canTween) {
    gsap.registerPlugin(ScrollTrigger);
    media = gsap.matchMedia();
    // CSS holds the first viewport. ScrollTrigger scrubs the camera and typography.
    media.add('(min-width:741px) and (min-height:660px) and (prefers-reduced-motion:no-preference)', () => {
      const timeline = gsap.timeline({
        defaults:{ ease:'none' },
        scrollTrigger:{ trigger:story,start:'top top',end:'bottom bottom',scrub:.32,invalidateOnRefresh:true }
      });
      timeline.to('.hero-copy',{yPercent:-9,opacity:.76,duration:1},0)
        .to('.art',{scale:1.16,xPercent:-3,duration:1},0)
        .to('.hero-foot',{opacity:0,y:-16,duration:.55},0);
    });
  }
  function configureScroll() {
    lenis?.destroy();
    lenis = null;
    if (reduced.matches || !fine.matches || !window.Lenis) return;
    lenis = new Lenis({ autoRaf:true, lerp:.116, smoothWheel:true, syncTouch:false });
    if (canTween) lenis.on('scroll', ScrollTrigger.update);
  }
  configureScroll();
  all('details').forEach(el => el.addEventListener('toggle', () => {
    lenis?.resize();
    if (canTween) ScrollTrigger.refresh();
  }));
  function setMenu(open) {
    header.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
  document.addEventListener('keydown', event => {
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
      // Bring the entire demo into view, including its controls on short screens.
      const top = node => scrollY + node.getBoundingClientRect().top;
      let destination = target === story ? 0 : top(target.querySelector('.rule')) - 104;
      if (target.id === 'showcase') {
        const heading = top($('#showcase .section-head')) - 102;
        const bottom = top($('.tab-row')) + $('.tab-row').offsetHeight + 22 + $('.screen').offsetHeight;
        destination = bottom - heading < innerHeight + 15 ? heading : top($('.tab-row')) - 98;
      }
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
  const activeItems = 'a, button, summary, input, canvas';
  document.addEventListener('pointermove', event => {
    if (!fine.matches || reduced.matches || event.pointerType !== 'mouse') return;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    if (!root.classList.contains('cursor')) {
      mouse.ringX = mouse.x;
      mouse.ringY = mouse.y;
      root.classList.add('cursor');
    }
    pointer.classList.toggle('preview', !!event.target.closest('.stage'));
    pointer.classList.toggle('over', !!event.target.closest(activeItems));
    wake();
  });
  document.addEventListener('pointerdown', () => pointer.classList.add('down'));
  addEventListener('pointerup', () => pointer.classList.remove('down'));
  const clearPointer = () => root.classList.remove('cursor');
  document.addEventListener('pointerleave', clearPointer);
  window.addEventListener('blur', clearPointer);
  const dot = pointer.querySelector('i');
  const ring = pointer.querySelector('b');
  function updatePointer() {
    if (!root.classList.contains('cursor')) return false;
    mouse.ringX = lerp(mouse.ringX, mouse.x, .19);
    mouse.ringY = lerp(mouse.ringY, mouse.y, .19);
    dot.style.transform = 'translate3d(' + mouse.x + 'px,' + mouse.y + 'px,0)';
    ring.style.transform = 'translate3d(' + mouse.ringX + 'px,' + mouse.ringY + 'px,0)';
    return Math.hypot(mouse.ringX - mouse.x, mouse.ringY - mouse.y) > .1;
  }
  all('a, summary, button').forEach(item => {
    item.addEventListener('pointerenter', () => { if (fine.matches) chime(460, .009); });
    if (item !== sound) item.addEventListener('click', () => chime(350));
  });
  all('.magnetic,nav a').forEach(item => {
    item.addEventListener('pointermove', event => {
      if (!fine.matches || reduced.matches) return;
      const rect = item.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      item.style.transform = 'translate(' + x * .17 + 'px,' + y * .22 + 'px)';
    });
    item.addEventListener('pointerleave', () => item.style.removeProperty('transform'));
  });
  all('[data-scramble]').forEach(label => {
    const text = label.textContent;
    const trigger = label.closest('summary') || label;
    const alphabet = '[]%+<>01/×';
    let timer;
    trigger.setAttribute('aria-label', text);
    trigger.addEventListener('pointerenter', () => {
      if (reduced.matches || !fine.matches) return;
      clearInterval(timer);
      let step = 0;
      timer = setInterval(() => {
        step += .105;
        label.textContent = Array.from(text, (letter, i) => {
          const progress = i / text.length;
          if (letter === ' ' || progress < step || progress > step + .28) return letter;
          return alphabet[Math.floor(Math.random() * alphabet.length)];
        }).join('');
        if (step >= 1) clearInterval(timer);
      }, 28);
    });
    trigger.addEventListener('pointerleave', () => {
      clearInterval(timer);
      label.textContent = text;
    });
  });

  // Screen tilt and image parallax run independently of scroll progress.
  [...cards, $('.theatre')].forEach(card => {
    const isDemo = card.matches('.theatre');
    card.addEventListener('pointermove', event => {
      if (reduced.matches || !fine.matches || event.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left)/rect.width - .5;
      const y = (event.clientY - rect.top)/rect.height - .5;
      card.style.setProperty('--tx', -y * (isDemo ? 4 : 12) + 'deg');
      card.style.setProperty('--ty', x * (isDemo ? 5 : 14) + 'deg');
      card.style.setProperty('--pan', x * 14 + 'px');
      card.style.setProperty('--px', x * 13 + 'px');
      card.style.setProperty('--py', y * 10 + 'px');
    });
    card.addEventListener('pointerleave', () => {
      for (const key of ['--tx','--ty','--pan','--px','--py']) card.style.removeProperty(key);
    });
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
    if (left < 3 || left + activeTab.offsetWidth > tabBar.clientWidth - 3) {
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
    const backwards = (current-index+tabs.length)%tabs.length === 1;
    current = index;
    if (index === 4) count($('.kpi b'));
    const finish = () => {
      from.hidden = true;
      from.classList.remove('active');
      to.style.removeProperty('z-index');
      transition = null;
    };
    if (reduced.matches || !canTween) return finish();
    transition = gsap.timeline({onComplete:finish})
      .to(from,{scale:.95,opacity:.32,duration:.56,ease:'power2.out'},0)
      .fromTo(to, {clipPath:backwards?'inset(0 100% 0 0)':'inset(0 0 0 100%)',scale:1.04},
        {clipPath:'inset(0 0 0 0)',scale:1,duration:.77,ease:'power4.inOut'},0)
      .set([from,to], { clearProps:'opacity,transform,clipPath' });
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
    $('.kpi small').textContent = '↗ '+change+'%';
    if (animate) count($('.kpi b'));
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
  let previousY = scrollY, speed = 0;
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
    travel = reduced.matches ? 0 : clamp(scrollY/(hero.offsetHeight*.78),0,1.1);
    speed = reduced.matches ? 0 : Math.min(Math.abs(scrollY-previousY)*.043,2.4);
    previousY = scrollY;
    root.classList.toggle('past',scrollY > 50);
    const section = sections.filter(el => el.getBoundingClientRect().top < h*.38).pop();
    if (section !== currentSection) {
      currentSection = section;
      navigation.forEach(link => {
        if (section && link.hash === '#'+section.id) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
    }
    for (const card of cards) {
      const box = card.getBoundingClientRect();
      const offset = clamp((h/2-box.top-box.height/2)/h,-.65,.65);
      card.style.setProperty('--offset',reduced.matches ? '0px' : offset*5+'%');
    }
    dirty = false;
  }
  function tick(now) {
    frame = 0;
    if (document.hidden) return;
    const delta = Math.min(2.4,(now-(last || now-16))*.06);
    last = now;
    if (dirty) trackScroll();
    const cursorMoving = updatePointer();
    const motion = !reduced.matches;
    if (speed > 0) {
      speed = speed < .01 ? 0 : speed * .91;
      const animation = reel.getAnimations()[0];
      if (animation) animation.playbackRate = 1+speed;
    }
    if (heroVisible) {
      if (motion) clock += delta/60;
      angleX = lerp(angleX,spinX+aimX,motion ? .12*delta : 1);
      angleY = lerp(angleY,spinY+aimY,motion ? .12*delta : 1);
      if (drawKnot) drawKnot(clock,angleX,angleY,travel);
      else chrome.style.transform = 'perspective(900px) rotateY('+angleX*.25+'rad) rotateX('+angleY*.25+'rad)';
    }
    if (cursorMoving || speed > 0 || (motion && heroVisible)) wake();
  }
  new ResizeObserver(sizeCanvas).observe(chrome);
  addEventListener('scroll', () => { dirty = true; wake(); },{ passive:true });
  addEventListener('resize',sizeCanvas);
  document.addEventListener('visibilitychange', () => { last=0; wake(); });
  function settingsChanged() {
    clearPointer();
    configureScroll();
    if (reduced.matches) transition?.progress(1);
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
  Promise.allSettled([document.fonts.ready,mark.querySelector('img').decode()]).then(() => { ready=true; });
  function enter(now) {
    const elapsed = Math.max(0,now-started);
    const phase = Math.min(1,elapsed/1250);
    const progress = reduced.matches ? 1 : Math.min(phase*(2-phase),ready || elapsed>2100 ? 1 : .945);
    counter.textContent = String(Math.floor(progress*100)).padStart(3,'0');
    $('.meter').style.setProperty('--progress',progress);
    if (progress < 1) return requestAnimationFrame(enter);
    root.classList.add('entered');
    $('#headline').classList.add('in');
    if (!reduced.matches && canTween) {
      gsap.from('#chrome',{ scale:.78,rotation:-17,opacity:0,duration:1.55,ease:'power4.out',clearProps:'scale,rotation,opacity' });
      gsap.from(['.eyebrow','.hero-copy p','.lead-cta','.scroll-link','.sound'],{ y:22,opacity:0,delay:.18,stagger:.07,duration:.85,ease:'power3.out',clearProps:'transform,opacity' });
    }
    setTimeout(() => intro.remove(),reduced.matches ? 0 : 930);
  }
  requestAnimationFrame(enter);
})();
