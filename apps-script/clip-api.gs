// 動物園ウォーズ攻略Wiki・動画専用。新しい非公開スプレッドシートに紐付けて使用。
// 管理用関数はシートからのみ実行。Web経由では公開操作を受け付けない。
const MAX_SIZE = 100000000, MAX_SEC = 135, BLOCK = 3 * 1024 * 1024;
const DRIVE = 'https://www.googleapis.com/drive/v3/';
const BUSY = '混雑しています。少し時間をおいて再試行してください。';
const FULL = '保存容量が上限に近いため、現在投稿を受け付けていません。';
const props = () => PropertiesService.getScriptProperties();
const sheet = () => SpreadsheetApp.openById(props().getProperty('BOOK')).getSheetByName('動画投稿');
const rows = sh => sh.getLastRow() < 2 ? [] : sh.getRange(2,1,sh.getLastRow()-1,9).getValues();
const json = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
function check(ok, message) { if (!ok) throw new Error('公開用:' + message); }
function api(url, options = {}) {
  const r = UrlFetchApp.fetch(url, {...options, muteHttpExceptions:true, followRedirects:false,
    headers:{...options.headers, Authorization:'Bearer ' + ScriptApp.getOAuthToken()}});
  if (![200,201,308].includes(r.getResponseCode())) throw Error('Drive HTTP ' + r.getResponseCode());
  return r;
}
function read(path) { return JSON.parse(api(DRIVE+path).getContentText()); }
function available() {
  const q = read('about?fields=storageQuota').storageQuota;
  if (!(Number(q.limit)>0) || !(Number(q.usage)>=0)) throw Error('容量を確認できません');
  return Math.floor(Number(q.limit)*0.8) - Number(q.usage);
}
function setupClips() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (DriveApp.getFileById(book.getId()).getSharingAccess() !== DriveApp.Access.PRIVATE)
    throw Error('管理表の一般的なアクセスを「制限付き」にしてください。');
  if (props().getProperty('BOOK') && props().getProperty('BOOK') !== book.getId()) throw Error('別の管理表に設定済みです。');
  available();
  if (!props().getProperty('FOLDER')) props().setProperty('FOLDER', DriveApp.createFolder('動物園ウォーズWiki・動画審査').getId());
  const sh = book.getSheetByName('動画投稿') || book.insertSheet('動画投稿');
  if (!sh.getLastRow()) {
    sh.appendRow(['受付日時','状態','タイトル','投稿者','秒数','容量（バイト）','確認用URL','ファイルID','リソースキー']);
    sh.setFrozenRows(1);
    sh.setColumnWidth(1,170);
    sh.setColumnWidth(3,240);
    sh.setColumnWidth(7,320);
    sh.hideColumns(8,2);
  }
  props().setProperty('BOOK',book.getId());
  onOpen();
}
function onOpen() {
  SpreadsheetApp.getUi().createMenu('動画管理').addItem('選択した動画を公開','publishClip')
    .addItem('非公開に戻す','hideClip').addItem('非公開にしてゴミ箱へ','discardClip')
    .addSeparator().addItem('投稿受付を停止','pauseClips').addItem('投稿受付を再開','resumeClips').addToUi();
}
function pauseClips() { props().setProperty('PAUSED','1'); }
function resumeClips() { props().deleteProperty('PAUSED'); }
function publishClip() { moderate_('公開'); }
function hideClip() { moderate_('非公開'); }
function discardClip() { moderate_('削除'); }
function moderate_(action) {
  const sh = SpreadsheetApp.getActiveSheet(), range = sh.getActiveRange(), n = range.getRow();
  if (sh.getName()!=='動画投稿' || n<2 || range.getNumRows()!==1) throw Error('動画を1行選択してください。');
  const row = sh.getRange(n,1,1,9).getValues()[0], id = row[7];
  if (!id || row[1]==='削除') throw Error('管理対象の動画を選択してください。');
  const ui=SpreadsheetApp.getUi();
  if (ui.alert('「'+row[2]+'」を'+action+'にしますか？',ui.ButtonSet.YES_NO)!==ui.Button.YES) return;
  const lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if(sh.getRange(n,8).getValue()!==id) throw Error('選択行が変わりました。');
    const f=DriveApp.getFileById(id);
    if(!read('files/'+id+'?fields=parents').parents.includes(props().getProperty('FOLDER'))) throw Error('保存先が異なります。');
    if(action==='公開') {
      const meta=read('files/'+id+'?fields=size,videoMediaMetadata');
      const ms=Number((meta.videoMediaMetadata||{}).durationMillis);
      if (!(ms>0)) throw Error('動画の解析が未完了です。Driveで再生できるようになってから再試行してください。');
      if (ms>MAX_SEC*1000 || Number(meta.size)>MAX_SIZE) throw Error('2分15秒または100MBを超えています。');
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      sh.getRange(n,5).setValue(Math.ceil(ms/1000));
      sh.getRange(n,9).setValue(f.getResourceKey() || '');
    } else {
      f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
      if(action==='削除') f.setTrashed(true);
    }
    sh.getRange(n,2).setValue(action);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}
