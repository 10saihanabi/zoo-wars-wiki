// The sleeping bear changes costumes by season (JST); load the shared decoration script.
(() => {
  const script = document.createElement('script');
  script.src = new URL('sleeping-bear-season.js?v=20261231', document.currentScript.src).href;
  script.async = true;
  document.head.append(script);
})();
// トップ以外のページでも同じアイコンを表示します。
if (!document.querySelector('link[rel~="icon"]')) {
  const favicon = document.createElement('link');
  favicon.rel = 'icon';
  favicon.href = 'assets/sleeping-bear.png';
  document.head.append(favicon);
}

// GA4: asynchronous loading; do not transmit deck-sharing hashes or query strings.
(() => {
  if (window.__wikiAnalyticsLoaded || navigator.doNotTrack === '1') return;
  window.__wikiAnalyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      window.dataLayer.push(arguments);
    };
  window.gtag('js', new Date());
  window.gtag('config', 'G-5JH3MV1JNZ', {
    page_location: location.origin + location.pathname,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-5JH3MV1JNZ';
  document.head.appendChild(script);
})();
(() => {
  const sidebar = document.querySelector('.sidebar');

  if (!sidebar) {
    return;
  }

  // 共通メニュー。各見出しの下の li を並べ替えるとスマホのメニューにも反映されます。
  sidebar.innerHTML = `
    <div class="sidebox">
      <h2>Wiki内検索</h2>
      <input
        id="searchInput"
        class="search"
        type="search"
        placeholder="カード・攻略本文を検索"
      >
      <div
        id="searchResults"
        class="search-results"
        hidden
      ></div>
    </div>

    <nav class="sidebox">
      <h2>メニュー</h2>
      <h3>はじめに</h3>
      <ul>
        <li><a href="beginner.html">初めての方はこちら</a></li>
        <li><a href="https://zoowars.studiogg.jp/?v=1.5.1" target="_blank" rel="noopener noreferrer">体験版プレイ</a></li>
        <li><a href="stores.html">各ストアリンク</a></li>
      </ul>

      <hr>
      <h3>デッキ</h3>
      <ul>
        <li><a href="./">デッキメーカー</a></li>
        <li><a href="find-decks.html">デッキを探す</a></li>
        <li><a href="adoption.html">カードランキング<small data-menu-new>NEW</small></a></li>
      </ul>

      <hr>
      <h3>攻略</h3>
      <ul>
        <li><a href="cards.html">カード一覧</a></li>
        <li><a href="tier.html">組み合わせTier表</a></li>
        <li><a href="damage-calculator.html">ダメージ計算機</a></li>
        <li><a href="board.html">盤面編集</a></li>
        <li><a href="correlation.html">相関図メーカー<small data-menu-new>NEW</small></a></li>
        <li><a href="trajectories.html">動物と果物の軌道</a></li>
        <li><a href="ringo-zan.html">リンゴ算とは？</a></li>
        <li><a href="trivia.html">豆知識</a></li>
        <li><a href="clips.html">小ネタ動画</a></li>
      </ul>

      <hr>
      <h3>その他</h3>
      <ul>
        <li><a href="tournament.html">大会（仮）</a></li>
        <li><a href="https://discord.gg/shvw73ctFb" target="_blank" rel="noopener noreferrer">Discordに参加する</a></li>

        <li><a href="notes.html">みんなのnote</a></li>
        <li><a href="https://tga.squares.net/blog/12887" title="『動物園ウォーズ』主観100パーセントプレイヤー紹介！｜東京大学ゲーム研究会">プレイヤー紹介</a></li>
        <li><a href="other-works.html">作者の他の作品</a></li>
      </ul>

      <hr>
      <ul class="wiki-menu-utility">
        <li><a href="https://www.studiogg.jp/">StudioGG</a></li>
        <li><a href="updates.html">アップデート履歴</a></li>
        <li><a href="wiki-history.html">Wiki更新履歴</a></li>
        <li><a href="privacy.html">プライバシーポリシー</a></li>
      </ul>
    </nav>
  `;

  // Wiki内検索の候補。ページ名、リンク先、追加の検索語の順で登録します。
  const items = [
    ['デッキメーカー', './'],
    ['よくある質問', 'faq.html'],
    ['投稿デッキ一覧', 'deck-library.html'],
    ['CPU攻略', 'cpu.html', '勝てない 体験版 シロクマ 初心者'],
    ['初めての方はこちら', 'beginner.html'],
    ['体験版プレイ', 'https://zoowars.studiogg.jp/?v=1.5.1'],
    [
      '各ストアリンク',
      'stores.html',
      'App Store Apple Store iPhone iPad iOS Google Play Android Steam Windows PC 購入 価格 値段 買い切り ダウンロード',
    ],
    ['カード一覧', 'cards.html'],
    ['デッキを探す', 'find-decks.html', 'みんなのデッキ デッキ検索 編成'],
    ['カードランキング（採用率・性能）', 'adoption.html', 'カード採用率ランキング 移動速度 攻撃力 DPS HP コスト効率'],
    ['動物と果物の軌道', 'trajectories.html'],
    ['組み合わせTier表', 'tier.html'],
    ['ダメージ計算機', 'damage-calculator.html'],
    ['盤面編集', 'board.html'],
    ['相関図メーカー', 'correlation.html', '相性 関係 矢印 図 作成'],
    ['豆知識', 'trivia.html'],
    ['小ネタ動画', 'clips.html'],
    ['大会（仮）', 'tournament.html'],
    ['Discordに参加する', 'https://discord.gg/shvw73ctFb'],
    ['作者の他の作品', 'other-works.html'],
    ['StudioGG', 'https://www.studiogg.jp/'],
    ['みんなのnote', 'notes.html'],
    [
      '主観100パーセントプレイヤー紹介！（東京大学ゲーム研究会・ばんちっちばん）',
      'https://tga.squares.net/blog/12887',
    ],
    ['リンゴ算とは？', 'ringo-zan.html'],
    ['アップデート履歴', 'updates.html'],
    ['Wiki更新履歴', 'wiki-history.html'],
    ['プライバシーポリシー', 'privacy.html'],
    ['ネズミ', 'nezumi.html'],
    ['コウモリ', 'koumori.html'],
    ['ウサギ', 'usagi.html'],
    ['モグラ', 'mogura.html'],
    ['サル', 'saru.html'],
    ['シロクマ', 'shirokuma.html'],
    ['タカ', 'taka.html'],
    ['コアラ', 'koala.html'],
    ['ニワトリ', 'niwatori.html'],
    ['イノシシ', 'inoshishi.html'],
    ['パンダ', 'panda.html'],
    ['トラ', 'tora.html'],
    ['フクロウ', 'fukurou.html'],
    ['ライオン', 'lion.html'],
    ['ゴリラ', 'gorilla.html'],
    ['キリン', 'kirin.html'],
    ['ゾウ', 'zou.html'],
    ['リンゴ', 'ringo.html'],
    ['レモン', 'lemon.html'],
    ['メロン', 'melon.html'],
    ['パイナポー', 'pine.html'],
    ['ブドウ', 'budou.html'],
    ['スイカ', 'suika.html'],
  ];

  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');

  if (input) {
    const normalize = (value) => value.normalize('NFKC').toLowerCase();
    const pageEntries = items.map(([title, href, body = '']) => ({
      title,
      href,
      category: 'ページ',
      body,
    }));
    const sources = [
      ['trajectories.html', '軌道', 'section.trajectory[id]', 'h2'],
      ['trivia.html', '豆知識', 'details[id]', 'summary'],
      ['clips.html', '小ネタ動画', 'article[id]', 'h2'],
      ['cpu.html', 'CPU攻略', 'section[id]', 'h2'],
      ['faq.html', 'よくある質問', 'section[id]', 'h2'],
      ['beginner.html', '初心者向け', 'section[id]', 'h2'],
      ['ringo-zan.html', '攻略', 'main', 'h1'],
      ['notes.html', 'みんなのnote', 'main', 'h1'],
      ['updates.html', 'アップデート履歴', 'main', 'h1'],
      ['other-works.html', '作者の他の作品', 'main', 'h1'],
    ];
    const clean = (value) => value.replace(/\s+/g, ' ').trim();
    async function read(path) {
      const response = await fetch(path);
      if (!response.ok) throw new Error('検索データを読み込めませんでした。');
      return response.text();
    }
    let index;
    let pending;
    function loadIndex() {
      const pages = sources.map(async ([path, category, selector, heading]) => {
        const doc = new DOMParser().parseFromString(await read(path), 'text/html');
        return Array.from(doc.querySelectorAll(selector), (node) => {
          const title = node
            .querySelector(heading)
            ?.textContent?.trim()
            .replace(/^\d+\s+/, '');
          if (!title) return null;
          const href = node.id ? path + '#' + encodeURIComponent(node.id) : path;
          return {
            title: category === '軌道' ? title + 'の軌道' : title,
            category,
            href,
            body: clean(node.textContent),
          };
        }).filter(Boolean);
      });
      const cardEntries = read('data/wiki-data.js').then((source) => {
        const data = JSON.parse(
          source.replace(/^\s*window\.ZOO_WIKI\s*=\s*/, '').replace(/;\s*$/, '')
        );
        return data.cards.map((card) => ({
          title: card.name,
          href: card.slug + '.html',
          category: 'カード情報',
          body: [card.desc, card.extra].filter(Boolean).join(' '),
        }));
      });
      return Promise.allSettled([...pages, cardEntries]).then((all) => {
        const entries = all.flatMap((result) =>
          result.status === 'fulfilled' ? result.value : []
        );
        const indexed = new Set(entries.map((entry) => entry.href));
        return [...entries, ...pageEntries.filter((entry) => !indexed.has(entry.href))];
      });
    }
    function renderSearch(entries) {
      const query = normalize(input.value.trim());
      results.hidden = !query;
      results.replaceChildren();
      if (!query) return;
      const words = query.split(/\s+/);
      const hits = entries
        .map((entry) => {
          const title = normalize(entry.title);
          const body = normalize(entry.body);
          if (!words.every((word) => title.includes(word) || body.includes(word))) return null;
          return {
            entry,
            score: title === query ? 3 : words.every((word) => title.includes(word)) ? 2 : 1,
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);
      for (const { entry } of hits) {
        const link = document.createElement('a');
        link.href = entry.href;
        link.textContent = entry.title;
        const offset = normalize(entry.body).indexOf(words[0]);
        const start = Math.max(0, offset - 20);
        const snippet = entry.body.slice(start, start + 86);
        const meta = document.createElement('small');
        meta.style.display = 'block';
        meta.textContent =
          entry.category +
          (snippet
            ? ' · ' +
              (start ? '…' : '') +
              snippet +
              (start + snippet.length < entry.body.length ? '…' : '')
            : '');
        link.append(meta);
        results.append(link);
      }
      if (!hits.length) results.textContent = index ? '該当なし' : '攻略情報を検索中…';
    }
    input.addEventListener('input', () => {
      renderSearch(index || pageEntries);
      if (input.value.trim() && !pending) {
        pending = loadIndex().then((entries) => {
          index = entries;
          renderSearch(entries);
        });
      }
    });
  }

  function openLinkedDetails() {
    const target = document.getElementById(location.hash.slice(1));
    const details = target?.closest('details');
    if (details && !details.open) {
      details.open = true;
      details.scrollIntoView();
    }
  }
  if (location.hash) openLinkedDetails();
  window.addEventListener('hashchange', openLinkedDetails);

  const main = document.querySelector('main');
  const sidebarMenu = sidebar.querySelector('nav.sidebox');
  if (main && sidebarMenu) {
    // 12月23〜24日の閲覧数上位3ページ。動画の新着時はNEWを優先。
    const hotPages = new Set(['./', 'clips.html', 'tier.html']);
    function markHot(link) {
      const badge = document.createElement('small');
      badge.dataset.menuHot = '';
      badge.textContent = 'HOT';
      link.append(badge);
    }
    for (const link of sidebarMenu.querySelectorAll('a[href]')) {
      if (hotPages.has(link.getAttribute('href'))) markHot(link);
    }
    const menu = document.createElement('nav');
    menu.className = 'deck-wiki-menu';
    menu.setAttribute('aria-label', '攻略Wikiメニュー');
    const style = document.createElement('style');
    style.textContent = `
  [data-menu-new], [data-menu-hot] {
    display:inline-block; margin-left:4px; padding:1px 4px; border-radius:4px;
    font:700 10px/1.3 system-ui,sans-serif; vertical-align:middle;
    background:#fae3aa; color:#524012;
  }
  [data-menu-hot] { background:#ffe1dc; color:#a02616; }
  .wiki-shortcuts { background:#fff; }
  .deck-wiki-menu { display: none; }
  @media (max-width: 760px) {
    .deck-wiki-menu:not(:empty) {
      display: block;
      margin: 0 0 16px;
      border: 1px solid var(--border, #c9c9c9);
      border-radius: 8px;
    }
    .deck-wiki-headings {
      display: grid;
      grid-template-columns: repeat(5, auto);
      overflow-x: auto;
    }
    .deck-wiki-headings > a:last-child { position:relative; justify-content:center; color:#305d37; background:#f2f8ef; border-radius:0 7px 7px 0; }
    .deck-wiki-headings :is(button,a) {
      box-sizing: border-box;
      white-space: nowrap;
      min-height: 44px;
      padding: 8px 4px;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    @media (max-width: 410px) {
      .deck-wiki-headings :is(button,a) {
        font-size: clamp(12px, 3.4vw, 14px);
        padding-inline: 2px;
      }
      .deck-wiki-headings :is([data-menu-new],[data-menu-hot]) { font-size: 9px !important; }
    }
    .deck-wiki-headings button { position: relative; }
    .deck-wiki-headings button::after {
      display: inline-block;
      content: "";
      margin-left: 2px;
      border-inline: 3px solid transparent;
      border-top: 4px solid currentColor;
      vertical-align: middle;
    }
    @media (max-width: 540px) {
      .deck-wiki-headings :is([data-menu-new],[data-menu-hot]) {
        position: absolute;
        right: 5px;
        top: 1px;
        line-height: 12px;
      }
    }
    .deck-wiki-headings button[aria-expanded="true"] {
      text-decoration: underline;
      text-underline-offset: 4px;
    }
    .deck-wiki-headings button:focus-visible { outline-offset: -3px; }
    .deck-wiki-menu ul { margin: 0; padding: 0 12px 8px 32px; }
    .deck-wiki-menu a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
  }
    `;
    document.head.append(style);
    const headings = sidebarMenu.querySelectorAll(':scope > h3');
    const row = document.createElement('div');
    row.className = 'deck-wiki-headings';
    const panel = document.createElement('div');
    panel.id = 'deck-wiki-links';
    panel.hidden = true;
    // PCとスマホで同じ攻略メニューを使います。
    const clips = sidebarMenu.querySelector('a[href="clips.html"]');
    let strategyButton, strategyBadge;
    let activeButton;
    for (const heading of headings) {
      const links = heading.nextElementSibling;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = heading.textContent;
      if (links.querySelector('a[href="tier.html"]')) {
        strategyButton = button;
      }
      const badge =
        links.querySelector('[data-menu-new]') || links.querySelector('[data-menu-hot]');
      if (button === strategyButton) strategyBadge = badge;
      if (badge) button.append(badge.cloneNode(true));

      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', () => {
        const shouldOpen = activeButton !== button;
        activeButton?.setAttribute('aria-expanded', 'false');
        activeButton = shouldOpen ? button : undefined;
        panel.hidden = !shouldOpen;
        panel.replaceChildren(...(shouldOpen ? [links.cloneNode(true)] : []));
        button.setAttribute('aria-expanded', String(shouldOpen));
      });
      row.append(button);
    }
    // 検索用の固定ページから、現在地・外部サイト・管理系のページを除く。
    const excluded = new Set([
      'privacy.html', 'wiki-history.html', 'updates.html', 'faq.html', 'stores.html',
    ]);
    const destinations = items
      .map(([, href]) => href)
      .filter((href) => (href === './' || /^[a-z0-9-]+\.html$/.test(href)) && !excluded.has(href))
      .filter((href) => {
        const canonical = (path) => path.replace(/\/index\.html$/, '/');
        return canonical(new URL(href, document.baseURI).pathname) !== canonical(location.pathname);
      });
    const random = document.createElement('a');
    random.textContent = 'ランダム';
    random.title = 'Wiki内の別のページへ移動';
    random.rel = 'nofollow';
    if (Date.now() < Date.parse('2027-01-06T00:00:00+09:00')) markNew(random);
    row.append(random);

    const desktopRandom = random.cloneNode(true);
    if (desktopRandom.firstChild?.nodeType === Node.TEXT_NODE) desktopRandom.firstChild.nodeValue = 'ランダムなページへ';
    const shortcuts = document.createElement('ul');
    shortcuts.className = 'wiki-shortcuts';
    const randomItem = document.createElement('li');
    randomItem.append(desktopRandom);
    shortcuts.append(randomItem);
    sidebarMenu.prepend(shortcuts);
    // GA4: ランダムリンクの利用回数を記録（遷移や外観は変えない）。
    function trackRandomClick(menuVariant) {
      if (navigator.doNotTrack === '1' || !window.__wikiAnalyticsLoaded || typeof window.gtag !== 'function') return;
      window.gtag('event', 'random_click', {
        menu_variant: menuVariant,
        page_location: location.origin + location.pathname,
      });
    }
    for (const [link, menuVariant] of [[random, 'mobile'], [desktopRandom, 'desktop']]) {
      link.addEventListener('click', () => trackRandomClick(menuVariant));
      link.addEventListener('auxclick', (event) => {
        if (event.button === 1) trackRandomClick(menuVariant);
      });
    }
    function chooseDestination() {
      const href = destinations[Math.floor(Math.random() * destinations.length)];
      random.href = desktopRandom.href = href;
    }
    chooseDestination();
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) chooseDestination();
    });
    document.querySelector('.deck-shortcuts a[href="clips.html"]')?.remove();
    menu.append(row, panel);
    main.prepend(menu);
    const seenKey = 'zoo-clips-seen-v1',
      cacheKey = 'zoo-clips-check-v1';
    function readJSON(key) {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch {
        return null;
      }
    }
    function saveJSON(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }
    function markNew(node) {
      if (!node || node.querySelector('[data-menu-new]')) return;
      const tag = document.createElement('small');
      tag.dataset.menuNew = '';
      tag.textContent = 'NEW';
      node.append(tag);
    }
    function updateClips(ids, onList) {
      const seen = readJSON(seenKey);
      const known = new Set(Array.isArray(seen) ? seen : ids.slice(1));
      const fresh = ids.filter((id) => !known.has(id));
      if (onList) {
        for (const id of fresh) markNew(document.getElementById('clip-' + id)?.querySelector('h2'));
        saveJSON(seenKey, ids);
      }
      const openLink = panel.querySelector('a[href="clips.html"]');
      for (const link of [clips, openLink].filter(Boolean)) {
        link.querySelector('[data-menu-new],[data-menu-hot]')?.remove();
        if (!onList && fresh.length) markNew(link);
        else if (hotPages.has('clips.html')) markHot(link);
      }
      if (strategyButton) {
        strategyButton.querySelector('[data-menu-new],[data-menu-hot]')?.remove();
        if (!onList && fresh.length) markNew(strategyButton);
        else if (strategyBadge) strategyButton.append(strategyBadge.cloneNode(true));
      }
    }
    // 動画APIは新着順。最近の更新には先頭の公開動画だけを渡す。
    function announceLatest(clip) {
      const list = document.getElementById('wiki-recent-list');
      if (!list) return;
      const seen = readJSON(seenKey);
      list.latestClip = clip && /^[a-zA-Z0-9_-]+$/.test(clip.id)
        ? { ...clip, unread: !Array.isArray(seen) || !seen.includes(clip.id) }
        : null;
      list.dispatchEvent(new Event('latest-clip'));
    }
    function rememberList(items, onList) {
      const ids = items.map((item) => item.id);
      const latest = items.length ? {
        id: items[0].id, title: String(items[0].title || '無題の小ネタ'),
        author: String(items[0].author || '匿名')
      } : null;
      saveJSON(cacheKey, { ids, latest, time: Date.now() });
      announceLatest(latest);
      updateClips(ids, onList);
    }
    async function checkClips() {
      const cached = readJSON(cacheKey);
      if (Array.isArray(cached?.ids)) {
        updateClips(cached.ids, false);
        if (Date.now() - cached.time < 300000 && 'latest' in cached) {
          announceLatest(cached.latest);
          return;
        }
      }
      try {
        if (!window.ZOO_CLIP_ENDPOINT)
          await new Promise((resolve, reject) => {
            const config = document.createElement('script');
            config.src = 'data/clip-config.js';
            config.onload = resolve;
            config.onerror = reject;
            document.head.append(config);
          });
        if (!window.ZOO_CLIP_ENDPOINT) return;
        const response = await fetch(window.ZOO_CLIP_ENDPOINT, {
          credentials: 'omit',
          cache: 'no-store',
        });
        const data = await response.json();
        if (data.ok && Array.isArray(data.items)) rememberList(data.items, false);
      } catch {}
    }
    if (location.pathname.endsWith('/clips.html')) {
      document.addEventListener('wiki-clips-loaded', (e) => rememberList(e.detail, true));
    } else {
      checkClips();
      window.addEventListener('pageshow', (e) => {
        if (e.persisted) checkClips();
      });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) checkClips();
      });
    }
  }

  window.__wikiMenuLoaded = true;
})();

