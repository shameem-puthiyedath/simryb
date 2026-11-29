/* Change the site name here only */
const SITE={name:'SimRYB',tag:'Power protection & control, learned by simulation'};
(function(){const r=document.body.dataset.root||'',n=SITE.name.replace('RYB','<b>RYB</b>');
const h=document.getElementById('hd');if(h)h.innerHTML=`<div class="bar"><i></i><i></i><i></i></div><div class="w"><a class="logo" href="${r}index.html"><svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0f172a"/><g stroke-width="6" stroke-linecap="round"><line x1="32" y1="34" x2="32" y2="14" stroke="#d92d20"/><line x1="32" y1="34" x2="49.3" y2="44" stroke="#eab308"/><line x1="32" y1="34" x2="14.7" y2="44" stroke="#2563eb"/></g><circle cx="32" cy="34" r="4.5" fill="#fff"/></svg>${n}</a><nav><a href="${r}index.html">Lessons</a></nav></div>`;
const f=document.getElementById('ft');if(f)f.innerHTML=`<div class="w"><footer>© ${new Date().getFullYear()} ${SITE.name} – ${SITE.tag}. Learning material only; always follow your site's safety rules and relay manufacturer data.</footer></div>`;
if(!document.title.includes(SITE.name))document.title+=' | '+SITE.name})();
