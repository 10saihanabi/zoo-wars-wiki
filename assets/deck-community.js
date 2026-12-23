(() => {
'use strict';
const $=id=>document.getElementById(id);
const source=window.ZOO_WIKI.cards.map(c=>({...c}));
const cards=new Map(source.map(c=>[c.slug,c]));
const initial=['nezumi','koumori','saru','usagi','shirokuma','ringo'];
const fields=['title','author','version','concept','early','mid','late','combo','counter'];
const labels={concept:'特徴・勝ち筋',early:'序盤',mid:'中盤',late:'終盤',combo:'コンボ',counter:'苦手な相手・対策'};
const key='zoo-deck-draft-v1';
let slots=initial.slice(),roles=Array(6).fill(''),active=0,posts=[],postLimit=10;
const form=$('deckForm'), status=$('deckStatus');
const endpoint=window.ZOO_DECK_CONFIG?.endpoint||'';
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const deckImages=window.CARD_IMAGES||{};
function icon(id,lazy=false){
  const c=cards.get(id);
  if(!c)return make('span','deck-empty','＋');
  if(!deckImages[id])return make('span','deck-missing',c.name);
  const el=make('img','deck-icon');
  el.alt=c.name;el.title=c.name;el.width=122;el.height=122;el.decoding='async';if(lazy)el.loading='lazy';el.src=deckImages[id];el.draggable=false;
  el.style.backgroundImage='none';
  el.style.aspectRatio='1';
  el.style.maxWidth='122px';
  el.style.objectFit='contain';
  el.style.height='auto';
  el.style.display='block';
  el.onerror=()=>el.replaceWith(make('span','deck-missing',c.name));
  return el;
}
function choose(id,target=active){if(!cards.has(id))return;const old=slots.indexOf(id);if(old!==-1&&old!==target){[slots[old],slots[target]]=[slots[target],slots[old]];[roles[old],roles[target]]=[roles[target],roles[old]];}else if(old!==target){slots[target]=id;roles[target]='';}const empty=slots.indexOf(null);active=empty>=0?empty:(target+1)%6;render();}
function render(){const root=$('deckSlots');root.replaceChildren();slots.forEach((id,i)=>{const wrap=make('div','deck-slot');const b=make('button',i===active?'active':'');b.type='button';b.setAttribute('aria-label',id?cards.get(id).name:'空の編成枠');b.setAttribute('aria-pressed',String(i===active));b.append(icon(id));b.draggable=Boolean(id);b.addEventListener('click',()=>{active=i;render();});b.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',id);});b.addEventListener('dragover',e=>e.preventDefault());b.addEventListener('drop',e=>{e.preventDefault();choose(e.dataTransfer.getData('text/plain'),i);});b.addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();slots[i]=null;roles[i]='';active=i;render();}});const inp=make('input');inp.type='text';inp.placeholder='役割';inp.maxLength=80;inp.value=roles[i];inp.setAttribute('aria-label','カードの役割');inp.addEventListener('input',()=>roles[i]=inp.value);wrap.append(b,inp);root.append(wrap);});$('deckHint').textContent='カードを選ぶと選択中の枠に配置します。';const list=$('deckCards');list.replaceChildren();source.forEach(c=>{const b=make('button','deck-card'+(slots.includes(c.slug)?' used':''));b.type='button';b.title=c.name;b.setAttribute('aria-label',c.name);b.append(icon(c.slug));b.draggable=true;b.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',c.slug));b.addEventListener('click',()=>choose(c.slug));list.append(b);});}
function read(){const d={cards:slots.slice(),roles:roles.slice()};for(const f of fields)d[f]=form.elements[f].value.trim();return d;}
function valid(d){return d&&Array.isArray(d.cards)&&d.cards.length===6&&d.cards.every(id=>cards.has(id))&&new Set(d.cards).size===6;}
function load(d){if(!d||!Array.isArray(d.cards)||d.cards.length!==6)return;const seen=new Set();slots=d.cards.map(id=>{if(!cards.has(id)||seen.has(id))return null;seen.add(id);return id;});roles=slots.map((id,i)=>id?String(d.roles?.[i]||'').slice(0,80):'');for(const f of fields)form.elements[f].value=String(d[f]||'').slice(0,form.elements[f].maxLength);render();}
function canEdit(d){return typeof d.editableUntil==='number'&&Number.isFinite(d.editableUntil)&&Date.now()<d.editableUntil;}
function showCardInfo(id){
 const c=cards.get(id);if(!c)return;
 const dialog=make('dialog');dialog.setAttribute('aria-label',c.name+'のカード情報');
 Object.assign(dialog.style,{maxWidth:'min(420px, 90vw)',width:'100%',boxSizing:'border-box',border:'1px solid #aaa',borderRadius:'12px',padding:'20px',background:'Canvas',color:'CanvasText',maxHeight:'85vh',overflow:'auto'});
 const close=make('button','','閉じる');close.type='button';close.onclick=()=>dialog.close();
 const title=make('h3','',c.name);dialog.append(close,title,icon(id));
 const stats=make('dl');for(const [label,value] of [['コスト',c.cost],['体力',c.hp],['ダメージ',c.damage],['毎秒ダメージ',c.dps],['移動速度',c.speed]]){if(value!=null&&value!=='—'){stats.append(make('dt','',label),make('dd','',String(value)));}}
 dialog.append(stats);if(c.desc)dialog.append(make('p','',c.desc));if(c.extra&&c.extra!=='—')dialog.append(make('p','',c.extra));
 const link=make('a','','詳しい攻略情報を見る');link.href='card.html?card='+encodeURIComponent(id);dialog.append(link);
 const search=make('button','','このカードを含むデッキを探す');search.type='button';search.style.display='block';search.style.marginTop='12px';search.onclick=()=>{dialog.close();$('deckSearch').value=c.name;postLimit=10;renderPosts();$('deckPosts').scrollIntoView({block:'start'});};dialog.append(search);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();close.focus();
}
function postView(d,expanded=false){
 const box=make('article','deck-post');
 box.append(make('h3','',d.title||'無題'),make('p','deck-meta',[d.author||'匿名',d.version?'Ver. '+d.version:'',d.publishedAt||''].filter(Boolean).join(' / ')));
 const row=make('div','deck-slots deck-post-cards');
 d.cards.forEach(id=>{const c=make('div','deck-slot');const b=make('button');b.type='button';b.title=cards.get(id).name+'のカード情報を見る';b.setAttribute('aria-label',b.title);b.append(icon(id,!expanded));b.onclick=()=>showCardInfo(id);c.append(b);row.append(c);});box.append(row);
 const detail=make('details','deck-post-details');detail.open=expanded;
 detail.append(make('summary','','デッキ詳細を見る'));
 if(d.roles?.some(Boolean)){detail.append(make('h4','','カードの役割'));d.cards.forEach((id,i)=>{if(d.roles[i])detail.append(make('p','',(cards.get(id)?.name||'未選択')+'：'+d.roles[i]));});}
 for(const [f,label] of Object.entries(labels)){if(d[f])detail.append(make('h4','',label),make('p','',d[f]));}
 if(detail.childElementCount===1)detail.append(make('p','small','詳細コメントはありません。'));
 if(d.id&&!expanded){
 const actions=make('div','deck-post-tools');
 const edit=make('button','','編集');edit.type='button';edit.onclick=()=>{
  if(!canEdit(d)){edit.hidden=true;window.alert('編集可能期間（投稿から1時間）が終了しました。');return;}
  if(!window.confirm('投稿から1時間以内のみ編集できます。編集は原則として投稿者本人が行ってください。編集履歴は管理人に記録されます。編集しますか？'))return;
  load(d);editing={id:d.id,editableUntil:d.editableUntil};$('submitDeck').textContent='変更を保存する';$('cancelDeckEdit').hidden=false;status.textContent='編集中：'+(d.title||'無題');form.scrollIntoView({behavior:'smooth',block:'start'});
 };
 const del=make('button','','削除申請');del.type='button';del.onclick=()=>{
  const reason=window.prompt('削除を希望する理由を入力してください。管理人が確認します。');
  if(!reason||!reason.trim())return;
  sendDeck({action:'deleteRequest',id:d.id,reason:reason.trim().slice(0,1000)});
 };
 if(canEdit(d)){edit.dataset.editUntil=String(d.editableUntil);actions.append(edit);}
 actions.append(del);detail.append(actions);
 }
 box.append(detail);return box;
}
const currentVersion=form.elements.version.defaultValue.trim();
const versionFilter=$('deckVersionFilter');
const versionOf=d=>String(d.version||'').trim();
function updateVersions(){
 const counts=new Map([[currentVersion,0]]);
 for(const d of posts){const v=versionOf(d);counts.set(v,(counts.get(v)||0)+1);}
 versionFilter.replaceChildren();
 const add=(value,label)=>{const o=make('option','',label);o.value=value;versionFilter.append(o);};
 add('v:'+currentVersion,'Ver. '+currentVersion+'（現行・'+counts.get(currentVersion)+'件）');
 const older=[...counts.keys()].filter(v=>v&&v!==currentVersion).sort((a,b)=>b.localeCompare(a,'ja',{numeric:true}));
 for(const v of older)add('v:'+v,'Ver. '+v+'（'+counts.get(v)+'件）');
 if(counts.has(''))add('v:','バージョン未記入（'+counts.get('')+'件）');
 add('all','すべてのバージョン（'+posts.length+'件）');
 versionFilter.value='v:'+currentVersion;
}
let expiryTimer;
function scheduleExpiry(){
 clearTimeout(expiryTimer);
 const buttons=[...document.querySelectorAll('[data-edit-until]')];
 const now=Date.now();
 for(const b of buttons)if(Number(b.dataset.editUntil)<=now)b.remove();
 const next=Math.min(...buttons.filter(b=>b.isConnected).map(b=>Number(b.dataset.editUntil)));
 if(Number.isFinite(next))expiryTimer=setTimeout(scheduleExpiry,Math.max(10,next-Date.now()+10));
}
function renderPosts(){
 if(!hasList)return;
 const q=$('deckSearch').value.trim().toLowerCase(),root=$('deckPosts'),v=versionFilter.value||'v:'+currentVersion;
 root.replaceChildren();
 const group=posts.filter(d=>v==='all'||v==='v:'+versionOf(d));
 const found=group.filter(d=>[d.title,d.author,d.concept,...d.cards.map(id=>cards.get(id)?.name)].join(' ').toLowerCase().includes(q));
 const visible=found.slice(0,postLimit);
 $('listStatus').textContent=visible.length+'件表示 / '+found.length+'件（新着順）';
 for(const d of visible)root.append(postView(d));
 if(found.length>visible.length){const more=make('button','','さらに表示（残り'+(found.length-visible.length)+'件）');more.type='button';more.className='deck-more';more.onclick=()=>{postLimit+=10;renderPosts();};root.append(more);}
 scheduleExpiry();
 if(!found.length)root.append(make('p','small','該当する公開デッキはありません。'));
}
versionFilter.onchange=()=>{postLimit=10;renderPosts();};
$('resetDeck').onclick=()=>{slots=initial.slice();roles=Array(6).fill('');active=0;render();};$('clearDeck').onclick=()=>{slots=Array(6).fill(null);roles=Array(6).fill('');active=0;render();};
$('previewDeck').onclick=()=>{const d=read();$('previewContent').replaceChildren(postView(d,true));$('deckPreview').hidden=false;$('deckPreview').scrollIntoView({block:'nearest'});};
$('saveDeck').onclick=()=>{try{localStorage.setItem(key,JSON.stringify(read()));status.textContent='この端末に下書きを保存しました。';}catch{status.textContent='下書きの保存に失敗しました。';}};
$('copyDeck').onclick=async()=>{const d=read();if(!valid(d)){status.textContent='異なるカードを6枚配置してください。';return;}const url=new URL(location.href);url.hash='deck='+encodeURIComponent(JSON.stringify(d));try{await navigator.clipboard.writeText(url.href);status.textContent='共有URLをコピーしました。公開一覧への掲載ではありません。';}catch{window.prompt('共有URLをコピーしてください',url.href);}};
let editing=null;
function sendDeck(d){
 if(!endpoint){status.textContent='投稿受付は準備中です。';return;}
 try{sessionStorage.removeItem('zoo-public-decks-cache-v1');}catch{}
 const f=make('form');f.method='POST';f.action=endpoint;f.target='_blank';const payload=make('input');payload.type='hidden';payload.name='payload';payload.value=JSON.stringify(d);f.append(payload);document.body.append(f);f.submit();f.remove();status.textContent='別タブの処理結果を確認してください。公開一覧は再読み込みすると更新されます。';
}
const cancel=make('button','','編集を終了');cancel.type='button';cancel.id='cancelDeckEdit';cancel.hidden=true;$('submitDeck').after(cancel);
cancel.onclick=()=>{editing=null;$('submitDeck').textContent='投稿する';cancel.hidden=true;status.textContent='編集モードを終了しました。入力内容は残っています。';};
form.onsubmit=e=>{e.preventDefault();const d=read();if(!valid(d)){status.textContent='異なるカードを6枚配置してください。';return;}if(!endpoint){status.textContent='投稿受付は準備中です。';return;}if(editing){if(!canEdit(editing)){status.textContent='編集可能期間（投稿から1時間）が終了しました。編集を終了してください。';return;}sendDeck({...d,action:'edit',id:editing.id});return;}sendDeck({...d,action:'create'});};
$('deckSearch').oninput=()=>{postLimit=10;renderPosts();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleExpiry();});
// Reuse the published deck response and read only public Wiki contributions.
const recentList = $('wiki-recent-list');
const recentClip = recentList?.firstElementChild;
let recentWiki = [];
function renderRecent() {
 if (!recentList) return;
 const decks = posts.slice(0, 3).map(deck => ({
  date: deck.publishedAt || '',
  kind: 'デッキ投稿',
  label: deck.title || '無題',
  author: deck.author || '匿名',
  href: '#community-decks'
 }));
 const entries = [...recentWiki, ...decks].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
 const rows = entries.map(entry => {
  const row = make('li');
  const meta = make('span', 'wiki-recent-meta');
  if (entry.date) {
   const date = make('time', '', entry.date.slice(5,10).replace('-', '/'));
   date.dateTime = entry.date.slice(0,10);
   meta.append(date, ' · ');
  }
  meta.append(entry.kind);
  row.append(meta);
  const link = make('a', '', entry.label);
  link.href = entry.href;
  row.append(link);
  if (entry.author) row.append(make('span', 'wiki-recent-meta', 'by ' + entry.author));
  return row;
 });
 if (recentClip && rows.length < 3) rows.push(recentClip);
 recentList.replaceChildren(...rows);
}
if (recentList && endpoint) {
 const url = new URL(endpoint);
 url.search = new URLSearchParams({action:'wikiRead', page:'trivia.html'});
 fetch(url).then(response => {
  if (!response.ok) throw new Error('公開データを取得できません');
  return response.text();
 }).then(body => {
  const match = body.match(/^window\.zooWikiReceive\(([\s\S]*)\);\s*$/);
  if (!match) return;
  const {articles, edits} = JSON.parse(match[1]);
  recentWiki = [
   ...(Array.isArray(articles) ? articles.filter(article => /^[a-f0-9-]{36}$/.test(article.id)).map(article => ({
    date: article.date || '',
    kind: '豆知識の投稿',
    label: article.title,
    href: 'wiki-page.html?id=' + article.id
   })) : []),
   ...(Array.isArray(edits) ? edits.map(edit => ({
    date: edit.date || '',
    kind: 'Wiki編集',
    label: '豆知識',
    href: 'trivia.html'
   })) : [])
  ];
  renderRecent();
 }).catch(() => {});
}
const cacheKey='zoo-public-decks-cache-v1';
const listStatus=$('listStatus');
const listNotice=make('div','small');
listNotice.setAttribute('role','status');
listStatus.before(listNotice);
let loadingList=false, hasList=false;

