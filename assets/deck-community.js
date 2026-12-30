(() => {
  'use strict';
  const t = (text) => window.ZOO_KO?.t(text) ?? text;
  const korean = document.documentElement.lang === 'ko';
  const $ = (id) => document.getElementById(id);
  const source = window.ZOO_WIKI.cards.map((c) => korean ? window.ZOO_KO.card(c) : ({ ...c }));
  const cards = new Map(source.map((c) => [c.slug, c]));
  // 初期編成の6枚。カードの識別名は data/wiki-data.js の slug を使います。
  const initial = ['nezumi', 'koumori', 'saru', 'usagi', 'shirokuma', 'ringo'];
  const fields = [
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
  const labels = {
    concept: t('特徴・勝ち筋'),
    early: t('序盤'),
    mid: t('中盤'),
    late: t('終盤'),
    combo: t('コンボ'),
    counter: t('苦手な相手・対策'),
  };
  const key = 'zoo-deck-draft-v1';
  // 自動保存はカード識別子6枠だけ。明示的な下書きとは別のキーを使う。
  const selectionKey = 'zoo-deck-selection-v1';
  let savedDraft = null;
  let slots = initial.slice(),
    roles = Array(6).fill(''),
    active = 0,
    posts = [],
    postLimit = 5,
    hasList = false;
  const form = $('deckForm'),
    status = $('deckStatus');
  const endpoint = window.ZOO_DECK_CONFIG?.endpoint || '';
  const make = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  };
  const deckImages = window.CARD_IMAGES || {};
  function icon(id, lazy = false) {
    const c = cards.get(id);
    if (!c) return make('span', 'deck-empty', '＋');
    if (!deckImages[id]) return make('span', 'deck-missing', c.name);
    const el = make('img', 'deck-icon');
    el.alt = c.name;
    el.title = c.name;
    el.width = 122;
    el.height = 122;
    el.decoding = 'async';
    if (lazy) el.loading = 'lazy';
    el.src = deckImages[id];
    el.draggable = false;
    el.style.backgroundImage = 'none';
    el.style.aspectRatio = '1';
    el.style.maxWidth = '122px';
    el.style.objectFit = 'contain';
    el.style.height = 'auto';
    el.style.display = 'block';
    el.onerror = () => el.replaceWith(make('span', 'deck-missing', c.name));
    return el;
  }
  const finder = !!$('finderCards');
  // 五角形の項目。保存済みの評価と対応するため、順番は変えないでください。
  const axes = [t('攻撃'), t('防御'), t('奇襲'), t('制圧'), t('見栄え')];
  const hints = [
    t('相手の城を攻める力'),
    t('自分の城を守る力'),
    t('不意を突く力'),
    t('盤面を押さえる力'),
    t('並べたときの好み'),
  ];
  const isRadar = (a) =>
    Array.isArray(a) &&
    a.length === 5 &&
    Array.from(a).every((v) => Number.isInteger(v) && v >= 1 && v <= 5);
  function radar(values) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 224 194');
    svg.setAttribute('class', 'deck-radar');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', axes.map((name, i) => name + ' ' + values[i]).join('、'));
    function draw(tag, attrs) {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      svg.append(el);
      return el;
    }
    function point(i, r) {
      const a = (i * 2 * Math.PI) / 5;
      return [112 + r * Math.sin(a), 102 - r * Math.cos(a)];
    }
    const points = (scores) => scores.map((n, i) => point(i, n * 13).join(',')).join(' ');
    for (let n = 5; n > 0; n--)
      draw('polygon', {
        points: points(axes.map(() => n)),
        fill: n === 5 ? '#f5faf4' : 'none',
        stroke: '#c8d9cc',
      });
    axes.forEach((label, i) => {
      const [x, y] = point(i, 65);
      draw('line', { x1: 112, y1: 102, x2: x, y2: y, stroke: '#c8d9cc' });
      const [tx, ty] = point(i, 84);
      draw('text', {
        x: tx,
        y: ty + 5,
        'text-anchor': 'middle',
        'font-size': 15,
        'font-weight': 650,
        fill: '#284c38',
      }).textContent = label + values[i];
    });
    draw('polygon', {
      points: points(values),
      fill: '#4eaa7861',
      stroke: '#23744f',
      'stroke-width': 2.5,
    });
    values.forEach((v, i) => {
      const [cx, cy] = point(i, v * 13);
      draw('circle', { cx, cy, r: 3.5, fill: '#195c3f' });
    });
    return svg;
  }
  const ratingToggle = $('addRadar'),
    ratingInputs = [];
  function ratingValues() {
    return ratingInputs.map((el) => Number(el.value));
  }
  function syncRating(values) {
    if (!ratingToggle) return;
    if (values !== undefined) {
      ratingToggle.checked = isRadar(values);
      ratingInputs.forEach((el, i) => (el.value = ratingToggle.checked ? values[i] : 3));
    }
    $('ratingPanel').hidden = !ratingToggle.checked;
    $('ratingPreview').replaceChildren(radar(ratingValues()));
    ratingInputs.forEach((el) => (el.nextElementSibling.textContent = el.value));
  }
  if (ratingToggle) {
    axes.forEach((name, i) => {
      const row = make('label', 'rate-row'),
        caption = make('span', '', name);
      caption.append(make('small', '', hints[i]));
      const input = make('input');
      input.type = 'range';
      input.min = '1';
      input.max = '5';
      input.step = '1';
      input.value = '3';
      input.setAttribute('aria-label', name);
      input.oninput = () => syncRating();
      ratingInputs.push(input);
      row.append(caption, input, make('b'));
      $('ratingControls').append(row);
    });
    ratingToggle.onchange = () => syncRating();
    syncRating(null);
  }
  function normalizeSlots(value) {
    if (!Array.isArray(value) || value.length !== 6) return null;
    const seen = new Set();
    return value.map(id => {
      if (!cards.has(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
  }
  function sameSlots(a, b) {
    return Boolean(a && b && a.length === b.length && a.every((id, i) => id === b[i]));
  }
  function readStorage(storageKey) {
    try {
      const value = localStorage.getItem(storageKey);
      return value === null ? null : JSON.parse(value);
    } catch { return null; }
  }
  function saveSelection(force = false) {
    // 公開投稿の編集中は個人の前回編成を上書きしない。
    if (!form || (editing && !force)) return;
    try { localStorage.setItem(selectionKey, JSON.stringify(slots)); } catch {}
  }
  function showDraftControl() {
    const button = $('restoreDeckDraft');
    if (button) button.hidden = !normalizeSlots(savedDraft?.cards) || Boolean(editing);
  }
  function choose(id, target = active) {
    if (!cards.has(id)) return;
    const old = slots.indexOf(id);
    if (old !== -1 && old !== target) {
      [slots[old], slots[target]] = [slots[target], slots[old]];
      [roles[old], roles[target]] = [roles[target], roles[old]];
    } else if (old !== target) {
      slots[target] = id;
      roles[target] = '';
    }
    const empty = slots.indexOf(null);
    active = empty >= 0 ? empty : (target + 1) % 6;
    if (old !== target) saveSelection();
    render();
  }
  function render() {
    const root = $('deckSlots');
    root.replaceChildren();
    slots.forEach((id, i) => {
      const wrap = make('div', 'deck-slot');
      const b = make('button', i === active ? 'active' : '');
      b.type = 'button';
      b.setAttribute('aria-label', id ? cards.get(id).name : t('空の編成枠'));
      b.setAttribute('aria-pressed', String(i === active));
      b.append(icon(id));
      b.draggable = Boolean(id);
      b.addEventListener('click', () => {
        active = i;
        render();
      });
      b.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', id);
      });
      b.addEventListener('dragover', (e) => e.preventDefault());
      b.addEventListener('drop', (e) => {
        e.preventDefault();
        choose(e.dataTransfer.getData('text/plain'), i);
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          slots[i] = null;
          roles[i] = '';
          active = i;
          saveSelection();
          render();
        }
      });
      const inp = make('input');
      inp.type = 'text';
      inp.placeholder = t('役割');
      inp.maxLength = 80;
      inp.value = roles[i];
      inp.setAttribute('aria-label', t('カードの役割'));
      inp.addEventListener('input', () => (roles[i] = inp.value));
      wrap.append(b, inp);
      root.append(wrap);
    });
    const list = $('deckCards');
    list.replaceChildren();
    source.forEach((c) => {
      const b = make('button', 'deck-card' + (slots.includes(c.slug) ? ' used' : ''));
      b.type = 'button';
      b.title = c.name;
      b.setAttribute('aria-label', c.name);
      b.append(icon(c.slug));
      b.draggable = true;
      b.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', c.slug));
      b.addEventListener('click', () => choose(c.slug));
      list.append(b);
    });
  }
  function read() {
    const d = { cards: slots.slice(), roles: roles.slice() };
    for (const f of fields) d[f] = form.elements[f].value.trim();
    if (ratingToggle.checked) d.radar = ratingValues();
    return d;
  }
  function valid(d) {
    return (
      d &&
      Array.isArray(d.cards) &&
      d.cards.length === 6 &&
      d.cards.every((id) => cards.has(id)) &&
      new Set(d.cards).size === 6
    );
  }
  function load(d) {
    if (!d || !Array.isArray(d.cards) || d.cards.length !== 6) return;
    const seen = new Set();
    slots = d.cards.map((id) => {
      if (!cards.has(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
    roles = slots.map((id, i) => (id ? String(d.roles?.[i] || '').slice(0, 80) : ''));
    for (const f of fields)
      form.elements[f].value = String(d[f] || '').slice(0, form.elements[f].maxLength);
    syncRating(d.radarByAdmin ? null : d.radar || null);
    render();
  }
  function canEdit(d) {
    return (
      typeof d.editableUntil === 'number' &&
      Number.isFinite(d.editableUntil) &&
      Date.now() < d.editableUntil
    );
  }
  function showCardInfo(id) {
    const c = cards.get(id);
    if (!c) return;
    const dialog = make('dialog');
    dialog.setAttribute('aria-label', c.name + t('のカード情報'));
    Object.assign(dialog.style, {
      maxWidth: 'min(420px, 90vw)',
      width: '100%',
      boxSizing: 'border-box',
      border: '1px solid #aaa',
      borderRadius: '12px',
      padding: '20px',
      background: 'Canvas',
      color: 'CanvasText',
      maxHeight: '85vh',
      overflow: 'auto',
    });
    const close = make('button', '', t('閉じる'));
    close.type = 'button';
    close.onclick = () => dialog.close();
    const title = make('h3', '', c.name);
    dialog.append(close, title, icon(id));
    const stats = make('dl');
    for (const [label, value] of [
      [t('コスト'), c.cost],
      [t('体力'), c.hp],
      [t('ダメージ'), c.damage],
      [t('毎秒ダメージ'), c.dps],
      [t('移動速度'), c.speed],
    ]) {
      if (value != null && value !== '—') {
        stats.append(make('dt', '', label), make('dd', '', String(value)));
      }
    }
    dialog.append(stats);
    if (c.desc) dialog.append(make('p', '', c.desc));
    if (c.extra && c.extra !== '—') dialog.append(make('p', '', c.extra));
    const link = make('a', '', t('詳しい攻略情報を見る'));
    link.href = korean ? 'ko-cards.html#' + encodeURIComponent(id) : encodeURIComponent(id) + '.html';
    dialog.append(link);
    const search = make('button', '', t('このカードを含むデッキを探す'));
    search.type = 'button';
    search.style.display = 'block';
    search.style.marginTop = '12px';
    search.onclick = () => {
      dialog.close();
      location.href = finderURL(id);
    };
    dialog.append(search);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        const b = dialog.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
          dialog.close();
      }
    });
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
  }
  // 「みんなのデッキ」と「デッキを探す」の共通表示。評価グラフは詳細欄の中です。
  function postView(d, expanded = false) {
    const box = make('article', 'deck-post');
    box.append(
      make('h3', '', d.title || t('無題')),
      make(
        'p',
        'deck-meta',
        [d.author || t('匿名'), d.version ? 'Ver. ' + d.version : '', d.publishedAt || '']
          .filter(Boolean)
          .join(' / ')
      )
    );
    const row = make('div', 'deck-slots deck-post-cards');
    d.cards.forEach((id) => {
      const c = make('div', 'deck-slot');
      const b = make('button');
      b.type = 'button';
      b.title = cards.get(id).name + t('のカード情報を見る');
      b.setAttribute('aria-label', b.title);
      b.append(icon(id, !expanded));
      b.onclick = () => showCardInfo(id);
      c.append(b);
      row.append(c);
    });
    box.append(row);
    if (finder) box.querySelector('.deck-meta').append(t(' ／ 平均コスト ') + avg(d).toFixed(1));
    const detail = make('details', 'deck-post-details');
    detail.open = expanded;
    detail.append(make('summary', '', t('デッキ詳細を見る')));
    if (isRadar(d.radar)) {
      const figure = make('figure', 'post-radar');
      figure.append(
        radar(d.radar),
        make('figcaption', '', d.radarByAdmin ? t('管理人の評価') : t('投稿者の評価'))
      );
      detail.append(figure);
    }
    if (d.roles?.some(Boolean)) {
      detail.append(make('h4', '', t('カードの役割')));
      d.cards.forEach((id, i) => {
        if (d.roles[i])
          detail.append(make('p', '', (cards.get(id)?.name || t('未選択')) + '：' + d.roles[i]));
      });
    }
    for (const [f, label] of Object.entries(labels)) {
      if (d[f]) detail.append(make('h4', '', label), make('p', '', d[f]));
    }
    if (detail.childElementCount === 1)
      detail.append(make('p', 'small', t('詳細コメントはありません。')));
    if (!expanded && window.publishedDecks?.has(d.id)) {
      const permalink = make('a', '', t('このデッキの個別ページ →'));
      permalink.href = 'deck-' + d.id + '.html';
      detail.append(permalink);
    }
    if (d.id && !expanded) {
      const actions = make('div', 'deck-post-tools');
      const edit = make('button', '', t('編集'));
      edit.type = 'button';
      edit.onclick = () => {
        if (!canEdit(d)) {
          edit.hidden = true;
          window.alert(t('編集可能期間（投稿から1時間）が終了しました。'));
          return;
        }
        if (
          !window.confirm(
            t('投稿から1時間以内のみ編集できます。編集は原則として投稿者本人が行ってください。編集履歴は管理人に記録されます。編集しますか？')
          )
        )
          return;
        $('deckIntro').open = true;
        load(d);
        editing = { id: d.id, editableUntil: d.editableUntil };
        showDraftControl();
        $('submitDeck').textContent = t('変更を保存する');
        $('cancelDeckEdit').hidden = false;
        status.textContent = t('編集中：') + (d.title || t('無題'));
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      const del = make('button', '', t('削除申請'));
      del.type = 'button';
      del.onclick = () => {
        const reason = window.prompt(t('削除を希望する理由を入力してください。管理人が確認します。'));
        if (!reason || !reason.trim()) return;
        sendDeck({ action: 'deleteRequest', id: d.id, reason: reason.trim().slice(0, 1000) });
      };
      if (!finder && canEdit(d)) {
        edit.dataset.editUntil = String(d.editableUntil);
        actions.append(edit);
      }
      actions.append(del);
      detail.append(actions);
    }
    box.append(detail);
    return box;
  }
  const currentVersion =
    form?.elements.version.defaultValue.trim() || window.ZOO_WIKI.currentVersion;
  const versionFilter = $('deckVersionFilter');
  const versionOf = (d) => String(d.version || '').trim();
  function updateVersions() {
    const counts = new Map([[currentVersion, 0]]);
    for (const d of posts) {
      const v = versionOf(d);
      counts.set(v, (counts.get(v) || 0) + 1);
    }
    versionFilter.replaceChildren();
    const add = (value, label) => {
      const o = make('option', '', label);
      o.value = value;
      versionFilter.append(o);
    };
    add(
      'v:' + currentVersion,
      'Ver. ' + currentVersion + t('（現行・') + counts.get(currentVersion) + t('件）')
    );
    const older = [...counts.keys()]
      .filter((v) => v && v !== currentVersion)
      .sort((a, b) => b.localeCompare(a, 'ja', { numeric: true }));
    for (const v of older) add('v:' + v, 'Ver. ' + v + '（' + counts.get(v) + t('件）'));
    if (counts.has('')) add('v:', t('バージョン未記入（') + counts.get('') + t('件）'));
    add('all', t('すべてのバージョン（') + posts.length + t('件）'));
    versionFilter.value = 'v:' + currentVersion;
  }
  let expiryTimer;
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    const buttons = [...document.querySelectorAll('[data-edit-until]')];
    const now = Date.now();
    for (const b of buttons) if (Number(b.dataset.editUntil) <= now) b.remove();
    const next = Math.min(
      ...buttons.filter((b) => b.isConnected).map((b) => Number(b.dataset.editUntil))
    );
    if (Number.isFinite(next))
      expiryTimer = setTimeout(scheduleExpiry, Math.max(10, next - Date.now() + 10));
  }
  const selected = new Set();
  // 検索結果とトップページで、一度に表示する件数を分けています。
  const pageSize = finder ? 10 : 5;
  const avg = (d) => d.cards.reduce((sum, id) => sum + Number(cards.get(id).cost), 0) / 6;
  const normalize = (s) =>
    String(s || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96));
  const finderURL = (card) => (korean ? 'ko-find-decks.html' : 'find-decks.html') + (card ? '?card=' + encodeURIComponent(card) : '');
  function resetResults() {
    postLimit = pageSize;
    renderPosts();
  }
  if (finder) {
    const params = new URLSearchParams(location.search);
    for (const id of params.getAll('card'))
      if (cards.has(id) && selected.size < 6) selected.add(id);
    const buttons = source.map((c) => {
      const b = make('button', 'deck-card');
      b.type = 'button';
      b.title = c.name;
      b.setAttribute('aria-label', c.name);
      b.append(icon(c.slug));
      b.onclick = () => {
        if (selected.has(c.slug)) selected.delete(c.slug);
        else if (selected.size < 6) selected.add(c.slug);
        refreshSelection();
      };
      $('finderCards').append(b);
      return b;
    });
    function refreshSelection() {
      buttons.forEach((b, i) => {
        const active = selected.has(source[i].slug);
        b.setAttribute('aria-pressed', String(active));
        b.disabled = !active && selected.size === 6;
      });
      $('selectedNames').textContent = selected.size
        ? [...selected].map((id) => cards.get(id).name).join(' ＋ ')
        : '';
      const url = new URL(location.href);
      url.searchParams.delete('card');
      selected.forEach((id) => url.searchParams.append('card', id));
      history.replaceState(null, '', url);
      resetResults();
    }
    $('clearFinder').onclick = () => {
      selected.clear();
      $('deckSearch').value = '';
      $('sortDeck').value = 'new';
      if (hasList) versionFilter.value = 'v:' + currentVersion;
      refreshSelection();
    };
    $('sortDeck').onchange = resetResults;
    refreshSelection();
  }
  function renderPosts() {
    if (finder && $('filterState')) {
      const filtered = $('deckSearch').value.trim() !== '' || $('sortDeck').value !== 'new' ||
        (hasList && versionFilter.value !== 'v:' + currentVersion);
      $('filterState').textContent = filtered ? t('（設定中）') : '';
      $('clearFinder').parentElement.hidden = !selected.size && !filtered;
    }
    if (!hasList) return;
    const q = finder ? $('deckSearch').value.trim().toLowerCase() : '',
      root = $('deckPosts'),
      v = finder ? versionFilter.value || 'v:' + currentVersion : 'all';
    root.replaceChildren();
    const group = posts.filter((d) => v === 'all' || v === 'v:' + versionOf(d));
    const words = normalize(q).split(/\s+/).filter(Boolean);
    const found = group.filter((d) => {
      if (![...selected].every((id) => d.cards.includes(id))) return false;
      const text = normalize(
        [
          d.title,
          d.author,
          ...Object.keys(labels).map((k) => d[k]),
          ...(d.roles || []),
          ...d.cards.flatMap((id) => [cards.get(id).name, cards.get(id).jaName || ""]),
        ].join(' ')
      );
      return words.every((word) => text.includes(word));
    });
    const sort = $('sortDeck');
    if (sort?.value === 'old') found.reverse();
    if (sort?.value === 'low') found.sort((a, b) => avg(a) - avg(b));
    if (sort?.value === 'high') found.sort((a, b) => avg(b) - avg(a));
    const visible = found.slice(0, postLimit);
    $('listStatus').textContent =
      visible.length +
      t('件表示 / ') +
      found.length +
      t('件（') +
      (sort ? sort.selectedOptions[0].textContent : t('新着順')) +
      '）';
    for (const d of visible) root.append(postView(d));
    if (finder && found.length > visible.length) {
      const more = make(
        'button',
        '',
        t('さらに表示（残り') + (found.length - visible.length) + t('件）')
      );
      more.type = 'button';
      more.className = 'deck-more';
      more.onclick = () => {
        postLimit += 10;
        renderPosts();
      };
      root.append(more);
    }
    scheduleExpiry();
    if (!found.length) {
      const empty = make('p', 'small', t('条件に合うデッキがありません。'));
      if (v !== 'all') {
        const all = make('button', 'use-deck', t('全バージョンで探す'));
        all.type = 'button';
        all.onclick = () => {
          versionFilter.value = 'all';
          resetResults();
        };
        empty.append(' ', all);
      }
      root.append(empty);
    }
  }
  if (finder) versionFilter.onchange = resetResults;
  let editing = null;
  if (form) {
    $('resetDeck').onclick = () => {
      slots = initial.slice();
      roles = Array(6).fill('');
      active = 0;
      syncRating(null);
      saveSelection();
      render();
    };
    $('clearDeck').onclick = () => {
      slots = Array(6).fill(null);
      roles = Array(6).fill('');
      active = 0;
      syncRating(null);
      saveSelection();
      render();
    };
    $('previewDeck').onclick = () => {
      const d = read();
      $('previewContent').replaceChildren(postView(d, true));
      $('deckPreview').hidden = false;
      $('deckPreview').scrollIntoView({ block: 'nearest' });
    };
    $('saveDeck').onclick = () => {
      try {
        const draft = read();
        localStorage.setItem(key, JSON.stringify(draft));
        savedDraft = draft;
        saveSelection(true);
        showDraftControl();
        status.textContent = t('この端末に下書きを保存しました。');
      } catch {
        status.textContent = t('下書きの保存に失敗しました。');
      }
    };
    // Explicitly saved drafts remain recoverable even if the later auto-saved lineup differs.
    const restore = $('restoreDeckDraft');
    if (restore) restore.onclick = () => {
      if (!savedDraft || editing) return;
      if (!window.confirm(t('現在の入力内容を保存済みの下書きで置き換えますか？'))) return;
      load(savedDraft);
      saveSelection(true);
      status.textContent = t('保存済みの下書きを復元しました。');
    };
    $('copyDeck').onclick = async () => {
      const d = read();
      if (!valid(d)) {
        status.textContent = t('異なるカードを6枚配置してください。');
        return;
      }
      const url = new URL(location.href);
      url.hash = 'deck=' + encodeURIComponent(JSON.stringify(d));
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = t('共有URLをコピーしました。公開一覧への掲載ではありません。');
      } catch {
        window.prompt(t('共有URLをコピーしてください'), url.href);
      }
    };
  }
  function sendDeck(d) {
    if (!endpoint) {
      status.textContent = t('投稿受付は準備中です。');
      return;
    }
    try {
      sessionStorage.removeItem('zoo-public-decks-cache-v1');
    } catch {}
    const f = make('form');
    f.method = 'POST';
    f.action = endpoint;
    f.target = '_blank';
    const payload = make('input');
    payload.type = 'hidden';
    payload.name = 'payload';
    payload.value = JSON.stringify(d);
    f.append(payload);
    document.body.append(f);
    f.submit();
    f.remove();
    status.textContent =
      t('別タブの処理結果を確認してください。公開一覧は再読み込みすると更新されます。');
  }
  if (form) {
    const cancel = make('button', '', t('編集を終了'));
    cancel.type = 'button';
    cancel.id = 'cancelDeckEdit';
    cancel.hidden = true;
    $('submitDeck').after(cancel);
    cancel.onclick = () => {
      editing = null;
      showDraftControl();
      $('submitDeck').textContent = t('投稿する');
      cancel.hidden = true;
      status.textContent = t('編集モードを終了しました。入力内容は残っています。');
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const d = read();
      if (!valid(d)) {
        status.textContent = t('異なるカードを6枚配置してください。');
        return;
      }
      if (!endpoint) {
        status.textContent = t('投稿受付は準備中です。');
        return;
      }
      if (editing) {
        if (!canEdit(editing)) {
          status.textContent =
            t('編集可能期間（投稿から1時間）が終了しました。編集を終了してください。');
          return;
        }
        sendDeck({ ...d, action: 'edit', id: editing.id });
        return;
      }
      sendDeck({ ...d, action: 'create' });
    };
  }
  if (finder) $('deckSearch').oninput = resetResults;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleExpiry();
  });
  // Reuse the published deck response and read only public Wiki contributions.
  const recentList = $('wiki-recent-list');
  recentList?.addEventListener('latest-clip', renderRecent);
  let recentWiki = [];
  function renderRecent() {
    if (!recentList) return;
    const decks = posts.slice(0, 3).map((deck) => ({
      date: deck.publishedAt || '',
      kind: t('デッキ投稿'),
      label: deck.title || t('無題'),
      author: deck.author || t('匿名'),
      href: '#community-decks',
    }));
    const entries = [...recentWiki, ...decks]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);
    // 動画には日付がないため、未読なら先頭、既読ならPCの末尾に1件確保。
    const clip = recentList.latestClip;
    if (clip) {
      const entry = {
        kind: t('小ネタ動画') + (clip.unread ? ' NEW' : ''),
        label: clip.title,
        author: clip.author,
        href: 'clips.html#clip-' + encodeURIComponent(clip.id),
      };
      entries.splice(clip.unread ? 0 : 2, 0, entry);
      entries.length = Math.min(entries.length, 3);
    }
    const rows = entries.map((entry) => {
      const row = make('li');
      const meta = make('span', 'wiki-recent-meta');
      if (entry.date) {
        const date = make('time', '', entry.date.slice(5, 10).replace('-', '/'));
        date.dateTime = entry.date.slice(0, 10);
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
    recentList.replaceChildren(...rows);
  }
  if (recentList?.latestClip) renderRecent();
  if (recentList && endpoint) {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ action: 'wikiRead', page: 'trivia.html' });
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(t('公開データを取得できません'));
        return response.text();
      })
      .then((body) => {
        const match = body.match(/^window\.zooWikiReceive\(([\s\S]*)\);\s*$/);
        if (!match) return;
        const { articles, edits } = JSON.parse(match[1]);
        recentWiki = [
          ...(Array.isArray(articles)
            ? articles
                .filter((article) => /^[a-f0-9-]{36}$/.test(article.id))
                .map((article) => ({
                  date: article.date || '',
                  kind: t('豆知識の投稿'),
                  label: article.title,
                  href: 'wiki-page.html?id=' + article.id,
                }))
            : []),
          ...(Array.isArray(edits)
            ? edits.map((edit) => ({
                date: edit.date || '',
                kind: t('Wiki編集'),
                label: t('豆知識'),
                href: 'trivia.html',
              }))
            : []),
        ];
        renderRecent();
      })
      .catch(() => {});
  }
  const cacheKey = 'zoo-public-decks-cache-v1';
  const listStatus = $('listStatus');
  const listNotice = make('div', 'small');
  listNotice.setAttribute('role', 'status');
  listStatus.before(listNotice);
  let loadingList = false;

  function displayDecks(data) {
    const previous = versionFilter?.value;
    posts = data
      .filter(valid)
      .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
    if (finder) updateVersions();
    if (finder && hasList && Array.from(versionFilter.options).some((o) => o.value === previous))
      versionFilter.value = previous;
    hasList = true;
    if (finder) versionFilter.disabled = false;
    renderPosts();
    renderRecent();
  }

  async function fetchDecks() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint + '?action=list&scope=finder&ts=' + Date.now(), {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      // Read the existing Apps Script wrapper as data, without executing it.
      const match = (await response.text()).trim().match(/^window\.zooDeckReceive\(([\s\S]*)\);$/);
      if (!match) throw Error('Invalid deck response');
      const data = JSON.parse(match[1]);
      if (!Array.isArray(data)) throw Error('Invalid deck list');
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  // Retain the original transport for browsers that cannot read the redirect via fetch.
  function scriptDecks() {
    return new Promise((resolve, reject) => {
      const script = make('script');
      const timer = setTimeout(fail, 12000);
      function finish() {
        clearTimeout(timer);
        script.remove();
        delete window.zooDeckReceive;
      }
      function fail() {
        finish();
        reject(Error('Deck list unavailable'));
      }
      window.zooDeckReceive = (data) => {
        if (document.currentScript !== script) return;
        if (!Array.isArray(data)) return fail();
        finish();
        resolve(data);
      };
      script.onerror = fail;
      script.onload = () => {
        if (script.isConnected) fail();
      };
      script.src = endpoint + '?action=list&scope=finder&ts=' + Date.now();
      document.head.append(script);
    });
  }

  // 公開一覧の取得。通信に失敗した場合は別の方法で再取得します。
  async function refreshDecks() {
    if (loadingList) return;
    loadingList = true;
    listNotice.textContent = t('公開デッキを読み込み中…');
    if (finder && !hasList) {
      versionFilter.disabled = true;
      versionFilter.replaceChildren(make('option', '', t('読み込み中…')));
    }
    try {
      let data;
      try {
        data = await fetchDecks();
      } catch {
        listNotice.textContent = t('投稿一覧を再取得しています…');
        await new Promise((resolve) => setTimeout(resolve, 800));
        data = await scriptDecks();
      }
      displayDecks(data);
      listNotice.replaceChildren();
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), data }));
      } catch {}
    } catch {
      if (!hasList) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(cacheKey));
          const age = Date.now() - saved.time;
          if (age >= 0 && age < 300000 && Array.isArray(saved.data) && saved.data.every(valid))
            displayDecks(saved.data);
        } catch {}
      }
      if (finder && !hasList)
        versionFilter.replaceChildren(make('option', '', t('取得できませんでした')));
      const retry = make('button', '', t('一覧を再読み込み'));
      retry.type = 'button';
      retry.onclick = refreshDecks;
      listNotice.replaceChildren(
        hasList
          ? t('更新できないため、前回の一覧を表示しています。 ')
          : t('投稿一覧を取得できませんでした。 '),
        retry
      );
    } finally {
      loadingList = false;
    }
  }
  if (endpoint) refreshDecks();
  else {
    if (finder) {
      versionFilter.disabled = true;
      versionFilter.replaceChildren(make('option', '', t('準備中')));
    }
    listStatus.textContent = t('投稿受付・公開一覧は準備中です。');
  }
  if (form) {
    savedDraft = readStorage(key);
    let sharedDeck = null;
    if (location.hash.startsWith('#deck=')) {
      try { sharedDeck = JSON.parse(decodeURIComponent(location.hash.slice(6))); } catch {}
    }
    const stored = normalizeSlots(readStorage(selectionKey));
    const draftSlots = normalizeSlots(savedDraft?.cards);
    if (normalizeSlots(sharedDeck?.cards)) {
      // A shared URL takes priority but does not overwrite the user's selection until edited.
      load(sharedDeck);
      $('deckIntro').open = true;
    } else if (stored) {
      // Restore a saved full draft only when it matches the current auto-saved lineup.
      // Otherwise restore cards alone; old metadata stays in the explicit draft.
      if (sameSlots(stored, draftSlots)) load(savedDraft);
      else slots = stored;
    } else if (draftSlots) {
      load(savedDraft);
    }
    const empty = slots.indexOf(null);
    active = empty >= 0 ? empty : 0;
    showDraftControl();
    render();
  }
})();
