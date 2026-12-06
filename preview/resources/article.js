/* Article template — renders one real article by ?a=slug synchronously (so cross-document
   View Transitions can morph the card title/cover into the article hero). */
(function(){
var d=document,A=window.LX_ARTICLES||[],fa=LXP.fa;
var slug=(new URLSearchParams(location.search).get('a'))||'';
var a=A.filter(function(x){return x.slug===slug})[0];
if(!a){d.getElementById('ar').hidden=true;d.getElementById('ar-404').hidden=false;d.title='مقاله پیدا نشد | LignoX';return}
var CN=window.LX_CATN||{};
d.title=a.title+' | منابع LignoX';
var t=d.getElementById('ar-title');t.textContent=a.title;t.style.viewTransitionName='vt-t-'+a.slug;
d.getElementById('ar-lead').textContent=a.lead;
d.getElementById('ar-cat').textContent=CN[a.cat];
var cl=d.getElementById('ar-catlink');cl.textContent=CN[a.cat];cl.href='./?cat='+a.cat;
d.getElementById('ar-min').textContent='حدود '+fa(a.minutes)+' دقیقه مطالعه';
d.getElementById('ar-date').textContent='انتشار: '+a.date;
d.getElementById('ar-author').textContent=a.author;
d.getElementById('ar-cover').innerHTML=(window.LX_COVERS||{})[a.slug]||'';
var body=d.getElementById('ar-body');body.innerHTML=a.body;
// ids + toc
var hs=[].slice.call(body.querySelectorAll('h2')),toc=d.getElementById('ar-toc');
hs.forEach(function(h,i){h.id='s'+(i+1);var li=d.createElement('li');li.innerHTML='<a href="#'+h.id+'">'+h.textContent+'</a>';toc.appendChild(li)});
var ind=d.createElement('i');ind.className='ind';toc.appendChild(ind);
// mid-article assessment block (after 2nd section)
if(hs[2]){var c=d.createElement('aside');c.className='ar-cta';c.innerHTML='<div><b>این پرسش‌ها را برای سازمان خودتان بسنجید</b><span>LignoX 360 · ارزیابی اولیه رایگان</span></div><a class="btn btn-primary btn-sm" href="../360/">شروع ارزیابی</a>';body.insertBefore(c,hs[2])}
// related: same category first, then the rest
var rel=A.filter(function(x){return x.slug!==a.slug}).sort(function(x,y){var sx=(x.cat===a.cat||x.also.indexOf(a.cat)>-1)?0:1,sy=(y.cat===a.cat||y.also.indexOf(a.cat)>-1)?0:1;return sx-sy});
d.getElementById('ar-rel').innerHTML=rel.slice(0,3).map(function(x){return (window.LX_CARDS||{})[x.slug]||''}).join('');
// json-ld
var ld=d.createElement('script');ld.type='application/ld+json';ld.textContent=JSON.stringify({"@context":"https://schema.org","@type":"Article","headline":a.title,"description":a.lead,"datePublished":a.iso,"inLanguage":"fa","author":{"@type":"Organization","name":"LignoX"}});d.head.appendChild(ld);
function ready(fn){d.readyState!=='loading'?fn():d.addEventListener('DOMContentLoaded',fn)}
ready(function(){
  var links=[].slice.call(toc.querySelectorAll('a')),prog=d.querySelector('.ar-prog');
  function spy(){var y=innerHeight*.3,cur=0;hs.forEach(function(h,i){if(h.getBoundingClientRect().top<y)cur=i});links.forEach(function(l,i){l.setAttribute('aria-current',i===cur)});var L=links[cur];if(L){ind.style.transform='translateY('+L.offsetTop+'px)';ind.style.height=L.offsetHeight+'px'}
    var r=body.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.5-r.top)/r.height));prog.style.setProperty('--rp',p.toFixed(3))}
  addEventListener('scroll',spy,{passive:true});addEventListener('resize',spy);spy();
  var sh=d.getElementById('ar-share'),st=d.querySelector('.ar-share-st');
  sh.addEventListener('click',function(){var u=location.href;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){st.textContent='پیوند کپی شد.'},function(){st.textContent=u})});
  if(window.LX&&LX.motion)LX.motion(function(gsap,ST){
    gsap.from('.ar-meta > *',{y:12,opacity:0,stagger:.06,duration:.4});
    if(ST){[].slice.call(body.children).forEach(function(el){gsap.from(el,{y:28,opacity:0,duration:.6,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 92%',once:true}})})}
  });
});
})();