// Desktop footer navigation: reuse the sidebar menu so both stay in sync.
(() => {
  const mount = () => {
    const footer = document.querySelector('footer.footer');
    const source = document.querySelector('.sidebar nav.sidebox');
    if (!footer || !source || footer.querySelector('.wiki-footer-menu')) return;
    const groups = Array.from(source.querySelectorAll(':scope > h3'), (heading) => ({
      title: heading.textContent,
      links: heading.nextElementSibling.querySelectorAll('a[href]'),
    }));
    const nav = document.createElement('nav');
    nav.className = 'wiki-footer-menu';
    nav.setAttribute('aria-label', 'フッターメニュー');
    const pagePath = (path) => path.replace(/\/$/, '/index.html');
    for (const group of groups) {
      if (!group.links.length) continue;
      const col = document.createElement('div');
      const heading = document.createElement('h2');
      heading.textContent = group.title;
      const list = document.createElement('ul');
      for (const original of group.links) {
        const item = document.createElement('li');
        const link = original.cloneNode(true);
        if (
          link.origin === location.origin &&
          pagePath(link.pathname) === pagePath(location.pathname)
        ) {
          link.setAttribute('aria-current', 'page');
        }
        item.append(link);
        list.append(item);
      }
      col.append(heading, list);
      nav.append(col);
    }
    if (!nav.children.length) return;
    const utilities = source.querySelector('.wiki-menu-utility');
    utilities.previousElementSibling.remove();
    footer.prepend(utilities);
    const style = document.createElement('style');
    style.textContent = `
      .wiki-footer-menu{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 24px;padding:0 0 18px;margin:0 0 14px;border-bottom:1px solid var(--border,#c9c9c9);font-size:13px;line-height:1.6}
      .wiki-footer-menu h2{font-size:13px;line-height:1.5;color:var(--text,#222);margin:0 0 7px;font-weight:700}
      .wiki-footer-menu ul{list-style:none;margin:0;padding:0}
      .footer .wiki-menu-utility{list-style:none;padding:0;margin:0 0 10px;display:flex;flex-wrap:wrap;gap:4px 16px}
      .wiki-footer-menu li{margin:0 0 5px;overflow-wrap:anywhere}
      .wiki-footer-menu a[aria-current="page"]{font-weight:700}
      @media(min-width:761px) and (max-width:950px){.wiki-footer-menu{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:760px){.wiki-footer-menu{display:none}}
    `;
    document.head.append(style);
    footer.prepend(nav);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();

// External links: make the destination and new-tab behavior clear before navigation.
(() => {
  if (window.__wikiExternalLinksLoaded) return;
  window.__wikiExternalLinksLoaded = true;
  const rootPath = '/zoo-wars-wiki/';
  const isExternal = (link) => {
    try {
      const url = new URL(link.getAttribute('href'), document.baseURI);
      if (!['http:', 'https:'].includes(url.protocol)) return false;
      if (url.origin !== location.origin) return true;
      return location.pathname.startsWith(rootPath) && !url.pathname.startsWith(rootPath);
    } catch {
      return false;
    }
  };
  const decorate = (link) => {
    if (!link.hasAttribute('href') || !isExternal(link)) return;
    link.target = '_blank';
    link.relList.remove('opener');
    link.relList.add('noopener');
    link.relList.add('noreferrer');
    if (link.querySelector('[data-wiki-external-note]')) return;
    const note = document.createElement('span');
    note.dataset.wikiExternalNote = '1';
    note.textContent = '（外部サイト）';
    note.style.cssText =
      'font-size:0.8em;font-weight:normal;display:inline-block;text-decoration:none;';
    link.append(note);
  };
  const scan = (root) => {
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.matches?.('a[href]')) decorate(root);
    root.querySelectorAll('a[href]').forEach(decorate);
  };
  const start = () => {
    scan(document);
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') decorate(record.target);
        else record.addedNodes.forEach(scan);
      }
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    });
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();

// Shared page editor, loaded after existing page renderers.
(() => {
  const load = () => {
    if (
      document.body.hasAttribute('data-reference') ||
      /\/(find-decks|adoption|tournament|kifu-001)\.html$/.test(location.pathname) ||
      document.querySelector('script[data-wiki-editor]')
    )
      return;
    const script = document.createElement('script');
    script.dataset.wikiEditor = '1';
    script.src = 'assets/wiki-edit.js?v=20261223-admin';
    document.head.append(script);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', load, { once: true });
  else load();
})();

// Related public decks: only load on the 23 card detail pages.
(() => {
  const load = () => {
    const slug =
      document.body.dataset.slug ||
      location.pathname
        .split('/')
        .pop()
        .replace(/\.html$/, '');
    if (
      !/^(nezumi|koumori|usagi|mogura|saru|shirokuma|taka|koala|niwatori|inoshishi|panda|tora|fukurou|lion|gorilla|kirin|zou|ringo|lemon|melon|pine|budou|suika)$/.test(
        slug
      )
    )
      return;
    if (document.querySelector('script[data-card-related-decks]')) return;
    const script = document.createElement('script');
    script.dataset.cardRelatedDecks = '1';
    script.src = 'assets/card-related-decks.js?v=20261223-admin';
    document.head.append(script);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', load, { once: true });
  else load();
})();

// Header: a small, optional polar-bear walk.
(() => {
  const mount = () => {
    const header = document.querySelector('.header .header-inner');
    if (!header || header.querySelector('.wiki-walk')) return;
    const titleLink = header.querySelector('.site-title');
    if (titleLink && titleLink.textContent.trim() === '動物園ウォーズ攻略Wiki') {
      titleLink.innerHTML = '<span style="display:inline-block;vertical-align:middle">動物園ウォーズ攻略Wiki<small style="display:block;font-size:11px;line-height:1.2;color:#40684e;letter-spacing:.04em">ファンサイト</small></span>';
    }
    const bearImage =
      window.CARD_IMAGES?.shirokuma ||
      'data:image/png;base64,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';
    const style = document.createElement('style');
    style.textContent = `
      .header-inner.wiki-walk-ready{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;min-width:0}
      .wiki-walk-ready .site-title{font-size:clamp(20px,3vw,24px);white-space:nowrap;min-width:0;line-height:1.2;justify-self:start}
      .wiki-walk{display:flex;align-items:center;gap:4px;margin-left:auto;flex:0 0 auto;line-height:1;user-select:none}
      .wiki-walk-track{position:relative;width:168px;height:40px;isolation:isolate;overflow:hidden}
      .wiki-walk-track::before{content:"";position:absolute;left:14px;right:14px;bottom:6px;height:2px;background:#c6d4c7;border-radius:2px;z-index:0}
      .wiki-walk-castle{position:absolute;bottom:5px;width:30px;height:31px;border:0;padding:0;background:none;z-index:2;display:block}
      .wiki-walk-castle.left{left:0}
      .wiki-walk-castle.right{right:0;cursor:pointer}
      .wiki-walk-castle::before{content:"";position:absolute;inset:0;background:#858f98;clip-path:polygon(0 0,25% 0,25% 18%,38% 18%,38% 0,62% 0,62% 18%,75% 18%,75% 0,100% 0,100% 32%,90% 32%,90% 100%,10% 100%,10% 32%,0 32%)}
      .wiki-walk-castle.left::before{background:#859b8b}
      .wiki-walk-castle::after{content:"";position:absolute;bottom:0;left:10px;width:10px;height:16px;background:#3d4b48;border-radius:6px 6px 0 0}
      .wiki-walk-castle.right::after{background:#394552}
      .wiki-walk-castle:disabled{cursor:default}
      @keyframes wiki-bear-walk{from{transform:translateX(0)}to{transform:translateX(var(--walk-distance))}}
      .wiki-walk-bear{animation:wiki-bear-walk 3.6s linear forwards;position:absolute;left:4px;bottom:8px;width:28px;height:25px;object-fit:contain;z-index:1;pointer-events:none}
      .wiki-walk-controls{display:flex;flex-direction:column;align-items:center;gap:2px;flex:none}
      .wiki-walk-launch{border:1px solid #a8b6a9;background:white;border-radius:5px;display:block;padding:1px;width:30px;height:30px;box-sizing:border-box;cursor:pointer}
      .wiki-walk-launch img{display:block;width:100%;height:100%;object-fit:contain;border-radius:3px}
      .wiki-walk-launch:disabled{opacity:.45;cursor:default}
      .wiki-walk-launch:focus-visible,.wiki-walk-castle.right:focus-visible{outline:2px solid #39734b;outline-offset:2px}
      .wiki-walk-cost{font-size:10px;font-weight:700;color:#41694b;font-variant-numeric:tabular-nums;white-space:nowrap}
      @media(max-width:600px){
        .header-inner.wiki-walk-ready{grid-template-columns:minmax(0,1fr) clamp(108px,32vw,174px);padding:8px 8px;gap:6px;min-height:60px}
        .wiki-walk-ready .site-title{font-size:clamp(14px,4.32vw,21.5px);letter-spacing:-.02em}
        .wiki-walk-ready .site-title::after{display:inline-block;width:clamp(32px,10.5vw,44px);height:34px;margin-left:2px}
        .wiki-walk{width:100%;min-width:0;margin-left:0;gap:3px}
        .wiki-walk-track{flex:1 1 0;min-width:0;width:0;height:32px}
        .wiki-walk-track::before{left:10px;right:10px;bottom:5px}
        .wiki-walk-castle{width:21px;height:23px;bottom:4px}
        .wiki-walk-castle::after{left:7px;width:7px;height:11px}
        .wiki-walk-bear{width:20px;height:19px;left:2px;bottom:6px}
        .wiki-walk-launch{width:28px;height:28px}
        .wiki-walk-cost{font-size:9px}
      }
      @media(max-width:340px){
        .wiki-walk-ready .site-title::after{width:30px;height:29px}
      }
      @media(max-width:319px){
        .header-inner.wiki-walk-ready{grid-template-columns:minmax(0,1fr) 97px;gap:4px;padding-inline:6px}
        .wiki-walk-ready .site-title{font-size:clamp(12px,4.3vw,14px)}
        .wiki-walk-ready .site-title::after{width:24px;height:24px}
      }
    `;
    document.head.append(style);
    const widget = document.createElement('div');
    widget.className = 'wiki-walk';
    widget.setAttribute('role', 'group');
    widget.setAttribute('aria-label', 'シロクマのおさんぽ');
    widget.innerHTML =
      '<div class="wiki-walk-track"><span class="wiki-walk-castle left" aria-hidden="true"></span><button type="button" class="wiki-walk-castle right" aria-label="シロクマを出す（コスト3）" title="シロクマを出す"></button></div><div class="wiki-walk-controls"><button type="button" class="wiki-walk-launch" aria-label="シロクマを出す（コスト3）" title="シロクマ（コスト3）"><img alt="" draggable="false"></button><span class="wiki-walk-cost" aria-label="コスト"></span></div>';
    const track = widget.querySelector('.wiki-walk-track');
    const castle = widget.querySelector('.wiki-walk-castle.right');
    const launch = widget.querySelector('.wiki-walk-launch');
    const counter = widget.querySelector('.wiki-walk-cost');
    launch.querySelector('img').src = bearImage;
    const price = 3,
      maxCost = 10;
    let cost = 5;
    let nextRecovery = Date.now() + 2000;
    const render = () => {
      counter.textContent = cost + '/' + maxCost;
      counter.setAttribute('aria-label', 'コスト ' + cost + ' / ' + maxCost);
      launch.disabled = castle.disabled = cost < price;
    };
    const recover = () => {
      const now = Date.now();
      if (now < nextRecovery) return;
      const ticks = Math.floor((now - nextRecovery) / 2000) + 1;
      nextRecovery += ticks * 2000;
      cost = Math.min(maxCost, cost + ticks);
      render();
    };
    const send = () => {
      recover();
      if (cost < price) return;
      cost -= price;
      render();
      const bear = document.createElement('img');
      bear.className = 'wiki-walk-bear';
      bear.src =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFgAAABOCAMAAACTxCGAAAAAYFBMVEVoZWQsLxs5N0k5RxtDVh7x49b0q1/yyaBCPDvgvJuioJ+Bfn3ynTA/QFNAPkn+/v5rdKQiFxYtJyro6OdKR03xlgKop6bJyMgpJxk5MzPa2dgcGRm4t7aLiYhqZ2eZlpZNquwUAAAAIHRSTlP/////////////////////AP///////////////////3wvzbcAAAPNSURBVHjatZkJk6sgDICjtde+g01gkUv9///ygUertSpaXmZ2dlrLRwhJCBG+E0lORPnoM8QOJAySifdU7IX2gv0YLQBuZG0+f2qtBskYr4RXew9YINYlC2IqO9JqWIz9xVknpRjIUWAkyQYxgPRYeTCOt9HzKWPQTxwDRuVGI8/a4wQ00ksDfjHUjJ4yDphHggkrNhnajOdh5dfkKSsRI8F442yP1NHgkcLnFeD18vNz9f9lJDh77s31989lGf0T5BxskUeBEcuBG0ZeFhVuwfcj4Mug0wrY28JFggUO7nRfBbfzhvVU0ZtXDzv3e80UYffuflauI8GEMLjb+XK5bnpbHyERNlZmlxsz00bIJpioZDvlF/7ZBucPC+8QTdtgwnI/GHAbjLCfyxqfOmFLYXcA7LbBSPwAmHu/gMjg2Ll7W+D8yNZ1KRk2nJgfAsstMIpDXJ85BRxzNiPldC2uMRNwDusZUy6A/eEs+CQkkMwYTHBs70JFMQLzUBLIcR7KVsGkz4tB+0ymbzT2jgzH9o43zdTGsjJsBxiOOUUwDfyHuIsAVwfB3mtg1Snk/wEfy5kRYFQbmUIGUznDa7kTvOUUYEsmrZBUz9MbrNVW9w1w5W8mIQZttRMckXcRXTMNwk2w0hGFCudLIQ/LLvHFjsvy5uHx4AgLoQWwthbYJ+D3SSjPrHafcN+fIAK9Zxr2IXh+5pG/hnL2oTTzU9qfZYZ9LPOCJXvj7ClKLMSGJZD7a1GoEVJwfSGUT8Bk6yTcWeE9OcE/Ak+vCmRdGi4PXaceLMS3SGUI9oWiA4u2B2NTGYJRf8/LkSpXAqZSmPcXyL8Ipg2WMhG4bNtN8N3FsExm4aHD0ncNKE3MjXpCXZ+DYzJLcBrAputppVLYoRqBXaIs0RYbRQtWbYEm05lYYN+CpJoHsEvlbKQGMFUpNW7wNDRNieqy+SjuODdmOHjcQ2NfTOHL7Wo2sL88+eG9GGNKL7KB+tbWhaiGIxhIP7pYhbXPygegGux9lhXUQgjN+yGktb75P01E+CrC9X5Mk/YY3sphLW2zfTy0m7OymGVdMzrLTqdTUUyLSP+7VgFpszH49LjDetfOVJAwvPgusLtGSqvWexuFQn0dZbfnjH1F0WA2/v2pU9gpu9miU919FYJjwPjrW2clUvOmqY/5YrtbWfjjwnkrZ9PDNPMZ3zy6ng+w9Uq4Www3MBSBewUHK4XCTfY+PpzdnqsnX200shGzWd/NW4lgYuTCe7i/xERzg3rqTW+zaB3qNH1ps4u7/OYmU+plFdmBl1r/AAyWpWDJX/FiAAAAAElFTkSuQmCC';
      bear.alt = '';
      track.append(bear);
      const distance = Math.max(0, track.clientWidth - castle.offsetWidth - 2);
      bear.style.setProperty('--walk-distance', distance + 'px');
      bear.addEventListener('animationend', () => bear.remove(), { once: true });
    };
    launch.addEventListener('click', send);
    castle.addEventListener('click', send);
    header.classList.add('wiki-walk-ready');
    header.append(widget);
    render();
    window.setInterval(recover, 2000);
    document.addEventListener('visibilitychange', recover);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
