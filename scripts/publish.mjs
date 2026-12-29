// リポジトリのルートで node scripts/publish.mjs を実行。画像生成の準備は README.md 参照。
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { social, renderer, site } from './share.cjs';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = file => readFileSync(file, 'utf8');
const { cards, currentVersion } = JSON.parse(read('data/wiki-data.js')
  .replace(/^window\.ZOO_WIKI\s*=\s*/, '').replace(/;\s*$/, ''));
const tips = JSON.parse(read('scripts/tips.json'));
const lookup = new Map(cards.map(c => [c.slug, c]));
const endpoint = read('data/deck-config.js').match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/)[0];
const base = 'https://10saihanabi.github.io/zoo-wars-wiki/';
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function request(action) {
  const url = endpoint + '?action=' + action + '&ts=' + Date.now();
  return execFileSync('curl', ['-fsSL','--proto','=https','--retry','2','--max-time','60',url],
    {encoding:'utf8', maxBuffer: 16000000}).trim();
}
// 公開用の応答だけを読み、JSONP は実行しない。
const cached = process.argv.includes('--local');
const raw = cached ? read('list.json') : request('list&scope=finder');
const decks = JSON.parse(raw.trim().match(/^window\.zooDeckReceive\((\[[\s\S]*\])\);$/)[1]);
const {entries} = JSON.parse(cached ? read('tier.json') : request('tierRead'));
assert(Array.isArray(decks) && decks.length, '空の応答。公開一覧を確認');
assert(Array.isArray(entries) && entries.length);
assert.equal(new Set(decks.map(d => d.id)).size, decks.length);
for (const d of decks) {
  assert(idPattern.test(d.id) && d.cards.length === 6 && new Set(d.cards).size === 6);
  assert(d.cards.every(id => lookup.has(id)));
}
const ranks = ['S','A','B','C','D'];
for (const e of entries) {
  assert(ranks.includes(e.rank) && e.cards.length && e.cards.every(id => lookup.has(id)));
  e.counts ??= e.cards.map(() => 1);
  assert(e.counts.length === e.cards.length && e.counts.every(n => Number.isSafeInteger(n) && n > 0));
}
const output = new Map();
const esc = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])).replaceAll('{','&#123;').replaceAll('}','&#125;');
const link = (id, icon=false) => `<a href="${id}.html">${icon ? `<img data-card="${id}" alt="" hidden>` : ''}${esc(lookup.get(id).name)}</a>`;
const cardNames = d => d.cards.map(id => lookup.get(id).name).join('・');
const pathFor = d => 'deck-' + d.id + '.html';
const title = d => esc(d.title?.trim() || cardNames(d));
const deckLink = d => `<a href="${pathFor(d)}">${title(d)}</a>`;
const version = d => d.version?.trim() ? 'Ver. ' + esc(d.version.trim()) : 'バージョン未記入';
const current = decks.filter(d => d.version?.trim() === currentVersion);
const stamp = `Ver.${esc(currentVersion)}・公開${current.length}件`;
const html = (file,name,description,body) => `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${name}｜動物園ウォーズ攻略Wiki</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${base}${file}">
  <link rel="icon" href="assets/sleeping-bear.png">
  <link rel="stylesheet" href="assets/style.css">
  <link rel="stylesheet" href="assets/reference.css">
</head>
<body data-reference>
  <header class="header"><div class="header-inner"><a class="site-title" href="./">動物園ウォーズ攻略Wiki</a></div></header>
  <div class="layout">
    <aside class="sidebar"></aside>
    <main class="content reference">
      <nav class="crumb"><a href="./">トップ</a> ＞ <a href="find-decks.html">デッキを探す</a></nav>
      <h1>${name}</h1>
      ${body}
    </main>
  </div>
  <footer class="footer">動物園ウォーズ攻略Wiki（ファンサイト）</footer>
  <script src="assets/common-menu.js"></script>
  <script src="assets/card-sprite.js"></script>
  <script src="assets/reference.js"></script>
</body>
</html>
`;
const fields = {concept:'特徴・勝ち筋',early:'序盤',mid:'中盤',late:'終盤',combo:'コンボ',counter:'苦手な相手・対策'};
for (const d of decks) {
  const file = pathFor(d);
  const average = (d.cards.reduce((s,id) => s + lookup.get(id).cost, 0)/6).toFixed(1);
  const notes = Object.entries(fields).filter(([k]) => d[k]?.trim())
    .map(([k,h]) => `<h2>${h}</h2><p class="comment">${esc(d[k])}</p>`);
  const roles = d.cards.map((id,i) => d.roles?.[i]?.trim() ?
    `<li>${link(id)}　${esc(d.roles[i])}</li>` : '').join('');
  const similar = decks.filter(x => x.id !== d.id && x.version === d.version)
    .map(x => ({x, common:x.cards.filter(id => d.cards.includes(id)).length}))
    .filter(v => v.common >= 3 && v.common < 6)
    .sort((a,b) => b.common-a.common).slice(0,3);
  const sameName = decks.filter(other => title(other) === title(d));
  const suffix = sameName.length > 1 ? '（'+esc(d.author || '匿名')+'・'+esc(d.publishedAt)+'）' : '';
  const identical = sameName.filter(x=>x.author===d.author && x.publishedAt===d.publishedAt);
  const number = identical.length > 1 ? ' #'+(identical.indexOf(d)+1) : '';
  const label = title(d) + suffix + number;
  const description = '動物園ウォーズの投稿デッキ「'+(d.title?.trim() || '無題')+'」。'+
    cardNames(d)+'。平均コスト'+average+'。投稿者 '+(d.author || '匿名')+'・'+d.publishedAt+number;
  output.set(file, html(file,label, description,`
      <p class="small">投稿者　${esc(d.author || '匿名')} ／ ${esc(d.publishedAt)} ／ ${version(d)}</p>
      <h2>編成 <small>平均コスト ${average}（現行値）</small></h2>
      <div class="lineup">${d.cards.map(id=>link(id,true)).join('')}</div>
      ${roles ? '<h2>カードの役割</h2><ul>'+roles+'</ul>' : ''}
      ${notes.join('\n      ')}
      ${similar.length ? '<h2>似た編成と比べる</h2><ul>'+similar.map(v=>`<li>${deckLink(v.x)}（${v.common}枚共通）</li>`).join('')+'</ul>' : ''}
      <p><a href="deck-library.html">投稿デッキ一覧</a> ／ <a href="adoption.html">カード採用率</a></p>
      <p class="small">投稿内容は毎日更新します。直近の編集・削除は<a href="./#community-decks">みんなのデッキ</a>でご確認ください。</p>`));
}
const listing = decks.map(d=>`<li>${deckLink(d)}<small>${version(d)} ／ ${esc(d.author || '匿名')}</small><div>${esc(cardNames(d))}</div></li>`).join('\n');
output.set('deck-library.html', html('deck-library.html','みんなのデッキ一覧',
  '投稿デッキのカード6枚とバージョンを一覧で比較。個別ページでカードの役割や投稿者の解説、似た編成を確認できます。',
  `<p>全${decks.length}件（全バージョン・毎日更新）。<a href="find-decks.html">カードを指定して探す</a></p><ol class="catalog">${listing}</ol>`));
