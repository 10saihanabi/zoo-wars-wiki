(() => {
  const t = (text) => window.ZOO_KO?.t(text) ?? text;
  const korean = document.documentElement.lang === 'ko';
  // 上位から順にランクと背景色を対応させます。
  const ranks = ['S', 'A', 'B', 'C', 'D'];
  const colors = ['#f6a6a1', '#ffd1a3', '#fff1af', '#d7edb5', '#bddded'];
  const cards = new Map(window.ZOO_WIKI.cards.map((card) => [card.slug, korean ? window.ZOO_KO.card(card) : card]));
  const endpoint = window.ZOO_DECK_CONFIG.endpoint;
  const $ = (id) => document.getElementById(id);
  const board = $('tier-board');
  const add = $('tier-add');
  const status = $('tier-status');
  const selection = [];
  const storageKey = 'zoo-combo-tier-preview-v1';
  const emptyVotes = () => ({ up: 0, stay: 0, down: 0 });
  const countsOf = (entry) => entry.counts || entry.cards.map(() => 1);
  const key = (entry) =>
    entry.cards
      .map((id, index) => {
        const count = countsOf(entry)[index];
        return count === 1 ? id : id + '*' + count;
      })
      .join('+');
  const name = (entry) =>
    entry.cards
      .map((id, index) => {
        const count = countsOf(entry)[index];
        return cards.get(id).name + (count > 1 ? '×' + count : '');
      })
      .join(' → ');
  const cost = (entry) =>
    entry.cards.reduce((sum, id, index) => sum + cards.get(id).cost * countsOf(entry)[index], 0);
  const quantities = [];
  const editWindow = 60 * 60 * 1000;
  let selectedRank = '';
  let editTimer;
  let editing = null;
  let shared = false;
  let sharedSingles = false;
  let sharedEditWindow = false;
  let ready = false;
  let busy = false;
  let entries = [{ cards: ['gorilla', 'fukurou'], rank: 'S', votes: emptyVotes() }];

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
  function canEdit(entry) {
    return (!shared || sharedEditWindow) && Number(entry.editableUntil) > Date.now();
  }
  function chooseRank(rank) {
    if (busy) return;
    selectedRank = rank;
    status.textContent = '';
    updateSelection();
    if (!editing) $('tier-form-title').scrollIntoView({ block: 'start' });
  }
  function updateSelection() {
    $('tier-placement').textContent = selectedRank
      ? t('配置先 ') + selectedRank
      : selection.length
        ? t('上の表からTierを選択')
        : t('Tier未選択');
    for (const row of board.children) {
      const active = row.dataset.rank === selectedRank;
      row.dataset.selected = String(active);
      row.firstElementChild.setAttribute('aria-pressed', String(active));
    }
    $('tier-picks').replaceChildren(
      ...selection.map((id, index) => {
        const pick = button(
          '',
          () => {
            if (busy) return;
            quantities[index]--;
            if (quantities[index] === 0) {
              selection.splice(index, 1);
              quantities.splice(index, 1);
            }
            status.textContent = '';
            updateSelection();
          },
          busy
        );
        pick.className = 'tier-pick';
        const cardName = cards.get(id).name;
        const image = icon(id);
        image.alt = '';
        pick.setAttribute('aria-label', cardName + '×' + quantities[index] + t('、1体減らす'));
        pick.append(image, el('small', '×' + quantities[index]));
        return pick;
      })
    );
    const total = selection.length ? String(cost({ cards: selection, counts: quantities })) : '';
    const singleBlocked = selection.length === 1 && shared && !sharedSingles;
    const units = quantities.reduce((sum, count) => sum + count, 0);
    $('tier-pick-cost').textContent = singleBlocked
      ? total + t(' · 1種類の共有登録は再デプロイ後に利用できます')
      : total;
    add.disabled =
      !ready ||
      busy ||
      !selectedRank ||
      units < 2 ||
      singleBlocked ||
      Boolean(editing && !canEdit(editing));
    for (const card of $('tier-cards').children) {
      const index = selection.indexOf(card.dataset.card);
      const selected = index !== -1;
      card.disabled = busy;
      card.dataset.selected = selected;
      const count = selected ? quantities[index] : 0;
      card.lastElementChild.textContent = count
        ? t('選択 ×') + count
        : t('コスト ') + cards.get(card.dataset.card).cost;
    }
  }
  function render() {
    const openId = board.querySelector('.tier-entry[open]')?.id;
    board.replaceChildren(
      ...ranks.map((rank, index) => {
        const row = el('section', '', 'tier-row');
        row.style.setProperty('--rank-color', colors[index]);
        row.dataset.rank = rank;
        row.onclick = (event) => {
          if (!event.target.closest('.tier-entry, button, a')) chooseRank(rank);
        };
        const rankButton = button(rank, () => chooseRank(rank), busy);
        rankButton.className = 'tier-rank';
        rankButton.setAttribute('aria-label', rank + t('に配置'));
        const group = el('div', '', 'tier-entries');
        for (const entry of entries.filter((item) => item.rank === rank)) {
          const item = el('details', '', 'tier-entry');
          item.id = 'combo-' + key(entry);
          item.setAttribute('name', 'tier-combos');
          item.open = item.id === openId;
          const total = cost(entry);
          const icons = el('span', '', 'tier-icons');
          entry.cards.forEach((id, index) => {
            const wrapped = el('span', '', 'tier-icon');
            const image = icon(id);
            image.alt = cards.get(id).name;
            wrapped.append(image);
            const count = countsOf(entry)[index];
            if (count > 1) wrapped.append(el('small', '×' + count));
            icons.append(wrapped);
          });
          const amount = el('span', String(total), 'tier-cost');
          amount.title = t('合計コスト ') + total;
          const votes = el('div', '', 'tier-votes');
          for (const [vote, symbol, label] of [
            ['up', '↑', t('上へ')],
            ['down', '↓', t('下へ')],
          ]) {
            if ((rank === 'S' && vote === 'up') || (rank === 'D' && vote === 'down')) continue;
            const control = button(symbol, () => voteFor(entry, vote), !ready || busy);
            const description = label + '（' + entry.votes[vote] + t('票）');
            control.setAttribute('aria-label', description);
            control.title = description;
            votes.append(control);
          }
          if (canEdit(entry)) {
            const edit = button('✎', () => startEdit(entry), !ready || busy);
            edit.setAttribute('aria-label', name(entry) + t('を編集'));
            votes.append(edit);
          }
          const summary = el('summary', '', 'tier-summary');
          summary.setAttribute('aria-label', name(entry) + t('、合計コスト ') + total);
          summary.append(icons, amount);
          item.append(summary, votes);
          group.append(item);
        }
        if (!group.children.length) group.append(el('span', t('登録なし'), 'small'));
        row.append(rankButton, group);
        return row;
      })
    );
    updateSelection();
    clearTimeout(editTimer);
    const next = Math.min(...entries.filter(canEdit).map((entry) => entry.editableUntil));
    if (Number.isFinite(next)) editTimer = setTimeout(render, Math.max(50, next - Date.now() + 20));
  }
  async function request(payload) {
    const url = new URL(endpoint);
    const options = { signal: AbortSignal.timeout(12000) };
    if (payload) {
      options.method = 'POST';
      options.body = new URLSearchParams({ payload: JSON.stringify(payload) });
    } else {
      url.searchParams.set('action', 'tierRead');
      options.cache = 'no-store';
    }
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(t('接続できませんでした。'));
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.entries)) throw new Error(t('Tier表を取得できませんでした。'));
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
      status.textContent = error.message || t('もう一度お試しください。');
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
        status.textContent = t('投票にはブラウザのストレージが必要です。');
        return;
      }
    }
    submit(
      { action: 'tierVote', cards: entry.cards, counts: countsOf(entry), vote, voter },
      () => {
        entry.votes = emptyVotes();
        entry.votes[vote] = 1;
      },
      t('投票を反映しました。')
    );
  }

  for (const [id, card] of cards) {
    const control = button('', () => {
      if (busy) return;
      const index = selection.indexOf(id);
      if (index >= 0) {
        if (quantities[index] >= 99) return;
        quantities[index]++;
      } else {
        if (selection.length === 2) {
          status.textContent = t('カードは2種類までです。選んだアイコンをタップすると1体減らせます。');
          return;
        }
        selection.push(id);
        quantities.push(1);
      }
      status.textContent = '';
      updateSelection();
    });
    control.className = 'tier-card';
    control.dataset.card = id;
    control.append(icon(id), el('span', card.name), el('small', t('コスト ') + card.cost));
    $('tier-cards').append(control);
  }
  function syncForm() {
    $('tier-form-title').textContent = editing ? t('組み合わせを編集') : t('組み合わせを追加');
    $('tier-cancel').hidden = !editing;
    add.textContent = editing ? t('変更を保存') : t('Tier表に配置');
    updateSelection();
  }
  function startEdit(entry) {
    if (!ready || busy || !canEdit(entry)) return;
    editing = entry;
    selectedRank = entry.rank;
    selection.splice(0, selection.length, ...entry.cards);
    quantities.splice(0, quantities.length, ...countsOf(entry));
    status.textContent = t('変更するTierやカードを選んでください。');
    syncForm();
    $('tier-form-title').scrollIntoView({ block: 'start' });
  }
  $('tier-clear').onclick = () => {
    selection.length = 0;
    quantities.length = 0;
    status.textContent = '';
    updateSelection();
  };
  $('tier-cancel').onclick = () => {
    editing = null;
    selectedRank = '';
    $('tier-clear').onclick();
    syncForm();
  };
  add.onclick = async () => {
    if (add.disabled) return;
    const original = editing;
    const entry = { cards: [...selection], counts: [...quantities], rank: selectedRank };
    const existing = entries.find((item) => key(item) === key(entry));
    if (existing && (existing !== original || existing.rank === entry.rank)) {
      status.textContent =
        existing === original ? t('変更する内容がありません。') : t('この組み合わせは登録済みです。');
      if (!original)
        document.getElementById('combo-' + key(entry))?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const payload = original
      ? {
          action: 'tierEdit',
          ...entry,
          previousCards: original.cards,
          previousCounts: countsOf(original),
          previousUpdatedAt: original.updatedAt,
        }
      : { action: 'tierCreate', ...entry };
    if (
      await submit(
        payload,
        () => {
          entry.votes = emptyVotes();
          entry.updatedAt = Date.now();
          entry.editableUntil = entry.updatedAt + editWindow;
          if (original) entries[entries.indexOf(original)] = entry;
          else entries.push(entry);
        },
        original ? t('変更を保存しました。') : t('Tier表に配置しました。')
      )
    ) {
      editing = null;
      selectedRank = '';
      selection.length = 0;
      quantities.length = 0;
      syncForm();
    }
  };
  render();
  request()
    .then((data) => {
      shared = true;
      sharedSingles = data.singleCardCombos === true;
      sharedEditWindow = data.editWindow === true;
      entries = data.entries;
      $('tier-mode').textContent =
        t('次回集計 ') +
        new Date(data.nextReview).toLocaleDateString(korean ? 'ko-KR' : 'ja-JP', { timeZone: 'Asia/Tokyo' }) +
        t(' 0:00（日本時間）') +
        (sharedEditWindow ? '' : t(' · 編集は再デプロイ後に利用できます'));
    })
    .catch(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (Array.isArray(saved)) {
          entries = saved;
          if (localStorage.getItem(storageKey + '-ordered') !== '1') {
            entries = entries.filter((entry) => key(entry) !== 'usagi+usagi');
            savePreview();
          }
        }
      } catch {}
      $('tier-mode').textContent =
        t('お試し版。配置・編集・投票はこのブラウザに保存されます。共有・隔日集計は準備中です。');
    })
    .finally(() => {
      ready = true;
      render();
    });
})();