function doGet() {
  try {
    const items=rows(sheet()).filter(r=>r[1]==='公開').reverse().map(r=>({
      title:r[2],author:r[3],seconds:r[4],id:r[7],key:r[8] || ''
    }));
    return json({ok:true,items,paused:!!props().getProperty('PAUSED')});
  } catch (err) { return json({ok:false}); }
}
function doPost(e) {
  try {
    const raw=e.postData.contents;
    check(raw.length<4300000,'送信サイズが大きすぎます。');
    const p=JSON.parse(raw);
    check(/^[a-f0-9]{32}$/.test(p.token),'再度動画を選んでください。');
    const lock=LockService.getScriptLock();
    check(lock.tryLock(15000),BUSY);
    try { return json(upload_(p)); } finally { lock.releaseLock(); }
  } catch (err) {
    return json({ok:false,message:String(err.message).startsWith('公開用:') ? err.message.slice(4) : '受付を確認できませんでした。同じ動画で再試行してください。'});
  }
}
function label_(input, max, fallback) {
  const s=String(input||'').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,max);
  return s ? (/^[=+@-]/.test(s) ? "'"+s : s) : fallback;
}
function upload_(p) {
  const store=props(), key='video_'+p.token;
  const all=store.getProperties();
  check(all.BOOK && all.FOLDER, BUSY);
  let active=0,reserved=0,state;
  for (const k of Object.keys(all).filter(k=>k.startsWith('video_'))) {
    const v=JSON.parse(all[k]);
    if (Date.now()>v.expires) {store.deleteProperty(k);continue;}
    if(!v.done){active++;reserved+=v.size;}
    if(key===k)state=v;
  }
  if (state && state.done) return {ok:true,done:true};
  check(!all.PAUSED,'投稿受付を一時停止しています。');
  if (p.action==='start') {
    if (state) return {ok:true,next:state.next};
    check(p.consent===true && Number.isInteger(p.size) && p.size>=16 && p.size<=MAX_SIZE &&
      Number.isFinite(p.seconds) && p.seconds>0 && p.seconds<=MAX_SEC,'2分15秒以内・100MB以下の動画を選んでください。');
    check(active<5,BUSY);
    const history=rows(sheet());
    check(history.filter(r=>Date.now()-new Date(r[0]).getTime()<86400000).length+active<20 &&
      history.filter(r=>r[1]==='確認待ち').length+active<30,'受付上限に達しました。後ほどお試しください。');
    check(available()>=reserved+p.size,FULL);
    check(DriveApp.getFolderById(all.FOLDER).getSharingAccess()===DriveApp.Access.PRIVATE,'保存先を確認中です。');
    const mime=p.mov?'video/quicktime':'video/mp4';
    const id=read('files/generateIds?count=1&space=drive').ids[0];
    const r=api('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',{
      method:'post',contentType:'application/json',headers:{'X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(p.size)},
      payload:JSON.stringify({id,name:'clip-'+Utilities.getUuid()+(p.mov?'.mov':'.mp4'),mimeType:mime,parents:[all.FOLDER]})
    });
    const headers=r.getHeaders(),url=headers.Location||headers.location;
    if(!/^https:\/\/(www|content)\.googleapis\.com\/upload\/drive\//.test(url)) throw Error('Drive session');
    state={url,id,mime,size:p.size,seconds:Math.ceil(p.seconds),next:0,expires:Date.now()+3600000,
      title:label_(p.title,50,'無題の小ネタ'),author:label_(p.author,24,'匿名')};
    store.setProperty(key,JSON.stringify(state));
    return {ok:true,next:0};
  }
  check(p.action==='chunk' && !!state,'受付期限が切れました。動画を選び直してください。');
  if (p.offset!==state.next) return {ok:true,next:state.next};
  const bytes=Utilities.base64Decode(p.data);
  check(bytes.length===Math.min(BLOCK,state.size-state.next),'分割サイズが一致しません。');
  if(!state.next) check(String.fromCharCode(...bytes.slice(4,8))==='ftyp','MP4またはMOV形式で保存し直してください。');
  const end=state.next+bytes.length;
  // Recover a completed upload if the last response or sheet write was interrupted.
  if (state.finishing) {
    if (rows(sheet()).some(r=>r[7]===state.id)) return markDone_(key);
    try {
      const saved=read('files/'+state.id+'?fields=size,parents,trashed');
      if(!saved.trashed && Number(saved.size)===state.size && saved.parents.includes(all.FOLDER))
        return record_(key,state);
    } catch (err) { if(err.message!=='Drive HTTP 404')throw err; }
  }
  if(end===state.size){
    check(available()>=reserved,FULL);
    state.finishing=true;
    store.setProperty(key,JSON.stringify(state));
  }
  const result=api(state.url,{method:'put',contentType:state.mime,payload:bytes,
    headers:{'Content-Range':'bytes '+state.next+'-'+(end-1)+'/'+state.size}});
  if(result.getResponseCode()===308) {
    const h=result.getHeaders();
    const received=/^bytes=0-(\d+)$/.exec(h.Range||h.range||'');
    check(received && Number(received[1])+1===end && end<state.size,'送信が中断されました。再試行してください。');
    state.next=end;
    store.setProperty(key,JSON.stringify(state));
    return {ok:true,next:end};
  }
  if(end!==state.size||JSON.parse(result.getContentText()).id!==state.id)throw Error('Drive file');
  return record_(key,state);
}
function record_(key,state) {
  const sh=sheet();
  sh.appendRow([new Date(),'確認待ち',state.title,state.author,state.seconds,state.size,
    'https://drive.google.com/file/d/'+state.id+'/view',state.id,'']);
  SpreadsheetApp.flush();
  return markDone_(key);
}
function markDone_(key) {
  props().setProperty(key,JSON.stringify({done:true,expires:Date.now()+86400000}));
  return {ok:true,done:true};
}
