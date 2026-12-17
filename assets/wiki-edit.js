(() => {
  if (window.__wikiEditorLoaded) return;
  window.__wikiEditorLoaded = true;
  const init = () => {
    const main = document.querySelector('main.content, main#content, main');
    if (!main) return;
    const rawPage = location.pathname.split('/').pop() || 'index.html';
    const page = rawPage === 'decks.html' ? 'index.html' : rawPage;
    if (!/^[a-z0-9][a-z0-9_-]{0,70}\.html$/.test(page)) return;
    const endpoint = window.ZOO_DECK_CONFIG?.endpoint || 'https://script.google.com/macros/s/AKfycbyk3aRtsYZWck_86ell2mJVGjAKkBCCiE6i36OUHzulDd9noJ7tGEDZA9FjfFQQC8In/exec';
    const el = (tag, value, cls) => {
      const n = document.createElement(tag);
      if (value !== undefined) n.textContent = value;
      if (cls) n.className = cls;
      return n;
    };
    const css = el('style');
    css.textContent = '.wiki-edit-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:flex-end;margin:12px 0}.wiki-edit-tools button,.wiki-edit-panel button{font:inherit;cursor:pointer;border:1px solid #71916a;border-radius:7px;background:#fff;color:#365c3b;padding:7px 12px}.wiki-edit-panel{border:1px solid #bdcfb7;background:#f8fbf5;padding:16px;border-radius:10px;margin:12px 0;overflow-wrap:anywhere}.wiki-edit-panel[hidden]{display:none}.wiki-edit-panel label{display:block;margin:12px 0}.wiki-edit-panel select,.wiki-edit-panel textarea{display:block;width:100%;max-width:100%;box-sizing:border-box;font:inherit;padding:8px;margin-top:4px;border:1px solid #aaa;border-radius:5px;background:white;color:#243a28}.wiki-edit-panel textarea{resize:vertical}.wiki-edit-panel pre,.wiki-community-extra p{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}.wiki-edit-panel .wiki-preview{padding:10px;background:#fff;border:1px solid #ddd;border-radius:5px}.wiki-edit-tools small{color:#536650}.wiki-edit-panel button:disabled,.wiki-edit-tools button:disabled{opacity:.55;cursor:default}.wiki-edit-panel details{margin:8px 0}.wiki-edit-panel summary{cursor:pointer}.wiki-edit-panel .wiki-edit-actions{display:flex;flex-wrap:wrap;gap:8px}.wiki-edit-panel .wiki-edit-submit{background:#487b52;color:white}.wiki-community-extra{margin:24px 0}';
    document.head.append(css);
    const hash = s => {
      let h = 2166136261;
      for (let i=0;i<s.length;i++) { h ^= s.charCodeAt(i); h = Math.imul(h,16777619); }
      return (h>>>0).toString(16).padStart(8,'0');
    };
    const items = new Map();
    const counts = new Map();
    // Preserve existing links, images, controls and card/deck mechanics.
    const selector = 'p,li,td,h2,h3';
    for (const n of main.querySelectorAll(selector)) {
      if (n.closest('form,nav,button,select,textarea,#deckPosts,#cardRelatedDecks,#deckPreview,.deck-panel,.wiki-edit-panel,svg') ||
          n.matches('.small[role="status"],[role="status"]') || n.querySelector('a,button,input,select,textarea,img,svg,table,ul,ol,p,div,script,style')) continue;
      const base = n.textContent.trim();
      if (!base || base.length > 4000) continue;
      const h = hash(base), i = (counts.get(h)||0)+1;
      counts.set(h,i);
      items.set(h+'-'+i,{node:n,base,current:base});
    }
    const extra = {base:'',current:'',node:null};
    items.set('extra',extra);
    const tools = el('div',undefined,'wiki-edit-tools');
    const edit = el('button','ページを編集'), history = el('button','編集履歴');
    edit.type = history.type = 'button';
    const status = el('small','編集情報を読み込み中…');
    status.setAttribute('role','status');
    edit.disabled = history.disabled = true;
    tools.append(status,edit,history);
    const panel = el('section',undefined,'wiki-edit-panel');
    panel.hidden = true;
    const heading = main.querySelector('h1');
    if (heading) heading.after(tools,panel); else main.prepend(tools,panel);
    const extraSection = el('section',undefined,'wiki-community-extra');
    extraSection.hidden = true;
    extraSection.append(el('h2','みんなの追記'),el('p',''));
    extra.node=extraSection.lastChild;
    main.append(extraSection);
    const revisions=[];
    const setCurrent = (item, value) => {
      item.current=value;
      item.node.textContent=value;
      item.node.style.whiteSpace='pre-wrap';
      if (item===extra) extraSection.hidden=!value;
    };
    window.zooWikiReceive = payload => {
      if (!payload || payload.page!==page || !Array.isArray(payload.edits)) return;
      for (const rev of payload.edits) {
        const item=items.get(rev.key);
        // A later source update or conflicting edit must not silently overwrite newer content.
        if (!item || item.base!==rev.base || item.current!==rev.before || typeof rev.after!=='string') continue;
        setCurrent(item,rev.after);
        revisions.push(rev);
      }
      status.textContent='';
      edit.disabled=history.disabled=false;
      clearTimeout(timer);
    };
    const failed=()=>{status.textContent='編集機能は現在準備中です。';};
    const timer=setTimeout(failed,10000);
    const script=el('script');
    script.src=endpoint+'?action=wikiRead&page='+encodeURIComponent(page)+'&ts='+Date.now();
    script.onerror=()=>{clearTimeout(timer);failed();};
    document.head.append(script);
    const close=()=>{panel.hidden=true;panel.replaceChildren();};
    const open=title=>{panel.replaceChildren(el('h2',title));panel.hidden=false;};
    history.onclick=()=>{
      open('編集履歴');
      if (!revisions.length) panel.append(el('p','公開された編集はまだありません。'));
      for (const rev of [...revisions].reverse()) {
        const d=el('details');d.append(el('summary',rev.date+'　'+(rev.key==='extra'?'追記':'本文の編集')));
        d.append(el('strong','変更前'),el('pre',rev.before||'（なし）'),el('strong','変更後'),el('pre',rev.after));
        if(rev.reason)d.append(el('p','編集理由：'+rev.reason));
        panel.append(d);
      }
      const b=el('button','閉じる');b.type='button';b.onclick=close;panel.append(b);
    };
    edit.onclick=()=>{
      open('ページを編集');
      panel.append(el('p','本文の編集や情報の追記ができます。送信された内容は管理人が確認した後に公開されます。画像・リンク・サイトの設定はそのまま維持されます。'));
      const form=el('form');
      const choose=el('select'), chooseLabel=el('label','編集する箇所');
      const opt=el('option','情報を追記する');opt.value='extra';choose.append(opt);
      for(const [key,item] of items) {
        if(key==='extra')continue;
        const o=el('option',item.current.replace(/\s+/g,' ').slice(0,90));o.value=key;choose.append(o);
      }
      chooseLabel.append(choose);
      const body=el('textarea');body.rows=7;body.maxLength=4000;body.required=true;
      const bodyLabel=el('label','編集後の文章');bodyLabel.append(body);
      const reason=el('textarea');reason.rows=2;reason.maxLength=500;
      const reasonLabel=el('label','編集理由・出典（任意）');reasonLabel.append(reason);
      const old=el('pre',undefined,'wiki-preview');
      const preview=el('pre',undefined,'wiki-preview');
      const message=el('p');message.setAttribute('role','status');
      const actions=el('div',undefined,'wiki-edit-actions');
      const submit=el('button','編集を送信','wiki-edit-submit');submit.type='submit';
      const cancel=el('button','閉じる');cancel.type='button';cancel.onclick=close;
      const refresh=()=>{
        const item=items.get(choose.value);
        old.textContent=item.current||'（まだありません）';
        body.value=item.current;
        preview.textContent=body.value;
      };
      choose.onchange=refresh;
      body.oninput=()=>{preview.textContent=body.value;message.textContent='';};
      actions.append(submit,cancel);
      form.append(chooseLabel,el('strong','現在の文章'),old,bodyLabel,reasonLabel,el('strong','変更後のプレビュー'),preview,message,actions);
      panel.append(form);refresh();
      form.onsubmit=e=>{
        e.preventDefault();
        const item=items.get(choose.value), after=body.value.trim();
        if(!after||after===item.current){message.textContent='変更する文章を入力してください。';return;}
        const payload={action:'wikiEdit',page,key:choose.value,base:item.base,before:item.current,after,reason:reason.value.trim()};
        const post=el('form');post.method='POST';post.action=endpoint;post.hidden=true;
        const input=el('input');input.type='hidden';input.name='payload';input.value=JSON.stringify(payload);
        post.append(input);document.body.append(post);submit.disabled=true;post.submit();
      };
    };
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();