// Google Apps Script (スプレッドシートに紐づけて使用)
const TAB = 'DeckPosts';
// true に変更して再デプロイすると承認制に戻ります。
const REQUIRE_APPROVAL = false;
const EDIT_WINDOW_MS = 60 * 60 * 1000;
// DeleteRequests C = deck ID, E = admin decision. Keep both sheets intact.
// Any approve hides the deck until all approvals for that ID are cleared.
function hiddenDeckIds_(sh) {
  const requests = sh.getParent().getSheetByName('DeleteRequests');
  const last = requests ? requests.getLastRow() : 0;
  const hidden = new Set();
  if (last > 1) {
    for (const [id, , decision] of requests.getRange(2, 3, last - 1, 3).getValues()) {
      if (id && String(decision).trim().toLowerCase() === 'approve') {
        hidden.add(String(id).trim().toLowerCase());
      }
    }
  }
  return hidden;
}
function editDeadline_(value) {
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(t) && t > 0 ? t + EDIT_WINDOW_MS : 0;
}
const IDS =
  'nezumi koumori usagi mogura saru shirokuma taka koala niwatori inoshishi panda tora fukurou lion gorilla kirin zou ringo lemon melon pine budou suika'.split(
    ' '
  );
const FIELDS = [
  'title',
  'author',
  'version',
  'concept',
  'early',
  'mid',
  'late',
  'combo',
  'counter',
];
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートから Apps Script を開いてください');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  const sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
  if (!sh.getLastRow()) sh.appendRow(['ID', '掲載状態', '受付日時', '投稿データ（JSON）']);
  sh.setFrozenRows(1);
}
function sheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('setup が未実行です');
  return SpreadsheetApp.openById(id).getSheetByName(TAB);
}
function validRadar_(values) {
  return (
    Array.isArray(values) &&
    values.length === 5 &&
    values.every((v) => Number.isInteger(v) && v >= 1 && v <= 5)
  );
}
// Run from the editor only. Match ratings by immutable deck ID, never by row position.
function prepareDeckRatings() {
  const sh = sheet_(),
    book = sh.getParent();
  const ratings = book.getSheetByName('DeckRatings') || book.insertSheet('DeckRatings');
  if (!ratings.getLastRow()) {
    ratings.appendRow([
      'デッキID',
      'デッキ名',
      '投稿者',
      'バージョン',
      '攻撃',
      '防御',
      '奇襲',
      '制圧',
      '見栄え',
      '編成',
    ]);
    ratings.setFrozenRows(1);
    ratings.setColumnWidth(2, 250);
    ratings.setColumnWidth(10, 380);
    ratings.setColumnWidths(5, 5, 70);
    ratings
      .getRange('A1:J1')
      .setBackground('#24563d')
      .setFontColor('#ffffff')
      .setFontWeight('bold');
    ratings
      .getRange('E1:I1')
      .setNote('各項目を1〜5で入力。5項目すべてを入力するとWikiに反映されます。');
    ratings
      .getRange('E2:I')
      .setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireValueInList(['1', '2', '3', '4', '5'], true)
          .setAllowInvalid(false)
          .build()
      );
    ratings.hideColumns(1);
  }
  if (ratings.getRange('A1').getValue() !== 'デッキID')
    throw Error('シートの見出しを確認してください。');
  const known = new Set(ratings.getRange(1, 1, ratings.getLastRow(), 1).getValues().flat());
  const names =
    'ネズミ コウモリ ウサギ モグラ サル シロクマ タカ コアラ ニワトリ イノシシ パンダ トラ フクロウ ライオン ゴリラ キリン ゾウ リンゴ レモン メロン パイナポー ブドウ スイカ'.split(
      ' '
    );
  const pending = [];
  for (const [id, status, date, raw] of sh.getDataRange().getValues().slice(1)) {
    if (status !== 'approved' || !id || known.has(id)) continue;
    let d;
    try {
      d = validate_(JSON.parse(raw));
    } catch {
      continue;
    }
    if (d.radar) continue;
    pending.push([
      id,
      "'" + (d.title || '無題'),
      "'" + (d.author || '匿名'),
      "'" + d.version,
      '',
      '',
      '',
      '',
      '',
      d.cards.map((c) => names[IDS.indexOf(c)]).join('・'),
    ]);
    known.add(id);
  }
  if (pending.length)
    ratings.getRange(ratings.getLastRow() + 1, 1, pending.length, 10).setValues(pending);
  console.log('追加したデッキ数 ' + pending.length);
}
function adminRatings_(sh) {
  const sheet = sh.getParent().getSheetByName('DeckRatings'),
    result = new Map();
  if (sheet && sheet.getLastRow() > 1) {
    for (const row of sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues()) {
      const values = row.slice(4, 9).map(Number);
      if (validRadar_(values)) result.set(String(row[0]), values);
    }
  }
  return result;
}
function validate_(d) {
  if (
    !d ||
    !Array.isArray(d.cards) ||
    d.cards.length !== 6 ||
    new Set(d.cards).size !== 6 ||
    !d.cards.every((x) => IDS.includes(x))
  )
    throw new Error('カードは異なる6枚を選んでください。');
  const out = {
    cards: d.cards,
    roles: Array.from({ length: 6 }, (_, i) =>
      String(Array.isArray(d.roles) ? d.roles[i] || '' : '').slice(0, 80)
    ),
  };
  if (d.radar != null) {
    if (!validRadar_(d.radar)) throw new Error('デッキ評価は各項目を1〜5で指定してください。');
    out.radar = d.radar.slice();
  }
  for (const k of FIELDS)
    out[k] = String(d[k] || '')
      .trim()
      .slice(0, k === 'title' ? 80 : k === 'author' ? 40 : k === 'version' ? 20 : 1200);
  return out;
}
function result_(title, msg) {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:440px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:24px;padding:32px;text-align:center}a{display:block;background:#487b52;color:white;padding:13px;border-radius:12px;text-decoration:none;font-weight:bold}</style></head><body><main class="card"><h1>' +
      esc(title) +
      '</h1><p>' +
      esc(msg) +
      '</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/#deckPosts">みんなのデッキを見る</a></main></body></html>'
  ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
// 投稿・編集などの書き込み窓口。入力チェックを通してから保存します。
function doPost(e) {
  let lock,
    wikiPageForError = '',
    tourAction = false,
    tierAction = false,
    p;
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw || raw.length > 16000) throw new Error('投稿データが無効です。');
    p = JSON.parse(raw);
    const action = p.action || 'create';
    tierAction = action === 'tierCreate' || action === 'tierVote' || action === 'tierEdit';
    tourAction = typeof action === 'string' && action.startsWith('tour');
    if (action === 'wikiEdit' || action === 'wikiCreate') wikiPageForError = wikiPage_(p.page);
    lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) throw new Error('混雑しています。時間をおいて再試行してください。');
    if (tierAction) return tierWrite_(p);
    if (tourAction) return tourPost_(p);
    const sh = sheet_(),
      now = new Date(),
      last = sh.getLastRow();
    const cache = CacheService.getScriptCache(),
      rate = 'deck_write_' + Math.floor(now.getTime() / 60000),
      n = Number(cache.get(rate) || 0);
    if (n >= 10) throw new Error('投稿が集中しています。時間をおいて再試行してください。');
    cache.put(rate, String(n + 1), 120);
    if (action === 'wikiEdit') return wikiSubmit_(p, now);
    if (action === 'wikiCreate') return wikiCreatePage_(p, now);
    if (action === 'deleteRequest' || action === 'edit') {
      const id = String(p.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('デッキIDが無効です。');
      const found =
        last > 1
          ? sh
              .getRange(2, 1, last - 1, 1)
              .createTextFinder(id)
              .matchEntireCell(true)
              .findNext()
          : null;
      if (!found) throw new Error('デッキが見つかりません。');
      const row = found.getRow(),
        record = sh.getRange(row, 1, 1, 4).getValues()[0];
      if (String(record[1]) !== 'approved' || hiddenDeckIds_(sh).has(id.toLowerCase()))
        throw new Error('公開中のデッキではありません。');
      if (action === 'deleteRequest') {
        const reason = String(p.reason || '')
          .trim()
          .slice(0, 1000);
        if (!reason) throw new Error('削除理由を入力してください。');
        const ss = sh.getParent(),
          req = ss.getSheetByName('DeleteRequests') || ss.insertSheet('DeleteRequests');
        if (!req.getLastRow()) {
          req.appendRow(['申請ID', '受付日時', 'デッキID', '申請内容（JSON）', '対応状況']);
          req.setFrozenRows(1);
        }
        req.appendRow([
          Utilities.getUuid(),
          now,
          id,
          JSON.stringify({ reason: reason }),
          'pending',
        ]);
        return result_('削除申請ありがとうございます！', '管理人が内容を確認します。');
      }
      const deadline = editDeadline_(record[2]);
      const checkTime = Date.now();
      if (!deadline || checkTime >= deadline || checkTime < deadline - EDIT_WINDOW_MS)
        throw new Error('編集可能期間（投稿から1時間）が終了しました。');
      const d = validate_(p);
      const ss = sh.getParent(),
        hist = ss.getSheetByName('EditHistory') || ss.insertSheet('EditHistory');
      if (!hist.getLastRow()) {
        hist.appendRow(['履歴ID', '編集日時', 'デッキID', '編集前（JSON）', '編集後（JSON）']);
        hist.setFrozenRows(1);
      }
      hist.appendRow([Utilities.getUuid(), now, id, String(record[3]), JSON.stringify(d)]);
      sh.getRange(row, 4).setValue(JSON.stringify(d));
      if (REQUIRE_APPROVAL) sh.getRange(row, 2).setValue('pending');
      return result_(
        '編集ありがとうございます！',
        REQUIRE_APPROVAL ? '編集を受け付けました。承認後に公開されます。' : 'デッキを更新しました。'
      );
    }
    if (action !== 'create') throw new Error('操作が無効です。');
    const d = validate_(p);
    const id = Utilities.getUuid();
    sh.appendRow([id, REQUIRE_APPROVAL ? 'pending' : 'approved', now, JSON.stringify(d)]);
    return HtmlService.createHtmlOutput(
      `<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>*{box-sizing:border-box}body{margin:0;background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif}.wrap{max-width:480px;margin:8vh auto;padding:20px}.card{background:white;border:2px solid #d5e3bd;border-radius:24px;padding:32px 24px;text-align:center;box-shadow:0 8px 24px #28433312}.mark{display:grid;place-items:center;width:70px;height:70px;margin:0 auto 16px;border-radius:50%;background:#e2f1cc;color:#467b42;font-size:36px;font-weight:bold}h1{font-size:25px;margin:0 0 12px}p{color:#59705c}a{display:block;text-decoration:none;background:#487b52;color:white;padding:13px;border-radius:12px;font-weight:700;margin-top:22px}.brand{font-size:12px;color:#71806b;letter-spacing:.1em;text-align:center;margin-top:18px}</style></head><body><main class="wrap"><section class="card"><div class="mark">✓</div><h1>投稿ありがとうございます！</h1><p>${REQUIRE_APPROVAL ? 'デッキを受け付けました。承認後に公開されます。' : 'あなたのデッキが公開されました。みんなのデッキから確認できます。'}</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/#deckPosts">みんなのデッキを見る</a></section><p class="brand">動物園ウォーズ攻略Wiki</p></main></body></html>`
    ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (err) {
    if (tierAction) return tierJson_({ error: err.message || '操作に失敗しました。' });
    if (tourAction) {
      const msg = err.message || '受付エラー';
      tourWriteReceipt_(p, false, msg);
      return tourResult_('処理できませんでした', msg);
    }
    return wikiPageForError
      ? wikiResult_(wikiPageForError, '受付が完了しませんでした', err.message || '受付エラー')
      : result_('処理できませんでした', err.message || '受付エラー');
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
// 読み込みの窓口。各画面から渡される action を確認します。
function doGet(e) {
  if (e && e.parameter.action === 'tierRead') return tierRead_();
  if (e && e.parameter.action === 'tourRead') return tourRead_(e);
  if (e && e.parameter.action === 'wikiRead') return wikiRead_(e);
  if (!e || e.parameter.action !== 'list')
    return ContentService.createTextOutput('Zoo Wars Deck API');
  const sh = sheet_(),
    last = sh.getLastRow(),
    rows = last > 1 ? sh.getRange(2, 1, last - 1, 4).getValues() : [];
  const hidden = hiddenDeckIds_(sh);
  // Adoption needs every approved deck. Send full text only for the related card list.
  const adoption = e.parameter.scope === 'adoption';
  const related = e.parameter.card;
  const finder = e.parameter.scope === 'finder';
  const manual = adoption ? new Map() : adminRatings_(sh);
  const result = [];
  for (const row of rows.reverse()) {
    if (String(row[1]).trim() !== 'approved' || hidden.has(String(row[0]).trim().toLowerCase()))
      continue;
    try {
      const d = validate_(JSON.parse(row[3]));
      if (adoption && !d.cards.includes(related)) {
        result.push({ cards: d.cards, version: d.version });
        continue;
      }
      if (!d.radar && manual.has(String(row[0]))) {
        d.radar = manual.get(String(row[0]));
        d.radarByAdmin = true;
      }
      d.id = String(row[0]);
      d.publishedAt = Utilities.formatDate(new Date(row[2]), 'Asia/Tokyo', 'yyyy-MM-dd');
      d.editableUntil = editDeadline_(row[2]);
      result.push(d);
    } catch (err) {}
    if (!adoption && !finder && result.length >= 200) break;
  }
  const json = JSON.stringify(result)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return ContentService.createTextOutput(
    'window.zooDeckReceive(' + json + (adoption ? ',true' : '') + ');'
  ).setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/* Wiki page edits: pending edits are never served publicly. */
function wikiPage_(value) {
  const page = String(value || '');
  if (
    !/^[a-z0-9][a-z0-9_-]{0,70}\.html$/.test(page) &&
    !/^wiki-page\.html\?id=[a-f0-9-]{36}$/.test(page)
  )
    throw new Error('ページを確認できませんでした。');
  return page;
}
function wikiEditSheet_(create) {
  const ss = sheet_().getParent();
  let sh = ss.getSheetByName('WikiEdits');
  if (!sh && create) {
    sh = ss.insertSheet('WikiEdits');
    sh.appendRow(['編集ID', '掲載状態', '受付日時', 'ページ', '編集内容（JSON）']);
    sh.setFrozenRows(1);
  }
  return sh;
}
function wikiEditData_(p) {
  const key = String(p.key || '');
  if (!/^(?:extra|article-title|[a-f0-9]{8}-[0-9]{1,4})$/.test(key))
    throw new Error('編集箇所を確認できませんでした。');
  const base = String(p.base || ''),
    before = String(p.before || ''),
    after = String(p.after || '').trim(),
    reason = String(p.reason || '').trim();
  if (
    base.length > 4000 ||
    before.length > 4000 ||
    after.length > 4000 ||
    reason.length > 500 ||
    !after ||
    after === before ||
    (key === 'article-title' && after.length > 100)
  )
    throw new Error('変更内容をご確認ください。');
  if (key === 'extra' && base !== '') throw new Error('追加情報の形式をご確認ください。');
  return { key, base, before, after, reason };
}
function wikiSubmit_(p, now) {
  const page = wikiPage_(p.page),
    d = wikiEditData_(p);
  const sh = wikiEditSheet_(true);
  sh.appendRow([Utilities.getUuid(), 'pending', now, page, JSON.stringify(d)]);
  return wikiResult_(
    page,
    '編集ありがとうございます！',
    '編集内容を受け付けました。確認後にページへ反映されます。'
  );
}
function wikiResult_(page, title, msg) {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:480px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:24px;padding:28px;text-align:center}a{display:block;background:#487b52;color:white;padding:12px;border-radius:12px;text-decoration:none}</style></head><body><main class="card"><h1>' +
      esc(title) +
      '</h1><p>' +
      esc(msg) +
      '</p><a href="https://10saihanabi.github.io/zoo-wars-wiki/' +
      wikiPage_(page) +
      '">元のページへ戻る</a></main></body></html>'
  ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function wikiArticleData_(p) {
  const title = String(p.title || '').trim(),
    body = String(p.body || '').trim(),
    version = String(p.version || '').trim(),
    source = String(p.source || '').trim(),
    category = String(p.category || '');
  if (
    !title ||
    title.length > 100 ||
    !body ||
    body.length > 4000 ||
    version.length > 30 ||
    source.length > 500 ||
    !['trivia', 'guide'].includes(category)
  )
    throw new Error('タイトルと本文をご確認ください。');
  return { kind: 'article', title, body, version, source, category };
}
function wikiCreatePage_(p, now) {
  const d = wikiArticleData_(p);
  if (d.category !== 'trivia') throw new Error('新規投稿は豆知識から受け付けています。');
  const sh = wikiEditSheet_(true),
    page = 'trivia.html';
  sh.appendRow([Utilities.getUuid(), 'pending', now, page, JSON.stringify(d)]);
  return wikiResult_(
    page,
    'ページの投稿ありがとうございます！',
    '新しいページを受け付けました。確認後に公開されます。'
  );
}

function wikiRead_(e) {
  const page = wikiPage_(e.parameter.page);
  const sh = wikiEditSheet_(false),
    last = sh ? sh.getLastRow() : 0;
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, 5).getValues() : [];
  const edits = [],
    articles = [];
  let article = null;
  const id = page.startsWith('wiki-page.html?id=') ? page.slice('wiki-page.html?id='.length) : '';
  for (const row of rows) {
    if (String(row[1]).trim() !== 'approved') continue;
    try {
      const parsed = JSON.parse(row[4]),
        rowId = String(row[0]),
        date = Utilities.formatDate(new Date(row[2]), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
      if (parsed.kind === 'article') {
        if (!/^[a-f0-9-]{36}$/.test(rowId)) continue;
        const d = wikiArticleData_(parsed);
        if (id === rowId) article = { ...d, id: rowId, date };
        if (page === 'trivia.html' && d.category === 'trivia')
          articles.push({
            id: rowId,
            title: d.title,
            version: d.version,
            category: d.category,
            date,
          });
      } else if (String(row[3]) === page) {
        const d = wikiEditData_(parsed);
        edits.push({ ...d, id: rowId, date });
      }
    } catch (err) {}
  }
  // Reflect approved title edits in the published article directory.
  if (articles.length) {
    const byId = new Map(articles.map((a) => [a.id, a]));
    for (const row of rows) {
      if (String(row[1]).trim() !== 'approved') continue;
      const target = String(row[3]);
      if (!target.startsWith('wiki-page.html?id=')) continue;
      const a = byId.get(target.slice('wiki-page.html?id='.length));
      if (!a) continue;
      try {
        const d = wikiEditData_(JSON.parse(row[4]));
        if (d.key === 'article-title' && d.before === a.title) a.title = d.after;
      } catch (err) {}
    }
  }
  const json = JSON.stringify({
    page,
    edits,
    articles: articles.reverse(),
    article,
    canCreate: true,
  })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return ContentService.createTextOutput('window.zooWikiReceive(' + json + ');').setMimeType(
    ContentService.MimeType.JAVASCRIPT
  );
}

/* Tournament API. TournamentEvents is private. All public output is explicitly projected. */
const TOUR_MAX = 32;
const TOUR_TAB = 'TournamentEvents';
const TOUR_ORIGIN = 'https://10saihanabi.github.io/zoo-wars-wiki/tournament.html';

// Operational data stays in the existing private spreadsheet. No extra workbook or triggers.
function tourWebAdminEnabled_() {
  return (
    PropertiesService.getScriptProperties().getProperty('TOURNAMENT_WEB_ADMIN_DISABLED') !== 'true'
  );
}
function tourSheet_(create) {
  const ss = sheet_().getParent();
  let sh = ss.getSheetByName(TOUR_TAB);
  if (!sh && create) {
    sh = ss.insertSheet(TOUR_TAB);
    sh.appendRow(['大会ID', '大会データ（JSON）']);
    sh.setFrozenRows(1);
  }
  return sh;
}
function tourNew_(number, id) {
  return {
    id: id || Utilities.getUuid(),
    number: number,
    title: '第' + number + '回 ランダムデッキ杯（仮）',
    date: '調整中',
    prize: '検討中',
    rules: '対戦本数・ランダム編成のタイミングなどはDiscordでご案内します。',
    phase: 'preparing',
    players: [],
    slots: [],
    results: {},
    pending: {},
    decks: {},
    finishedAt: '',
    rev: 0,
  };
}
function tourEvents_() {
  const sh = tourSheet_(false),
    last = sh ? sh.getLastRow() : 0;
  return (last > 1 ? sh.getRange(2, 1, last - 1, 2).getValues() : []).map((r, i) => ({
    row: i + 2,
    event: JSON.parse(r[1]),
  }));
}
function tourCurrent_(rows) {
  return rows.filter((x) => x.event.phase !== 'finished').pop() || null;
}
function tourSave_(row, event) {
  event.rev = (event.rev || 0) + 1;
  const sh = tourSheet_(true),
    raw = JSON.stringify(event);
  if (raw.length > 48000)
    throw new Error('大会データが大きくなりすぎました。管理者へご連絡ください。');
  if (row) sh.getRange(row, 2).setValue(raw);
  else sh.appendRow([event.id, raw]);
}
function tourNormalize_(s) {
  return String(s).normalize('NFKC').trim().toLocaleLowerCase();
}
function tourName_(value) {
  const s = String(value || '').trim();
  if (!s || Array.from(s).length > 40 || /[\u0000-\u001f\u007f]/.test(s))
    throw new Error('園長名は1〜40文字で入力してください。');
  return s;
}
function tourUuid_(value) {
  const s = String(value || '');
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s))
    throw new Error('登録情報をご確認ください。');
  return s;
}
function tourToken_(t) {
  const s = String(t || '');
  if (!/^[a-f0-9]{64}$/.test(s)) throw new Error('この端末で登録した参加情報が必要です。');
  return s;
}
function tourHash_(s) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(s),
    Utilities.Charset.UTF_8
  )
    .map((x) => ('0' + ((x + 256) % 256).toString(16)).slice(-2))
    .join('');
}
function tourEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function tourPlayer_(event, p) {
  const id = tourUuid_(p.playerId),
    token = tourToken_(p.token),
    player = event.players.find((x) => x.id === id);
  if (!player || !player.tokenHash || !tourEqual_(player.tokenHash, tourHash_(token)))
    throw new Error('この端末の参加登録を確認できませんでした。運営者へご相談ください。');
  return player;
}
function tourField_(value, max) {
  const s = String(value || '').trim();
  if (!s || Array.from(s).length > max || /[\u0000-\u001f\u007f]/.test(s))
    throw new Error('大会情報の入力内容をご確認ください。');
  return s;
}
function tourDeck_(value) {
  if (
    !Array.isArray(value) ||
    value.length !== 6 ||
    new Set(value).size !== 6 ||
    !value.every((x) => IDS.includes(x))
  )
    throw new Error('異なるカードを6枚選んでください。');
  return value;
}
function tourShuffle_(items) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function tourDraw_(players) {
  if (players.length < 2 || players.length > TOUR_MAX) throw new Error('参加人数は2〜32人です。');
  const ids = tourShuffle_(players.map((p) => p.id)),
    size = 2 ** Math.ceil(Math.log2(ids.length)),
    matches = size / 2;
  const byeMatches = new Set(
    tourShuffle_(Array.from({ length: matches }, (_, i) => i)).slice(0, size - ids.length)
  );
  const slots = [];
  for (let i = 0; i < matches; i++) {
    if (byeMatches.has(i)) {
      const id = ids.shift();
      slots.push(...(Math.random() < 0.5 ? [id, null] : [null, id]));
    } else slots.push(ids.shift(), ids.shift());
  }
  return slots;
}
function tourRounds_(event) {
  if (!event.slots.length) return [];
  const ids = new Set(event.players.map((p) => p.id)),
    out = [];
  let next = event.slots.map((id) => ({ known: true, id: ids.has(id) ? id : null }));
  for (let r = 0; next.length > 1; r++) {
    const list = [],
      advance = [];
    for (let i = 0; i < next.length; i += 2) {
      const a = next[i],
        b = next[i + 1],
        id = r + '-' + i / 2,
        playable = a.known && b.known && a.id !== null && b.id !== null;
      const bye = a.known && b.known && (a.id === null) !== (b.id === null),
        candidate = event.results[id],
        pending = event.pending[id];
      const approved = playable && (candidate === a.id || candidate === b.id) ? candidate : null;
      const reported =
        playable && !approved && (pending === a.id || pending === b.id) ? pending : null;
      const winner = bye ? a.id || b.id : approved,
        settled = Boolean(winner) || (a.known && b.known && !a.id && !b.id);
      list.push({ id, r, n: i / 2, a, b, playable, bye, winner, reported, approved, settled });
      advance.push({ known: settled, id: settled ? winner : null });
    }
    out.push(list);
    next = advance;
  }
  return out;
}
function tourMatch_(event, id) {
  const m = tourRounds_(event)
    .flat()
    .find((x) => x.id === id);
  if (!m || !m.playable) throw new Error('対戦情報を確認できませんでした。');
  return m;
}
function tourInvalidate_(event, id) {
  let [r, n] = id.split('-').map(Number);
  while (r < Math.log2(event.slots.length)) {
    const key = r + '-' + n;
    delete event.results[key];
    delete event.pending[key];
    delete event.decks[key];
    r++;
    n = Math.floor(n / 2);
  }
}
// Archive removes the private player name and hidden deck data before the public archive exists.
// An opted-out deck is not present in the returned API response or the archived row.
function tourArchive_(event) {
  const hidden = new Set(event.players.filter((x) => x.hideDeck).map((x) => x.id));
  for (const match of Object.values(event.decks))
    for (const id of Object.keys(match)) if (hidden.has(id)) delete match[id];
  event.players = event.players.map((p) => ({ id: p.id, name: p.anonymous ? '新米園長' : p.name }));
  event.pending = {};
  event.phase = 'finished';
  event.finishedAt = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
}
function tourPublic_(event) {
  if (!event) return null;
  return {
    id: event.id,
    number: event.number,
    title: event.title,
    date: event.date,
    prize: event.prize,
    rules: event.rules,
    phase: event.phase,
    players: event.players.map((p) => ({ id: p.id, name: p.name })),
    slots: event.slots,
    results: event.results,
    pending: event.pending,
    decks: event.decks,
    finishedAt: event.finishedAt,
    rev: event.rev,
  };
}
function tourRead_(e) {
  const rows = tourEvents_(),
    current = tourCurrent_(rows),
    archiveId = String(e.parameter.archive || '');
  const archive = archiveId
    ? rows.find((x) => x.event.id === archiveId && x.event.phase === 'finished')
    : null;
  const data = {
    api: 1,
    receiptApi: 1,
    webAdmin: tourWebAdminEnabled_(),
    current: current
      ? tourPublic_(current.event)
      : rows.length
        ? null
        : tourPublic_(tourNew_(1, 'first-tournament')),
    past: rows
      .filter((x) => x.event.phase === 'finished')
      .reverse()
      .map((x) => ({
        id: x.event.id,
        title: x.event.title,
        date: x.event.date,
        finishedAt: x.event.finishedAt,
        count: x.event.players.length,
      })),
    archive: archive ? tourPublic_(archive.event) : null,
  };
  const receipt = String(e.parameter.receipt || '');
  if (/^[a-f0-9]{32}$/.test(receipt)) {
    const raw = CacheService.getScriptCache().get('tour_receipt_' + receipt);
    if (raw)
      try {
        data.receipt = JSON.parse(raw);
      } catch (err) {}
  }
  const callback = String(e.parameter.callback || '');
  if (!/^zooTourReceive_[a-f0-9]{24}$/.test(callback))
    return ContentService.createTextOutput('Invalid callback');
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return ContentService.createTextOutput('window.' + callback + '(' + json + ');').setMimeType(
    ContentService.MimeType.JAVASCRIPT
  );
}
function tourResult_(title, msg) {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><base target="_top"><style>body{background:#f4f7ed;color:#284333;font:16px/1.7 system-ui,sans-serif;margin:0}.card{max-width:440px;margin:8vh auto;background:white;border:2px solid #d5e3bd;border-radius:18px;padding:28px;text-align:center}a{display:block;background:#487b52;color:white;padding:12px;border-radius:10px;text-decoration:none}</style></head><body><main class="card"><h1>' +
      esc(title) +
      '</h1><p>' +
      esc(msg) +
      '</p><p>元の大会ページに戻ると表示が更新されます。</p><a href="' +
      TOUR_ORIGIN +
      '">大会ページへ</a></main></body></html>'
  ).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
// Receipts contain only a result message; no player key, private data or sheet ID.
function tourWriteReceipt_(p, ok, message) {
  const id = String(p?.receipt || '');
  if (!/^[a-f0-9]{32}$/.test(id)) return;
  try {
    CacheService.getScriptCache().put(
      'tour_receipt_' + id,
      JSON.stringify({ ok, message: String(message).slice(0, 300) }),
      300
    );
  } catch (err) {}
}
function tourPost_(p) {
  const msg = tourMutate_(p);
  tourWriteReceipt_(p, true, msg);
  return tourResult_('処理が完了しました', msg);
}
function tourLogAdmin_(action, event) {
  try {
    const ss = sheet_().getParent(),
      sh = ss.getSheetByName('TournamentOperations') || ss.insertSheet('TournamentOperations');
    if (!sh.getLastRow()) {
      sh.appendRow(['日時', '大会ID', '操作', '更新版']);
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date(), event.id, action, event.rev]);
  } catch (err) {
    console.warn('大会操作履歴を記録できませんでした。');
  }
}
// Community self-management is intentionally open. Phase, revision and explicit
// confirmation guard against accidental changes; they are NOT authentication.
function tourMutate_(p) {
  const action = String(p.action),
    admin = action.startsWith('tourAdmin');
  if (admin && (!tourWebAdminEnabled_() || p.confirmed !== true))
    throw new Error('大会運営メニューから操作内容をご確認ください。');
  const cache = CacheService.getScriptCache(),
    rate = (admin ? 'tour_admin_write_' : 'tour_write_') + Math.floor(Date.now() / 60000),
    n = Number(cache.get(rate) || 0);
  if (n >= (admin ? 18 : 40))
    throw new Error('受付が集中しています。少し時間をおいてお試しください。');
  cache.put(rate, String(n + 1), 120);
  const rows = tourEvents_(),
    current = tourCurrent_(rows);
  if (action === 'tourAdminCreate') {
    if (current || !rows.length || p.eventId !== '' || p.rev !== 0)
      throw new Error('現在の大会情報をご確認ください。');
    const event = tourNew_(Math.max(...rows.map((x) => x.event.number)) + 1);
    tourSave_(null, event);
    tourLogAdmin_(action, event);
    return '大会を作成しました。大会情報を編集してから参加受付を開始できます。';
  }
  const event = current ? current.event : !rows.length ? tourNew_(1, 'first-tournament') : null;
  if (!event || p.eventId !== event.id)
    throw new Error('対象の大会が変わりました。ページを更新してください。');
  const row = current ? current.row : null;
  if (admin && p.rev !== event.rev)
    throw new Error('大会情報が更新されました。ページを更新して、もう一度操作してください。');
  let msg = '';
  const matchId = String(p.match || ''),
    winner = String(p.winner || '');
  switch (action) {
    case 'tourEntry': {
      if (event.phase !== 'open') throw new Error('現在は参加受付期間外です。');
      const id = tourUuid_(p.playerId),
        token = tourToken_(p.token),
        name = tourName_(p.name);
      const existing = event.players.find((x) => x.id === id);
      if (existing && tourEqual_(existing.tokenHash, tourHash_(token)))
        return 'すでに参加登録が完了しています。';
      if (existing || event.players.some((x) => tourNormalize_(x.name) === tourNormalize_(name)))
        throw new Error('同じ園長名の登録があります。運営者へご相談ください。');
      if (event.players.length >= TOUR_MAX) throw new Error('参加人数の上限に達しました。');
      event.players.push({
        id,
        name,
        hideDeck: p.hideDeck === true,
        anonymous: p.anonymous === true,
        tokenHash: tourHash_(token),
      });
      msg = '参加登録が完了しました。';
      break;
    }
    case 'tourPreferences': {
      if (event.phase === 'finished') throw new Error('大会は終了しています。');
      const player = tourPlayer_(event, p);
      player.hideDeck = p.hideDeck === true;
      player.anonymous = p.anonymous === true;
      msg = '終了後の表示設定を保存しました。';
      break;
    }
    case 'tourWithdraw': {
      if (!['open', 'closed', 'preparing'].includes(event.phase))
        throw new Error('組み合わせ確定後の取り消しは運営者へご相談ください。');
      const player = tourPlayer_(event, p);
      event.players = event.players.filter((x) => x.id !== player.id);
      msg = '参加登録を取り消しました。';
      break;
    }
    case 'tourReport':
    case 'tourAdminReport': {
      if (event.phase !== 'running') throw new Error('現在は対戦結果の受付期間外です。');
      const m = tourMatch_(event, matchId);
      if (!admin) {
        const player = tourPlayer_(event, p);
        if (![m.a.id, m.b.id].includes(player.id))
          throw new Error('参加している対戦を選んでください。');
      }
      if (m.approved || m.reported || ![m.a.id, m.b.id].includes(winner))
        throw new Error('報告済み、または勝者を確認できない対戦です。');
      event.pending[matchId] = winner;
      msg = '対戦結果を受け付けました。運営者が確認します。';
      break;
    }
    case 'tourDeck': {
      if (event.phase !== 'running') throw new Error('現在はデッキの登録期間外です。');
      const player = tourPlayer_(event, p),
        m = tourMatch_(event, matchId);
      if (![m.a.id, m.b.id].includes(player.id))
        throw new Error('参加している対戦を選んでください。');
      if (!event.decks[matchId]) event.decks[matchId] = {};
      event.decks[matchId][player.id] = tourDeck_(p.cards);
      msg = '使用デッキを保存しました。';
      break;
    }
    case 'tourAdminMeta': {
      if (event.phase === 'running') throw new Error('対戦開始前に大会情報を設定してください。');
      event.title = tourField_(p.title, 80);
      event.date = tourField_(p.date, 80);
      event.prize = tourField_(p.prize, 80);
      event.rules = tourField_(p.rules, 500);
      msg = '大会情報を更新しました。';
      break;
    }
    case 'tourAdminOpen': {
      if (!['preparing', 'closed'].includes(event.phase))
        throw new Error('受付を開始できる状態ではありません。');
      event.phase = 'open';
      msg = '参加受付を開始しました。';
      break;
    }
    case 'tourAdminClose': {
      if (event.phase !== 'open') throw new Error('参加受付中ではありません。');
      event.phase = 'closed';
      msg = '参加受付を終了しました。';
      break;
    }
    case 'tourAdminRemove': {
      if (event.phase === 'running') throw new Error('組み合わせ確定後は参加者を削除できません。');
      const id = tourUuid_(p.playerId);
      if (!event.players.some((x) => x.id === id))
        throw new Error('参加者を確認できませんでした。');
      event.players = event.players.filter((x) => x.id !== id);
      msg = '参加登録を取り消しました。';
      break;
    }
    case 'tourAdminDraw': {
      if (event.phase !== 'closed')
        throw new Error('参加受付を終了してから組み合わせを決めてください。');
      event.slots = tourDraw_(event.players);
      event.phase = 'running';
      event.results = {};
      event.pending = {};
      event.decks = {};
      msg = 'トーナメントの組み合わせを確定しました。';
      break;
    }
    case 'tourAdminApprove':
    case 'tourAdminReject':
    case 'tourAdminCorrect': {
      if (event.phase !== 'running') throw new Error('大会進行中ではありません。');
      const m = tourMatch_(event, matchId);
      if (action === 'tourAdminApprove') {
        if (!m.reported) throw new Error('未確認の結果がありません。');
        event.results[matchId] = m.reported;
        delete event.pending[matchId];
        msg = '結果を承認しました。';
      }
      if (action === 'tourAdminReject') {
        if (!m.reported) throw new Error('未確認の結果がありません。');
        delete event.pending[matchId];
        msg = '報告を差し戻しました。';
      }
      if (action === 'tourAdminCorrect') {
        if (!m.approved) throw new Error('確定した結果がありません。');
        tourInvalidate_(event, matchId);
        msg = '対戦結果と影響を受ける後続の結果を取り消しました。';
      }
      break;
    }
    case 'tourAdminFinish': {
      const rr = tourRounds_(event),
        final = rr.length ? rr[rr.length - 1][0] : null;
      if (event.phase !== 'running' || !final || !final.approved)
        throw new Error('決勝の結果を確定してから大会を終了してください。');
      tourArchive_(event);
      msg = '大会を終了し、表示設定を反映して過去大会へ移動しました。';
      break;
    }
    default:
      throw new Error('操作を確認できませんでした。');
  }
  tourSave_(row, event);
  if (admin) tourLogAdmin_(action, event);
  return msg;
}

const TIER_RANKS = 'SABCD';
const TIER_INTERVAL = 48 * 60 * 60 * 1000;
const TIER_START = Date.parse('2026-12-21T00:00:00+09:00');
const TIER_TAB = 'ComboTier';

function tierJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON
  );
}
function tierRound_(now) {
  return Math.max(0, Math.floor((now - TIER_START) / TIER_INTERVAL));
}
function tierKey_(cards, counts) {
  if (
    !Array.isArray(cards) ||
    cards.length < 1 ||
    cards.length > 2 ||
    !cards.every((card) => IDS.includes(card))
  ) {
    throw new Error('カードを1種類または2種類選んでください。');
  }
  counts = counts === undefined ? cards.map(() => 1) : counts;
  if (
    !Array.isArray(counts) ||
    counts.length !== cards.length ||
    !counts.every((count) => Number.isInteger(count) && count >= 1 && count <= 99)
  ) {
    throw new Error('枚数は1〜99の整数で入力してください。');
  }
  if (cards.length === 1 && counts[0] < 2)
    throw new Error('1種類だけの場合は2体以上を指定してください。');
  return cards
    .map((card, index) => (counts[index] === 1 ? card : card + '*' + counts[index]))
    .join('+');
}
function tierCounts_(votes) {
  const counts = { up: 0, stay: 0, down: 0 };
  Object.values(votes).forEach((vote) => {
    counts[vote]++;
  });
  return counts;
}
function tierAdvance_(record, round) {
  if (record.round >= round) return record;
  const { up, stay, down } = tierCounts_(record.votes);
  let position = TIER_RANKS.indexOf(record.rank);
  if (up > stay && up > down) position = Math.max(0, position - 1);
  if (down > stay && down > up) position = Math.min(TIER_RANKS.length - 1, position + 1);
  return { ...record, rank: TIER_RANKS[position], round, votes: {} };
}
function tierRecords_(sheet, round) {
  const records = new Map([
    [
      'gorilla+fukurou',
      { cards: ['gorilla', 'fukurou'], counts: [1, 1], rank: 'S', round, votes: {} },
    ],
  ]);
  if (sheet && sheet.getLastRow() > 1) {
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
    for (const [originalKey] of rows) records.delete(originalKey);
    rows.forEach(([originalKey, value], index) => {
      const record = tierAdvance_(JSON.parse(value), round);
      const parts = originalKey.split('+').map((part) => part.split('*'));
      const cards = record.cards || parts.map(([card]) => card);
      const counts = record.counts || parts.map(([, count]) => Number(count || 1));
      records.set(tierKey_(cards, counts), { ...record, cards, counts, row: index + 2 });
    });
  }
  return records;
}
function tierBoard_(records, round) {
  return {
    singleCardCombos: true,
    editWindow: true,
    nextReview: new Date(TIER_START + (round + 1) * TIER_INTERVAL).toISOString(),
    entries: Array.from(records.values(), (record) => ({
      cards: record.cards,
      counts: record.counts,
      rank: record.rank,
      votes: tierCounts_(record.votes),
      updatedAt: record.updatedAt || 0,
      editableUntil: record.updatedAt ? record.updatedAt + EDIT_WINDOW_MS : 0,
    })),
  };
}
function tierRead_() {
  const round = tierRound_(Date.now());
  const sheet = sheet_().getParent().getSheetByName(TIER_TAB);
  return tierJson_(tierBoard_(tierRecords_(sheet, round), round));
}
function tierWrite_(payload) {
  const cards = payload.cards;
  const key = tierKey_(cards, payload.counts);
  const counts = payload.counts === undefined ? cards.map(() => 1) : payload.counts;
  const isEdit = payload.action === 'tierEdit';
  const previousKey = isEdit ? tierKey_(payload.previousCards, payload.previousCounts) : key;
  if (payload.action !== 'tierVote' && cards[0] === cards[1])
    throw new Error('異なるカードを2種類選んでください。');
  const now = Date.now();
  const round = tierRound_(now);
  const book = sheet_().getParent();
  const sheet = book.getSheetByName(TIER_TAB) || book.insertSheet(TIER_TAB);
  if (!sheet.getLastRow()) sheet.appendRow(['組み合わせ', 'Tier・投票（JSON）']);
  const records = tierRecords_(sheet, round);
  let record = records.get(previousKey);
  if (payload.action !== 'tierVote' && !TIER_RANKS.split('').includes(payload.rank))
    throw new Error('Tierを選んでください。');
  if (payload.action === 'tierCreate') {
    if (record) throw new Error('この組み合わせは登録済みです。');
    record = { cards, counts, rank: payload.rank, round, votes: {}, updatedAt: now };
  } else if (isEdit) {
    if (!record) throw new Error('編集中に組み合わせが変更されました。再読み込みしてください。');
    if (!record.updatedAt || now >= record.updatedAt + EDIT_WINDOW_MS)
      throw new Error('編集できる1時間が過ぎました。');
    if (record.updatedAt !== payload.previousUpdatedAt)
      throw new Error('編集中に更新されました。再読み込みしてください。');
    if (previousKey !== key && records.has(key)) throw new Error('この組み合わせは登録済みです。');
    if (previousKey === key && record.rank === payload.rank)
      throw new Error('変更する内容がありません。');
    record = {
      ...record,
      cards,
      counts,
      rank: payload.rank,
      votes: {},
      updatedAt: Math.max(now, record.updatedAt + 1),
    };
  } else {
    if (!record) throw new Error('組み合わせが見つかりません。');
    const { voter, vote } = payload;
    if (!/^[a-f0-9-]{36}$/.test(voter) || !['up', 'stay', 'down'].includes(vote))
      throw new Error('投票内容が無効です。');
    if ((record.rank === 'S' && vote === 'up') || (record.rank === 'D' && vote === 'down'))
      throw new Error('選択できない投票です。');
    if (!Object.hasOwn(record.votes, voter) && Object.keys(record.votes).length >= 500)
      throw new Error('今期の投票受付上限に達しました。');
    record.votes[voter] = vote;
  }
  const { row, ...saved } = record;
  if (row) sheet.getRange(row, 2).setValue(JSON.stringify(saved));
  else sheet.appendRow([previousKey, JSON.stringify(saved)]);
  SpreadsheetApp.flush();
  if (isEdit) records.delete(previousKey);
  records.set(key, saved);
  return tierJson_(tierBoard_(records, round));
}
