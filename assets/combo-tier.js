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
  const key = pair => pair.join('+');
  const name = pair => pair[0] === pair[1]
    ? cards.get(pair[0]).name + '×2'
    : pair.map(id => cards.get(id).name).join(' → ');
  const cost = pair => pair.reduce((sum, id) => sum + cards.get(id).cost, 0);
  let shared = false;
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
  function updateSelection() {
    $('tier-picks').textContent = selection.length === 2
      ? name(selection) + '（合計コスト ' + cost(selection) + '）'
      : selection.length === 1 ? cards.get(selection[0]).name + ' ＋ あと1枚' : 'カード未選択';
    add.disabled = !ready || busy || selection.length !== 2;
    for (const card of $('tier-cards').children) {
      const selected = selection.includes(card.dataset.card);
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
        item.id = 'combo-' + key(entry.cards);
        const icons = el('div', '', 'tier-icons');
        icons.append(icon(entry.cards[0]), icon(entry.cards[1]));
        const description = el('div');
        description.append(el('p', name(entry.cards)), el('p', '合計コスト ' + cost(entry.cards), 'small'));
        const votes = el('div', '', 'tier-votes');
        for (const [vote, label] of [['up', '↑ 上へ'], ['stay', '＝ 妥当'], ['down', '↓ 下へ']]) {
          if ((rank === 'S' && vote === 'up') || (rank === 'D' && vote === 'down')) continue;
          votes.append(button(label + ' ' + entry.votes[vote], () => voteFor(entry, vote), !ready || busy));
        }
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
    submit({action: 'tierVote', cards: entry.cards, vote, voter}, () => {
      entry.votes = emptyVotes();
      entry.votes[vote] = 1;
    }, '投票を反映しました。');
  }

  for (const [id, card] of cards) {
    const control = button('', () => {
      if (selection.length === 2) selection.length = 0;
      selection.push(id);
      status.textContent = '';
      updateSelection();
    });
    control.className = 'tier-card';
    control.dataset.card = id;
    control.append(icon(id), el('span', card.name), el('small', 'コスト ' + card.cost));
    $('tier-cards').append(control);
  }
  $('tier-clear').onclick = () => { selection.length = 0; status.textContent = ''; updateSelection(); };
  add.onclick = async () => {
    if (selection.length !== 2) return;
    const pair = [...selection];
    const existing = entries.find(entry => key(entry.cards) === key(pair));
    if (existing) {
      status.textContent = '登録済みです。表から評価できます。';
      document.getElementById('combo-' + key(pair))?.scrollIntoView({block: 'nearest'});
      return;
    }
    const rank = $('tier-rank').value;
    if (await submit({action: 'tierCreate', cards: pair, rank}, () => {
      entries.push({cards: pair, rank, votes: emptyVotes()});
    }, 'Tier表に配置しました。')) {
      selection.length = 0;
      updateSelection();
    }
  };
  render();
  request().then(data => {
    shared = true;
    entries = data.entries;
    $('tier-mode').textContent = '次回集計 ' + new Date(data.nextReview).toLocaleDateString('ja-JP', {timeZone: 'Asia/Tokyo'}) + ' 0:00（日本時間）';
  }).catch(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(saved)) {
        entries = saved;
        if (localStorage.getItem(storageKey + '-ordered') !== '1') {
          entries = entries.filter(entry => key(entry.cards) !== 'usagi+usagi');
          savePreview();
        }
      }
    } catch {}
    $('tier-mode').textContent = 'お試し版。配置と投票はこのブラウザに保存されます。共有・隔日集計は準備中です。';
  }).finally(() => {
    ready = true;
    render();
  });
})();
