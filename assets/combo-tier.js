(() => {
  const ranks = ['S', 'A', 'B', 'C', 'D'];
  const colors = ['#f6a6a1', '#ffd1a3', '#fff1af', '#d7edb5', '#bddded'];
  const cards = new Map(window.ZOO_WIKI.cards.map(card => [card.slug, card]));
  const endpoint = window.ZOO_DECK_CONFIG.endpoint;
  const $ = id => document.getElementById(id);
  const board = $('tier-board');
  const add = $('tier-add');
  const status = $('tier-status');
  const selection = [];
  const storageKey = 'zoo-combo-tier-preview-v1';
  const emptyVotes = () => ({up: 0, stay: 0, down: 0});
  const countsOf = entry => entry.counts || entry.cards.map(() => 1);
  const key = entry => entry.cards.map((id, index) => {
    const count = countsOf(entry)[index];
    return count === 1 ? id : id + '*' + count;
  }).join('+');
  const name = entry => entry.cards.map((id, index) => {
    const count = countsOf(entry)[index];
    return cards.get(id).name + (count > 1 ? '×' + count : '');
  }).join(' → ');
  const cost = entry => entry.cards.reduce((sum, id, index) => sum + cards.get(id).cost * countsOf(entry)[index], 0);
  let quantities = [1, 1];
  let editing = null;
  let shared = false;
  let sharedSingles = false;
  let ready = false;
  let busy = false;
  let entries = [
    {cards: ['gorilla', 'fukurou'], rank: 'S', votes: emptyVotes()}
  ];

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function icon(id) {
    const img = el('img');
    img.src = window.CARD_IMAGES[id];
    img.alt = '';
    img.loading = 'lazy';
    return img;
  }
  function button(label, click, disabled = false) {
    const node = el('button', label);
    node.type = 'button';
    node.disabled = disabled;
    node.onclick = click;
    return node;
  }
  function updateCost() {
    const counts = quantities.slice(0, selection.length);
    const valid = counts.every(n => Number.isInteger(n) && n >= 1 && n <= 99);
    const single = selection.length === 1;
    const singleBlocked = single && shared && !sharedSingles;
    const total = selection.length && valid ? cost({cards: selection, counts}) + 'コスト' : '';
    $('tier-pick-cost').textContent = singleBlocked ? total + ' · 1種類の共有登録は再デプロイ後に利用できます'
      : single && counts[0] === 1 ? total + ' · 1種類なら2体以上' : total;
    add.disabled = !ready || busy || !selection.length || !valid || singleBlocked || (single && counts[0] < 2);
  }
  function updateSelection() {
    $('tier-picks').replaceChildren(...selection.map((id, index) => {
      const pick = el('label', '', 'tier-pick');
      const image = icon(id);
      image.alt = cards.get(id).name;
      const count = el('input');
      count.type = 'number';
      count.min = '1';
      count.max = '99';
      count.step = '1';
      count.value = quantities[index];
      count.setAttribute('aria-label', cards.get(id).name + 'の枚数');
      count.oninput = () => {
        quantities[index] = count.valueAsNumber;
        updateCost();
      };
      pick.append(image, count);
      return pick;
    }));
    updateCost();
    for (const card of $('tier-cards').children) {
      const selected = selection.includes(card.dataset.card);
      card.disabled = selected || busy;
      card.dataset.selected = selected;
      card.setAttribute('aria-pressed', String(selected));
    }
  }
  function render() {
    board.replaceChildren(...ranks.map((rank, index) => {
      const row = el('section', '', 'tier-row');
      row.style.setProperty('--rank-color', colors[index]);
      const group = el('div', '', 'tier-entries');
      for (const entry of entries.filter(item => item.rank === rank)) {
        const item = el('article', '', 'tier-entry');
        item.id = 'combo-' + key(entry);
        item.setAttribute('aria-label', name(entry));
        const icons = el('div', '', 'tier-icons');
        entry.cards.forEach((id, index) => {
          const wrapped = el('span', '', 'tier-icon');
          const image = icon(id);
          image.alt = cards.get(id).name;
          wrapped.append(image);
          const count = countsOf(entry)[index];
          if (count > 1) wrapped.append(el('small', '×' + count));
          icons.append(wrapped);
        });
        const description = el('p', cost(entry) + 'コスト', 'small');
        const votes = el('div', '', 'tier-votes');
        for (const [vote, label] of [['up', '↑ 上へ'], ['stay', '＝ 妥当'], ['down', '↓ 下へ']]) {
          if ((rank === 'S' && vote === 'up') || (rank === 'D' && vote === 'down')) continue;
          votes.append(button(label + ' ' + entry.votes[vote], () => voteFor(entry, vote), !ready || busy));
        }
        votes.append(button('編集', () => startEdit(entry), !ready || busy));
        item.append(icons, description, votes);
        group.append(item);
      }
      if (!group.children.length) group.append(el('span', '登録なし', 'small'));
      row.append(el('h2', rank, 'tier-rank'), group);
      return row;
    }));
    updateSelection();
  }
  async function request(payload) {
    const url = new URL(endpoint);
    const options = {signal: AbortSignal.timeout(12000)};
    if (payload) {
      options.method = 'POST';
      options.body = new URLSearchParams({payload: JSON.stringify(payload)});
    } else {
      url.searchParams.set('action', 'tierRead');
      options.cache = 'no-store';
    }
    const response = await fetch(url, options);
    if (!response.ok) throw new Error('接続できませんでした。');
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.entries)) throw new Error('Tier表を取得できませんでした。');
    return data;
  }
  function savePreview() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(entries));
      localStorage.setItem(storageKey + '-ordered', '1');
    } catch {}
  }
  async function submit(payload, localChange, message) {
    if (busy || !ready) return false;
    busy = true;
    render();
    try {
      if (shared) entries = (await request(payload)).entries;
      else {
        localChange();
        savePreview();
      }
      status.textContent = message;
      return true;
    } catch (error) {
      status.textContent = error.message || 'もう一度お試しください。';
      return false;
    } finally {
      busy = false;
      render();
    }
  }
  function voteFor(entry, vote) {
    let voter;
    if (shared) {
      try {
        voter = localStorage.getItem('zoo-combo-tier-voter') || crypto.randomUUID();
        localStorage.setItem('zoo-combo-tier-voter', voter);
      } catch {
        status.textContent = '投票にはブラウザのストレージが必要です。';
        return;
      }
    }
    submit({action: 'tierVote', cards: entry.cards, counts: countsOf(entry), vote, voter}, () => {
      entry.votes = emptyVotes();
      entry.votes[vote] = 1;
    }, '投票を反映しました。');
  }

  for (const [id, card] of cards) {
    const control = button('', () => {
      if (selection.includes(id)) return;
      if (selection.length === 2) { selection.length = 0; quantities = [1, 1]; }
      selection.push(id);
      status.textContent = '';
      updateSelection();
    });
    control.className = 'tier-card';
    control.dataset.card = id;
    control.append(icon(id), el('span', card.name), el('small', 'コスト ' + card.cost));
    $('tier-cards').append(control);
  }
  function syncForm() {
    $('tier-form-title').textContent = editing ? '組み合わせを編集' : '組み合わせを追加';
    $('tier-placement').hidden = Boolean(editing);
    $('tier-cancel').hidden = !editing;
    add.textContent = editing ? '変更を保存' : 'Tier表に配置';
    updateSelection();
  }
  function startEdit(entry) {
    editing = entry;
    selection.splice(0, selection.length, ...new Set(entry.cards));
    quantities = entry.cards[0] === entry.cards[1] ? [2, 1] : [...countsOf(entry)];
    status.textContent = 'カードと枚数を変更できます。Tierは投票で変わります。';
    syncForm();
    $('tier-form-title').scrollIntoView({block: 'start'});
  }
  $('tier-clear').onclick = () => {
    selection.length = 0;
    quantities = [1, 1];
    status.textContent = '';
    updateSelection();
  };
  $('tier-cancel').onclick = () => {
    editing = null;
    $('tier-clear').onclick();
    syncForm();
  };
  add.onclick = async () => {
    if (add.disabled) return;
    const entry = {cards: [...selection], counts: quantities.slice(0, selection.length), rank: editing?.rank || $('tier-rank').value};
    const existing = entries.find(item => key(item) === key(entry));
    if (existing) {
      status.textContent = existing === editing ? 'カードや枚数を変更してください。' : 'この組み合わせは登録済みです。';
      if (!editing) document.getElementById('combo-' + key(entry))?.scrollIntoView({block: 'nearest'});
      return;
    }
    const original = editing;
    const payload = original ? {action: 'tierEdit', ...entry, previousCards: original.cards, previousCounts: countsOf(original)}
      : {action: 'tierCreate', ...entry};
    if (await submit(payload, () => {
      entry.votes = emptyVotes();
      if (original) entries[entries.indexOf(original)] = entry;
      else entries.push(entry);
    }, original ? '変更を保存しました。' : 'Tier表に配置しました。')) {
      editing = null;
      selection.length = 0;
      quantities = [1, 1];
      syncForm();
    }
  };
  render();
  request().then(data => {
    shared = true;
    sharedSingles = data.singleCardCombos === true;
    entries = data.entries;
    $('tier-mode').textContent = '次回集計 ' + new Date(data.nextReview).toLocaleDateString('ja-JP', {timeZone: 'Asia/Tokyo'}) + ' 0:00（日本時間）';
  }).catch(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved)) {
        entries = saved;
        if (localStorage.getItem(storageKey + '-ordered') !== '1') {
          entries = entries.filter(entry => key(entry) !== 'usagi+usagi');
          savePreview();
        }
      }
    } catch {}
    $('tier-mode').textContent = 'お試し版。配置・編集・投票はこのブラウザに保存されます。共有・隔日集計は準備中です。';
  }).finally(() => {
    ready = true;
    render();
  });
})();