function displayDecks(data){
 const previous=versionFilter.value;
 posts=data.filter(valid).sort((a,b)=>String(b.publishedAt||'').localeCompare(String(a.publishedAt||'')));
 updateVersions();
 if(hasList && Array.from(versionFilter.options).some(o=>o.value===previous))versionFilter.value=previous;
 hasList=true;
 versionFilter.disabled=false;
 renderPosts();
 renderRecent();
}

async function fetchDecks(){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(endpoint+'?action=list&ts='+Date.now(),{
   credentials:'omit',cache:'no-store',signal:controller.signal
  });
  if(!response.ok)throw Error('HTTP '+response.status);
  // Read the existing Apps Script wrapper as data, without executing it.
  const match=(await response.text()).trim().match(/^window\.zooDeckReceive\(([\s\S]*)\);$/);
  if(!match)throw Error('Invalid deck response');
  const data=JSON.parse(match[1]);
  if(!Array.isArray(data))throw Error('Invalid deck list');
  return data;
 }finally{clearTimeout(timer);}
}

// Retain the original transport for browsers that cannot read the redirect via fetch.
function scriptDecks(){
 return new Promise((resolve,reject)=>{
  const script=make('script');
  const timer=setTimeout(fail,12000);
  function finish(){
   clearTimeout(timer);
   script.remove();
   delete window.zooDeckReceive;
  }
  function fail(){finish();reject(Error('Deck list unavailable'));}
  window.zooDeckReceive=data=>{
   if(document.currentScript!==script)return;
   if(!Array.isArray(data))return fail();
   finish();
   resolve(data);
  };
  script.onerror=fail;
  script.onload=()=>{if(script.isConnected)fail();};
  script.src=endpoint+'?action=list&ts='+Date.now();
  document.head.append(script);
 });
}

