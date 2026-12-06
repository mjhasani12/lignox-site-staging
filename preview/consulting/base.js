/* LignoX 3.0 preview — page-local helpers (reveal, header, reduce-motion). Shared
   motion/chrome live in ../assets/motion.js + chrome.js; this file is a safe fallback. */
(function(){
  var d=document,h=d.documentElement;h.classList.remove('no-js');
  try{if(localStorage.getItem('lx-reduce')==='1')h.classList.add('lx-reduce')}catch(e){}
  var mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  window.LXP={
    reduced:function(){return mq.matches||h.classList.contains('lx-reduce')},
    fa:function(n){return String(n).replace(/\d/g,function(c){return '۰۱۲۳۴۵۶۷۸۹'[c]})},
    norm:function(s){return String(s||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/[ًٌٍَُِّْ]/g,'').replace(/\s+/g,' ').trim().toLowerCase()}
  };
  function ready(fn){d.readyState!=='loading'?fn():d.addEventListener('DOMContentLoaded',fn)}
  ready(function(){
    // reveal
    var els=[].slice.call(d.querySelectorAll('.rv'));
    if('IntersectionObserver' in window&&!LXP.reduced()){
      var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
      els.forEach(function(el){io.observe(el)});
    }else els.forEach(function(el){el.classList.add('in')});
    // fallback header
    var hd=d.querySelector('.lxp-hd');
    if(hd){var tg=hd.querySelector('.tg');
      if(tg)tg.addEventListener('click',function(){var o=hd.classList.toggle('open');tg.setAttribute('aria-expanded',o)});
      d.addEventListener('keydown',function(e){if(e.key==='Escape'&&hd.classList.contains('open')){hd.classList.remove('open');tg.setAttribute('aria-expanded','false');tg.focus()}});
    }
    // reduce motion toggle
    var rm=d.querySelector('[data-reduce-toggle]');
    if(rm){var upd=function(){rm.setAttribute('aria-pressed',h.classList.contains('lx-reduce'))};upd();
      rm.addEventListener('click',function(){var on=h.classList.toggle('lx-reduce');try{localStorage.setItem('lx-reduce',on?'1':'0')}catch(e){}upd();d.dispatchEvent(new CustomEvent('lx:motion'))});}
  });
})();
