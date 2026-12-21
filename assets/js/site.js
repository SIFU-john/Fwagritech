// FarmersWay AgriTech: site behaviour. Loaded with `defer`; no third-party code.
// Note: element.style.* (CSSOM) is allowed under the CSP `style-src 'self'`; style="" in markup is not.

// ---- nav scroll state ----
const nav=document.getElementById('nav');
addEventListener('scroll',()=>nav.classList.toggle('scrolled',scrollY>40),{passive:true});

// ---- mobile menu ----
const menuBtn=document.getElementById('menuBtn'),navLinks=document.getElementById('navLinks');
menuBtn.addEventListener('click',()=>navLinks.classList.toggle('open'));
navLinks.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>navLinks.classList.remove('open')));

// ---- reveal on scroll ----
const io=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.14});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

// ---- count up ----
function countUp(el){
  const target=+el.dataset.count, suffix=el.dataset.suffix||'';
  const dur=1600, start=performance.now();
  function tick(now){
    const p=Math.min((now-start)/dur,1);
    const eased=1-Math.pow(1-p,3);
    const val=Math.floor(eased*target);
    el.textContent=val.toLocaleString()+ (p===1?suffix:'');
    if(p<1)requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const countIO=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){countUp(e.target);countIO.unobserve(e.target)}})},{threshold:.5});
document.querySelectorAll('[data-count]').forEach(el=>countIO.observe(el));

// ---- animated group bars ----
const barIO=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){e.target.querySelectorAll('i[data-w]').forEach(i=>i.style.width=i.dataset.w+'%');barIO.unobserve(e.target)}})},{threshold:.4});
document.querySelectorAll('.grp-bars').forEach(el=>barIO.observe(el));

// ---- growth chart (inline SVG, no external dependency) ----
// Bars grow to height = value × px-per-unit, read from the SVG's data attributes so the
// scale lives in one place next to the axis it must match (see scripts/check.mjs).
const cc=document.getElementById('growthChart');
const BASE=+cc.dataset.baseline, PX_PER_FARMER=+cc.dataset.pxPerFarmer;
const chartIO=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){
  cc.querySelectorAll('.gbar rect').forEach(r=>{const h=+r.dataset.value*PX_PER_FARMER;r.setAttribute('height',h);r.setAttribute('y',BASE-h);});
  const line=cc.querySelector('.gline');if(line)line.style.strokeDashoffset='0';
  cc.querySelectorAll('.gdot circle').forEach(c=>c.style.opacity='1');
  chartIO.unobserve(e.target);
}})},{threshold:.3});
chartIO.observe(cc);

// ---- carousel ----
const track=document.getElementById('track'),slides=track.children,dotsWrap=document.getElementById('dots');
let idx=0;const total=slides.length;
for(let i=0;i<total;i++){const b=document.createElement('button');if(i===0)b.classList.add('active');b.addEventListener('click',()=>go(i));dotsWrap.appendChild(b)}
const dots=dotsWrap.children;
function go(i){idx=(i+total)%total;track.style.transform=`translateX(-${idx*100}%)`;[...dots].forEach((d,j)=>d.classList.toggle('active',j===idx))}
document.getElementById('next').addEventListener('click',()=>go(idx+1));
document.getElementById('prev').addEventListener('click',()=>go(idx-1));
let auto=setInterval(()=>go(idx+1),6000);
document.getElementById('carousel').addEventListener('mouseenter',()=>clearInterval(auto));
document.getElementById('carousel').addEventListener('mouseleave',()=>auto=setInterval(()=>go(idx+1),6000));
