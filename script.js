'use strict';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const canvas=$('#print'), ctx=canvas.getContext('2d'), tau=2*Math.PI;
let turn=0,grab,scrollAngle=0;
// A stack of elliptical ink impressions. Draw back to front around a tilted axis.
function ink(){
 ctx.setTransform(2,0,0,2,600,600);
 ctx.clearRect(-300,-300,600,600);
 ctx.rotate(-.64);
 const phase=turn+scrollAngle;
 for(let j=0;j<68;j++){
   const a=tau*(j+1)/68;
   ctx.save();
   ctx.translate(158*Math.cos(a),116*Math.sin(a));
   ctx.rotate(a+.54+.46*Math.sin(phase+2*a));
   ctx.beginPath();
   ctx.ellipse(0,0,127+12*Math.sin(a*3+phase),51+23*Math.cos(a*2+phase),0,0,tau);
   ctx.fillStyle='#000';ctx.fill();
   ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke();
   ctx.restore();
 }
}
ink();
canvas.onpointerdown=e=>{grab={x:e.clientX,turn};canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(grab){turn=grab.turn+(e.clientX-grab.x)*.02;ink()}};
canvas.onlostpointercapture=()=>grab=null;
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){turn+=e.key==='ArrowLeft'?-.3:.3;ink();e.preventDefault()}};
const panels=all('.rail article');
panels.forEach((p,k)=>{
 for(let j=0;j<15;j++){
   const line=document.createElement('i');
   line.style.transform='rotate('+j*(3+k*2)+'deg) scale('+(1-j*(k%2?.06:.035))+')';
   p.querySelector('.glyph').append(line);
 }
});
all('.strip div').forEach(el=>el.append(el.firstElementChild.cloneNode(true)));
all('.label').forEach(el=>el.insertAdjacentHTML('beforeend','<i class="rule"></i>'));
const titles=all('h1,h2');
// Fit each title to its column after the local Cyrillic face is ready.
function fit(){
 titles.forEach(t=>{
   t.style.fontSize='';
   if(t.closest('#manifest') && innerWidth<=800)return;
   const width=t.matches('h1')?innerWidth*(innerWidth<=800?.889:.548):
     t.closest('.bio')?innerWidth*(innerWidth<=800?.87:.42):t.parentElement.clientWidth-2*parseFloat(getComputedStyle(t.parentElement).paddingLeft);
   const max=Math.max(...[...t.children].map(s=>{const r=document.createRange();r.selectNodeContents(s);return r.getBoundingClientRect().width}));
   if(max>0)t.style.fontSize=Math.min(innerWidth<=800&&t.closest(".rail")?innerHeight*.22:Infinity,parseFloat(getComputedStyle(t).fontSize)*width/max*(t.closest('#manifest')?.99:.985))+'px';
 });
}
let lenis,route;
function seek(y){if(lenis)lenis.scrollTo(y,{duration:1.05});else window.scrollTo({top:y,behavior:route?'smooth':'instant'})}
all('a[href^="#"]').forEach(a=>a.onclick=e=>{
 if(e.ctrlKey||e.metaKey)return;
 e.preventDefault();const target=$(a.hash);
 seek(target.id==='services'&&route?route.start:target.getBoundingClientRect().top+scrollY);
});
all('.controls button').forEach((b,i)=>b.onclick=()=>{
 if(route)seek(route.start+(Math.round(route.progress*4)+(i?1:-1))*(route.end-route.start)/4);
});
function split(t){
 t.setAttribute('aria-label',t.innerText.replace(/\s+/g,' '));
 for(const s of t.children){
   s.setAttribute('aria-hidden','true');
   s.replaceChildren(...Array.from(s.textContent,c=>{const i=document.createElement('i');i.textContent=c;return i}));
 }
}
// Entrance: 0.8 seconds per character with a 35ms offset.
function letters(t){
 return gsap.fromTo(t.querySelectorAll('i'),{yPercent:126},{yPercent:0,duration:.8,stagger:.035,ease:'power4.out',paused:true});
}
function scramble(el){
 const value=el.dataset.original||(el.dataset.original=el.textContent);
 const chars='0123456789/<>*+#';
 clearInterval(el.timer);
 let frame=0;
 el.timer=setInterval(()=>{
  frame++;
  el.textContent=Array.from(value,(c,i)=>i<frame*value.length/15||c===' '?c:chars[Math.floor(Math.random()*chars.length)]).join('');
  if(frame>=15)clearInterval(el.timer);
 },36);
}
function loader(done){
 const intro=$('#intro'),out=$('output'),v={n:0};
 const tl=gsap.timeline({onComplete:()=>intro.style.display='none'});
 tl.set(intro,{display:'grid'})
 .fromTo('#intro .logo',{scale:.93},{scale:1,duration:.52,yoyo:true,repeat:1,ease:'power2.inOut'},0)
 .fromTo('#intro i',{scaleX:0},{scaleX:1,duration:1.1,ease:'power3.inOut'},0)
 .fromTo(v,{n:0},{n:100,duration:1.1,ease:'power3.inOut',onUpdate:()=>{
   out.textContent=String(v.n===100?100:Math.min(99,Math.floor(v.n+Math.random()*4))).padStart(3,'0')+'%';
 }},0).call(done,[],1.32).fromTo(intro,{yPercent:0},{yPercent:-101,duration:.68,ease:'power4.inOut'},1.18);
}
function horizontal(mobile=false){
 const wrap=$('#services'),rail=$('.rail'),btn=all('.controls button');
 wrap.classList.add('pinned');
 const dist=()=>wrap.clientWidth*(panels.length-1);
 // One viewport per panel. The same playhead reverses text, art and numbering.
 const tl=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:wrap,pin:true,start:'top top',end:()=>'+='+(mobile?Math.max(innerHeight*.67,wrap.clientWidth)*4:dist()),
   scrub:mobile?.24:.65,
   snap:mobile?{snapTo:.25,directional:false,inertia:false,delay:.14,duration:{min:.15,max:.38},ease:'power2.out'}:false,invalidateOnRefresh:true}});
 route=tl.scrollTrigger;
 tl.fromTo(rail,{x:0},{x:()=>-dist(),duration:4},0);
 panels.forEach((p,i)=>{
   const h=p.querySelector('h2');
   const reveal=letters(h);
   if(i===0)ScrollTrigger.create({trigger:wrap,start:'top 78%',onEnter:()=>reveal.play(),once:true});
   else tl.fromTo(reveal,{progress:0},{progress:1,duration:.72},i-.78);
   tl.fromTo(h,{xPercent:i?12:0},{xPercent:i===4?0:-12,duration:i&&i<4?2:1},Math.max(i-1,0));
   tl.fromTo(p.querySelector('.glyph'),{rotation:0},{rotation:160,duration:i&&i<4?2:1},Math.max(i-1,0));
 });
 let prev=-1;
 function number(){
   const i=Math.round(tl.time());
   if(i===prev)return;
   prev=i;$('.controls span').textContent='0'+(i+1)+' / 05';
   btn[0].disabled=i===0;btn[1].disabled=i===4;
   scramble(panels[i].querySelector('small'));
 }
 tl.eventCallback('onUpdate',number);number();
}
// Native vertical scrolling drives the mobile timeline. A sideways flick
// moves to the adjacent stop without intercepting vertical touch gestures.
function mobileMotion(signal){
 const services=$('#services');
 const reveal=t=>ScrollTrigger.create({trigger:t,start:'top 94%',animation:letters(t),once:true});
 if(innerHeight>=520){
   horizontal(true);
   let start;
   services.addEventListener('touchstart',e=>{
     start=e.touches.length===1?e.touches[0]:null;
   },{passive:true,signal});
   services.addEventListener('touchend',e=>{
     if(!start||!route)return;
     const end=e.changedTouches[0], dx=end.clientX-start.clientX, dy=end.clientY-start.clientY;
     start=null;
     if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5){
       const index=gsap.utils.clamp(0,4,Math.round(route.progress*4)-Math.sign(dx));
       seek(route.start+(route.end-route.start)*index/4);
     }
   },{passive:true,signal});
 }else panels.forEach(p=>reveal(p.querySelector('h2')));
 gsap.fromTo(canvas,{rotation:0,scale:1},{rotation:85,scale:.76,ease:'none',
   scrollTrigger:{trigger:'#home',start:'top top',end:'bottom top',scrub:.25}});
 all('#team article').forEach((card,i)=>{
   const photo=card.querySelector('img');
   gsap.fromTo(photo,{scale:1.16,xPercent:i?5:-5},{scale:1,xPercent:0,ease:'none',
     scrollTrigger:{trigger:card,start:'top bottom',end:'top top',scrub:.35}});
   reveal(card.querySelector('h2'));
   gsap.fromTo(card.querySelectorAll('.role,p'),{opacity:0,y:20},{opacity:1,y:0,duration:.65,stagger:.09,ease:'power3.out',
     scrollTrigger:{trigger:card.querySelector('.bio'),start:'top 93%',once:true}});
 });
 all('#manifest h2 span').forEach(row=>{
   gsap.fromTo(row,{clipPath:'inset(0 100% 0 0)',x:15},{clipPath:'inset(0 0% 0 0)',x:0,ease:'power2.out',
     scrollTrigger:{trigger:row,start:'top 95%',end:'top 65%',scrub:.22}});
 });
 reveal($('footer h2'));
 gsap.fromTo(all('.links a'),{opacity:0,y:25},{opacity:1,y:0,duration:.62,stagger:.11,ease:'power3.out',
   scrollTrigger:{trigger:'.links',start:'top 94%',once:true}});
}
function pointer(signal){
 const cursor=$('#cursor');
 const move=axis=>gsap.quickTo($('.links .cta'),axis,{duration:.35,ease:'power3.out'});
 const x=move('x'),y=move('y');
 document.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse')return;
   document.body.classList.add('custom');
   cursor.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0) scale('+(e.target.closest('#team article')?1.67:1)+')';
   const label=e.target.closest('a,button')?'CLICK':e.target===canvas?'DRAG':'';
   if(cursor.textContent!==label)cursor.textContent=label;
   const a=e.target.closest('.links .cta');
   if(a){const b=a.getBoundingClientRect();x((e.clientX-b.left-b.width/2)*.16);y((e.clientY-b.top-b.height/2)*.16)}
 },{signal});
 $('.links .cta').addEventListener('pointerleave',()=>{x(0);y(0)},{signal});
 document.documentElement.addEventListener('pointerleave',()=>document.body.classList.remove('custom'),{signal});
}
function burst(e){
 const b=document.createElement('div');b.className='burst';
 b.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)';
 document.body.append(b);
 for(let i=0;i<14;i++){
   const r=document.createElement('i');b.append(r);
   const a='rotate('+i*360/14+'deg) ';
   r.animate([{transform:a+'translateY(4px)'},{transform:a+'translateY(54px)',opacity:0}],{duration:400,fill:'forwards',easing:'ease-out'});
 }
 setTimeout(()=>b.remove(),410);
}
function startAtTop(){
 if(location.hash)return;
 window.scrollTo(0,0);
 lenis?.scrollTo(0,{immediate:true,force:true});
}
window.addEventListener('pageshow',startAtTop);
document.fonts.ready.then(()=>{
 startAtTop();
 fit();window.addEventListener('resize',fit);
 if(!window.gsap||!window.ScrollTrigger)return;
 gsap.registerPlugin(ScrollTrigger);gsap.ticker.lagSmoothing(0);
 ScrollTrigger.config({ignoreMobileResize:true});
 let first=true;
 gsap.matchMedia().add({motion:'(prefers-reduced-motion:no-preference)',tall:'(min-height:520px)',compact:'(max-width:800px)',desktop:'(min-width:801px) and (hover:hover) and (pointer:fine)'},context=>{
   if(!context.conditions.motion)return;
   const desk=context.conditions.desktop,ctrl=new AbortController(),signal=ctrl.signal;
   document.body.classList.add('motion');
   titles.filter(t=>desk||!t.closest('#manifest')).forEach(split);
   fit();
   if(desk){

     horizontal();
     pointer(signal);
     titles.filter(t=>!t.closest('#services')&&!t.matches('h1')).forEach(t=>{
       if(t.closest('#manifest')){
         for(const row of t.children){
           const anim=letters(row);
           ScrollTrigger.create({trigger:row,start:'top 92%',end:'top 68%',scrub:.45,animation:anim});
         }
       }else{
         const anim=letters(t);
         ScrollTrigger.create({trigger:t,start:'top 96%',once:true,onEnter:()=>anim.play()});
       }
     });
     all('em').forEach(el=>{
       const v={set age(n){el.textContent=Math.round(n)},get age(){return +el.textContent}};
       gsap.fromTo(v,{age:0},{age:17,ease:'none',scrollTrigger:{trigger:'#team',start:'top 95%',end:'top 5%',scrub:true}});
     });
     gsap.fromTo('#manifest h2',{filter:'blur(3px)'},{filter:'blur(0px)',scrollTrigger:{trigger:'#manifest',start:'top bottom',end:'top 76%',scrub:true}});
     gsap.fromTo(canvas,{rotation:0},{rotation:58,ease:'none',scrollTrigger:{trigger:'#home',start:'top top',end:'bottom top',scrub:true}});
   }else{
     mobileMotion(signal);
   }
   const hero=letters($('h1'));
   if(first){loader(()=>hero.play());first=false}else hero.progress(1);
   all('.rule').forEach(el=>gsap.fromTo(el,{scaleX:0},{scaleX:1,duration:.9,ease:'power4.out',scrollTrigger:{trigger:el,start:'top 93%',once:true}}));
   all('[data-code]').forEach(el=>{
     el.addEventListener('pointerenter',()=>scramble(el),{signal});
     if(!el.closest('#services'))ScrollTrigger.create({trigger:el,start:'top 89%',once:true,onEnter:()=>scramble(el)});
   });
   const loops=all('.strip div').map(el=>gsap.fromTo(el,{xPercent:0},{xPercent:-50,ease:'none',duration:49,repeat:-1}));
   if(desk&&window.Lenis){
     lenis=new Lenis({lerp:.07,wheelMultiplier:.7,smoothWheel:true,syncTouch:true});
     lenis.on('scroll',ScrollTrigger.update);
   }
   let last=0;
   function tick(t){
     lenis?.raf(t*1000);
     if(!grab&&t-last>.032&&scrollY<innerHeight){turn+=Math.min(.03,(t-last)*.42);ink();last=t}
     const speed=1+Math.min(3,Math.abs(lenis?.velocity||0)/13);
     loops.forEach(a=>a.timeScale(a.timeScale()+(speed-a.timeScale())*.1));
   }
   gsap.ticker.add(tick);
   document.addEventListener('click',burst,{signal});
   ScrollTrigger.refresh();
   return ()=>{
     ctrl.abort();gsap.ticker.remove(tick);lenis?.destroy();lenis=null;route=null;
     document.body.classList.remove('motion','custom');$('#services').classList.remove('pinned');
     all('h1 span,h2 span').forEach(s=>s.textContent=s.textContent);
     all('em').forEach(e=>e.textContent='17');
     all('[data-code]').forEach(el=>{clearInterval(el.timer);if(el.dataset.original)el.textContent=el.dataset.original});
   };
 });
});