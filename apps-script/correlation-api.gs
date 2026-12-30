// Dedicated Apps Script web application for the wiki's shared diagram.
// No access to any pre-existing deck/tournament data; the setup creates a private sheet.
const IDS='nezumi koumori usagi mogura saru shirokuma taka koala niwatori inoshishi panda tora fukurou lion gorilla kirin zou ringo lemon melon pine budou suika'.split(' ');
function setup() {
  const properties=PropertiesService.getScriptProperties();
  if(properties.getProperty('CORRELATION_SHEET_ID')) return;
  const ss=SpreadsheetApp.create('動物園ウォーズ攻略Wiki 共有相関図・編集履歴');
  const sh=ss.getSheets()[0];
  sh.setName(CORRELATION_TAB);
  sh.appendRow(['ID','Revision','UpdatedAt','Status','Data(JSON)']);
  sh.setFrozenRows(1);
  properties.setProperty('CORRELATION_SHEET_ID',ss.getId());
}
function doGet(e) {
  try {
    if(e && e.parameter && e.parameter.action==='correlationRead')return correlationRead_();
    return correlationJson_({error:'対応していない操作です。'});
  }catch(err){return correlationJson_({error:err.message||'読み込みに失敗しました。'});}
}
function doPost(e) {
  let lock;
  try {
    const raw=e&&e.parameter&&e.parameter.payload;
    if(!raw||raw.length>16000)throw Error('投稿データが無効です。');
    const p=JSON.parse(raw);
    if(p.action!=='correlationSave')throw Error('対応していない操作です。');
    lock=LockService.getScriptLock();
    if(!lock.tryLock(5000))throw Error('混雑しています。時間をおいて再試行してください。');
    return correlationSave_(p);
  }catch(err){return correlationJson_({error:err.message||'保存に失敗しました。'});}
  finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
// Single shared correlation diagram. Saves append immutable revisions and reject stale saves.
// Administrators may set a revision to hidden to roll back to the previous published version.
const CORRELATION_TAB = 'CorrelationDiagrams';
const CORRELATION_ID = '00000000-0000-0000-0000-000000000001';
const CORRELATION_COLORS = ['#334155','#dc2626','#2563eb','#16803d','#ca8a04','#9333ea','#64748b'];
function correlationJson_(p) { return ContentService.createTextOutput(JSON.stringify({feature:'correlation-v1',...p})).setMimeType(ContentService.MimeType.JSON); }
function correlationSheet_(create) {
  const id=PropertiesService.getScriptProperties().getProperty('CORRELATION_SHEET_ID');
  if(!id)throw Error('共有図の保存先が未設定です。');
  const book=SpreadsheetApp.openById(id);
  let sh=book.getSheetByName(CORRELATION_TAB);
  if (!sh && create) {
    sh=book.insertSheet(CORRELATION_TAB);
    sh.appendRow(['ID','Revision','UpdatedAt','Status','Data(JSON)']);
    sh.setFrozenRows(1);
  }
  return sh;
}
function correlationValidate_(raw) {
  const txt=(v,len)=>typeof v==='string'?v.slice(0,len):'';
  const sizes=[.75,1,1.3,1.7,2.2];
  const okId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
  const col=c=>CORRELATION_COLORS.includes(c)?c:CORRELATION_COLORS[0];
  if(!raw||!Array.isArray(raw.nodes)||!Array.isArray(raw.edges)||raw.nodes.length<1||raw.nodes.length>65||raw.edges.length>100) throw Error('素材の個数が無効です。');
  const data={title:txt(raw.title,80).trim(),version:txt(raw.version,20),nodes:[],edges:[]};
  if(!data.title)throw Error('タイトルを入力してください。');
  const ids=new Set(), edgeIds=new Set();
  for(const n of raw.nodes) {
    if(!n||!okId(n.id)||ids.has(n.id)||!['card','text','group'].includes(n.type)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||(n.type==='card'&&!IDS.includes(n.slug)))throw Error('素材のデータが無効です。');
    ids.add(n.id);
    data.nodes.push({id:n.id,type:n.type,slug:n.type==='card'?n.slug:'',x:Math.max(25,Math.min(975,n.x)),y:Math.max(25,Math.min(705,n.y)),label:txt(n.label,100),color:col(n.color),size:sizes.includes(n.size)?n.size:1});
  }
  for(const e of raw.edges) {
    if(!e||!okId(e.id)||ids.has(e.id)||edgeIds.has(e.id)||!ids.has(e.from)||!ids.has(e.to)||e.from===e.to)throw Error('矢印のデータが無効です。');
    edgeIds.add(e.id);
    data.edges.push({id:e.id,from:e.from,to:e.to,label:txt(e.label,100),color:col(e.color),style:['solid','dashed','double','line'].includes(e.style)?e.style:'solid'});
  }
  if(JSON.stringify(data).length>14000)throw Error('図のサイズが大きすぎます。');
  return data;
}

function correlationRecords_() {
  const sh=correlationSheet_(false);
  let latest=null, maxRev=0;
  if(!sh||sh.getLastRow()<2)return {latest,maxRev};
  for(const [id,rev,at,status,raw] of sh.getRange(2,1,sh.getLastRow()-1,5).getValues()){
    if(String(id)!==CORRELATION_ID||!Number.isInteger(rev)||rev<1)continue;
    maxRev=Math.max(maxRev,rev);
    if(status!=='published'||(latest&&latest.rev>=rev))continue;
    try{latest={rev,updatedAt:new Date(at).toISOString(),data:correlationValidate_(JSON.parse(raw))};}catch{}
  }
  // A moderator may hide the latest revision. Revision IDs must never be reused.
  // Return a monotonically increasing generation (including hidden revisions).
  return {latest,maxRev};
}
function correlationRead_(){
  const {latest,maxRev}=correlationRecords_();
  const token=maxRev+':'+(latest?.rev||0);
  return correlationJson_({diagram:latest?{...latest,rev:maxRev,token}:{rev:maxRev,token,data:null}});
}
function correlationSave_(p){
  const data=correlationValidate_(p.data),{latest,maxRev}=correlationRecords_();
  if(p.token!==maxRev+':'+(latest?.rev||0)||!Number.isInteger(p.rev)||p.rev!==maxRev)throw Error('別の人が更新しました。最新の図を確認してから再編集してください。');
  if(latest&&JSON.stringify(latest.data)===JSON.stringify(data))throw Error('変更内容がありません。');
  const cache=CacheService.getScriptCache(),bucket='correlation_write_'+Math.floor(Date.now()/60000),count=Number(cache.get(bucket)||0);
  if(count>=10)throw Error('投稿が集中しています。時間をおいて再試行してください。');
  const sh=correlationSheet_(true);
  if(sh.getLastRow()>=10000)throw Error('更新履歴の保存上限に達しています。');
  const rev=maxRev+1,now=new Date();
  sh.appendRow([CORRELATION_ID,rev,now,'published',JSON.stringify(data)]);
  SpreadsheetApp.flush();
  cache.put(bucket,String(count+1),120);
  return correlationJson_({diagram:{rev,token:rev+':'+rev,updatedAt:now.toISOString(),data}});
}
