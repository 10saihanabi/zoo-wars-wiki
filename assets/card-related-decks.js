(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const table = byId('rates-table');
  const main = document.querySelector('main.content');
  const slug =
    document.body.dataset.slug ||
    location.pathname
      .split('/')
      .pop()
      .replace(/\.html$/, '');
  if (!main || byId('cardRelatedDecks')) return;
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };

  // One public response supplies both the card statistic and the related decks.
  function mountRelated(names) {
    const section = el('section');
    section.id = 'cardRelatedDecks';
    const title = el('h2', names[slug] + 'を採用しているデッキ');
    const status = el('p', '公開デッキを読み込み中…', 'small');
    status.setAttribute('role', 'status');
    const list = el('div');
    const more = el('button', 'すべて表示');
    more.type = 'button';
    more.hidden = true;
    more.style.cssText =
      'font:inherit;padding:8px 14px;border:1px solid #9ab494;border-radius:6px;background:white;color:#365c3b;cursor:pointer;margin:8px 0';
    const link = el('a', 'デッキメーカーを見る');
    link.href = './#deckPosts';
    const foot = el('p');
    foot.append(link);
    section.append(title, status, list, more, foot);
    const sourceHeading = [...main.querySelectorAll('h2')].find(
      (n) => n.textContent.trim() === '出典・確認状況'
    );
    if (sourceHeading) sourceHeading.before(section);
    else main.append(section);
    const styles = el('style');
    styles.textContent =
      '#cardRelatedDecks{margin:24px 0}#cardRelatedDecks .related-deck{border:1px solid #d2dfcc;border-radius:10px;padding:12px;margin:10px 0;background:#fff}#cardRelatedDecks .related-deck h3{margin:0 0 5px;overflow-wrap:anywhere}#cardRelatedDecks .related-deck .small{margin:4px 0 10px}#cardRelatedDecks .related-deck-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;max-width:480px;margin:8px 0 12px}#cardRelatedDecks .related-deck-cards a{display:block;min-width:0;border-radius:8px;text-align:center}#cardRelatedDecks .related-deck-cards a.selected{outline:2px solid #487b52;outline-offset:1px}#cardRelatedDecks .related-deck-cards img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:contain}#cardRelatedDecks details summary{cursor:pointer;color:#365c3b}#cardRelatedDecks details p{white-space:pre-wrap;overflow-wrap:anywhere}#cardRelatedDecks button[hidden]{display:none}';
    document.head.append(styles);
    const labels = {
      concept: '特徴・勝ち筋',
      early: '序盤',
      mid: '中盤',
      late: '終盤',
      combo: 'コンボ',
      counter: '苦手な相手・対策',
    };
    const makeDeck = (d) => {
      const a = el('article', undefined, 'related-deck');
      a.append(
        el('h3', d.title || '無題'),
        el(
          'p',
          [
            d.author || '匿名',
            d.version ? 'Ver. ' + d.version : 'バージョン未記入',
            d.publishedAt || '',
          ]
            .filter(Boolean)
            .join(' / '),
          'small'
        )
      );
      const row = el('div', undefined, 'related-deck-cards');
      for (const id of d.cards) {
        const l = el('a');
        l.href = id + '.html';
        l.title = names[id];
        if (id === slug) {
          l.classList.add('selected');
          l.setAttribute('aria-current', 'page');
        }
        const src = window.CARD_IMAGES?.[id];
        if (src) {
          const img = el('img');
          img.src = src;
          img.alt = names[id];
          img.loading = 'lazy';
          img.width = 122;
          img.height = 122;
          img.onerror = () => img.replaceWith(el('span', names[id]));
          l.append(img);
        } else l.textContent = names[id];
        row.append(l);
      }
      a.append(row);
      const detail = el('details');
      detail.append(el('summary', 'デッキ詳細を見る'));
      if (Array.isArray(d.roles) && d.roles.some(Boolean)) {
        detail.append(el('h4', 'カードの役割'));
        d.cards.forEach((id, i) => {
          if (d.roles[i]) detail.append(el('p', names[id] + '：' + d.roles[i]));
        });
      }
      for (const [key, label] of Object.entries(labels))
        if (d[key]) detail.append(el('h4', label), el('p', d[key]));
      if (detail.childElementCount === 1)
        detail.append(el('p', '詳細コメントはありません。', 'small'));
      a.append(detail);
      return a;
    };
    let decks = [],
      expanded = false;
    const render = () => {
      list.replaceChildren(...(expanded ? decks : decks.slice(0, 5)).map(makeDeck));
      status.textContent = decks.length
        ? decks.length + '件（全バージョン・新着順）'
        : 'このカードを採用している公開デッキはまだありません。';
      more.hidden = expanded || decks.length <= 5;
      more.textContent = '残り' + Math.max(0, decks.length - 5) + '件も表示';
    };
    more.onclick = () => {
      expanded = true;
      render();
    };
    return {
      update(data) {
        decks = data.filter((d) => d.cards.includes(slug));
        render();
      },
      error() {
        status.textContent = '公開デッキを読み込めませんでした。';
      },
    };
  }

  function aggregate(cards, data, version) {
    const counts = new Map(cards.map((c) => [c.slug, 0]));
    let total = 0;
    for (const deck of data) {
      if (version !== 'all' && 'v:' + deck.version !== version) continue;
      total++;
      for (const id of new Set(deck.cards)) counts.set(id, counts.get(id) + 1);
    }
    const rows = cards
      .map((card) => {
        const count = counts.get(card.slug);
        return { card, count, rate: total ? (count * 100) / total : 0 };
      })
      .sort((a, b) => b.count - a.count);
    let rank = 0;
    rows.forEach((row, i) => {
      if (!i || row.count !== rows[i - 1].count) rank = i + 1;
      row.rank = rank;
    });
    return { total, rows };
  }

  function rowFor({ card, rank, count, rate }) {
    const tr = el('tr');
    const link = el('a');
    link.href = card.slug + '.html';
    const img = el('img');
    img.alt = '';
    img.src = window.CARD_IMAGES[card.slug];
    link.append(img, card.name);
    const name = el('td');
    name.append(link);
    const cell = el('td');
    const bar = el('div', undefined, 'rate-cell');
    const track = el('div', undefined, 'rate-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = el('span');
    fill.style.width = rate + '%';
    track.append(fill);
    bar.append(track, el('strong', rate.toFixed(1) + '%'));
    cell.append(bar);
    tr.append(el('td', rank), name, cell, el('td', count + '件'));
    return tr;
  }

  const info = table ? byId('rates-status') : el('div', 'カード採用率を読み込み中…', 'small');
  if (!table) {
    info.id = 'card-adoption';
    info.setAttribute('role', 'status');
    info.style.margin = '7px 0';
    (main.querySelector('.stats-table')?.closest('.table-wrap') || main.querySelector('h1')).after(
      info
    );
  }
  const filter = byId('rates-version');
  const summary = byId('rates-total');
  let data = [],
    related,
    limited = false;
  function render() {
    const { cards, currentVersion } = window.ZOO_WIKI;
    const { total, rows } = aggregate(cards, data, filter?.value || 'v:' + currentVersion);
    const caution = limited ? '取得上限のため最新200件を対象に集計しています。' : '';
    if (table) {
      summary.textContent = '投稿デッキ ' + total + '件';
      info.textContent = (total ? '' : 'このバージョンの公開デッキはありません。') + caution;
      table.hidden = !total;
      table.tBodies[0].replaceChildren(...(total ? rows.map(rowFor) : []));
    } else {
      const row = rows.find((r) => r.card.slug === slug);
      const link = el('a', 'カード採用率');
      link.href = 'adoption.html';
      const value = total
        ? row.rate.toFixed(1) + '%（' + row.count + '／' + total + '件）'
        : '公開デッキなし';
      info.replaceChildren(
        link,
        '　',
        el('strong', value),
        '　Wiki公開デッキ・Ver. ' + currentVersion + ' ' + caution
      );
    }
  }

  function receive(input, full) {
    const { cards, currentVersion } = window.ZOO_WIKI;
    const ids = new Set(cards.map((c) => c.slug));
    data = input
      .filter(
        (d) =>
          d &&
          Array.isArray(d.cards) &&
          d.cards.length === 6 &&
          new Set(d.cards).size === 6 &&
          d.cards.every((id) => ids.has(id))
      )
      .map((d) => ({ ...d, version: String(d.version || '').trim() }));
    limited = !full && input.length >= 200;
    if (filter) {
      const selected = filter.value || 'v:' + currentVersion;
      const versions = [...new Set(data.map((d) => d.version))]
        .filter((v) => v && v !== currentVersion)
        .sort((a, b) => b.localeCompare(a, 'ja', { numeric: true }));
      if (
        selected.startsWith('v:') &&
        selected !== 'v:' + currentVersion &&
        selected !== 'v:' &&
        !versions.includes(selected.slice(2))
      )
        versions.push(selected.slice(2));
      filter.replaceChildren(
        new Option('Ver. ' + currentVersion + '（現行）', 'v:' + currentVersion),
        new Option('全バージョン', 'all'),
        ...versions.map((v) => new Option('Ver. ' + v, 'v:' + v))
      );
      if (data.some((d) => !d.version) || selected === 'v:') filter.add(new Option('未記入', 'v:'));
      filter.value = selected;
      filter.disabled = false;
      filter.onchange = render;
    }
    render();
    related?.update(data);
  }

  function fail() {
    const retry = el('button', '再読み込み');
    retry.type = 'button';
    retry.onclick = () => location.reload();
    info.replaceChildren('採用率を取得できませんでした。', retry);
    if (table) {
      table.hidden = true;
      summary.textContent = '';
      filter.disabled = true;
    }
    related?.error();
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = el('script');
      script.onload = resolve;
      script.onerror = reject;
      script.src = src;
      document.head.append(script);
    });
  }
  let busy = false;
  function refresh() {
    if (busy) return;
    busy = true;
    const script = el('script');
    const finish = () => {
      clearTimeout(timer);
      script.remove();
      busy = false;
      window.zooDeckReceive = () => {};
    };
    const error = () => {
      finish();
      fail();
    };
    const timer = setTimeout(error, 25000);
    window.zooDeckReceive = (input, full) => {
      finish();
      if (!Array.isArray(input)) return fail();
      receive(input, full);
    };
    script.onerror = error;
    script.src =
      window.ZOO_DECK_CONFIG.endpoint +
      '?action=list&scope=adoption&ts=' +
      Date.now() +
      (table ? '' : '&card=' + encodeURIComponent(slug));
    document.head.append(script);
  }
  async function start() {
    await Promise.all([
      window.ZOO_WIKI || loadScript('data/wiki-data.js?v=20261218-weekly'),
      window.ZOO_DECK_CONFIG || loadScript('data/deck-config.js?v=20261223-admin'),
    ]);
    if (!window.ZOO_DECK_CONFIG?.endpoint || !window.ZOO_WIKI?.cards) throw new Error('設定エラー');
    if (!table)
      related = mountRelated(
        Object.fromEntries(window.ZOO_WIKI.cards.map((c) => [c.slug, c.name]))
      );
    refresh();
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) refresh();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refresh();
    });
    if (table)
      setInterval(() => {
        if (!document.hidden) refresh();
      }, 120000);
  }
  start().catch(fail);
})();
