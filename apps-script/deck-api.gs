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
 let lock, wikiPageForError='', tourAction=false;
 try {
  const raw=e&&e.parameter&&e.parameter.payload;
  if(!raw||raw.length>16000)throw new Error('投稿データが無効です。');
  const p=JSON.parse(raw),action=p.action||'create';
  tourAction=typeof action==='string'&&action.startsWith('tour');
  if(action==='wikiEdit'||action==='wikiCreate')wikiPageForError=wikiPage_(p.page);
  lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))throw new Error('混雑しています。時間をおいて再試行してください。');
  if(tourAction)return tourPost_(p);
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
 }catch(err){if(tourAction)return tourResult_('処理できませんでした',err.message||'受付エラー');return wikiPageForError?wikiResult_(wikiPageForError,'受付が完了しませんでした',err.message||'受付エラー'):result_('処理できませんでした',err.message||'受付エラー');}
 finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
function doGet(e) {
  if(e&&e.parameter.action==='tourRead')return tourRead_(e);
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


/* Tournament API. TournamentEvents is private. All public output is explicitly projected. */
const TOUR_MAX=32;
const TOUR_TAB='TournamentEvents';
const TOUR_ORIGIN='https://10saihanabi.github.io/zoo-wars-wiki/tournament.html';

function setupTournamentAdmin_() {
  const props=PropertiesService.getScriptProperties();
  tourSheet_(true);
  let adminId=props.getProperty('TOURNAMENT_ADMIN_SHEET_ID'),admin;
  if(adminId){
    admin=SpreadsheetApp.openById(adminId);
  }else{
    admin=SpreadsheetApp.create('動物園ウォーズ 大会管理');
    admin.getSheets()[0].setName('大会管理');
    props.setProperty('TOURNAMENT_ADMIN_SHEET_ID',admin.getId());
  }
  // A separate workbook is shared only with trusted tournament organizers.
  // No credentials or edit links are exposed by the public API.
  props.deleteProperty('TOURNAMENT_ADMIN_PASSWORD');
  const handlers=ScriptApp.getProjectTriggers();
  if(!handlers.some(t=>t.getHandlerFunction()==='tourAdminOnEdit_'&&t.getTriggerSourceId()===admin.getId())){
    ScriptApp.newTrigger('tourAdminOnEdit_').forSpreadsheet(admin).onEdit().create();
  }
  if(!handlers.some(t=>t.getHandlerFunction()==='tourAdminPoll_')){
    ScriptApp.newTrigger('tourAdminPoll_').timeBased().everyMinutes(1).create();
  }
  tourSyncAdmin_(true);
  console.log('大会管理スプレッドシート：'+admin.getUrl());
  return admin.getUrl();
}
function tourSheet_(create) {
  const ss=sheet_().getParent();
  let sh=ss.getSheetByName(TOUR_TAB);
  if(!sh&&create){sh=ss.insertSheet(TOUR_TAB);sh.appendRow(['大会ID','大会データ（JSON）']);sh.setFrozenRows(1);}
  return sh;
}
function tourNew_(number,id){
  return {id:id||Utilities.getUuid(),number:number,title:'第'+number+'回 ランダムデッキ杯（仮）',date:'調整中',prize:'検討中',rules:'対戦本数・ランダム編成のタイミングなどはDiscordでご案内します。',phase:'preparing',players:[],slots:[],results:{},pending:{},decks:{},finishedAt:'',rev:0};
}
function tourEvents_(){
  const sh=tourSheet_(false),last=sh?sh.getLastRow():0;
  return (last>1?sh.getRange(2,1,last-1,2).getValues():[]).map((r,i)=>({row:i+2,event:JSON.parse(r[1])}));
}
function tourCurrent_(rows){return rows.filter(x=>x.event.phase!=='finished').pop()||null;}
function tourSave_(row,event){
  event.rev=(event.rev||0)+1;
  const sh=tourSheet_(true),raw=JSON.stringify(event);
  if(raw.length>48000)throw new Error('大会データが大きくなりすぎました。管理者へご連絡ください。');
  if(row)sh.getRange(row,2).setValue(raw);else sh.appendRow([event.id,raw]);
}
function tourNormalize_(s){return String(s).normalize('NFKC').trim().toLocaleLowerCase();}
function tourName_(value){
  const s=String(value||'').trim();
  if(!s||Array.from(s).length>40||/[\u0000-\u001f\u007f]/.test(s))throw new Error('園長名は1〜40文字で入力してください。');
  return s;
}
function tourUuid_(value){const s=String(value||'');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s))throw new Error('登録情報をご確認ください。');return s;}
function tourToken_(t){const s=String(t||'');if(!/^[a-f0-9]{64}$/.test(s))throw new Error('この端末で登録した参加情報が必要です。');return s;}
function tourHash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s),Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
function tourEqual_(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function tourPlayer_(event,p){
  const id=tourUuid_(p.playerId),token=tourToken_(p.token),player=event.players.find(x=>x.id===id);
  if(!player||!player.tokenHash||!tourEqual_(player.tokenHash,tourHash_(token)))throw new Error('この端末の参加登録を確認できませんでした。運営者へご相談ください。');
  return player;
}
function tourField_(value,max){const s=String(value||'').trim();if(!s||Array.from(s).length>max||/[\u0000-\u001f\u007f]/.test(s))throw new Error('大会情報の入力内容をご確認ください。');return s;}
function tourDeck_(value){if(!Array.isArray(value)||value.length!==6||new Set(value).size!==6||!value.every(x=>IDS.includes(x)))throw new Error('異なるカードを6枚選んでください。');return value;}
function tourShuffle_(items){const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function tourDraw_(players){
  if(players.length<2||players.length>TOUR_MAX)throw new Error('参加人数は2〜32人です。');
  const ids=tourShuffle_(players.map(p=>p.id)),size=2**Math.ceil(Math.log2(ids.length)),matches=size/2;
  const byeMatches=new Set(tourShuffle_(Array.from({length:matches},(_,i)=>i)).slice(0,size-ids.length));
  const slots=[];for(let i=0;i<matches;i++){if(byeMatches.has(i)){const id=ids.shift();slots.push(...(Math.random()<.5?[id,null]:[null,id]));}else slots.push(ids.shift(),ids.shift());}
  return slots;
}
function tourRounds_(event){
  if(!event.slots.length)return [];
  const ids=new Set(event.players.map(p=>p.id)),out=[];
  let next=event.slots.map(id=>({known:true,id:ids.has(id)?id:null}));
  for(let r=0;next.length>1;r++){
    const list=[],advance=[];
    for(let i=0;i<next.length;i+=2){
      const a=next[i],b=next[i+1],id=r+'-'+i/2,playable=a.known&&b.known&&a.id!==null&&b.id!==null;
      const bye=a.known&&b.known&&((a.id===null)!==(b.id===null)),candidate=event.results[id],pending=event.pending[id];
      const approved=playable&&(candidate===a.id||candidate===b.id)?candidate:null;
      const reported=playable&&!approved&&(pending===a.id||pending===b.id)?pending:null;
      const winner=bye?(a.id||b.id):approved,settled=Boolean(winner)||(a.known&&b.known&&!a.id&&!b.id);
      list.push({id,r,n:i/2,a,b,playable,bye,winner,reported,approved,settled});advance.push({known:settled,id:settled?winner:null});
    }
    out.push(list);next=advance;
  }
  return out;
}
function tourMatch_(event,id){const m=tourRounds_(event).flat().find(x=>x.id===id);if(!m||!m.playable)throw new Error('対戦情報を確認できませんでした。');return m;}
function tourInvalidate_(event,id){
  let [r,n]=id.split('-').map(Number);
  while(r<Math.log2(event.slots.length)){const key=r+'-'+n;delete event.results[key];delete event.pending[key];delete event.decks[key];r++;n=Math.floor(n/2);}
}
// Archive removes the private player name and hidden deck data before the public archive exists.
// An opted-out deck is not present in the returned API response or the archived row.
function tourArchive_(event){
  const hidden=new Set(event.players.filter(x=>x.hideDeck).map(x=>x.id));
  for(const match of Object.values(event.decks))for(const id of Object.keys(match))if(hidden.has(id))delete match[id];
  event.players=event.players.map(p=>({id:p.id,name:p.anonymous?'新米園長':p.name}));
  event.pending={};
  event.phase='finished';
  event.finishedAt=Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy-MM-dd');
}
function tourPublic_(event){
  if(!event)return null;
  return {id:event.id,number:event.number,title:event.title,date:event.date,prize:event.prize,rules:event.rules,phase:event.phase,players:event.players.map(p=>({id:p.id,name:p.name})),slots:event.slots,results:event.results,pending:event.pending,decks:event.decks,finishedAt:event.finishedAt,rev:event.rev};
}
function tourRead_(e){
  const rows=tourEvents_(),current=tourCurrent_(rows),archiveId=String(e.parameter.archive||'');
  const archive=archiveId?rows.find(x=>x.event.id===archiveId&&x.event.phase==='finished'):null;
  const data={api:1,current:current?tourPublic_(current.event):rows.length?null:tourPublic_(tourNew_(1,'first-tournament')),past:rows.filter(x=>x.event.phase==='finished').reverse().map(x=>({id:x.event.id,title:x.event.title,date:x.event.date,finishedAt:x.event.finishedAt,count:x.event.players.length})),archive:archive?tourPublic_(archive.event):null};
  const callback=String(e.parameter.callback||'');
  if(!/^zooTourReceive_[a-f0-9]{24}$/.test(callback))return ContentService.createTextOutput('Invalid callback');
  const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return ContentService.createTextOutput('window.'+callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
function tourResult_(title,msg){
  const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  return HtmlService.createHtmlOutput('<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:440px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:18px;padding:28px;text-align:center}a{display:block;background:#487b52;color:white;padding:12px;border-radius:10px;text-decoration:none}</style></head><body><main class="card"><h1>'+esc(title)+'</h1><p>'+esc(msg)+'</p><p>元の大会ページに戻ると表示が更新されます。</p><a href="'+TOUR_ORIGIN+'">大会ページへ</a></main></body></html>').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function tourPost_(p){
  return tourResult_('処理が完了しました',tourMutate_(p,false));
}
// The trusted flag is supplied only by a private server-side trigger; it is never read from payload.
function tourMutate_(p,trusted){
  const action=String(p.action),admin=action.startsWith('tourAdmin');
  if(admin&&!trusted)throw new Error('運営者の操作は大会管理スプレッドシートから行ってください。');
  // A separate low-volume public write limit protects the existing deck endpoint from tournament spam.
  const cache=CacheService.getScriptCache(),rate='tour_write_'+Math.floor(Date.now()/60000),n=Number(cache.get(rate)||0);
  if(!admin){if(n>=40)throw new Error('受付が集中しています。少し時間をおいてお試しください。');cache.put(rate,String(n+1),120);}
  const rows=tourEvents_(),current=tourCurrent_(rows);
  if(action==='tourAdminCreate'){
    if(current||!rows.length)throw new Error('開催中・準備中の大会があります。');
    const event=tourNew_(Math.max(...rows.map(x=>x.event.number))+1);
    tourSave_(null,event);tourTrySyncAdmin_(true,true);return '大会を作成しました。大会情報を編集してから参加受付を開始できます。';
  }
  const event=current?current.event:!rows.length?tourNew_(1,'first-tournament'):null;
  if(!event||p.eventId!==event.id)throw new Error('対象の大会が変わりました。ページを更新してください。');
  const row=current?current.row:null;
  if(admin&&p.rev!==event.rev)throw new Error('大会情報が更新されました。ページを更新して、もう一度操作してください。');
  let msg='';
  const matchId=String(p.match||''),winner=String(p.winner||'');
  switch(action){
   case 'tourEntry':{
    if(event.phase!=='open')throw new Error('現在は参加受付期間外です。');
    const id=tourUuid_(p.playerId),token=tourToken_(p.token),name=tourName_(p.name);
    const existing=event.players.find(x=>x.id===id);
    if(existing&&tourEqual_(existing.tokenHash,tourHash_(token)))return 'すでに参加登録が完了しています。';
    if(existing||event.players.some(x=>tourNormalize_(x.name)===tourNormalize_(name)))throw new Error('同じ園長名の登録があります。運営者へご相談ください。');
    if(event.players.length>=TOUR_MAX)throw new Error('参加人数の上限に達しました。');
    event.players.push({id,name,hideDeck:p.hideDeck===true,anonymous:p.anonymous===true,tokenHash:tourHash_(token)});
    msg='参加登録が完了しました。';break;
   }
   case 'tourPreferences':{
    if(event.phase==='finished')throw new Error('大会は終了しています。');
    const player=tourPlayer_(event,p);
    player.hideDeck=p.hideDeck===true;player.anonymous=p.anonymous===true;msg='終了後の表示設定を保存しました。';break;
   }
   case 'tourWithdraw':{
    if(!['open','closed','preparing'].includes(event.phase))throw new Error('組み合わせ確定後の取り消しは運営者へご相談ください。');
    const player=tourPlayer_(event,p);event.players=event.players.filter(x=>x.id!==player.id);msg='参加登録を取り消しました。';break;
   }
   case 'tourReport':case 'tourAdminReport':{
    if(event.phase!=='running')throw new Error('現在は対戦結果の受付期間外です。');
    const m=tourMatch_(event,matchId);
    if(!admin){const player=tourPlayer_(event,p);if(![m.a.id,m.b.id].includes(player.id))throw new Error('参加している対戦を選んでください。');}
    if(m.approved||m.reported||![m.a.id,m.b.id].includes(winner))throw new Error('報告済み、または勝者を確認できない対戦です。');
    event.pending[matchId]=winner;msg='対戦結果を受け付けました。運営者が確認します。';break;
   }
   case 'tourDeck':{
    if(event.phase!=='running')throw new Error('現在はデッキの登録期間外です。');
    const player=tourPlayer_(event,p),m=tourMatch_(event,matchId);
    if(![m.a.id,m.b.id].includes(player.id))throw new Error('参加している対戦を選んでください。');
    if(!event.decks[matchId])event.decks[matchId]={};
    event.decks[matchId][player.id]=tourDeck_(p.cards);msg='使用デッキを保存しました。';break;
   }
   case 'tourAdminMeta':{
    if(event.phase==='running')throw new Error('対戦開始前に大会情報を設定してください。');
    event.title=tourField_(p.title,80);event.date=tourField_(p.date,80);event.prize=tourField_(p.prize,80);event.rules=tourField_(p.rules,500);msg='大会情報を更新しました。';break;
   }
   case 'tourAdminOpen':{
    if(!['preparing','closed'].includes(event.phase))throw new Error('受付を開始できる状態ではありません。');
    event.phase='open';msg='参加受付を開始しました。';break;
   }
   case 'tourAdminClose':{
    if(event.phase!=='open')throw new Error('参加受付中ではありません。');
    event.phase='closed';msg='参加受付を終了しました。';break;
   }
   case 'tourAdminRemove':{
    if(event.phase==='running')throw new Error('組み合わせ確定後は参加者を削除できません。');
    const id=tourUuid_(p.playerId);
    if(!event.players.some(x=>x.id===id))throw new Error('参加者を確認できませんでした。');
    event.players=event.players.filter(x=>x.id!==id);msg='参加登録を取り消しました。';break;
   }
   case 'tourAdminDraw':{
    if(event.phase!=='closed')throw new Error('参加受付を終了してから組み合わせを決めてください。');
    event.slots=tourDraw_(event.players);event.phase='running';event.results={};event.pending={};event.decks={};msg='トーナメントの組み合わせを確定しました。';break;
   }
   case 'tourAdminApprove':case 'tourAdminReject':case 'tourAdminCorrect':{
    if(event.phase!=='running')throw new Error('大会進行中ではありません。');
    const m=tourMatch_(event,matchId);
    if(action==='tourAdminApprove'){if(!m.reported)throw new Error('未確認の結果がありません。');event.results[matchId]=m.reported;delete event.pending[matchId];msg='結果を承認しました。';}
    if(action==='tourAdminReject'){if(!m.reported)throw new Error('未確認の結果がありません。');delete event.pending[matchId];msg='報告を差し戻しました。';}
    if(action==='tourAdminCorrect'){if(!m.approved)throw new Error('確定した結果がありません。');tourInvalidate_(event,matchId);msg='対戦結果と影響を受ける後続の結果を取り消しました。';}
    break;
   }
   case 'tourAdminFinish':{
    const rr=tourRounds_(event),final=rr.length?rr[rr.length-1][0]:null;
    if(event.phase!=='running'||!final||!final.approved)throw new Error('決勝の結果を確定してから大会を終了してください。');
    tourArchive_(event);msg='大会を終了し、表示設定を反映して過去大会へ移動しました。';break;
   }
   default:throw new Error('操作を確認できませんでした。');
  }
  tourSave_(row,event);tourTrySyncAdmin_(action==='tourAdminMeta'||action==='tourAdminFinish',admin);return msg;
}



/* Admin dashboard — private independent spreadsheet; no credential in public HTML/API. */
const TOUR_ADMIN_TABS={overview:'大会管理',players:'参加者',matches:'対戦',history:'操作履歴'};
const TOUR_ADMIN_ACTIONS={12:['tourAdminMeta','大会情報を保存'],14:['tourAdminOpen','参加受付を開始'],15:['tourAdminClose','参加受付を終了'],16:['tourAdminDraw','組み合わせを確定'],17:['tourAdminFinish','大会を終了して過去大会へ移動'],18:['tourAdminCreate','次の大会を作成'],21:['refresh','表示を更新']};
const TOUR_MATCH_ACTIONS={'結果を承認':'tourAdminApprove','差し戻す':'tourAdminReject','結果を訂正':'tourAdminCorrect','代理報告':'tourAdminReport'};
function tourAdminBook_(){
  const id=PropertiesService.getScriptProperties().getProperty('TOURNAMENT_ADMIN_SHEET_ID');
  return id?SpreadsheetApp.openById(id):null;
}
function tourAdminTab_(ss,name){return ss.getSheetByName(name)||ss.insertSheet(name);}
function tourSheetText_(v){
  // A malicious player name must remain literal, never become a spreadsheet formula.
  const s=String(v??'');return /^[\s]*[=+\-@]/.test(s)?"'"+s:s;
}
function tourAdminHead_(sh,count){
  sh.getRange(1,1,1,count).setBackground('#385e44').setFontColor('#ffffff').setFontWeight('bold');
  sh.setFrozenRows(1);
}
function tourAdminResetTable_(sh,count){
  const rows=sh.getMaxRows();
  if(rows>1)sh.getRange(2,1,rows-1,count).clearContent().clearDataValidations();
}
function tourAdminStatus_(ss,msg,action,ok){
  const overview=tourAdminTab_(ss,TOUR_ADMIN_TABS.overview),hist=tourAdminTab_(ss,TOUR_ADMIN_TABS.history);
  if(!hist.getLastRow()){hist.appendRow(['日時','操作','結果']);tourAdminHead_(hist,3);hist.setColumnWidth(1,160);hist.setColumnWidth(2,190);hist.setColumnWidth(3,440);}
  const when=Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy-MM-dd HH:mm:ss');
  overview.getRange('B20').setValue(tourSheetText_(msg)).setFontColor(ok?'#385e44':'#a23f34');
  hist.appendRow([when,tourSheetText_(action),tourSheetText_((ok?'完了：':'確認：')+msg)]);
}
function tourAdminHasPending_(ss){
  const overview=ss.getSheetByName(TOUR_ADMIN_TABS.overview);
  if(overview&&Object.keys(TOUR_ADMIN_ACTIONS).some(r=>overview.getRange(Number(r),2).getValue()===true))return true;
  for(const [tab,col,max] of [[TOUR_ADMIN_TABS.players,4,TOUR_MAX],[TOUR_ADMIN_TABS.matches,9,TOUR_MAX-1]]){
    const s=ss.getSheetByName(tab);
    if(s&&s.getLastRow()>1&&s.getRange(2,col,Math.min(max,s.getLastRow()-1),1).getValues().some(v=>v[0]===true))return true;
  }
  return false;
}
function tourTrySyncAdmin_(reset,admin){
  try{
    const ss=tourAdminBook_();
    if(!ss||!admin&&tourAdminHasPending_(ss))return;
    tourSyncAdmin_(reset);
  }catch(e){console.warn('大会管理表の更新ができませんでした。'+e.message);}
}
function tourSyncAdmin_(reset){
  const ss=tourAdminBook_();if(!ss)return;
  const rows=tourEvents_(),current=tourCurrent_(rows),event=current?current.event:rows.length?null:tourNew_(1,'first-tournament');
  const sh=tourAdminTab_(ss,TOUR_ADMIN_TABS.overview),p=tourAdminTab_(ss,TOUR_ADMIN_TABS.players),m=tourAdminTab_(ss,TOUR_ADMIN_TABS.matches),hist=tourAdminTab_(ss,TOUR_ADMIN_TABS.history);
  const oldId=String(sh.getRange('B4').getValue()||'');
  const first=!sh.getLastRow();
  if(first){
    sh.getRange('A1:D1').setValues([['動物園ウォーズ　大会管理','設定・操作','説明','確認']]);tourAdminHead_(sh,4);
    sh.setColumnWidth(1,215);sh.setColumnWidth(2,410);sh.setColumnWidth(3,410);sh.setColumnWidth(4,110);
    sh.getRange('A3:A21').setValues([['開催状態'],['大会ID'],['共有データの版'],[''],['大会名'],['開催日時'],['優勝特典'],['追加ルール'],[''],['大会情報を保存'],[''],['参加受付を開始'],['参加受付を終了'],['組み合わせを確定'],['大会を終了して過去大会へ移動'],['次の大会を作成'],[''],['直近の処理結果'],['表示を更新']]);
    sh.getRange('C7:C10').setValues([['大会名（80文字まで）'],['日時は文字列で入力（例：2026/12/25 20:00）'],['検討中でも可'],['対戦本数・ランダム編成のタイミングなど']]);
    sh.getRange('C12').setValue('上の大会情報を保存します。');
    sh.getRange('C14:C18').setValues([['チェックするとWikiの参加受付が開始されます。'],['受付を終了します。'],['受付終了・2名以上で実行できます。'],['決勝確定後、D17に「終了」と入力してチェックすると過去大会へ移動。'],['前の大会終了後に次の大会を作成します。']]);
    sh.getRange('C20').setValue('操作は1件ずつ、処理結果を確認してから次へ進んでください。');
    sh.getRange('C21').setValue('大会情報が古い場合にチェックしてください。');
    sh.getRange('B7:B10').setBackground('#fff4d9').setWrap(true).setNumberFormat('@');
    sh.getRange('D17').setBackground('#fff4d9').setNumberFormat('@');sh.getRange('B20').setWrap(true);sh.hideRows(4,2);
  }
  const phaseNames={preparing:'開催準備中',open:'参加受付中',closed:'受付終了',running:'対戦進行中',finished:'大会終了'};
  sh.getRange('B3').setValue(event?phaseNames[event.phase]:'次回大会の準備待ち');
  sh.getRange('B4').setValue(event?event.id:'');sh.getRange('B5').setValue(event?event.rev:0);
  if(reset||first||oldId!==(event?event.id:'')){
    sh.getRange('D17').clearContent();
    sh.getRange('B7:B10').setValues(event?[['title'],['date'],['prize'],['rules']].map(([k])=>[tourSheetText_(event[k])]):[[''],[''],[''],['']]);
  }
  for(const key of Object.keys(TOUR_ADMIN_ACTIONS)){
    const cell=sh.getRange(Number(key),2);
    cell.insertCheckboxes().setValue(false);
  }
  p.getRange('A1:E1').setValues([['園長名','終了後の名前','終了後のデッキ','参加取消（組合せ確定前）','登録ID']]);tourAdminHead_(p,5);
  p.setColumnWidth(1,210);p.setColumnWidth(2,145);p.setColumnWidth(3,145);p.setColumnWidth(4,240);p.hideColumns(5);
  tourAdminResetTable_(p,5);
  if(event?.players.length){
    const data=event.players.map(x=>[tourSheetText_(x.name),x.anonymous?'新米園長':'そのまま',x.hideDeck?'非表示':'表示',false,x.id]);
    p.getRange(2,5,data.length,1).setNumberFormat('@');
    p.getRange(2,1,data.length,5).setValues(data);
    if(!event.slots.length)p.getRange(2,4,data.length,1).insertCheckboxes().setValues(data.map(()=>[false]));
  }
  m.getRange('A1:K1').setValues([['ラウンド','試合','園長A','園長B','報告／確定勝者','状態','代理報告する勝者','操作','実行','対戦ID','参加者ID']]);tourAdminHead_(m,11);
  [105,70,155,155,175,115,160,150,75].forEach((w,i)=>m.setColumnWidth(i+1,w));m.hideColumns(10,2);
  tourAdminResetTable_(m,11);
  if(event?.slots.length){
    const rr=tourRounds_(event),matches=rr.flat().filter(x=>x.playable),name=id=>event.players.find(x=>x.id===id)?.name||'未定';
    const playerLabel=s=>tourSheetText_(s);
    const data=matches.map(x=>[x.r===rr.length-1?'決勝':x.r===rr.length-2?'準決勝':(x.r+1)+'回戦',x.n+1,playerLabel(name(x.a.id)),playerLabel(name(x.b.id)),x.approved||x.reported?playerLabel(name(x.approved||x.reported)):'',x.approved?'確定':x.reported?'確認待ち':'報告待ち','','',false,x.id,JSON.stringify([x.a.id,x.b.id])]);
    if(data.length){
      m.getRange(2,10,data.length,2).setNumberFormat('@');
      m.getRange(2,1,data.length,11).setValues(data);
      m.getRange(2,9,data.length,1).insertCheckboxes().setValues(data.map(()=>[false]));
      matches.forEach((x,i)=>{
        const r=i+2,options=x.approved?['結果を訂正']:x.reported?['結果を承認','差し戻す']:['代理報告'];
        const rule=SpreadsheetApp.newDataValidation().requireValueInList(options,true).setAllowInvalid(false).build();
        m.getRange(r,8).setDataValidation(rule);
        if(!x.approved&&!x.reported)m.getRange(r,7).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['A','B'],true).setAllowInvalid(false).build()).setNote('AまたはBを選択してください。園長名はC・D列をご確認ください。');
      });
    }
  }
  if(!hist.getLastRow()){hist.appendRow(['日時','操作','結果']);tourAdminHead_(hist,3);hist.setColumnWidth(1,160);hist.setColumnWidth(2,190);hist.setColumnWidth(3,440);}
}
function tourAdminCommand_(ss,range){
  // The only accepted commands originate from actual checkboxes in the designated admin workbook.
  const name=range.getSheet().getName(),r=range.getRow(),c=range.getColumn(),sh=range.getSheet();
  if(range.getNumRows()!==1||range.getNumColumns()!==1||range.getValue()!==true)return null;
  const control=ss.getSheetByName(TOUR_ADMIN_TABS.overview);
  const base={eventId:String(control.getRange('B4').getValue()||''),rev:Number(control.getRange('B5').getValue()||0)};
  if(name===TOUR_ADMIN_TABS.overview&&c===2&&TOUR_ADMIN_ACTIONS[r]){
    const [action,label]=TOUR_ADMIN_ACTIONS[r],p={...base,action};
    if(action==='tourAdminFinish'&&control.getRange('D17').getDisplayValue().trim()!=='終了')throw new Error('大会を終了する場合はD17に「終了」と入力してください。');
    if(action==='tourAdminMeta'){
      const values=control.getRange('B7:B10').getDisplayValues().map(x=>x[0]);
      [p.title,p.date,p.prize,p.rules]=values;
    }
    return {p,label};
  }
  if(name===TOUR_ADMIN_TABS.players&&c===4&&r>=2&&r<=TOUR_MAX+1){
    return {p:{...base,action:'tourAdminRemove',playerId:String(sh.getRange(r,5).getValue())},label:'参加登録を取り消す'};
  }
  if(name===TOUR_ADMIN_TABS.matches&&c===9&&r>=2&&r<=TOUR_MAX){
    const data=sh.getRange(r,1,1,11).getValues()[0],label=String(data[7]||''),action=TOUR_MATCH_ACTIONS[label];
    if(!action)throw new Error('H列で操作を選択してください。');
    const p={...base,action,match:String(data[9]||'')};
    if(action==='tourAdminReport'){
      const ids=JSON.parse(data[10]||'[]'),which=String(data[6]||'');
      if(!['A','B'].includes(which)||ids.length!==2)throw new Error('G列で代理報告する勝者（AまたはB）を選んでください。');
      p.winner=ids[which==='A'?0:1];
    }
    return {p,label};
  }
  return null;
}
function tourRunAdminCell_(ss,range){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))return; // the periodic fallback will process a still-checked control
  try{
    let command;
    try{
      command=tourAdminCommand_(ss,range);
      if(!command)return;
      range.setValue(false);
      if(command.p.action==='refresh'){tourSyncAdmin_(false);tourAdminStatus_(ss,'表示を更新しました。',command.label,true);return;}
      const msg=tourMutate_(command.p,true);
      tourAdminStatus_(ss,msg,command.label,true);
    }catch(err){
      // Do not destroy unsaved settings when an operation is refused.
      range.setValue(false);
      tourAdminStatus_(ss,err.message||'操作を確認してください。',command?.label||'操作の確認',false);
    }
  }finally{lock.releaseLock();}
}
function tourAdminOnEdit_(e){
  const ss=tourAdminBook_();
  if(!ss||!e?.source||e.source.getId()!==ss.getId()||!e.range)return;
  if(e.range.getNumRows()!==1||e.range.getNumColumns()!==1||e.value!=='TRUE')return;
  tourRunAdminCell_(ss,e.range);
}
function tourAdminPoll_(){
  // An independent owner-authorized fallback also works while the owner is offline.
  const ss=tourAdminBook_();if(!ss)return;
  const sh=ss.getSheetByName(TOUR_ADMIN_TABS.overview);
  if(sh)for(const r of Object.keys(TOUR_ADMIN_ACTIONS)){const cell=sh.getRange(Number(r),2);if(cell.getValue()===true){tourRunAdminCell_(ss,cell);return;}}
  for(const [tab,col,max] of [[TOUR_ADMIN_TABS.players,4,TOUR_MAX],[TOUR_ADMIN_TABS.matches,9,TOUR_MAX-1]]){
    const t=ss.getSheetByName(tab);if(!t||t.getLastRow()<2)continue;
    const vals=t.getRange(2,col,Math.min(max,t.getLastRow()-1),1).getValues();
    const i=vals.findIndex(v=>v[0]===true);if(i>=0){tourRunAdminCell_(ss,t.getRange(i+2,col));return;}
  }
}
