// Google Apps Script (スプレッドシートに紐づけて使用)
const TAB = 'DeckPosts';
// true に変更して再デプロイすると承認制に戻ります。
const REQUIRE_APPROVAL = false;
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
function doPost(e) {
  let lock;
  try {
    const raw=e && e.parameter && e.parameter.payload;
    if(!raw || raw.length>16000) throw new Error('投稿データが無効です。');
    const d=validate_(JSON.parse(raw));
    lock=LockService.getScriptLock();
    if(!lock.tryLock(5000)) throw new Error('混雑しています。時間をおいて再試行してください。');
    const sh=sheet_(), now=new Date(), last=sh.getLastRow();
    const count=Math.min(101,Math.max(0,last-1));
    const dates=count?sh.getRange(last-count+1,3,count,1).getValues().flat():[];
    if(dates.filter(x=>x instanceof Date && now-x<60000).length>=10) throw new Error('投稿が集中しています。時間をおいて再試行してください。');
    sh.appendRow([Utilities.getUuid(),REQUIRE_APPROVAL?'pending':'approved',now,JSON.stringify(d)]);
    return HtmlService.createHtmlOutput(`<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>*{box-sizing:border-box}body{margin:0;background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif}.wrap{max-width:480px;margin:8vh auto;padding:20px}.card{background:white;border:2px solid #d5e3bd;border-radius:24px;padding:32px 24px;text-align:center;box-shadow:0 8px 24px #28433312}.mark{display:grid;place-items:center;width:70px;height:70px;margin:0 auto 16px;border-radius:50%;background:#e2f1cc;color:#467b42;font-size:36px;font-weight:bold}h1{font-size:25px;margin:0 0 12px}p{color:#59705c}a{display:block;text-decoration:none;background:#487b52;color:white;padding:13px;border-radius:12px;font-weight:700;margin-top:22px}.brand{font-size:12px;color:#71806b;letter-spacing:.1em;text-align:center;margin-top:18px}</style></head><body><main class="wrap"><section class="card"><div class="mark">✓</div><h1>投稿ありがとうございます！</h1><p>${REQUIRE_APPROVAL?'デッキを受け付けました。承認後に公開されます。':'あなたのデッキが公開されました。みんなのデッキから確認できます。'}</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/decks.html#deckPosts">みんなのデッキを見る</a></section><p class="brand">動物園ウォーズ攻略Wiki</p></main></body></html>`).addMetaTag('viewport','width=device-width, initial-scale=1');
  } catch(err) {
    const safe=String(err.message||'受付エラー').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return HtmlService.createHtmlOutput('<meta charset="utf-8"><h2>投稿できませんでした</h2><p>'+safe+'</p>');
  } finally {if(lock&&lock.hasLock())lock.releaseLock();}
}
function doGet(e) {
  if(!e||e.parameter.action!=='list') return ContentService.createTextOutput('Zoo Wars Deck API');
  const sh=sheet_(), last=sh.getLastRow(), rows=last>1?sh.getRange(2,1,last-1,4).getValues():[];
  const result=[];
  for(const row of rows.reverse()) {
    if(String(row[1]).trim()!=='approved')continue;
    try {const d=validate_(JSON.parse(row[3]));d.id=String(row[0]);d.publishedAt=Utilities.formatDate(new Date(row[2]),'Asia/Tokyo','yyyy-MM-dd');result.push(d);}catch(err){}
    if(result.length>=200)break;
  }
  const json=JSON.stringify(result).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return ContentService.createTextOutput('window.zooDeckReceive('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