output.set('assets/published-decks.js','window.publishedDecks = new Set('+JSON.stringify(decks.map(d=>d.id).sort(),null,2)+');\n');

// 更新領域以外は管理人の手編集を保持する。
function insert(file,body,anchor='</main>') {
  let text = read(file);
  const block = '<!-- public:start -->\n'+body+'\n<!-- public:end -->';
  const old = /<!-- public:start -->[\s\S]*?<!-- public:end -->/;
  assert(text.includes(anchor));
  output.set(file,old.test(text) ? text.replace(old,()=>block) : text.replace(anchor,()=>block+'\n'+anchor));
}
const top = decks.slice(0,4).map(d=>`<li>${deckLink(d)}　${esc(cardNames(d))}</li>`).join('');
insert('index.html',`<details class="snapshot"><summary>公開デッキの紹介（毎日更新）</summary><ul>${top}</ul>
<a href="deck-library.html">全${decks.length}件の編成を見る</a></details>`,'<section aria-labelledby="guide-title"');
const rates = cards.map(c=>({c,n:current.filter(d=>d.cards.includes(c.slug)).length})).sort((a,b)=>b.n-a.n);
const pct = n => (100*n/current.length).toFixed(1)+'%';
const table = rates.map(({c,n})=>`<tr><td>${rates.findIndex(x=>x.n===n)+1}</td><td>${link(c.slug)}</td><td>${pct(n)}</td><td>${n}</td></tr>`).join('\n');
insert('adoption.html',`<details class="snapshot"><summary>採用率の集計（${stamp}・毎日更新）</summary>
${current.length ? '<table><thead><tr><th>順位</th><th>カード</th><th>採用率</th><th>件数</th></tr></thead><tbody>'+table+'</tbody></table>' : '対象デッキがありません。'}
<a href="deck-library.html">投稿デッキ一覧</a></details>`);
const combos = ranks.map(rank=>{
  const items = entries.filter(e=>e.rank===rank).map(e=>'<li>'+e.cards.map((id,i)=>
    link(id)+(e.counts[i]===1?'':'×'+e.counts[i])).join(' → ')+'（'+
    e.cards.reduce((sum,id,i)=>sum+lookup.get(id).cost*e.counts[i],0)+'コスト）</li>');
  return `<h3>${rank}ランク</h3>${items.length ? '<ul>'+items.join('')+'</ul>' : '登録なし'}`;
});
insert('tier.html',`<details class="snapshot"><summary>組み合わせを文字で見る（全${entries.length}組・毎日更新）</summary>
<p>投稿・投票による評価です。矢印は出す順番を表します。</p>${combos.join('\n')}</details>`);


