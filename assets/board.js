(() => {
  const field = document.getElementById('board-field');
  const status = document.getElementById('board-status');
  const undo = document.getElementById('board-undo');
  const clear = document.getElementById('board-clear');
  const animals = window.ZOO_WIKI.cards.filter(card => card.kind.startsWith('動物'));
  const pieces = [];
  let selected;

  function icon(card, direction) {
    const img = document.createElement('img');
    img.src = window.CARD_IMAGES[card.slug];
    img.alt = '';
    img.draggable = false;
    if (direction === 'right') img.classList.add('board-mirrored');
    return img;
  }

  for (const [direction, label] of [['right', '右向き'], ['left', '左向き']]) {
    const palette = document.getElementById('board-' + direction);
    for (const card of animals) {
      const control = document.createElement('button');
      const name = card.name + '（' + label + '）';
      control.type = 'button';
      control.title = name;
      control.setAttribute('aria-label', name);
      control.setAttribute('aria-pressed', 'false');
      control.append(icon(card, direction));
      control.onclick = () => {
        selected?.control.setAttribute('aria-pressed', 'false');
        selected = {card, direction, control, name};
        control.setAttribute('aria-pressed', 'true');
        status.textContent = name + 'を選択中';
      };
      palette.append(control);
    }
  }

  function updateControls() {
    undo.disabled = clear.disabled = !pieces.length;
  }

  field.onclick = event => {
    if (!selected) {
      status.textContent = '下から動物を選んでください。';
      return;
    }
    const rect = field.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Keyboard activation places the icon in the center.
    const x = event.detail === 0 ? .5 : (event.clientX - rect.left) / rect.width;
    const y = event.detail === 0 ? .5 : (event.clientY - rect.top) / rect.height;
    const piece = icon(selected.card, selected.direction);
    piece.classList.add('board-piece');
    piece.title = selected.name;
    piece.style.left = (Math.min(1, Math.max(0, x)) * 100) + '%';
    piece.style.top = (Math.min(1, Math.max(0, y)) * 100) + '%';
    field.append(piece);
    pieces.push(piece);
    status.textContent = selected.name + 'を配置しました。';
    updateControls();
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
