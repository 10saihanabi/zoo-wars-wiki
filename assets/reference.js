// カード名とリンクは画像を読み込めなくても使えるようにする。
for (const img of document.querySelectorAll('.lineup img[data-card]')) {
  const url = window.CARD_IMAGES?.[img.dataset.card];
  if (url) {
    img.src = url;
    img.hidden = false;
  }
}

// Discordでは山括弧でURLを囲むと埋め込みプレビューを抑えられます。
const lineup = document.querySelector('.lineup');
if (lineup) {
  const url = document.querySelector('link[rel="canonical"]').href;
  const share = document.createElement('details');
  share.className = 'snapshot';
  share.innerHTML = '<summary>このデッキを共有</summary><p role="status"></p>';
  const status = share.querySelector('p');
  for (const [label, value] of [['URLをコピー', url], ['Discord用（画像なし）', '<' + url + '>']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = 'コピーしました。';
      } catch {
        window.prompt('リンクをコピーしてください', value);
      }
    };
    status.before(button);
  }
  lineup.after(share);
}
