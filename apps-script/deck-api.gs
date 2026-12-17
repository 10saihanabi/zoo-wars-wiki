// Google Apps Script (スプレッドシートに紐づけて使用)
const TAB = 'DeckPosts';
// true に変更して再デプロイすると承認制に戻ります。
const REQUIRE_APPROVAL = false;
const EDIT_WINDOW_MS = 60 * 60 * 1000;
function editDeadline_(value) {
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(t) && t > 0 ? t + EDIT_WINDOW_MS : 0;
}
const IDS = 'nezumi koumori usagi mogura saru shirokuma taka koala niwatori inoshishi panda tora fukurou lion gorilla kirin zou ringo lemon melon pine budou suika'.split(' ');
const FIELDS = ['title','author','version','concept','early','mid','late','combo','counter'];
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートから Apps Script を開いてください');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  const sh=ss.getSheetByName(TAB)||ss.insertSheet(TAB);
  if(!sh.getLastRow()) sh.appendRow(['ID','掲載状態','受付日時','投稿データ（JSON）']);
  sh.setFrozenRows(1);
}
function sheet_() {
  const id=PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if(!id) throw new Error('setup が未実行です');
  return SpreadsheetApp.openById(id).getSheetByName(TAB);
}
function validate_(d) {
  if (!d || !Array.isArray(d.cards) || d.cards.length!==6 || new Set(d.cards).size!==6 || !d.cards.every(x=>IDS.includes(x))) throw new Error('カードは異なる6枚を選んでください。');
  const out={cards:d.cards,roles:Array.from({length:6},(_,i)=>String(Array.isArray(d.roles)?d.roles[i]||'':'').slice(0,80))};
  for(const k of FIELDS) out[k]=String(d[k]||'').trim().slice(0,k==='title'?80:k==='author'?40:k==='version'?20:1200);
  return out;
}
function result_(title,msg){
 const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 return HtmlService.createHtmlOutput('<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:440px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:24px;padding:32px;text-align:center}a{display:block;background:#487b52;color:white;padding:13px;border-radius:12px;text-decoration:none;font-weight:bold}</style></head><body><main class="card"><h1>'+esc(title)+'</h1><p>'+esc(msg)+'</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/#deckPosts">みんなのデッキを見る</a></main></body></html>').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function doPost(e) {
 let lock, wikiPageForError='';
 try {
  const raw=e&&e.parameter&&e.parameter.payload;
  if(!raw||raw.length>16000)throw new Error('投稿データが無効です。');
  const p=JSON.parse(raw),action=p.action||'create';
  if(action==='wikiEdit'||action==='wikiCreate')wikiPageForError=wikiPage_(p.page);
  lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))throw new Error('混雑しています。時間をおいて再試行してください。');
  const sh=sheet_(),now=new Date(),last=sh.getLastRow();
  const cache=CacheService.getScriptCache(),rate='deck_write_'+Math.floor(now.getTime()/60000),n=Number(cache.get(rate)||0);
  if(n>=10)throw new Error('投稿が集中しています。時間をおいて再試行してください。');
  cache.put(rate,String(n+1),120);
  if(action==='wikiEdit')return wikiSubmit_(p,now);
  if(action==='wikiCreate')return wikiCreatePage_(p,now);
  if(action==='deleteRequest'||action==='edit'){
   const id=String(p.id||'');if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error('デッキIDが無効です。');
   const found=last>1?sh.getRange(2,1,last-1,1).createTextFinder(id).matchEntireCell(true).findNext():null;
   if(!found)throw new Error('デッキが見つかりません。');
   const row=found.getRow(),record=sh.getRange(row,1,1,4).getValues()[0];
   if(String(record[1])!=='approved')throw new Error('公開中のデッキではありません。');
   if(action==='deleteRequest'){
    const reason=String(p.reason||'').trim().slice(0,1000);if(!reason)throw new Error('削除理由を入力してください。');
    const ss=sh.getParent(),req=ss.getSheetByName('DeleteRequests')||ss.insertSheet('DeleteRequests');
    if(!req.getLastRow()){req.appendRow(['申請ID','受付日時','デッキID','申請内容（JSON）','対応状況']);req.setFrozenRows(1);}
    req.appendRow([Utilities.getUuid(),now,id,JSON.stringify({reason:reason}),'pending']);
    return result_('削除申請ありがとうございます！','管理人が内容を確認します。');
   }
   const deadline=editDeadline_(record[2]);
   const checkTime=Date.now();
   if(!deadline || checkTime>=deadline || checkTime<deadline-EDIT_WINDOW_MS)throw new Error('編集可能期間（投稿から1時間）が終了しました。');
   const d=validate_(p);
   const ss=sh.getParent(),hist=ss.getSheetByName('EditHistory')||ss.insertSheet('EditHistory');
   if(!hist.getLastRow()){hist.appendRow(['履歴ID','編集日時','デッキID','編集前（JSON）','編集後（JSON）']);hist.setFrozenRows(1);}
   hist.appendRow([Utilities.getUuid(),now,id,String(record[3]),JSON.stringify(d)]);
   sh.getRange(row,4).setValue(JSON.stringify(d));
   if(REQUIRE_APPROVAL)sh.getRange(row,2).setValue('pending');
   return result_('編集ありがとうございます！',REQUIRE_APPROVAL?'編集を受け付けました。承認後に公開されます。':'デッキを更新しました。');
  }
  if(action!=='create')throw new Error('操作が無効です。');
  const d=validate_(p);
  const id=Utilities.getUuid();
  sh.appendRow([id,REQUIRE_APPROVAL?'pending':'approved',now,JSON.stringify(d)]);
  return HtmlService.createHtmlOutput(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>*{box-sizing:border-box}body{margin:0;background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif}.wrap{max-width:480px;margin:8vh auto;padding:20px}.card{background:white;border:2px solid #d5e3bd;border-radius:24px;padding:32px 24px;text-align:center;box-shadow:0 8px 24px #28433312}.mark{display:grid;place-items:center;width:70px;height:70px;margin:0 auto 16px;border-radius:50%;background:#e2f1cc;color:#467b42;font-size:36px;font-weight:bold}h1{font-size:25px;margin:0 0 12px}p{color:#59705c}a{display:block;text-decoration:none;background:#487b52;color:white;padding:13px;border-radius:12px;font-weight:700;margin-top:22px}.brand{font-size:12px;color:#71806b;letter-spacing:.1em;text-align:center;margin-top:18px}</style></head><body><main class="wrap"><section class="card"><div class="mark">✓</div><h1>投稿ありがとうございます！</h1><p>${REQUIRE_APPROVAL?'デッキを受け付けました。承認後に公開されます。':'あなたのデッキが公開されました。みんなのデッキから確認できます。'}</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/#deckPosts">みんなのデッキを見る</a></section><p class="brand">動物園ウォーズ攻略Wiki</p></main></body></html>`).addMetaTag('viewport','width=device-width, initial-scale=1');
 }catch(err){return wikiPageForError?wikiResult_(wikiPageForError,'受付が完了しませんでした',err.message||'受付エラー'):result_('処理できませんでした',err.message||'受付エラー');}
 finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
function doGet(e) {
  if(e&&e.parameter.action==='wikiRead')return wikiRead_(e);
  if(!e||e.parameter.action!=='list') return ContentService.createTextOutput('Zoo Wars Deck API');
  const sh=sheet_(), last=sh.getLastRow(), rows=last>1?sh.getRange(2,1,last-1,4).getValues():[];
  const result=[];
  for(const row of rows.reverse()) {
    if(String(row[1]).trim()!=='approved')continue;
    try {const d=validate_(JSON.parse(row[3]));d.id=String(row[0]);d.publishedAt=Utilities.formatDate(new Date(row[2]),'Asia/Tokyo','yyyy-MM-dd');d.editableUntil=editDeadline_(row[2]);result.push(d);}catch(err){}
    if(result.length>=200)break;
  }
  const json=JSON.stringify(result).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return ContentService.createTextOutput('window.zooDeckReceive('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/* Wiki page edits: pending edits are never served publicly. */
function wikiPage_(value) {
  const page=String(value||'');
  if(!/^[a-z0-9][a-z0-9_-]{0,70}\.html$/.test(page)&&!/^wiki-page\.html\?id=[a-f0-9-]{36}$/.test(page))throw new Error('ページを確認できませんでした。');
  return page;
}
function wikiEditSheet_(create) {
  const ss=sheet_().getParent();
  let sh=ss.getSheetByName('WikiEdits');
  if(!sh&&create) {
    sh=ss.insertSheet('WikiEdits');
    sh.appendRow(['編集ID','掲載状態','受付日時','ページ','編集内容（JSON）']);
    sh.setFrozenRows(1);
  }
  return sh;
}
function wikiEditData_(p) {
  const key=String(p.key||'');
  if(!/^(?:extra|article-title|[a-f0-9]{8}-[0-9]{1,4})$/.test(key))throw new Error('編集箇所を確認できませんでした。');
  const base=String(p.base||''),before=String(p.before||''),after=String(p.after||'').trim(),reason=String(p.reason||'').trim();
  if(base.length>4000||before.length>4000||after.length>4000||reason.length>500||!after||after===before||(key==='article-title'&&after.length>100))throw new Error('変更内容をご確認ください。');
  if(key==='extra'&&base!=='')throw new Error('追加情報の形式をご確認ください。');
  return {key,base,before,after,reason};
}
function wikiSubmit_(p,now) {
  const page=wikiPage_(p.page),d=wikiEditData_(p);
  const sh=wikiEditSheet_(true);
  sh.appendRow([Utilities.getUuid(),'pending',now,page,JSON.stringify(d)]);
  return wikiResult_(page,'編集ありがとうございます！','編集内容を受け付けました。確認後にページへ反映されます。');
}
function wikiResult_(page,title,msg) {
  const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return HtmlService.createHtmlOutput('<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:480px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:24px;padding:28px;text-align:center}a{display:block;background:#487b52;color:white;padding:12px;border-radius:12px;text-decoration:none}</style></head><body><main class="card"><h1>'+esc(title)+'</h1><p>'+esc(msg)+'</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/'+wikiPage_(page)+'">元のページへ戻る</a></main></body></html>').addMetaTag('viewport','width=device-width, initial-scale=1');
}

function wikiArticleData_(p) {
  const title=String(p.title||'').trim(),body=String(p.body||'').trim(),version=String(p.version||'').trim(),source=String(p.source||'').trim(),category=String(p.category||'');
  if(!title||title.length>100||!body||body.length>4000||version.length>30||source.length>500||!['trivia','guide'].includes(category))throw new Error('タイトルと本文をご確認ください。');
  return {kind:'article',title,body,version,source,category};
}
function wikiCreatePage_(p,now) {
  const d=wikiArticleData_(p);
  if(d.category!=='trivia')throw new Error('新規投稿は豆知識から受け付けています。');
  const sh=wikiEditSheet_(true),page='trivia.html';
  sh.appendRow([Utilities.getUuid(),'pending',now,page,JSON.stringify(d)]);
  return wikiResult_(page,'ページの投稿ありがとうございます！','新しいページを受け付けました。確認後に公開されます。');
}

function wikiRead_(e) {
  const page=wikiPage_(e.parameter.page);
  const sh=wikiEditSheet_(false),last=sh?sh.getLastRow():0;
  const rows=last>1?sh.getRange(2,1,last-1,5).getValues():[];
  const edits=[],articles=[];
  let article=null;
  const id=page.startsWith('wiki-page.html?id=')?page.slice('wiki-page.html?id='.length):'';
  for(const row of rows) {
    if(String(row[1]).trim()!=='approved')continue;
    try {
      const parsed=JSON.parse(row[4]),rowId=String(row[0]),date=Utilities.formatDate(new Date(row[2]),'Asia/Tokyo','yyyy-MM-dd HH:mm');
      if(parsed.kind==='article'){
        if(!/^[a-f0-9-]{36}$/.test(rowId))continue;
        const d=wikiArticleData_(parsed);
        if(id===rowId)article={...d,id:rowId,date};
        if(page==='trivia.html'&&d.category==='trivia')articles.push({id:rowId,title:d.title,version:d.version,category:d.category,date});
      }else if(String(row[3])===page){
        const d=wikiEditData_(parsed);
        edits.push({...d,id:rowId,date});
      }
    }catch(err){}
  }
  // Reflect approved title edits in the published article directory.
  if(articles.length){
    const byId=new Map(articles.map(a=>[a.id,a]));
    for(const row of rows){
      if(String(row[1]).trim()!=='approved')continue;
      const target=String(row[3]);if(!target.startsWith('wiki-page.html?id='))continue;
      const a=byId.get(target.slice('wiki-page.html?id='.length));if(!a)continue;
      try{
        const d=wikiEditData_(JSON.parse(row[4]));
        if(d.key==='article-title'&&d.before===a.title)a.title=d.after;
      }catch(err){}
    }
  }
  const json=JSON.stringify({page,edits,articles:articles.reverse(),article,canCreate:true}).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return ContentService.createTextOutput('window.zooWikiReceive('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
