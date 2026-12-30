(() => {
  const root = document.getElementById('ko-card-list');
  if (!root || !window.ZOO_WIKI || !window.ZOO_KO) return;
  const cards = window.ZOO_WIKI.cards.map(window.ZOO_KO.card);
  const el = (tag,text,cls) => {const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
  for (const c of cards) {
    const row = document.getElementById(c.slug);
    if (!row) continue;
    row.dataset.search = `${c.name} ${c.jaName} ${c.slug} ${c.kind}`.normalize('NFKC').toLowerCase();
    const summary = row.querySelector('summary');
    if(window.CARD_IMAGES?.[c.slug]) {const img=el('img'); img.src=window.CARD_IMAGES[c.slug];img.alt='';img.loading='lazy';summary.prepend(img);}
    summary.append(el('small',`${c.cost} 코스트`));
    const body=row.querySelector('.ko-card-detail');
    const stats=el('dl',null,'ko-stats');
    for (const [key,value] of [['종류',c.kind],['코스트',c.cost],['체력',c.hp],['피해량',c.damage],['초당 피해량',c.dps],['이동 속도',c.speed]]) {
      if(value==null||value==='—')continue;
      stats.append(el('dt',key),el('dd',String(value)));
    }
    body.prepend(stats);
    if(c.desc)body.insertBefore(el('p',c.desc),body.querySelector('p:last-of-type'));
    if(c.extra&&c.extra!=='—')body.insertBefore(el('p',c.extra),body.querySelector('p:last-of-type'));
  }
  const search=document.getElementById('ko-card-search');
  search.addEventListener('input',()=>{
    const q=search.value.trim().normalize('NFKC').toLowerCase();
    let shown=0;
    [...root.children].forEach(row=>{row.hidden=!!q&&!row.dataset.search?.includes(q);if(!row.hidden)shown++;});
    document.getElementById('ko-card-results').textContent=`${shown}개 카드`;
  });
  function openTarget(){
    const id=location.hash.slice(1);
    if(!/^[a-z0-9-]+$/.test(id))return;
    const row=document.getElementById(id);
    if(!row||!root.contains(row))return;
    root.querySelectorAll('.ko-card-target').forEach(x=>x.classList.remove('ko-card-target'));
    row.hidden=false;row.open=true;row.classList.add('ko-card-target');
    row.scrollIntoView({block:'start'});
  }
  addEventListener('hashchange',openTarget);openTarget();
})();
