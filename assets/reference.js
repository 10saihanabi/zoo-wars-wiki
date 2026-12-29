// カード名とリンクは画像を読み込めなくても使えるようにする。
for (const img of document.querySelectorAll('.lineup img[data-card]')) {
  const url = window.CARD_IMAGES?.[img.dataset.card];
  if (url) {
    img.src = url;
    img.hidden = false;
  }
}
