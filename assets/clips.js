(() => {
  'use strict';
  const $ = id => document.getElementById('clip-' + id);
  const dialog = $('upload'), form = $('form'), file = $('file'), preview = $('preview');
  const send = $('submit'), feedback = $('feedback'), state = $('state');
  const endpoint = window.ZOO_CLIP_ENDPOINT;
  const preparing = '現在、投稿受付の準備中です。動画の選択とプレビューはお試しいただけます。';
  let ready = false, valid = false, busy = false, url = '', token = '', loading;

  function note(message, error = false) {
    feedback.toggleAttribute('data-error', error);
    feedback.textContent = message;
    send.disabled = busy || !ready || !valid || !$('consent').checked;
  }
  function reset() {
    valid = false;
    token = '';
    $('name').disabled = $('author').disabled = false;
    preview.pause();
    preview.onloadedmetadata = preview.onerror = null;
    preview.removeAttribute('src');
    preview.load();
    if (url) URL.revokeObjectURL(url);
    url = '';
    preview.hidden = true;
    $('meta').textContent = '';
    $('consent').checked = false;
    note('');
  }
  // The embedded viewer enforces a 300px minimum height, even in narrow cards.
  const playerSizes = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!contentRect.width) continue;
      const width = Math.max(544, contentRect.width);
      const frame = target.firstElementChild;
      frame.style.width = width + 'px';
      frame.style.height = (width * 9 / 16) + 'px';
      frame.style.transform = 'scale(' + (contentRect.width / width) + ')';
    }
  });
  const workerURL = new URL('clip-stream.js', location.href).href;
  if (endpoint && navigator.serviceWorker) {
    navigator.serviceWorker.register(workerURL,{scope:'./clips.html',updateViaCache:'none'}).catch(()=>{});
  }
  function card(item) {
    const article = document.createElement('article');
    article.className = 'clip';
    article.id = 'clip-' + item.id;
    const heading = document.createElement('h2');
    heading.textContent = item.title;
    const author = document.createElement('p');
    author.className = 'small';
    author.textContent = 'by ' + item.author;
    author.textContent += ' ／ ' + item.seconds + '秒';
    const frame = document.createElement('iframe');
    frame.title = item.title;
    frame.loading = 'lazy';
    frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    frame.allowFullscreen = true;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
    const key = item.key ? '?resourcekey=' + encodeURIComponent(item.key) : '';
    frame.src = 'https://drive.google.com/file/d/' + encodeURIComponent(item.id) + '/preview' + key;
    const player = document.createElement('div');
    player.className = 'clip-player';
    const mobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1) || matchMedia('(pointer:coarse)').matches;
    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'clip-start';
    start.textContent = '▶ 再生';
    start.setAttribute('aria-live','polite');
    let controller, objectUrl;
    function cleanup() {
      controller?.abort();
      playerSizes.unobserve(player);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = '';
    }
    article.releasePlayer = cleanup;
    function embed() {
      cleanup();
      player.replaceChildren(frame);
      if (mobile) player.classList.add('clip-tall');
      else playerSizes.observe(player);
    }
    function fallback() {
      if (!article.isConnected) return;
      cleanup();
      start.disabled = false;
      start.textContent = '別のプレーヤーで再生';
      start.onclick = embed;
      player.replaceChildren(start);
    }
    start.onclick = () => {
      if (navigator.serviceWorker?.controller?.scriptURL !== workerURL ||
          item.partSize !== 3*1024*1024 || !window.ReadableStream) return download();
      cleanup();
      const video = document.createElement('video');
      video.controls = video.playsInline = true;
      video.setAttribute('aria-label',item.title);
      const src = new URL('clip-media.mp4',location.href);
      src.search = new URLSearchParams({clip:item.id,size:item.size,play:Date.now()});
      const notice = document.createElement('span');
      notice.className = 'clip-loading';
      notice.textContent = '読み込み中…';
      player.replaceChildren(video,notice);
      const timer = setTimeout(recover,30000);
      function recover() {
        clearTimeout(timer);
        if (!video.isConnected) return;
        video.onerror = null;
        video.removeAttribute('src');
        video.load();
        download();
      }
      video.onerror = recover;
      video.onloadeddata = () => { clearTimeout(timer); notice.remove(); };
      video.src = src.href;
      video.play().catch(()=>{ if (video.error) recover(); });
    };
    async function download() {
      cleanup();
      start.disabled = true;
      player.replaceChildren(start);
      start.textContent = '読み込み中… 0%';
      controller = new AbortController();
      const {signal} = controller;
      const parts = [];
      let next = 0, loaded = 0, mime;
      async function worker() {
        while (next * item.partSize < item.size) {
          const index = next++;
          const src = new URL(endpoint);
          src.searchParams.set('clip',item.id);
          src.searchParams.set('part',index);
          const response = await fetch(src,{signal,credentials:'omit',cache:'no-store'});
          const result = await response.json();
          if (!result.ok || !['video/mp4','video/quicktime'].includes(result.mime)) throw Error();
          const raw = atob(result.data);
          if (raw.length !== Math.min(item.partSize,item.size-index*item.partSize)) throw Error();
          const bytes = new Uint8Array(raw.length);
          for (let i=0;i<raw.length;i++) bytes[i] = raw.charCodeAt(i);
          parts[index] = bytes;
          mime = result.mime;
          loaded += bytes.length;
          start.textContent = '読み込み中… ' + Math.floor(100*loaded/item.size) + '%';
        }
      }
      try {
        await Promise.all([worker(),worker()]);
        if (signal.aborted) return;
        const video = document.createElement('video');
        video.controls = video.playsInline = true;
        video.setAttribute('aria-label',item.title);
        video.onerror = fallback;
        objectUrl = URL.createObjectURL(new Blob(parts,{type:mime}));
        parts.length = 0;
        video.src = objectUrl;
        player.replaceChildren(video);
        // Safari may require a second tap after an asynchronous load.
        video.play().catch(()=>{ if (video.error) fallback(); });
      } catch {
        if (!signal.aborted) fallback();
      }
    };
    article.append(heading, player, author);
    if (item.size > 0 && item.partSize > 0 && mobile) player.append(start);
    else {
      embed();
      if (item.size > 0 && item.partSize > 0) {
        start.textContent = '標準プレーヤーで再生';
        author.append(' ／ ',start);
      }
    }
    article.dataset.signature = JSON.stringify(item);
    return article;
  }

  function showItems(items) {
    const container = $('community');
    const signatures = new Set(items.map(item => JSON.stringify(item)));
    for (const node of Array.from(container.children)) {
      if (!signatures.has(node.dataset.signature)) {
        node.releasePlayer();
        node.remove();
      }
    }
    items.forEach((item,i) => {
      const current = container.children[i];
      if (current?.dataset.signature !== JSON.stringify(item)) container.insertBefore(card(item),current || null);
    });
    const target = location.hash.slice(1);
    if (target.startsWith('clip-') && !initialLoad) document.getElementById(target)?.scrollIntoView();
    initialLoad = true;
  }

  let initialLoad = false;
  async function load() {
    if (loading) return loading;
    if (!endpoint) { note(preparing); return; }
    $('refresh').disabled = true;
    state.textContent = '投稿動画を読み込み中…';
    loading = fetch(endpoint, {credentials:'omit', cache:'no-store'}).then(r=>r.json()).then(result => {
      if (!result.ok || !Array.isArray(result.items)) throw new Error();
      ready = !result.paused;
      state.textContent = ready ? '' : '現在、動画の投稿受付を停止しています。';
      showItems(result.items);
    }).catch(() => {
      state.textContent = '現在、投稿データを取得できません。時間をおいてお試しください。';
    }).finally(() => {
      $('refresh').disabled = false;
      loading = null;
      if (dialog.open && !busy && !feedback.hasAttribute('data-error')) note(ready ? '' : state.textContent || preparing);
    });
    return loading;
  }
  $('refresh').onclick = load;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !busy && !dialog.open) load();
  });
  window.addEventListener('pageshow', e => { if (e.persisted && !busy) load(); });
  $('open').onclick = () => {
    dialog.showModal();
    if (!ready) { note('受付状況を確認中…'); load(); }
  };
  $('close').onclick = () => dialog.close();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => { form.reset(); reset(); };
  $('consent').onchange = () => { send.disabled = busy || !ready || !valid || !$('consent').checked; };
  file.onchange = () => {
    reset();
    const f = file.files[0];
    if (!f) return;
    if (!/\.(mp4|mov)$/i.test(f.name) && !['video/mp4','video/quicktime'].includes(f.type))
      return note('MP4またはMOVの動画を選んでください。', true);
    if (!f.size || f.size > 100000000) return note('100MB以下の動画にしてください。', true);
    const local = url = URL.createObjectURL(f);
    preview.onloadedmetadata = () => {
      if (url !== local) return;
      const seconds = preview.duration;
      $('meta').textContent = seconds.toFixed(2) + '秒 ／ ' + (f.size / 1000000).toFixed(2) + 'MB';
      if (!preview.videoWidth || !Number.isFinite(seconds) || seconds <= 0 || seconds > 135) {
        note('再生できる2分15秒以内の動画を選んでください。', true);
        return;
      }
      valid = true;
      note(ready ? '' : state.textContent || preparing);
    };
    preview.onerror = () => {
      if (url !== local) return;
      valid = false;
      note('動画を読み込めません。MP4形式で保存し直してお試しください。', true);
    };
    preview.src = local;
    preview.hidden = false;
  };

  const block = 3 * 1024 * 1024;
  const progress = $('progress');
  function encode(part) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(part);
    });
  }
  async function post(payload) {
    const body = JSON.stringify({...payload,token});
    for (let attempt=0; attempt<3; attempt++) {
      const control = new AbortController();
      const timer = setTimeout(()=>control.abort(), 90000);
      try {
        const res = await fetch(endpoint, {method:'POST',credentials:'omit',signal:control.signal,
          headers:{'Content-Type':'text/plain;charset=UTF-8'},body});
        if (!res.ok) throw Error();
        return await res.json();
      } catch {
        if (attempt===2) throw Error();
        await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)));
      } finally { clearTimeout(timer); }
    }
  }
  form.onsubmit = async e => {
    e.preventDefault();
    if (!ready || !valid || busy || !$('consent').checked) return;
    busy = true;
    preview.pause();
    for (const field of form.elements) field.disabled = true;
    progress.hidden = false;
    progress.value = 0;
    note('送信を開始しています…');
    let message, success = false;
    try {
      token ||= crypto.randomUUID().replaceAll('-','');
      const f = file.files[0];
      let result = await post({action:'start',size:f.size,seconds:preview.duration,
        title:$('name').value.trim(),author:$('author').value.trim(),
        mov:/\.mov$/i.test(f.name) || f.type === 'video/quicktime', consent:true});
      while (result.ok && !result.done) {
        const offset = result.next;
        if (!Number.isInteger(offset) || offset<0 || offset>=f.size) throw Error();
        progress.value = Math.floor(offset*100/f.size);
        note('送信中 ' + progress.value + '%　完了まで画面を開いたままにしてください。');
        const data = await encode(f.slice(offset,offset+block));
        result = await post({action:'chunk',offset,data});
        if (result.ok && !result.done && result.next <= offset) throw Error();
      }
      success = result.ok && result.done;
      message = result.message;
    } catch {
      message = '送信を確認できませんでした。この画面のまま再試行してください。';
    } finally {
      busy = false;
      progress.hidden = true;
      for (const field of form.elements) field.disabled = false;
      if (success) { form.reset(); reset(); }
      else if (token) { $('name').disabled = $('author').disabled = true; }
      note(success ? '投稿を受け付けました。管理人の確認後に公開されます。' :
        message || '受付を確認できませんでした。再試行してください。', !success);
    }
  };
  if (!endpoint) $('open').textContent = '動画投稿プレビュー（受付準備中）';
  load();
})();