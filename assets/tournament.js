(() => {
  'use strict';
  function rounds(state) {
    if (!state.slots.length) return [];
    const known = new Set(state.players.map((p) => p.id));
    const out = [];
    let next = state.slots.map((id) => ({ known: true, id: known.has(id) ? id : null }));
    for (let r = 0; next.length > 1; r++) {
      const list = [],
        advance = [];
      for (let i = 0; i < next.length; i += 2) {
        const a = next[i],
          b = next[i + 1],
          id = r + '-' + i / 2;
        const playable = a.known && b.known && a.id !== null && b.id !== null;
        const bye = a.known && b.known && (a.id === null) !== (b.id === null);
        const candidate = state.results[id],
          pending = state.pending[id];
        const approved = playable && (candidate === a.id || candidate === b.id) ? candidate : null;
        const reported =
          playable && !approved && (pending === a.id || pending === b.id) ? pending : null;
        const winner = bye ? a.id || b.id : approved;
        const settled = Boolean(winner) || (a.known && b.known && !a.id && !b.id);
        list.push({ id, r, n: i / 2, a, b, playable, bye, winner, reported, approved, settled });
        advance.push({ known: settled, id: settled ? winner : null });
      }
      out.push(list);
      next = advance;
    }
    return out;
  }
  const allMatches = (state) => rounds(state).flat();
  const findMatch = (state, id) => allMatches(state).find((m) => m.id === id);
  const unreported = (state) =>
    allMatches(state).filter((m) => m.playable && !m.approved && !m.reported);

  const $ = (id) => document.getElementById(id);
  const MAX = 32;
  // 新規大会の初期値。開催中の大会データとは別です。
  const empty = {
    id: '',
    title: '第1回 ランダムデッキ杯（仮）',
    date: '調整中',
    prize: '検討中',
    rules: '対戦本数・ランダム編成のタイミングなどはDiscordでご案内します。',
    phase: 'preparing',
    players: [],
    slots: [],
    results: {},
    pending: {},
    decks: {},
    rev: 0,
  };
  const cards = Object.entries({
    nezumi: 'ネズミ',
    koumori: 'コウモリ',
    usagi: 'ウサギ',
    mogura: 'モグラ',
    saru: 'サル',
    shirokuma: 'シロクマ',
    taka: 'タカ',
    koala: 'コアラ',
    niwatori: 'ニワトリ',
    inoshishi: 'イノシシ',
    panda: 'パンダ',
    tora: 'トラ',
    fukurou: 'フクロウ',
    lion: 'ライオン',
    gorilla: 'ゴリラ',
    kirin: 'キリン',
    zou: 'ゾウ',
    ringo: 'リンゴ',
    lemon: 'レモン',
    melon: 'メロン',
    pine: 'パイナポー',
    budou: 'ブドウ',
    suika: 'スイカ',
  });
  const cardNames = new Map(cards);
  const endpoint = window.ZOO_DECK_CONFIG?.endpoint || '';
  const node = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const clear = (e) => {
    e.replaceChildren();
    return e;
  };
  const btn = (text, fn, cls = 'tour-secondary') => {
    const b = node('button', text, 'tour-btn ' + cls);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const status = (message) => {
    $('tourFeedback').textContent = message;
  };
  function option(select, value, label) {
    const o = node('option', label);
    o.value = value;
    select.append(o);
  }
  const phaseLabels = {
    preparing: '開催準備中',
    open: '参加受付中',
    closed: '参加受付終了',
    running: '対戦進行中',
    finished: '大会終了',
  };
  const hex = (n) =>
    Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) =>
      x.toString(16).padStart(2, '0')
    ).join('');
  let state = empty,
    connected = false,
    hasCurrent = true,
    past = [],
    pendingRead = false,
    entryEvent = '',
    archiveSignature = '',
    hasRendered = false,
    webAdmin = false,
    receiptApi = false,
    busy = false,
    metaSignature = '',
    writeEpoch = 0;
  function key() {
    return 'zoo-tournament-participant-v2-' + state.id;
  }
  function identity() {
    try {
      return JSON.parse(localStorage.getItem(key()) || 'null');
    } catch {
      return null;
    }
  }
  function saveIdentity(user) {
    localStorage.setItem(key(), JSON.stringify(user));
  }
  function registered() {
    const u = identity();
    return u && state.players.some((p) => p.id === u.id) ? u : null;
  }
  function name(id, source = state) {
    return source.players.find((p) => p.id === id)?.name || '未定';
  }
  function roundName(index, total) {
    if (index === total - 1) return '決勝';
    if (index === total - 2) return '準決勝';
    return index + 1 + '回戦';
  }
  function matchName(m, total, source = state) {
    return (
      roundName(m.r, total) +
      '・第' +
      (m.n + 1) +
      '試合：' +
      name(m.a.id, source) +
      ' / ' +
      name(m.b.id, source)
    );
  }
  function jsonp(archive = '', receipt = '') {
    return new Promise((resolve, reject) => {
      if (!endpoint) {
        reject(Error('API未設定'));
        return;
      }
      const callback = 'zooTourReceive_' + hex(12),
        script = document.createElement('script'),
        url = new URL(endpoint);
      let settled = false,
        timer;
      const done = (error, data) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        delete window[callback];
        script.remove();
        error ? reject(error) : resolve(data);
      };
      url.searchParams.set('action', 'tourRead');
      url.searchParams.set('callback', callback);
      url.searchParams.set('ts', Date.now());
      if (archive) url.searchParams.set('archive', archive);
      if (receipt) url.searchParams.set('receipt', receipt);
      window[callback] = (data) =>
        data?.api === 1 && Array.isArray(data.past)
          ? done(null, data)
          : done(Error('大会API未設定'));
      script.src = url.toString();
      script.onerror = () => done(Error('通信エラー'));
      script.onload = () => {
        if (!settled) done(Error('大会API未設定'));
      };
      timer = setTimeout(() => done(Error('通信タイムアウト')), 12000);
      document.head.append(script);
    });
  }
  function applyData(d, force = false) {
    const old = state.id + ':' + state.rev + ':' + connected + ':' + webAdmin;
    state = d.current || { ...empty, title: '次回大会は準備中' };
    hasCurrent = Boolean(d.current);
    connected = true;
    past = d.past;
    webAdmin = d.webAdmin === true;
    receiptApi = d.receiptApi === 1;
    if (
      force ||
      !hasRendered ||
      old !== state.id + ':' + state.rev + ':' + connected + ':' + webAdmin
    )
      render();
    renderPast();
    $('tourConnection').hidden = true;
  }
  async function refresh(force = false) {
    if (pendingRead || busy) return;
    pendingRead = true;
    const epoch = writeEpoch;
    try {
      const d = await jsonp();
      if (!busy && epoch === writeEpoch) applyData(d, force);
    } catch (e) {
      if (busy || epoch !== writeEpoch) return;
      connected = false;
      $('tourConnection').hidden = false;
      $('tourConnection').textContent =
        '大会情報を取得できませんでした。受付状況はDiscordでもご確認ください。';
      if (!hasRendered || force) {
        render();
        renderPast();
      } else {
        disableWrites();
        renderAdmin();
      }
    } finally {
      pendingRead = false;
    }
  }
  function disableWrites() {
    for (const id of ['tourEntry', 'tourReport', 'tourDeckForm', 'tourAdminControls'])
      $(id)
        .querySelectorAll('input,button,select')
        .forEach((e) => (e.disabled = true));
    $('tourWithdraw').disabled = true;
  }
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function post(payload) {
    if (!connected || busy) {
      status('大会情報の更新中です。少しお待ちください。');
      return false;
    }
    if (!receiptApi) {
      status('大会の受付機能は準備中です。');
      return false;
    }
    const receipt = hex(16);
    busy = true;
    writeEpoch++;
    disableWrites();
    status('処理中です。少しお待ちください。');
    // The endpoint may redirect across origins; the random receipt is checked through
    // the read API rather than attempting to read the opaque POST response.
    fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      body: new URLSearchParams({ payload: JSON.stringify({ ...payload, receipt }) }),
    }).catch(() => {});
    (async () => {
      let latest = null,
        result = null;
      try {
        for (let i = 0; i < 8; i++) {
          await pause(i === 0 ? 1000 : 2000);
          try {
            latest = await jsonp('', receipt);
            if (latest.receipt) {
              result = latest.receipt;
              break;
            }
          } catch (e) {}
        }
      } finally {
        busy = false;
        if (latest) applyData(latest, true);
        else {
          connected = false;
          render();
          refresh(true);
        }
        status(
          result
            ? result.message
            : '処理結果を確認できませんでした。表示を更新してからご確認ください。'
        );
      }
    })();
    return true;
  }
  function participant(action, extra = {}) {
    const u = registered();
    if (!u) {
      status('参加登録を行った端末から操作してください。');
      return false;
    }
    return post({ action, eventId: state.id, playerId: u.id, token: u.token, ...extra });
  }
  function slotRow(slot, match, source) {
    const row = node('div', undefined, 'tour-slot');
    if (!slot.known || !slot.id) row.classList.add('tour-slot-pending');
    if (slot.id && match.winner === slot.id) row.classList.add('tour-slot-next');
    const label = !slot.known ? '結果待ち' : slot.id ? name(slot.id, source) : '不戦枠';
    row.append(node('span', label, 'tour-slot-name'));
    return row;
  }
  function renderBracket(root, source) {
    clear(root);
    const list = rounds(source);
    if (!list.length) {
      root.style.removeProperty('--bracket-height');
      root.append(node('p', '組み合わせは参加受付終了後に発表します。', 'tour-empty-bracket'));
      return;
    }
    root.style.setProperty(
      '--bracket-height',
      Math.max(216, list[0].length * 107 + Math.max(0, list[0].length - 1) * 13) + 'px'
    );
    for (const [r, matches] of list.entries()) {
      const col = node('div', undefined, 'tour-round'),
        heading = node('div', roundName(r, list.length), 'tour-round-title'),
        body = node('div', undefined, 'tour-round-body');
      for (const match of matches) {
        const card = node('article', undefined, 'tour-match'),
          label = node('div', undefined, 'tour-match-label');
        label.append(
          node('span', '第' + (match.n + 1) + '試合'),
          node(
            'span',
            match.bye
              ? '不戦通過'
              : match.approved
                ? '確定'
                : match.reported
                  ? '確認待ち'
                  : match.playable
                    ? '対戦可能'
                    : '組み合わせ待ち',
            'tour-match-wait'
          )
        );
        card.append(label, slotRow(match.a, match, source), slotRow(match.b, match, source));
        body.append(card);
      }
      col.append(heading, body);
      root.append(col);
    }
  }
  function renderDecks(root, source) {
    clear(root);
    const rows = rounds(source),
      records = [];
    for (const m of rows.flat())
      for (const id of [m.a.id, m.b.id]) {
        const deck = source.decks?.[m.id]?.[id];
        if (!Array.isArray(deck) || deck.length !== 6) continue;
        const row = node('div', undefined, 'tour-deck-record');
        row.append(
          node(
            'strong',
            roundName(m.r, rows.length) + '・第' + (m.n + 1) + '試合　' + name(id, source)
          ),
          node('div', deck.map((x) => cardNames.get(x) || '—').join(' / '))
        );
        records.push(row);
      }
    if (records.length) {
      root.append(node('h3', '使用デッキ', 'tour-deck-list-title'), ...records);
    }
  }
  function renderEntry() {
    const form = $('tourEntry'),
      u = registered(),
      previous = identity();
    if (entryEvent !== state.id) {
      entryEvent = state.id;
      form.reset();
      if (previous) {
        form.elements.hideDeck.checked = Boolean(previous.hideDeck);
        form.elements.anonymous.checked = Boolean(previous.anonymous);
      }
    }
    const canEnter =
      connected && hasCurrent && state.phase === 'open' && state.players.length < MAX;
    const canPrefs = connected && Boolean(u) && hasCurrent && state.phase !== 'finished';
    form.elements.name.disabled = !canEnter || Boolean(u);
    if (u) form.elements.name.value = name(u.id);
    form.elements.hideDeck.disabled = form.elements.anonymous.disabled = !(canEnter || canPrefs);
    $('tourEntryButton').disabled = !(canEnter || canPrefs);
    $('tourEntryButton').textContent = u ? '表示設定を保存' : '参加登録する';
    $('tourWithdraw').hidden = !u || !['preparing', 'open', 'closed'].includes(state.phase);
    $('tourWithdraw').disabled = !connected;
    $('tourEntryHint').textContent = u
      ? 'この端末で参加登録済みです。大会終了前まで表示設定を変更できます。'
      : canEnter
        ? '登録した端末から対戦結果・使用デッキの登録ができます。'
        : state.phase === 'open' && state.players.length >= MAX
          ? '参加人数の上限（32名）に達しました。'
          : '参加受付開始までお待ちください。';
    clear($('tourRoster'));
    for (const p of state.players) $('tourRoster').append(node('li', p.name));
    $('tourRosterEmpty').hidden = state.players.length > 0;
    $('tourRosterCount').textContent = '（' + state.players.length + '名）';
    $('tourCount').textContent = state.players.length + '名登録 / 最大' + MAX + '名';
  }
  function playerMatches() {
    const u = registered();
    return connected && u && state.phase === 'running'
      ? allMatches(state).filter((m) => m.playable && [m.a.id, m.b.id].includes(u.id))
      : [];
  }
  function renderWinner() {
    const select = $('tourWinner'),
      prior = select.value;
    clear(select);
    option(select, '', '勝者を選択');
    const m = playerMatches().find(
      (x) => x.id === $('tourMatch').value && !x.approved && !x.reported
    );
    if (m) {
      for (const id of [m.a.id, m.b.id]) option(select, id, name(id));
      if ([m.a.id, m.b.id].includes(prior)) select.value = prior;
    }
    select.disabled = !m;
    $('tourReport').querySelector('button').disabled = !m || !select.value;
  }
  function renderReport() {
    const available = playerMatches().filter((m) => !m.approved && !m.reported),
      select = $('tourMatch'),
      previous = select.value;
    clear(select);
    option(select, '', available.length ? '対戦を選択' : '報告できる対戦はありません');
    const total = rounds(state).length;
    for (const m of available) option(select, m.id, matchName(m, total));
    if (available.some((m) => m.id === previous)) select.value = previous;
    else if (available.length === 1) select.value = available[0].id;
    select.disabled = !available.length;
    renderWinner();
    $('tourReportHint').textContent = available.length
      ? '勝者を選んで報告してください。'
      : !registered()
        ? '参加登録した端末から結果を報告できます。'
        : '組み合わせ・結果確認の状況に応じて報告できる対戦が表示されます。';
  }
  function renderDeckChoices(loadExisting = false) {
    const m = playerMatches().find((x) => x.id === $('tourDeckMatch').value),
      u = registered(),
      root = $('tourDeckCards');
    const existing = m && u ? state.decks?.[m.id]?.[u.id] : null;
    const selects = [...root.querySelectorAll('select')];
    if (!selects.length) {
      for (let i = 0; i < 6; i++) {
        const label = node('label', 'カード' + (i + 1)),
          select = node('select');
        select.required = true;
        select.name = 'card' + i;
        option(select, '', '選択');
        for (const [id, n] of cards) option(select, id, n);
        label.append(select);
        root.append(label);
        select.addEventListener('change', () => renderDeckChoices(false));
      }
    }
    const list = [...root.querySelectorAll('select')];
    list.forEach((s, i) => {
      s.disabled = !m;
      if (loadExisting) s.value = existing?.[i] || '';
    });
    const values = list.map((s) => s.value);
    $('tourDeckSave').disabled =
      !m || values.some((x) => !cardNames.has(x)) || new Set(values).size !== 6;
  }
  function renderDeckForm() {
    const matches = playerMatches(),
      s = $('tourDeckMatch'),
      prev = s.value;
    clear(s);
    option(s, '', matches.length ? '対戦を選択' : '登録できる対戦はありません');
    const total = rounds(state).length;
    for (const m of matches) option(s, m.id, matchName(m, total));
    if (matches.some((m) => m.id === prev)) s.value = prev;
    else if (matches.length === 1) s.value = matches[0].id;
    s.disabled = !matches.length;
    renderDeckChoices(s.value !== prev || !$('tourDeckCards').children.length);
  }
  function renderPast() {
    const signature = past.map((x) => x.id).join('|');
    $('tourPastStatus').textContent =
      !connected && !past.length
        ? '大会情報に接続後、過去大会を表示します。'
        : past.length
          ? ''
          : 'まだ過去大会はありません。';
    if (signature === archiveSignature && $('tourPastList').children.length === past.length) return;
    archiveSignature = signature;
    const root = clear($('tourPastList'));
    for (const p of past) {
      const details = node('details', undefined, 'tour-archive'),
        sum = node('summary', p.title);
      sum.append(node('span', p.date + ' ／ ' + p.count + '名', 'tour-archive-meta'));
      const body = node('div');
      details.append(sum, body);
      let loaded = false,
        loading = false;
      details.addEventListener('toggle', async () => {
        if (!details.open || loaded || loading) return;
        loading = true;
        body.replaceChildren(node('p', '大会詳細を読み込み中…', 'small'));
        try {
          const d = await jsonp(p.id),
            a = d.archive;
          if (!a || a.phase !== 'finished') throw Error('大会が見つかりません');
          clear(body);
          body.append(
            node(
              'p',
              '開催日時：' +
                a.date +
                '　／　参加者：' +
                a.players.length +
                '名　／　終了日：' +
                a.finishedAt,
              'small'
            )
          );
          body.append(node('p', '対戦形式：トーナメント ／ ゲーム内ランダム編成', 'small'));
          if (a.rules) body.append(node('p', a.rules, 'small'));
          const scroll = node('div', undefined, 'tour-bracket-scroll'),
            bracket = node('div', undefined, 'tour-bracket'),
            deckList = node('div');
          scroll.tabIndex = 0;
          scroll.setAttribute('role', 'region');
          scroll.setAttribute('aria-label', '過去大会のトーナメント表');
          scroll.append(bracket);
          body.append(scroll, deckList);
          renderBracket(bracket, a);
          renderDecks(deckList, a);
          loaded = true;
        } catch {
          body.replaceChildren(
            node('p', '大会詳細を取得できませんでした。閉じてもう一度開いてください。', 'small')
          );
        } finally {
          loading = false;
        }
      });
      root.append(details);
    }
  }
  function render() {
    hasRendered = true;
    $('eventTitle').textContent = state.title;
    $('tourEventStatus').textContent = hasCurrent
      ? phaseLabels[state.phase] || '開催準備中'
      : '次回開催準備中';
    $('tourDate').textContent = state.date;
    $('tourPrize').textContent = state.prize;
    $('tourExtraRules').textContent = state.rules;
    $('tourPhase').textContent = phaseLabels[state.phase] || '開催準備中';
    $('tourBracketNote').textContent = state.slots.length
      ? '運営者が対戦結果を確認すると、次のラウンドに反映されます。'
      : '組み合わせを確定すると表示されます。';
    renderEntry();
    renderBracket($('tourBracket'), state);
    renderDecks($('tourDeckList'), state);
    renderReport();
    renderDeckForm();
    renderAdmin();
    if (!connected || busy) disableWrites();
  }
  function admin(action, extra, question) {
    if (!connected || !webAdmin || busy) return false;
    if (!confirm(question)) return false;
    return post({ action, eventId: state.id, rev: state.rev, confirmed: true, ...extra });
  }
  function renderAdmin() {
    const hint = $('tourAdminHint'),
      controls = $('tourAdminControls'),
      meta = $('tourMeta');
    const enabled = connected && webAdmin && receiptApi && !busy;
    controls.hidden = !enabled;
    hint.textContent = enabled
      ? '操作内容を確認してから、大会に反映できます。'
      : busy
        ? '処理中です。'
        : connected
          ? '現在、運営メニューは準備中です。'
          : '大会情報に接続後、運営メニューを利用できます。';
    if (!enabled) return;
    const phase = $('tourAdminPhase'),
      players = $('tourAdminPlayers'),
      matches = $('tourAdminMatches');
    clear(phase);
    clear($('tourAdminRoster'));
    clear($('tourAdminMatchList'));
    meta.hidden = !hasCurrent || state.phase === 'running';
    const sig = JSON.stringify([state.id, state.title, state.date, state.prize, state.rules]);
    if (sig !== metaSignature) {
      metaSignature = sig;
      for (const k of ['title', 'date', 'prize', 'rules']) meta.elements[k].value = state[k];
    }
    for (const e of meta.querySelectorAll('input,button')) e.disabled = meta.hidden;
    function phaseButton(label, action, question, disabled = false) {
      const b = btn(label, () => admin(action, {}, question), 'tour-primary');
      b.disabled = disabled;
      phase.append(b);
    }
    if (!hasCurrent) {
      phaseButton('次の大会を作成', 'tourAdminCreate', '次の大会を作成しますか？');
    } else if (['preparing', 'closed'].includes(state.phase)) {
      phaseButton('参加受付を開始', 'tourAdminOpen', '参加受付を開始しますか？');
      if (state.phase === 'closed')
        phaseButton(
          '組み合わせを確定',
          'tourAdminDraw',
          'ランダムに組み合わせを確定しますか？確定後は参加者を取り消せません。',
          state.players.length < 2
        );
    } else if (state.phase === 'open')
      phaseButton('参加受付を終了', 'tourAdminClose', '参加受付を終了しますか？');
    else if (state.phase === 'running') {
      const final = rounds(state).at(-1)?.[0];
      phaseButton(
        '大会を終了',
        'tourAdminFinish',
        '大会を終了しますか？終了後は結果を変更できません。希望者の名前・デッキの表示設定を反映し、過去大会へ移動します。',
        !final?.approved
      );
      if (!final?.approved)
        phase.append(node('span', '決勝結果の確定後に大会を終了できます。', 'small'));
    }
    players.hidden = !hasCurrent || state.phase === 'running';
    if (!players.hidden) {
      const root = $('tourAdminRoster');
      if (!state.players.length) root.append(node('p', '参加者はまだいません。', 'small'));
      for (const p of state.players) {
        const row = node('div', undefined, 'tour-admin-row'),
          label = node('div');
        label.append(node('strong', p.name));
        row.append(
          label,
          btn('参加取消', () =>
            admin(
              'tourAdminRemove',
              { playerId: p.id },
              p.name + 'さんの参加登録を取り消しますか？'
            )
          )
        );
        root.append(row);
      }
    }
    matches.hidden = !hasCurrent || state.phase !== 'running';
    if (!matches.hidden) {
      const rr = rounds(state),
        root = $('tourAdminMatchList');
      const playable = rr.flat().filter((m) => m.playable);
      if (!playable.length) root.append(node('p', '表示できる対戦はまだありません。', 'small'));
      for (const m of playable) {
        const row = node('div', undefined, 'tour-admin-row'),
          label = node('div'),
          actions = node('div', undefined, 'tour-admin-action-group');
        label.append(
          node('strong', matchName(m, rr.length)),
          node(
            'small',
            m.approved
              ? '確定：' + name(m.approved)
              : m.reported
                ? '確認待ち：' + name(m.reported)
                : '報告待ち'
          )
        );
        if (m.approved)
          actions.append(
            btn('結果を訂正', () =>
              admin(
                'tourAdminCorrect',
                { match: m.id },
                'この対戦と影響を受ける後続対戦の結果・登録デッキを取り消しますか？'
              )
            )
          );
        else if (m.reported)
          actions.append(
            btn(
              '承認',
              () =>
                admin(
                  'tourAdminApprove',
                  { match: m.id },
                  name(m.reported) + 'さんの勝利を承認しますか？'
                ),
              'tour-primary'
            ),
            btn('差し戻す', () =>
              admin('tourAdminReject', { match: m.id }, 'この対戦結果を差し戻しますか？')
            )
          );
        else {
          const s = node('select');
          s.setAttribute('aria-label', matchName(m, rr.length) + 'の勝者');
          option(s, '', '勝者を選択');
          for (const id of [m.a.id, m.b.id]) option(s, id, name(id));
          const b = btn('代理報告', () => {
            if (s.value)
              admin(
                'tourAdminReport',
                { match: m.id, winner: s.value },
                name(s.value) + 'さんの勝利を代理報告しますか？'
              );
          });
          b.disabled = true;
          s.addEventListener('change', () => {
            b.disabled = !s.value;
          });
          actions.append(s, b);
        }
        row.append(label, actions);
        root.append(row);
      }
    }
  }
  $('tourMeta').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      values = {};
    for (const k of ['title', 'date', 'prize', 'rules']) values[k] = form.elements[k].value.trim();
    if (Object.values(values).every(Boolean))
      admin('tourAdminMeta', values, '大会情報を更新しますか？');
  });
  $('tourEntry').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      hideDeck = form.elements.hideDeck.checked,
      anonymous = form.elements.anonymous.checked,
      old = identity(),
      active = registered();
    if (active) {
      try {
        saveIdentity({ ...active, hideDeck, anonymous });
      } catch {}
      participant('tourPreferences', { hideDeck, anonymous });
      return;
    }
    if (state.phase !== 'open' || !connected) return;
    const enteredName = form.elements.name.value.trim();
    if (!enteredName) return;
    try {
      const u = {
        id: old?.id || crypto.randomUUID(),
        token: old?.token || hex(32),
        hideDeck,
        anonymous,
      };
      saveIdentity(u);
      post({
        action: 'tourEntry',
        eventId: state.id,
        playerId: u.id,
        token: u.token,
        name: enteredName,
        hideDeck,
        anonymous,
      });
    } catch {
      status('参加情報を端末に保存できませんでした。ブラウザの保存設定をご確認ください。');
    }
  });
  $('tourWithdraw').addEventListener('click', () => {
    if (confirm('参加登録を取り消しますか？')) participant('tourWithdraw');
  });
  $('tourRefresh').addEventListener('click', () => refresh(true));
  $('tourMatch').addEventListener('change', () => {
    $('tourWinner').value = '';
    renderWinner();
  });
  $('tourWinner').addEventListener('change', renderWinner);
  $('tourReport').addEventListener('submit', (e) => {
    e.preventDefault();
    const m = playerMatches().find(
      (x) => x.id === $('tourMatch').value && !x.approved && !x.reported
    );
    const winner = $('tourWinner').value;
    if (m && [m.a.id, m.b.id].includes(winner)) participant('tourReport', { match: m.id, winner });
  });
  $('tourDeckMatch').addEventListener('change', () => renderDeckChoices(true));
  $('tourDeckForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const deck = [...$('tourDeckCards').querySelectorAll('select')].map((s) => s.value);
    if (deck.length === 6 && new Set(deck).size === 6 && deck.every((x) => cardNames.has(x)))
      participant('tourDeck', { match: $('tourDeckMatch').value, cards: deck });
  });
  window.addEventListener('focus', () => refresh());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 25000);
  render();
  refresh(true);
})();
