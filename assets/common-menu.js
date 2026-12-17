// GA4: asynchronous loading; do not transmit deck-sharing hashes or query strings.
(() => {
  if (window.__wikiAnalyticsLoaded || navigator.doNotTrack === '1') return;
  window.__wikiAnalyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
  window.gtag('js', new Date());
  window.gtag('config', 'G-5JH3MV1JNZ', {
    page_location: location.origin + location.pathname,
    allow_google_signals: false,
    allow_ad_personalization_signals: false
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

  sidebar.innerHTML = `
    <div class="sidebox">
      <h2>Wiki内検索</h2>
      <input
        id="searchInput"
        class="search"
        type="search"
        placeholder="カード・項目を検索"
      >
      <div
        id="searchResults"
        class="search-results"
        hidden
      ></div>
    </div>

    <nav class="sidebox">
      <h2>メニュー</h2>
      <ul>
        <li><a href="index.html">デッキメーカー</a></li>
      </ul>

      <hr>
      <h3>★はじめに</h3>
      <ul>
        <li><a href="beginner.html">初心者はこちら</a></li>
      </ul>

      <hr>
      <h3>★カード</h3>
      <ul>
        <li><a href="cards.html">カード一覧</a></li>
      </ul>

      <hr>
      <h3>★攻略</h3>
      <ul>
        <li><a href="cpu.html">CPU攻略</a></li>
        <li><a href="trivia.html">豆知識</a></li>
      </ul>

      <hr>
      <h3>★コミュニティ</h3>
      <ul>
        <li><a href="https://discord.gg/shvw73ctFb" target="_blank" rel="noopener noreferrer">Discordに参加する</a></li>
      </ul>

      <hr>
      <h3>★応援</h3>
      <ul>
        <li><a href="other-works.html">作者の他の作品</a></li>
        <li>
          <a href="https://www.studiogg.jp/">StudioGG</a>
        </li>
        <li><a href="notes.html">note紹介</a></li>
      </ul>

      <hr>
      <h3>★その他</h3>
      <ul>
        <li><a href="terms.html">用語・略称</a></li>
        <li><a href="ringo-zan.html">リンゴ算とは？</a></li>
        <li><a href="updates.html">アップデート履歴</a></li>
        <li><a href="wiki-history.html">Wiki更新履歴</a></li>
        <li><a href="privacy.html">プライバシーポリシー</a></li>
      </ul>
    </nav>
  `;

  const items = [
    ['デッキメーカー', 'index.html'],
    ['初心者はこちら', 'beginner.html'],
    ['カード一覧', 'cards.html'],
    ['CPU攻略', 'cpu.html'],
    ['豆知識', 'trivia.html'],
    ['Discordに参加する', 'https://discord.gg/shvw73ctFb'],
    ['作者の他の作品', 'other-works.html'],
    ['StudioGG', 'https://www.studiogg.jp/'],
    ['note紹介', 'notes.html'],
    ['用語・略称', 'terms.html'],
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
    ['ライオン', 'lion.html'],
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
    input.addEventListener('input', () => {
      const query = input.value.trim().toLowerCase();

      if (!query) {
        results.hidden = true;
        results.innerHTML = '';
        return;
      }

      const hits = items
        .filter(([name]) => name.toLowerCase().includes(query))
        .slice(0, 10);

      results.innerHTML = hits.length
        ? hits
          .map(([name, url]) => `<a href="${url}">${name}</a>`)
          .join('')
        : '該当なし';

      results.hidden = false;
    });
  }

  window.__wikiMenuLoaded = true;
})();
