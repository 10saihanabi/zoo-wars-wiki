(() => {
  if (!window.__wikiMenuLoaded) {
    const menuScript = document.createElement('script');
    menuScript.src = 'assets/common-menu.js?v=20261224-finder';
    document.head.appendChild(menuScript);
  }

  const matchup = document.querySelector('#content .matchup');
  const D = window.ZOO_WIKI;

  const slug = document.body.dataset.slug || new URLSearchParams(location.search).get('card');

  const card = D.cards.find((item) => item.slug === slug);

  if (!card) {
    document.getElementById('content').innerHTML = '<h1>カードが見つかりません</h1>';
    return;
  }

  let guide = window.CARD_GUIDES[slug] || ['情報整理中。', '実戦データを募集中です。'];

  let history = window.CARD_HISTORY[slug] || [
    '現時点で、公式公開テキストから個別の調整履歴は確認できていません。',
  ];

  const value = (item) => (item === undefined || item === null ? '—' : item);

  const sameCostCards = D.cards
    .filter((item) => item.cost === card.cost && item.slug !== slug)
    .slice(0, 8);

  if (!document.body.dataset.slug) document.title = `${card.name} - 動物園ウォーズ攻略Wiki`;

  document.getElementById('content').innerHTML = `
    <nav class="crumb">
      <a href="./">トップ</a>
      &gt;
      <a href="cards.html">カード一覧</a>
      &gt;
      ${card.name}
    </nav>

    <h1>${card.name}</h1>

    <div class="card-hero">
      <img class="card-hero-icon" src="${window.CARD_IMAGES?.[slug] || ''}" alt="${card.name}のカード画像" style="width:122px;height:122px;object-fit:contain;background:none">

      <div class="card-hero-copy">
        <div class="card-kicker">
          Ver.${D.currentVersion} 時点の参考データ
        </div>
        <p class="card-lead">${card.desc}</p>
        <p class="small">
          ${['fukurou', 'gorilla'].includes(slug) ? '基本数値は2026-12-18提供のゲーム内画像から確認。' : '2026-09-10のゲーム内表示に、以降の公式調整を反映。'}
          公式情報の確認日：${D.lastChecked}。
        </p>
      </div>
    </div>

    ${
      ['ringo', 'usagi', 'melon'].includes(slug)
        ? `
      <section class="box" id="trajectory">
        <h2>軌道</h2>
        <a href="assets/trajectories/${slug}.png">
          <img src="assets/trajectories/${slug}.png" width="1440" height="572" loading="lazy" alt="${card.name}の軌道" style="display:block;width:100%;height:auto">
        </a>
        <p class="small"><a href="trajectories.html#${slug}">動物と果物の軌道で見る</a></p>
      </section>
    `
        : ''
    }

    <h2>基本性能</h2>
    <div class="table-wrap">
      <table class="stats-table">
        <tbody>
          <tr>
            <th>コスト</th>
            <td>${card.cost}</td>
            <th>種別</th>
            <td>${card.kind}</td>
          </tr>
          <tr>
            <th>体力</th>
            <td>${value(card.hp)}</td>
            <th>移動速度</th>
            <td>${value(card.speed)}</td>
          </tr>
          <tr>
            <th>ダメージ</th>
            <td>${value(card.damage)}</td>
            <th>毎秒ダメージ</th>
            <td>${value(card.dps)}</td>
          </tr>
          <tr>
            <th>特殊値・対象</th>
            <td colspan="3">${value(card.extra)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p><a href="find-decks.html?card=${encodeURIComponent(card.slug)}">${card.name}を使ったデッキを探す →</a></p>
    <h2>特徴</h2>
    <p>${guide[0]}</p>

    <div id="matchup-slot"></div>

    <h2>調整履歴</h2>
    <ul>
      ${history.map((item) => `<li>${item}</li>`).join('')}
    </ul>

    <h2>同コストのカード</h2>
    <div class="mini-card-grid">
      ${
        sameCostCards
          .map(
            (item) => `
        <a href="${item.slug}.html">
          ${item.name}
          <span>コスト${item.cost}</span>
        </a>
      `
          )
          .join('') || 'なし'
      }
    </div>

    <h2>出典・確認状況</h2>
    <ul>
      <li>
        基本ステータス：ゲーム内カード詳細画面
        （${['fukurou', 'gorilla'].includes(slug) ? '2026-12-18提供画像' : '2026-09-10確認'}）
      </li>
      <li>
        <a href="https://studiogg.jp/zoowars/updates" target="_blank" rel="noopener noreferrer">Studio GG公式アップデート</a>
        （Ver.1.5.1まで・${D.lastChecked}確認）
      </li>
    </ul>

    <p class="small">
      <a href="cards.html">← カード一覧へ戻る</a>
    </p>
  `;
  const slot = document.getElementById('matchup-slot');
  if (matchup) {
    const note = document.createElement("details");
    note.innerHTML = "<summary>そのほかの考察</summary><p></p>";
    note.querySelector("p").textContent = guide[1];
    slot.replaceWith(matchup, note);
  }
  else {
    const heading = document.createElement('h2');
    heading.textContent = '使い方・考察';
    const text = document.createElement('p');
    text.textContent = guide[1];
    slot.replaceWith(heading, text);
  }
})();