for (const c of cards) {
  assert(/^[a-z0-9-]+$/.test(c.slug));
  const [use,counter,source] = tips[c.slug];
  const sample = current.filter(d => d.cards.includes(c.slug));
  const pair = cards.filter(x => x !== c).map(x=>({id:x.slug,count:sample.filter(d=>d.cards.includes(x.slug)).length}))
    .filter(x=>x.count>0).sort((a,b)=>b.count-a.count).slice(0,3);
  const combos = pair.map(p=>link(p.id)+'（'+p.count+'件）').join('、');
  const body = `<section class="matchup">
  <h2>${c.name}の使い方と対策</h2>
  <p><strong>使うとき</strong>　${esc(use)}</p>
  <p><strong>相手が使ったら</strong>　${esc(counter)}</p>
  <p class="small">編成を考えるための一例です。${source ? `<a href="trivia.html#trivia-${source}">関連する小技と出典</a> ／ ` : ''}<a href="damage-calculator.html">必要なダメージを計算</a></p>
  <details class="snapshot"><summary>${c.name}と一緒に使われるカード</summary>
    <p>${stamp}のうち、${c.name}を採用したデッキは${sample.length}件${current.length ? '（'+pct(sample.length)+'）' : ''}です。毎日更新。勝率や対戦での使用率とは異なります。</p>
    ${combos ? '<p>同じデッキに入っていたカードの例　'+combos+'</p><ul>'+sample.slice(0,3).map(d=>'<li>'+deckLink(d)+'</li>').join('')+'</ul>' : ''}
    <a href="find-decks.html?card=${c.slug}">${c.name}を使うデッキを探す</a>
  </details>
</section>`;
  const file = c.slug+'.html';
  const dynamic = read(file).includes('assets/card-page.js');
  const stats = `<p>Ver.${esc(currentVersion)} ／ コスト${c.cost} ／ ${c.hp==='—'?'':'HP'+c.hp+' ／ '}ダメージ${esc(c.damage)}</p>`;
  insert(file,(dynamic ? stats : '') + body,dynamic ? '</main>' : '<h2>調整履歴</h2>');
}
const sitemap = read('sitemap.xml').replace(/ *<!-- library:start -->[\s\S]*?<!-- library:end -->\n?/,'');
const urls = ['cpu.html','faq.html','deck-library.html',...decks.map(pathFor).sort()]
  .filter(file=>!sitemap.includes('<loc>'+base+file+'</loc>'))
  .map(file=>'  <url><loc>'+base+file+'</loc></url>');
assert(sitemap.includes('</urlset>'));
output.set('sitemap.xml',sitemap.replace('</urlset>', '  <!-- library:start -->\n'+urls.join('\n')+'\n  <!-- library:end -->\n</urlset>'));
const stale = readdirSync('.').filter(f=>f.startsWith('deck-') && f.endsWith('.html') &&
  idPattern.test(f.slice(5,-5)) && !output.has(f) && read(f).includes('data-reference'));
assert(stale.length <= Math.max(3, decks.length / 4),'大量削除の可能性。公開元と照合してください');
// 共有用画像の再生成は新規・変更デッキのみ。共通デザインの変更時は --all-images。
const render = await renderer();
const allImages = process.argv.includes('--all-images');
const cover = 'assets/share/wiki.jpg';
if (allImages || !existsSync(cover)) render('wiki', site);
const oldImages = readdirSync('assets/share');
for (const d of decks) {
  const file = pathFor(d);
  const name = file.slice(0,-5);
  const path = 'assets/share/'+name+'.jpg';
  const page = social(output.get(file),file,path,'デッキの6枚：'+esc(cardNames(d)));
  if (allImages || !existsSync(path) || !existsSync(file) || read(file)!==page)
    render(name, d.title?.trim() || 'みんなのデッキ', d.cards);
  output.set(file,page);
}
for (const [file,body] of output) {
  const content = file.endsWith('.html') && !idPattern.test(file.slice(5,-5))
    ? social(body,file,cover,site+'と眠るシロクマ') : body;
  writeFileSync(file,content);
}
for (const file of stale) {
  const image = file.replace('.html','.jpg');
  if (oldImages.includes(image)) unlinkSync('assets/share/'+image);
}
for (const file of stale) unlinkSync(file);
console.log({decks:decks.length,current:current.length,tiers:entries.length,cards:cards.length,removed:stale.length});
