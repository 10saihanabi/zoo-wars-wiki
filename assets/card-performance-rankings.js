(() => {
  'use strict';
  const select = document.getElementById('ranking-metric');
  const wiki = window.ZOO_WIKI;
  if (!select || !wiki?.cards) return;
  const byId = (id) => document.getElementById(id);
  const adoption = byId('adoption-panel');
  const performance = byId('performance-panel');
  const table = byId('performance-table');
  const make = (tag, value, cls) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = String(value);
    if (cls) node.className = cls;
    return node;
  };
  const format = (value) => Number(value.toFixed(2)).toLocaleString('ja-JP', { maximumFractionDigits: 2 });
  // Use only explicit stats. Special attack labels and multiple shots are retained.
  const parse = (raw) => {
    if (raw === null || raw === undefined) return null;
    const match = String(raw).trim().match(/^(範囲|突撃)?\s*(\d+(?:\.\d+)?)\s*(?:[×x]\s*(\d+))?$/);
    if (!match) return null;
    const value = Number(match[2]) * (match[3] ? Number(match[3]) : 1);
    if (!Number.isFinite(value)) return null;
    return { value, raw: String(raw), qualifier: match[1] || '', multiple: Boolean(match[3]) };
  };
  const damageNote = '範囲攻撃は1体分、複数弾は全弾命中時の合計。トラは通常攻撃、ブドウは直撃のみ。';
  const dpsNote = '複数弾は全弾命中時の合計。突撃のみ・未確認のDPSはランク外。';
  const metric = {
    speed: { field: 'speed', label: '移動速度', animalOnly: true },
    damage: { field: 'damage', label: '攻撃力（1回）', note: damageNote },
    dps: { field: 'dps', label: 'DPS', animalOnly: true, note: dpsNote },
    hp: { field: 'hp', label: 'HP', animalOnly: true },
    hpCost: { field: 'hp', label: 'HP／コスト', ratio: true, animalOnly: true },
    damageCost: { field: 'damage', label: '攻撃力／コスト', ratio: true, note: damageNote },
    dpsCost: { field: 'dps', label: 'DPS／コスト', ratio: true, animalOnly: true, note: dpsNote },
  };
  function buildRow(row, rank, maximum, config) {
    const tr = make('tr');
    const link = make('a');
    link.href = row.card.slug + '.html';
    const src = window.CARD_IMAGES?.[row.card.slug];
    if (src) {
      const img = make('img'); img.alt = ''; img.src = src; img.loading = 'lazy';
      link.append(img);
    }
    link.append(row.card.name);
    const name = make('td'); name.append(link);
    const cell = make('td');
    const bar = make('div', undefined, 'rate-cell');
    const track = make('div', undefined, 'rate-track'); track.setAttribute('aria-hidden', 'true');
    const fill = make('span'); fill.style.width = (maximum > 0 ? 100 * row.value / maximum : 0) + '%';
    track.append(fill);
    const suffix = config.ratio ? '' : row.stat.multiple ? '（' + row.stat.raw + '）' : row.stat.qualifier ? '（' + row.stat.qualifier + '）' : '';
    bar.append(track, make('strong', format(row.value) + suffix));
    if (config.ratio) bar.title = row.stat.raw + ' ÷ ' + row.card.cost;
    cell.append(bar);
    tr.append(make('td', rank), name, cell);
    return tr;
  }
  function render() {
    const chosen = select.value;
    const config = metric[chosen];
    adoption.hidden = Boolean(config);
    performance.hidden = !config;
    if (!config) return;
    const eligible = wiki.cards.filter((card) => !config.animalOnly || card.kind.startsWith('動物'));
    const ranked = [], unranked = [];
    for (const card of eligible) {
      const stat = parse(card[config.field]);
      const value = stat && config.ratio ? stat.value / Number(card.cost) : stat?.value;
      if (!stat || !Number.isFinite(value) || (config.ratio && !(Number(card.cost) > 0))) unranked.push(card.name);
      else ranked.push({ card, stat, value });
    }
    ranked.sort((a, b) => b.value - a.value);
    let rank = 0;
    const rows = ranked.map((row, i) => {
      if (!i || row.value !== ranked[i - 1].value) rank = i + 1;
      return buildRow(row, rank, ranked[0].value, config);
    });
    table.tBodies[0].replaceChildren(...rows);
    byId('performance-column').textContent = config.label;
    byId('performance-version').textContent = 'Ver. ' + wiki.currentVersion + '（現行）';
    byId('performance-note').textContent = [config.ratio ? 'カードの性能値 ÷ コスト。' : '', config.note || '', config.animalOnly ? '果物は対象外。' : ''].filter(Boolean).join(' ');
    byId('performance-unranked').textContent = unranked.length ? 'ランク外：' + unranked.join('、') : '';
  }
  select.addEventListener('change', render);
  render();
})();
