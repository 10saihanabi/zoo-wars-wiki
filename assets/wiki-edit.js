(() => {
  if (window.__wikiEditorLoaded) return;
  window.__wikiEditorLoaded = true;
  // 編集対象のページと保存先を確認します。既存の見出しや識別子の変更に注意。
  const init = () => {
    const main = document.querySelector('main.content, main#content, main');
    if (!main) return;
    const rawPage = location.pathname.split('/').pop() || 'index.html';
    const articleId =
      rawPage === 'wiki-page.html' ? new URLSearchParams(location.search).get('id') : null;
    const isArticle = rawPage === 'wiki-page.html';
    const page =
      articleId && /^[a-f0-9-]{36}$/.test(articleId)
        ? 'wiki-page.html?id=' + articleId
        : rawPage === 'decks.html'
          ? 'index.html'
          : rawPage;
    if (!/^[a-z0-9][a-z0-9_-]{0,70}\.html$/.test(rawPage) || (isArticle && !articleId)) return;
    const endpoint = window.ZOO_DECK_CONFIG?.endpoint;
    if (!endpoint) {
      const config = document.createElement('script');
      config.src = 'data/deck-config.js?v=20261223-admin';
      config.onload = () => {
        if (window.ZOO_DECK_CONFIG?.endpoint) init();
      };
      document.head.appendChild(config);
      return;
    }
    const el = (tag, value, cls) => {
      const n = document.createElement(tag);
      if (value !== undefined) n.textContent = value;
      if (cls) n.className = cls;
      return n;
    };
    const css = el('style');
    css.textContent =
      '.wiki-edit-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:flex-end;margin:12px 0}.wiki-edit-tools button,.wiki-edit-panel button{font:inherit;cursor:pointer;border:1px solid #71916a;border-radius:7px;background:#fff;color:#365c3b;padding:7px 12px}.wiki-edit-panel{border:1px solid #bdcfb7;background:#f8fbf5;padding:16px;border-radius:10px;margin:12px 0;overflow-wrap:anywhere}.wiki-edit-panel[hidden]{display:none}.wiki-edit-panel label{display:block;margin:12px 0}.wiki-edit-panel select,.wiki-edit-panel textarea{display:block;width:100%;max-width:100%;box-sizing:border-box;font:inherit;padding:8px;margin-top:4px;border:1px solid #aaa;border-radius:5px;background:white;color:#243a28}.wiki-edit-panel textarea{resize:vertical}.wiki-edit-panel pre,.wiki-community-extra p{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}.wiki-edit-panel .wiki-preview{padding:10px;background:#fff;border:1px solid #ddd;border-radius:5px}.wiki-edit-tools small{color:#536650}.wiki-edit-panel button:disabled,.wiki-edit-tools button:disabled{opacity:.55;cursor:default}.wiki-edit-panel details{margin:8px 0}.wiki-edit-panel summary{cursor:pointer}.wiki-edit-panel .wiki-edit-actions{display:flex;flex-wrap:wrap;gap:8px}.wiki-edit-panel .wiki-edit-submit{background:#487b52;color:white}.wiki-community-extra{margin:24px 0}';
    css.textContent +=
      '.wiki-edit-panel input,.wiki-edit-panel select{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border:1px solid #aaa;border-radius:6px;margin-top:5px}.wiki-edit-panel textarea{font-size:16px}.wiki-edit-choices{display:grid;gap:8px;margin:12px 0}.wiki-edit-choices button{text-align:left;white-space:normal;width:100%;line-height:1.5}.wiki-edit-panel .wiki-edit-back{margin-bottom:12px}.wiki-item-edit{font:inherit;font-size:.85em;color:#365c3b;background:#fff;border:1px solid #9ab494;border-radius:6px;padding:5px 10px;margin:8px 0;cursor:pointer}.wiki-article-body{white-space:pre-wrap;overflow-wrap:anywhere}.wiki-article-links li{margin:8px 0}';
    document.head.append(css);
    const hash = (s) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0).toString(16).padStart(8, '0');
    };
    const items = new Map();
    const counts = new Map();
    // Preserve existing links, images, controls and card/deck mechanics.
    const selector = 'p,li,td,h2,h3';
    const collect = () => {
      for (const n of main.querySelectorAll(selector)) {
        if (
          n.closest(
            '.snapshot,form,nav,button,select,textarea,#deckPosts,#cardRelatedDecks,#deckPreview,.deck-panel,.wiki-edit-panel,svg'
          ) ||
          n.matches('.small[role="status"],[role="status"]') ||
          n.querySelector('a,button,input,select,textarea,img,svg,table,ul,ol,p,div,script,style')
        )
          continue;
        const base = n.textContent.trim();
        if (!base || base.length > 4000) continue;
        const h = hash(base),
          i = (counts.get(h) || 0) + 1;
        counts.set(h, i);
        items.set(h + '-' + i, { node: n, base, current: base });
      }
      if (page === 'trivia.html')
        for (const n of main.querySelectorAll('.trivia-list details[id] > summary')) {
          const base = n.textContent.trim(),
            h = hash(base),
            i = (counts.get(h) || 0) + 1;
          counts.set(h, i);
          items.set(h + '-' + i, { node: n, base, current: base });
        }
    };
    if (!isArticle) collect();
    const extra = { base: '', current: '', node: null };
    items.set('extra', extra);
    const tools = el('div', undefined, 'wiki-edit-tools');
    const edit = el('button', 'ページを編集'),
      history = el('button', '編集履歴'),
      create = el('button', '豆知識を追加');
    edit.type = history.type = create.type = 'button';
    const status = el('small', '編集情報を読み込み中…');
    status.setAttribute('role', 'status');
    edit.disabled = history.disabled = create.disabled = true;
    tools.append(status, edit, history);
    if (page === 'trivia.html') tools.append(create);
    const panel = el('section', undefined, 'wiki-edit-panel');
    panel.hidden = true;
    const heading = main.querySelector('h1');
    if (page === 'clips.html' || page === 'tier.html') main.append(tools, panel);
    else if (heading) heading.after(tools, panel);
    else main.prepend(tools, panel);
    const extraSection = el('section', undefined, 'wiki-community-extra');
    extraSection.hidden = true;
    extraSection.append(el('h2', 'みんなの追記'), el('p', ''));
    extra.node = extraSection.lastChild;
    main.append(extraSection);
    const revisions = [];
    const setCurrent = (item, value) => {
      item.current = value;
      item.node.textContent = value;
      item.node.style.whiteSpace = 'pre-wrap';
      if (item === extra) extraSection.hidden = !value;
    };
    window.zooWikiReceive = (payload) => {
      if (!payload || payload.page !== page || !Array.isArray(payload.edits)) return;
      if (isArticle) {
        const a = payload.article,
          articleRoot = document.getElementById('wikiArticleContent');
        if (!a || !articleRoot) {
          status.textContent = 'このページは公開されていません。';
          return;
        }
        const h = main.querySelector('h1');
        h.textContent = a.title;
        document.title = a.title + ' - 動物園ウォーズ攻略Wiki';
        const body = el('p', a.body, 'wiki-article-body');
        articleRoot.replaceChildren(
          el(
            'p',
            [a.version ? 'Ver. ' + a.version : '', a.date || ''].filter(Boolean).join(' / '),
            'small'
          ),
          body
        );
        if (a.source) articleRoot.append(el('p', '出典：' + a.source, 'small'));
        const hsh = hash(a.body);
        items.set(hsh + '-1', { node: body, base: a.body, current: a.body });
        items.set('article-title', { node: h, base: a.title, current: a.title });
      }
      for (const rev of payload.edits) {
        const item = items.get(rev.key);
        // A later source update or conflicting edit must not silently overwrite newer content.
        if (
          !item ||
          item.base !== rev.base ||
          item.current !== rev.before ||
          typeof rev.after !== 'string'
        )
          continue;
        setCurrent(item, rev.after);
        revisions.push(rev);
      }
      status.textContent = '';
      edit.disabled = history.disabled = false;
      create.disabled = page !== 'trivia.html' || payload.canCreate !== true;
      if (payload.canCreate !== true) create.title = '新規ページの作成は準備中です。';
      if (Array.isArray(payload.articles)) renderArticles(payload.articles);
      if (page === 'trivia.html') addTriviaButtons();
      clearTimeout(timer);
    };
    const failed = () => {
      status.textContent = '編集機能は現在準備中です。';
    };
    const timer = setTimeout(failed, 10000);
    const script = el('script');
    script.src =
      endpoint + '?action=wikiRead&page=' + encodeURIComponent(page) + '&ts=' + Date.now();
    script.onerror = () => {
      clearTimeout(timer);
      failed();
    };
    document.head.append(script);
    const close = () => {
      panel.hidden = true;
      panel.replaceChildren();
    };
    const open = (title) => {
      panel.replaceChildren(el('h2', title));
      panel.hidden = false;
    };
    history.onclick = () => {
      open('編集履歴');
      if (!revisions.length) panel.append(el('p', '公開された編集はまだありません。'));
      for (const rev of [...revisions].reverse()) {
        const d = el('details');
        d.append(el('summary', rev.date + '　' + (rev.key === 'extra' ? '追記' : '本文の編集')));
        d.append(
          el('strong', '変更前'),
          el('pre', rev.before || '（なし）'),
          el('strong', '変更後'),
          el('pre', rev.after)
        );
        if (rev.reason) d.append(el('p', '編集理由：' + rev.reason));
        panel.append(d);
      }
      const b = el('button', '閉じる');
      b.type = 'button';
      b.onclick = close;
      panel.append(b);
    };
    const send = (payload) => {
      const post = el('form');
      post.method = 'POST';
      post.action = endpoint;
      post.hidden = true;
      const input = el('input');
      input.type = 'hidden';
      input.name = 'payload';
      input.value = JSON.stringify(payload);
      post.append(input);
      document.body.append(post);
      post.submit();
    };
    const button = (name, fn) => {
      const b = el('button', name);
      b.type = 'button';
      b.onclick = fn;
      return b;
    };
    const short = (s) =>
      Array.from(String(s).replace(/\s+/g, ' ').trim()).slice(0, 26).join('') +
      (Array.from(String(s).trim()).length > 26 ? '…' : '');
    const scrollPanel = () => panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const editField = (key, label, back) => {
      const item = items.get(key);
      if (!item) return;
      open(label);
      if (back) panel.append(button('← 編集箇所に戻る', back));
      const form = el('form');
      const body = el('textarea');
      body.rows = 7;
      body.maxLength = key === 'article-title' ? 100 : 4000;
      body.required = true;
      body.value = item.current;
      const bodyLabel = el('label', key === 'extra' ? '追記する文章' : '編集後の文章');
      bodyLabel.append(body);
      const reason = el('textarea');
      reason.rows = 2;
      reason.maxLength = 500;
      const reasonLabel = el('label', '編集理由・出典（任意）');
      reasonLabel.append(reason);
      const old = el('pre', item.current || '（まだありません）', 'wiki-preview'),
        preview = el('pre', body.value, 'wiki-preview');
      const message = el('p');
      message.setAttribute('role', 'status');
      body.oninput = () => {
        preview.textContent = body.value;
        message.textContent = '';
      };
      const submit = el('button', '編集を送信', 'wiki-edit-submit');
      submit.type = 'submit';
      const actions = el('div', undefined, 'wiki-edit-actions');
      actions.append(submit, button('閉じる', close));
      form.append(
        el('strong', '現在の文章'),
        old,
        bodyLabel,
        reasonLabel,
        el('strong', '変更後のプレビュー'),
        preview,
        message,
        actions
      );
      panel.append(form);
      form.onsubmit = (e) => {
        e.preventDefault();
        const after = body.value.trim();
        if (!after || after === item.current) {
          message.textContent = '変更する文章を入力してください。';
          return;
        }
        submit.disabled = true;
        send({
          action: 'wikiEdit',
          page,
          key,
          base: item.base,
          before: item.current,
          after,
          reason: reason.value.trim(),
        });
      };
      scrollPanel();
    };
    const choices = () => el('div', undefined, 'wiki-edit-choices');
    const triviaGroup = (d) => {
      open(d.querySelector('summary').textContent);
      const box = choices();
      for (const [key, item] of items) {
        if (!d.contains(item.node)) continue;
        const label = item.node.matches('summary')
          ? 'タイトルを編集'
          : item.node.classList.contains('small')
            ? '投稿日・バージョンを編集'
            : '本文を編集';
        box.append(button(label, () => editField(key, label, () => triviaGroup(d))));
      }
      panel.append(box, button('← 豆知識一覧に戻る', edit.onclick), button('閉じる', close));
      scrollPanel();
    };
    const addTriviaButtons = () => {
      for (const d of main.querySelectorAll('.trivia-list details[id]')) {
        if (d.querySelector('.wiki-item-edit')) continue;
        const b = button('この豆知識を編集', () => triviaGroup(d));
        b.className = 'wiki-item-edit';
        (d.querySelector('.trivia-detail') || d).append(b);
      }
    };
    const renderArticles = (articles) => {
      const root = page === 'trivia.html' ? main.querySelector('.trivia-list') : null;
      if (!root) return;
      root.querySelector('.wiki-article-links')?.remove();
      const ul = el('ul', undefined, 'wiki-article-links');
      for (const a of articles) {
        if (!a || !/^[a-f0-9-]{36}$/.test(a.id)) continue;
        const li = el('li'),
          link = el('a', a.title);
        link.href = 'wiki-page.html?id=' + encodeURIComponent(a.id);
        li.append(link);
        if (a.version) li.append(el('span', '（Ver. ' + a.version + '）', 'small'));
        ul.append(li);
      }
      if (ul.childElementCount) root.append(ul);
    };
    edit.onclick = () => {
      open('ページを編集');
      panel.append(
        el(
          'p',
          page === 'trivia.html'
            ? '編集したい豆知識を選んでください。'
            : '編集したい項目を選んでください。'
        )
      );
      const box = choices();
      if (page === 'trivia.html') {
        for (const d of main.querySelectorAll('.trivia-list details[id]'))
          box.append(button(d.querySelector('summary').textContent, () => triviaGroup(d)));
        box.append(
          button('ページ全体への追記', () => editField('extra', '情報を追記する', edit.onclick))
        );
        for (const [key, item] of items) {
          if (key !== 'extra' && !item.node.closest('.trivia-list'))
            box.append(
              button('ページ説明：' + short(item.current), () =>
                editField(key, 'ページ説明を編集', edit.onclick)
              )
            );
        }
      } else {
        for (const [key, item] of items) {
          const label =
            key === 'extra'
              ? '情報を追記する'
              : key === 'article-title'
                ? 'タイトルを編集'
                : short(item.current);
          box.append(button(label, () => editField(key, label, edit.onclick)));
        }
      }
      panel.append(box, button('閉じる', close));
      scrollPanel();
    };
    create.onclick = () => {
      open('豆知識を追加');
      panel.append(
        el(
          'p',
          'タイトルと本文を入力してください。管理人が確認した後、独立したページとして公開されます。'
        )
      );
      const form = el('form');
      const input = (label, max, tag = 'input') => {
        const n = el(tag);
        n.maxLength = max;
        if (tag === 'textarea') n.rows = 7;
        else n.type = 'text';
        const l = el('label', label);
        l.append(n);
        form.append(l);
        return n;
      };
      const title = input('タイトル', 100),
        body = input('本文', 4000, 'textarea'),
        version = input('ゲームバージョン（任意）', 30),
        source = input('出典・参考情報（任意）', 500);
      title.required = body.required = true;
      const preview = el('div', undefined, 'wiki-preview'),
        pt = el('strong', ''),
        pb = el('p', '', 'wiki-article-body');
      preview.append(pt, pb);
      const refresh = () => {
        pt.textContent = title.value;
        pb.textContent = body.value;
      };
      title.oninput = body.oninput = refresh;
      const submit = el('button', 'ページを投稿', 'wiki-edit-submit');
      submit.type = 'submit';
      const actions = el('div', undefined, 'wiki-edit-actions');
      actions.append(submit, button('閉じる', close));
      form.append(el('strong', 'プレビュー'), preview, actions);
      panel.append(form);
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!title.value.trim() || !body.value.trim()) return;
        submit.disabled = true;
        send({
          action: 'wikiCreate',
          page,
          category: 'trivia',
          title: title.value.trim(),
          body: body.value.trim(),
          version: version.value.trim(),
          source: source.value.trim(),
        });
      };
      scrollPanel();
    };
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