async function refreshDecks(){
 if(loadingList)return;
 loadingList=true;
 listNotice.textContent='公開デッキを読み込み中…';
 if(!hasList){
  versionFilter.disabled=true;
  versionFilter.replaceChildren(make('option','','読み込み中…'));
 }
 try{
  let data;
  try{data=await fetchDecks();}
  catch{
   listNotice.textContent='投稿一覧を再取得しています…';
   await new Promise(resolve=>setTimeout(resolve,800));
   data=await scriptDecks();
  }
  displayDecks(data);
  listNotice.replaceChildren();
  try{sessionStorage.setItem(cacheKey,JSON.stringify({time:Date.now(),data}));}catch{}
 }catch{
  if(!hasList){
   try{
    const saved=JSON.parse(sessionStorage.getItem(cacheKey));
    const age=Date.now()-saved.time;
    if(age>=0 && age<300000 && Array.isArray(saved.data) && saved.data.every(valid))displayDecks(saved.data);
   }catch{}
  }
  if(!hasList)versionFilter.replaceChildren(make('option','','取得できませんでした'));
  const retry=make('button','','一覧を再読み込み');
  retry.type='button';
  retry.onclick=refreshDecks;
  listNotice.replaceChildren(hasList?'更新できないため、前回の一覧を表示しています。 ':'投稿一覧を取得できませんでした。 ',retry);
 }finally{loadingList=false;}
}
if(endpoint)refreshDecks();
else{versionFilter.disabled=true;versionFilter.replaceChildren(make('option','','準備中'));listStatus.textContent='投稿受付・公開一覧は準備中です。';}
try{if(location.hash.startsWith('#deck='))load(JSON.parse(decodeURIComponent(location.hash.slice(6))));else{const d=localStorage.getItem(key);if(d)load(JSON.parse(d));}}catch{}render();
})();