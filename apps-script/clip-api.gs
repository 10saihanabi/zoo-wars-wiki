// 動物園ウォーズ攻略Wiki・動画専用。新しい非公開スプレッドシートに紐付けて使用。
// 管理用関数はシートからのみ実行。Web経由では公開操作を受け付けない。
// 動画の容量・秒数・分割サイズ。変更時は投稿画面の制限も確認してください。
const MAX_SIZE = 100000000,
  MAX_SEC = 135,
  BLOCK = 3 * 1024 * 1024;
const DRIVE = 'https://www.googleapis.com/drive/v3/';
const BUSY = '混雑しています。少し時間をおいて再試行してください。';
const FULL = '保存容量が上限に近いため、現在投稿を受け付けていません。';
const props = () => PropertiesService.getScriptProperties();
const sheet = () => SpreadsheetApp.openById(props().getProperty('BOOK')).getSheetByName('動画投稿');
const rows = (sh) =>
  sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
const json = (data) =>
  ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
function check(ok, message) {
  if (!ok) throw new Error('公開用:' + message);
}
function api(url, options = {}) {
  const r = UrlFetchApp.fetch(url, {
    ...options,
    muteHttpExceptions: true,
    followRedirects: false,
    headers: { ...options.headers, Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
  });
  if (![200, 201, 206, 308].includes(r.getResponseCode()))
    throw Error('Drive HTTP ' + r.getResponseCode());
  return r;
}
function read(path) {
  return JSON.parse(api(DRIVE + path).getContentText());
}
function available() {
  const q = read('about?fields=storageQuota').storageQuota;
  if (!(Number(q.limit) > 0) || !(Number(q.usage) >= 0)) throw Error('容量を確認できません');
  return Math.floor(Number(q.limit) * 0.8) - Number(q.usage);
}
function setupClips() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (DriveApp.getFileById(book.getId()).getSharingAccess() !== DriveApp.Access.PRIVATE)
    throw Error('管理表の一般的なアクセスを「制限付き」にしてください。');
  if (props().getProperty('BOOK') && props().getProperty('BOOK') !== book.getId())
    throw Error('別の管理表に設定済みです。');
  available();
  if (!props().getProperty('FOLDER'))
    props().setProperty('FOLDER', DriveApp.createFolder('動物園ウォーズWiki・動画審査').getId());
  const sh = book.getSheetByName('動画投稿') || book.insertSheet('動画投稿');
  if (!sh.getLastRow()) {
    sh.appendRow([
      '受付日時',
      '状態',
      'タイトル',
      '投稿者',
      '秒数',
      '容量（バイト）',
      '確認用URL',
      'ファイルID',
      'リソースキー',
    ]);
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 170);
    sh.setColumnWidth(3, 240);
    sh.setColumnWidth(7, 320);
    sh.hideColumns(8, 2);
  }
  props().setProperty('BOOK', book.getId());
  prepareClipStatuses();
  onOpen();
}
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('動画管理')
    .addItem('選択した動画を公開', 'publishClip')
    .addItem('非公開に戻す', 'hideClip')
    .addItem('非公開にしてゴミ箱へ', 'discardClip')
    .addSeparator()
    .addItem('投稿受付を停止', 'pauseClips')
    .addItem('投稿受付を再開', 'resumeClips')
    .addToUi();
}
function pauseClips() {
  props().setProperty('PAUSED', '1');
}
function resumeClips() {
  props().deleteProperty('PAUSED');
}
const CLIP_STATES = ['pending', 'approved', 'private', 'deleted'];
function clipState_(value) {
  return (
    { '確認待ち': 'pending', '公開': 'approved', '非公開': 'private', '削除': 'deleted' }[value] ||
    value
  );
}
function clipRule_() {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(CLIP_STATES, true)
    .setAllowInvalid(false)
    .setHelpText('approved で公開、private で非公開、deleted でゴミ箱へ移動')
    .build();
}
// Run once after deploying, then install clipStatusEdited as a spreadsheet edit trigger.
function prepareClipStatuses() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet();
    if (
      sh.getRange('J1').getValue() !== 'Applied' &&
      sh
        .getRange('J:J')
        .getValues()
        .some((r) => r[0] !== '')
    )
      throw Error('J列は使用中です。');
    const list = rows(sh),
      states = list.map((r) => {
        const v = clipState_(r[9] || r[1]);
        if (!r[7] || !CLIP_STATES.includes(v)) throw Error('既存の状態を確認してください。');
        if (
          v === 'approved' &&
          DriveApp.getFileById(r[7]).getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK
        )
          return ['pending'];
        return [v];
      });
    sh.getRange('J1').setValue('Applied');
    sh.getRange('B1')
      .setValue('Status')
      .setNote(
        'approved でリンク共有・Wiki公開。private で非公開。deleted でゴミ箱へ。1件ずつ変更してください。'
      );
    sh.getRange(2, 2, sh.getMaxRows() - 1, 1).setDataValidation(clipRule_());
    if (states.length) {
      sh.getRange(2, 10, states.length, 1).setValues(states);
      sh.getRange(2, 2, states.length, 1).setValues(states);
    }
    sh.hideColumns(8, 3);
    sh.setColumnWidth(2, 128);
    SpreadsheetApp.flush();
    console.log(
      'Statuses',
      states.flat().join(','),
      sh.getRange('B2').getDataValidation().getCriteriaValues()[0].join(',')
    );
  } finally {
    lock.releaseLock();
  }
}
function clipStatusEdited(e) {
  if (!e || !e.range) return;
  const range = e.range,
    sh = range.getSheet();
  if (
    sh.getName() !== '動画投稿' ||
    sh.getParent().getId() !== props().getProperty('BOOK') ||
    range.getColumn() > 2 ||
    range.getLastColumn() < 2 ||
    range.getLastRow() < 2
  )
    return;
  const single = range.getNumRows() === 1 && range.getNumColumns() === 1;
  const end = Math.min(range.getLastRow(), sh.getLastRow());
  for (let n = Math.max(2, range.getRow()); n <= end; n++) {
    const cell = sh.getRange(n, 2);
    if (single && e.value !== undefined && String(cell.getValue()) !== String(e.value)) return;
    applyClip_(
      sh,
      n,
      single && !cell.getFormula() ? String(e.value || '') : '',
      sh.getRange(n, 8).getValue(),
      true
    );
  }
}
function publishClip() {
  moderate_('approved');
}
function hideClip() {
  moderate_('private');
}
function discardClip() {
  moderate_('deleted');
}
function moderate_(action) {
  const sh = SpreadsheetApp.getActiveSheet(),
    range = sh.getActiveRange(),
    n = range.getRow();
  if (sh.getName() !== '動画投稿' || n < 2 || range.getNumRows() !== 1)
    throw Error('動画を1行選択してください。');
  const row = sh.getRange(n, 1, 1, 10).getValues()[0],
    ui = SpreadsheetApp.getUi();
  if (!row[7]) throw Error('管理対象の動画を選択してください。');
  if (
    ui.alert('「' + row[2] + '」を ' + action + ' にしますか？', ui.ButtonSet.YES_NO) ===
    ui.Button.YES
  )
    applyClip_(sh, n, action, row[7], false);
}
function applyClip_(sh, n, action, id, edited) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const cell = sh.getRange(n, 2),
    applied = sh.getRange(n, 10);
  let previous,
    changed = false,
    file;
  const same = () => sh.getRange(n, 8).getValue() === id;
  try {
    if (!same()) return;
    previous = clipState_(applied.getValue() || 'pending');
    if (!id) {
      cell.clearContent();
      return;
    }
    cell.setDataValidation(clipRule_());
    if (!CLIP_STATES.includes(action)) throw Error('プルダウンで1件ずつ選んでください。');
    if (edited && cell.getValue() !== action) return;
    if (previous === 'deleted' && action !== 'deleted') throw Error('ゴミ箱に移動済みです。');
    if (previous !== action) {
      file = DriveApp.getFileById(id);
      const meta = read('files/' + id + '?fields=parents,trashed,size,videoMediaMetadata');
      if (meta.trashed || !meta.parents || !meta.parents.includes(props().getProperty('FOLDER')))
        throw Error('保存先が異なります。');
      if (!same() || (edited && cell.getValue() !== action)) return;
      if (action === 'approved') {
        const ms = Number((meta.videoMediaMetadata || {}).durationMillis);
        if (!(ms > 0)) throw Error('動画解析中です。Driveで再生できてから再試行してください。');
        if (ms > MAX_SEC * 1000 || !(Number(meta.size) <= MAX_SIZE))
          throw Error('2分15秒または100MBを超えています。');
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        changed = true;
        if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK)
          throw Error('共有設定を確認してください。');
        sh.getRange(n, 5).setValue(Math.ceil(ms / 1000));
        sh.getRange(n, 9).setValue(file.getResourceKey() || '');
      } else {
        file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
        previous = 'private';
        if (action === 'deleted') {
          file.setTrashed(true);
          previous = 'deleted';
        }
      }
    }
    if (!same()) throw Error('行が移動しました。');
    applied.setValue(action);
    if (!edited || cell.getValue() === action) cell.setValue(action).clearNote();
    SpreadsheetApp.flush();
  } catch (err) {
    if (changed) file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    if (previous && same()) {
      applied.setValue(previous);
      if (!edited || !action || cell.getValue() === action)
        cell.setValue(previous).setNote(String(err.message));
      SpreadsheetApp.flush();
    }
    if (!edited) throw err;
    console.warn(err.message);
  } finally {
    lock.releaseLock();
  }
}
function playbackPart_(item, part) {
  if (!item || !/^[\w-]{10,100}$/.test(item.id) || !/^\d{1,2}$/.test(part))
    return json({ ok: false });
  const start = Number(part) * BLOCK,
    end = Math.min(start + BLOCK, item.size);
  if (!(start < end && item.size <= MAX_SIZE)) return json({ ok: false });
  const path = 'files/' + item.id;
  const file = read(path + '?fields=parents,trashed,size,mimeType');
  if (
    file.trashed ||
    !file.parents.includes(props().getProperty('FOLDER')) ||
    Number(file.size) !== item.size ||
    !['video/mp4', 'video/quicktime'].includes(file.mimeType) ||
    DriveApp.getFileById(item.id).getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK
  )
    return json({ ok: false });
  const response = api(DRIVE + path + '?alt=media', {
    headers: { Range: 'bytes=' + start + '-' + (end - 1) },
  });
  const bytes = response.getContent();
  if (
    bytes.length !== end - start ||
    (response.getResponseCode() !== 206 && bytes.length !== item.size)
  )
    return json({ ok: false });
  return json({ ok: true, mime: file.mimeType, data: Utilities.base64Encode(bytes) });
}
function clipCards_(value) {
  const allowed =
    'nezumi koumori usagi mogura saru shirokuma taka koala niwatori inoshishi panda tora fukurou lion gorilla kirin zou ringo lemon melon pine budou suika'.split(
      ' '
    );
  return [
    ...new Set(
      String(value || '')
        .split(/[,、\s]+/)
        .filter((s) => allowed.includes(s))
    ),
  ];
}
function clipViews_(items, p) {
  const ids = ['owl-dodge-acorn', 'koala-dance', 'tora-hop'].concat(items.map((i) => i.id));
  const counts = Object.fromEntries(ids.map((id) => [id, 0]));
  const book = sheet().getParent();
  let tab = book.getSheetByName('動画再生数');
  if (p && !ids.includes(p.id)) return { ok: false };
  if (!tab && p) {
    tab = book.insertSheet('動画再生数');
    tab.appendRow(['日付 (JST)', '動画ID', '再生回数']);
    tab.setFrozenRows(1);
  }
  const date = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  let cell;
  if (tab && tab.getLastRow() > 1) {
    tab
      .getRange(2, 1, tab.getLastRow() - 1, 3)
      .getValues()
      .forEach(([day, id, n], i) => {
        if (!ids.includes(id) || !Number.isSafeInteger(n) || n < 0) return;
        counts[id] += n;
        if (p && id === p.id && day === date) cell = tab.getRange(i + 2, 3);
      });
  }
  if (!p) return counts;
  const cache = CacheService.getScriptCache(),
    key = 'view_' + p.token;
  if (!cache.get(key)) {
    if (cell) cell.setValue(cell.getValue() + 1);
    else {
      const row = tab.getLastRow() + 1;
      tab.getRange(row, 1, 1, 2).setNumberFormat('@');
      tab.getRange(row, 1, 1, 3).setValues([[date, p.id, 1]]);
    }
    SpreadsheetApp.flush();
    cache.put(key, '1', 600);
    counts[p.id]++;
  }
  return { ok: true, views: counts[p.id] };
}
// 公開が完了した動画だけを新しい順に返します。
function publicClips_() {
  return rows(sheet())
    .filter((r) => (r[1] === 'approved' && r[9] === 'approved') || (!r[9] && r[1] === '公開'))
    .reverse()
    .map((r) => ({
      cards: clipCards_(r[10]),
      title: r[2],
      author: r[3],
      seconds: r[4],
      id: r[7],
      key: r[8] || '',
      size: Number(r[5]),
      partSize: BLOCK,
    }));
}
function doGet(e) {
  try {
    const items = publicClips_();
    const params = e && e.parameter;
    if (params && params.clip)
      return playbackPart_(
        items.find((i) => i.id === params.clip),
        params.part
      );
    let views;
    try {
      views = clipViews_(items);
    } catch (_) {}
    return json({ ok: true, items, views, paused: !!props().getProperty('PAUSED') });
  } catch (err) {
    return json({ ok: false });
  }
}
function doPost(e) {
  try {
    const raw = e.postData.contents;
    check(raw.length < 4300000, '送信サイズが大きすぎます。');
    const p = JSON.parse(raw);
    check(/^[a-f0-9]{32}$/.test(p.token), '再度動画を選んでください。');
    const lock = LockService.getScriptLock();
    check(lock.tryLock(15000), BUSY);
    try {
      return json(p.action === 'view' ? clipViews_(publicClips_(), p) : upload_(p));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json({
      ok: false,
      message: String(err.message).startsWith('公開用:')
        ? err.message.slice(4)
        : '受付を確認できませんでした。同じ動画で再試行してください。',
    });
  }
}
function label_(input, max, fallback) {
  const s = String(input || '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .trim()
    .slice(0, max);
  return s ? (/^[=+@-]/.test(s) ? "'" + s : s) : fallback;
}
function upload_(p) {
  const store = props(),
    key = 'video_' + p.token;
  const all = store.getProperties();
  check(all.BOOK && all.FOLDER, BUSY);
  let active = 0,
    reserved = 0,
    state;
  for (const k of Object.keys(all).filter((k) => k.startsWith('video_'))) {
    const v = JSON.parse(all[k]);
    if (Date.now() > v.expires) {
      store.deleteProperty(k);
      continue;
    }
    if (!v.done) {
      active++;
      reserved += v.size;
    }
    if (key === k) state = v;
  }
  if (state && state.done) return { ok: true, done: true };
  check(!all.PAUSED, '投稿受付を一時停止しています。');
  if (p.action === 'start') {
    if (state) return { ok: true, next: state.next };
    check(
      p.consent === true &&
        Number.isInteger(p.size) &&
        p.size >= 16 &&
        p.size <= MAX_SIZE &&
        Number.isFinite(p.seconds) &&
        p.seconds > 0 &&
        p.seconds <= MAX_SEC,
      '2分15秒以内・100MB以下の動画を選んでください。'
    );
    check(active < 5, BUSY);
    const history = rows(sheet());
    check(
      history.filter((r) => Date.now() - new Date(r[0]).getTime() < 86400000).length + active <
        20 && history.filter((r) => clipState_(r[9] || r[1]) === 'pending').length + active < 30,
      '受付上限に達しました。後ほどお試しください。'
    );
    check(available() >= reserved + p.size, FULL);
    check(
      DriveApp.getFolderById(all.FOLDER).getSharingAccess() === DriveApp.Access.PRIVATE,
      '保存先を確認中です。'
    );
    const mime = p.mov ? 'video/quicktime' : 'video/mp4';
    const id = read('files/generateIds?count=1&space=drive').ids[0];
    const r = api('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(p.size) },
      payload: JSON.stringify({
        id,
        name: 'clip-' + Utilities.getUuid() + (p.mov ? '.mov' : '.mp4'),
        mimeType: mime,
        parents: [all.FOLDER],
      }),
    });
    const headers = r.getHeaders(),
      url = headers.Location || headers.location;
    if (!/^https:\/\/(www|content)\.googleapis\.com\/upload\/drive\//.test(url))
      throw Error('Drive session');
    state = {
      url,
      id,
      mime,
      size: p.size,
      seconds: Math.ceil(p.seconds),
      next: 0,
      expires: Date.now() + 3600000,
      cards: clipCards_(p.cards),
      title: label_(p.title, 50, '無題の小ネタ'),
      author: label_(p.author, 24, '匿名'),
    };
    store.setProperty(key, JSON.stringify(state));
    return { ok: true, next: 0 };
  }
  check(p.action === 'chunk' && !!state, '受付期限が切れました。動画を選び直してください。');
  if (p.offset !== state.next) return { ok: true, next: state.next };
  const bytes = Utilities.base64Decode(p.data);
  check(bytes.length === Math.min(BLOCK, state.size - state.next), '分割サイズが一致しません。');
  if (!state.next)
    check(
      String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp',
      'MP4またはMOV形式で保存し直してください。'
    );
  const end = state.next + bytes.length;
  // Recover a completed upload if the last response or sheet write was interrupted.
  if (state.finishing) {
    if (rows(sheet()).some((r) => r[7] === state.id)) return markDone_(key);
    try {
      const saved = read('files/' + state.id + '?fields=size,parents,trashed');
      if (!saved.trashed && Number(saved.size) === state.size && saved.parents.includes(all.FOLDER))
        return record_(key, state);
    } catch (err) {
      if (err.message !== 'Drive HTTP 404') throw err;
    }
  }
  if (end === state.size) {
    check(available() >= reserved, FULL);
    state.finishing = true;
    store.setProperty(key, JSON.stringify(state));
  }
  const result = api(state.url, {
    method: 'put',
    contentType: state.mime,
    payload: bytes,
    headers: { 'Content-Range': 'bytes ' + state.next + '-' + (end - 1) + '/' + state.size },
  });
  if (result.getResponseCode() === 308) {
    const h = result.getHeaders();
    const received = /^bytes=0-(\d+)$/.exec(h.Range || h.range || '');
    check(
      received && Number(received[1]) + 1 === end && end < state.size,
      '送信が中断されました。再試行してください。'
    );
    state.next = end;
    store.setProperty(key, JSON.stringify(state));
    return { ok: true, next: end };
  }
  if (end !== state.size || JSON.parse(result.getContentText()).id !== state.id)
    throw Error('Drive file');
  return record_(key, state);
}
function record_(key, state) {
  const sh = sheet();
  if (!sh.getRange(1, 11).getValue()) sh.getRange(1, 11).setValue('登場カードID');
  sh.appendRow([
    new Date(),
    'pending',
    state.title,
    state.author,
    state.seconds,
    state.size,
    'https://drive.google.com/file/d/' + state.id + '/view',
    state.id,
    '',
    'pending',
    (state.cards || []).join(','),
  ]);
  sh.getRange(sh.getLastRow(), 2).setDataValidation(clipRule_());
  SpreadsheetApp.flush();
  return markDone_(key);
}
function markDone_(key) {
  props().setProperty(key, JSON.stringify({ done: true, expires: Date.now() + 86400000 }));
  return { ok: true, done: true };
}
