(()=>{const root=document.querySelector('#fz-network');
 if(!root)return;const d=root.querySelector('details'),s=d.querySelector('summary');
 function close(){d.open=false}
 document.addEventListener('click',e=>{if(!d.contains(e.target))close()});
 d.addEventListener('keydown',e=>{if(e.key==='Escape'&&d.open){close();s.focus()}});
 d.addEventListener('focusout',e=>{if(e.relatedTarget&&!d.contains(e.relatedTarget))close()});
 d.querySelectorAll('a').forEach(a=>a.addEventListener('click',close));
 matchMedia('(max-width:740px)').addEventListener('change',close);
 const language=()=>{const en=document.documentElement.lang.startsWith('en');root.setAttribute('aria-label',en?'FUZUKI websites':'富崎网站导航');for(const a of document.querySelectorAll('[data-fz-home]')){a.href=new URL(en?'/?locale=en':'/',a.href).href;if(!a.classList.contains('fz-home'))a.setAttribute('aria-label',en?'FUZUKI official home':'富崎官网首页')}};
 language();new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
})();
