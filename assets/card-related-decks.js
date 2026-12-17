(() => {
  'use strict';
  const names = {nezumi:'ネズミ',koumori:'コウモリ',usagi:'ウサギ',mogura:'モグラ',saru:'サル',shirokuma:'シロクマ',taka:'タカ',koala:'コアラ',niwatori:'ニワトリ',inoshishi:'イノシシ',panda:'パンダ',tora:'トラ',fukurou:'フクロウ',lion:'ライオン',gorilla:'ゴリラ',kirin:'キリン',zou:'ゾウ',ringo:'リンゴ',lemon:'レモン',melon:'メロン',pine:'パイナポー',budou:'ブドウ',suika:'スイカ'};
  const slug = document.body.dataset.slug || location.pathname.split('/').pop().replace(/\.html$/, '');
  if (!Object.prototype.hasOwnProperty.call(names,slug) || document.getElementById('cardRelatedDecks')) return;
  const main = document.querySelector('main#content, main.content, main');
  if (!main) return;
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
  const section=el('section');section.id='cardRelatedDecks';
  const title=el('h2',names[slug]+'を採用しているデッキ');
  const status=el('p','公開デッキを読み込み中…','small');status.setAttribute('role','status');
  const list=el('div');
  const more=el('button','すべて表示');more.type='button';more.hidden=true;more.style.cssText='font:inherit;padding:8px 14px;border:1px solid #9ab494;border-radius:6px;background:white;color:#365c3b;cursor:pointer;margin:8px 0';
  const link=el('a','デッキメーカーを見る');link.href='index.html#deckPosts';
  const foot=el('p');foot.append(link);
  section.append(title,status,list,more,foot);
  const sourceHeading=[...main.querySelectorAll('h2')].find(n=>n.textContent.trim()==='出典・確認状況');
  if(sourceHeading)sourceHeading.before(section);else main.append(section);
  const styles=el('style');styles.textContent='#cardRelatedDecks{margin:24px 0}#cardRelatedDecks .related-deck{border:1px solid #d2dfcc;border-radius:10px;padding:12px;margin:10px 0;background:#fff}#cardRelatedDecks .related-deck h3{margin:0 0 5px;overflow-wrap:anywhere}#cardRelatedDecks .related-deck .small{margin:4px 0 10px}#cardRelatedDecks .related-deck-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;max-width:480px;margin:8px 0 12px}#cardRelatedDecks .related-deck-cards a{display:block;min-width:0;border-radius:8px;text-align:center}#cardRelatedDecks .related-deck-cards a.selected{outline:2px solid #487b52;outline-offset:1px}#cardRelatedDecks .related-deck-cards img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:contain}#cardRelatedDecks details summary{cursor:pointer;color:#365c3b}#cardRelatedDecks details p{white-space:pre-wrap;overflow-wrap:anywhere}#cardRelatedDecks button[hidden]{display:none}';document.head.append(styles);
  const own=id=>Object.prototype.hasOwnProperty.call(names,id);
  const valid=d=>d&&Array.isArray(d.cards)&&d.cards.length===6&&new Set(d.cards).size===6&&d.cards.every(own);
  const labels={concept:'特徴・勝ち筋',early:'序盤',mid:'中盤',late:'終盤',combo:'コンボ',counter:'苦手な相手・対策'};
  const makeDeck=d=>{
    const a=el('article',undefined,'related-deck');
    a.append(el('h3',d.title||'無題'),el('p',[d.author||'匿名',d.version?'Ver. '+d.version:'バージョン未記入',d.publishedAt||''].filter(Boolean).join(' / '),'small'));
    const row=el('div',undefined,'related-deck-cards');
    for(const id of d.cards){
      const l=el('a');l.href=id+'.html';l.title=names[id];if(id===slug){l.classList.add('selected');l.setAttribute('aria-current','page');}
      const src=window.CARD_IMAGES?.[id];
      if(src){const img=el('img');img.src=src;img.alt=names[id];img.loading='lazy';img.width=122;img.height=122;img.onerror=()=>img.replaceWith(el('span',names[id]));l.append(img);}else l.textContent=names[id];
      row.append(l);
    }
    a.append(row);
    const detail=el('details');detail.append(el('summary','デッキ詳細を見る'));
    if(Array.isArray(d.roles)&&d.roles.some(Boolean)){detail.append(el('h4','カードの役割'));d.cards.forEach((id,i)=>{if(d.roles[i])detail.append(el('p',names[id]+'：'+d.roles[i]));});}
    for(const [key,label] of Object.entries(labels))if(d[key])detail.append(el('h4',label),el('p',d[key]));
    if(detail.childElementCount===1)detail.append(el('p','詳細コメントはありません。','small'));
    a.append(detail);return a;
  };
  let decks=[],expanded=false;
  const render=()=>{
    list.replaceChildren(...(expanded?decks:decks.slice(0,5)).map(makeDeck));
    status.textContent=decks.length?decks.length+'件（全バージョン・新着順）':'このカードを採用している公開デッキはまだありません。';
    more.hidden=expanded||decks.length<=5;
    more.textContent='残り'+Math.max(0,decks.length-5)+'件も表示';
  };
  more.onclick=()=>{expanded=true;render();};
  const start=()=>{
    const endpoint=window.ZOO_DECK_CONFIG?.endpoint;
    if(!endpoint){status.textContent='公開デッキの取得先を確認できませんでした。';return;}
    const cacheKey='zoo-public-decks-cache-v1';
    try{const cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');if(cached&&Date.now()-cached.time>=0&&Date.now()-cached.time<30000&&Array.isArray(cached.data)){decks=cached.data.filter(d=>valid(d)&&d.cards.includes(slug));render();return;}}catch{}
    let received=false;
    const script=el('script');
    const fail=()=>{if(!received)status.textContent='公開デッキを読み込めませんでした。';};
    const timer=setTimeout(fail,12000);
    window.zooDeckReceive=data=>{
      received=true;clearTimeout(timer);
      if(!Array.isArray(data)){status.textContent='公開デッキを読み込めませんでした。';return;}
      try{sessionStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),data}));}catch{}
      decks=data.filter(d=>valid(d)&&d.cards.includes(slug));render();
    };
    script.src=endpoint+'?action=list&ts='+Date.now();script.onerror=()=>{clearTimeout(timer);fail();};document.head.append(script);
  };
  const load=()=>{if(window.ZOO_DECK_CONFIG?.endpoint)start();else{
    const config=el('script');config.src='data/deck-config.js';config.onload=start;config.onerror=()=>{status.textContent='公開デッキを読み込めませんでした。';};document.head.append(config);
  }};
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load();}},{rootMargin:'400px'});observer.observe(section);}else load();
})();