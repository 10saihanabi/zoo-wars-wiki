(() => {
  const D = window.ZOO_WIKI;

  // Card data remains historical; only the current-version announcement is updated.

  document.getElementById('content').innerHTML = `
    <section id="discord-community">
      <h1>コミュニティ</h1>
      <p>攻略情報の交換や対戦募集、スクリーンショットの共有はDiscordへ！</p>
      <p><a class="button-link" href="https://discord.gg/shvw73ctFb" target="_blank" rel="noopener noreferrer">Discordに参加する</a></p>
    </section>

    <h1>現行環境</h1>
    <div class="box current">
      <strong>Ver.1.5.1 / 2026-12-11</strong><br>
      カードのバランス調整・不具合修正が実施され、無料ブラウザ体験版が公開されました。
      カード性能・旧環境の記事は最新バージョンと異なる場合があります。
    </div>

    <p>
      <a href="updates.html">アップデート履歴を見る →</a>
    </p>
  `;
})();
