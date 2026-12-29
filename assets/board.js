(() => {
  const field = document.getElementById('board-field');
  const status = document.getElementById('board-status');
  const undo = document.getElementById('board-undo');
  const clear = document.getElementById('board-clear');
  const pieces = [];
  let selected;

  // 盤面用のアイコン。動物の向きはここで指定します。
  function icon(card, direction) {
    const img = document.createElement('img');
    img.src = window.CARD_IMAGES[card.slug];
    img.alt = '';
    img.draggable = false;
    if (direction === 'right') img.classList.add('board-mirrored');
    return img;
  }

  for (const [direction, label] of [
    ['right', '右向き'],
    ['left', '左向き'],
  ]) {
    const palette = document.getElementById('board-' + direction);
    const fruits = document.createElement('div');
    fruits.className = 'board-fruits';
    fruits.setAttribute('role', 'group');
    fruits.setAttribute('aria-label', '果物（' + label + '）');
    for (const card of window.ZOO_WIKI.cards) {
      const control = document.createElement('button');
      const name = card.name + '（' + label + '）';
      control.type = 'button';
      control.title = name;
      control.setAttribute('aria-label', name);
      control.setAttribute('aria-pressed', 'false');
      control.append(icon(card, direction));
      control.onclick = () => {
        selected?.control.setAttribute('aria-pressed', 'false');
        selected = { card, direction, control, name };
        control.setAttribute('aria-pressed', 'true');
        status.textContent = name + 'を選択中';
      };
      (card.kind === '果物' ? fruits : palette).append(control);
    }
    palette.append(fruits);
  }

  function updateControls() {
    undo.disabled = clear.disabled = !pieces.length;
  }

  field.onclick = (event) => {
    if (!selected) {
      status.textContent = '下から動物・果物を選んでください。';
      return;
    }
    const rect = field.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Keyboard activation places the icon in the center.
    const x = event.detail === 0 ? 0.5 : (event.clientX - rect.left) / rect.width;
    const y = event.detail === 0 ? 0.5 : (event.clientY - rect.top) / rect.height;
    const piece = icon(selected.card, selected.direction);
    piece.classList.add('board-piece');
    piece.title = selected.name;
    piece.style.left = Math.min(1, Math.max(0, x)) * 100 + '%';
    piece.style.top = Math.min(1, Math.max(0, y)) * 100 + '%';
    field.append(piece);
    pieces.push(piece);
    status.textContent = selected.name + 'を配置しました。';
    updateControls();
  };

  const save = document.getElementById('board-save');
  const preview = document.getElementById('board-preview');
  const download = document.getElementById('board-download');
  const background = field.querySelector('img');

  save.onclick = async () => {
    save.disabled = true;
    try {
      const snapshot = pieces.slice();
      await Promise.all([background, ...snapshot].map((img) => img.decode()));
      // Map the rendered icon bounds to the original field, excluding its border.
      const bounds = background.getBoundingClientRect();
      const width = background.naturalWidth;
      const height = background.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height + 36;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(background, 0, 0);
      for (const piece of snapshot) {
        const rect = piece.getBoundingClientRect();
        const mirrored = piece.classList.contains('board-mirrored');
        const edge = mirrored ? rect.right : rect.left;
        ctx.save();
        ctx.scale(width / bounds.width, height / bounds.height);
        ctx.translate(edge - bounds.left, rect.top - bounds.top);
        if (mirrored) ctx.scale(-1, 1);
        ctx.drawImage(piece, 0, 0, rect.width, rect.height);
        ctx.restore();
      }
      ctx.fillStyle = '#f5f7f3';
      ctx.fillRect(0, height, width, 36);
      ctx.fillStyle = '#536453';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('動物園ウォーズ攻略Wiki', width - 16, height + 25);
      const png = canvas.toDataURL('image/png');
      preview.querySelector('img').src = png;
      download.href = png;
      preview.showModal();
    } catch {
      status.textContent =
        '画像を作成できませんでした。ページの読み込み後にもう一度お試しください。';
    } finally {
      save.disabled = false;
    }
  };

  undo.onclick = () => {
    pieces.pop()?.remove();
    status.textContent = '最後に置いたアイコンを取り除きました。';
    updateControls();
  };

  clear.onclick = () => {
    for (const piece of pieces) piece.remove();
    pieces.length = 0;
    status.textContent = '盤面を空にしました。';
    updateControls();
  };
})();
