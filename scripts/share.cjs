// Wikiの既存フィールド・シロクマ・カードを使って共有用の画像を組版する。
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const dir = 'assets/share';
const font = 'Noto Sans CJK JP';
const base = 'https://10saihanabi.github.io/zoo-wars-wiki/';
const site = '動物園ウォーズ攻略Wiki';
const read = path => fs.readFileSync(path,'utf8');
const images = JSON.parse(read('assets/card-sprite.js').match(/window\.CARD_IMAGES\s*=\s*(\{[^\n]+\});/)[1]);

// title と description はHTML用にエスケープ済み。引用符を属性用に処理する。
function social(html, file, picture, alt) {
  const title = html.match(/<title>([^<]+)<\/title>/)[1].replaceAll('"','&quot;');
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  const url = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || base + file;
  const tags = `  <!-- share:start -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${site}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${base}${picture}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${alt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${base}${picture}">
  <meta name="twitter:image:alt" content="${alt}">
  <!-- share:end -->`;
  return html.replace(/  <!-- share:start -->[\s\S]*?<!-- share:end -->\n/,'')
    .replace(/^ *<\/head>/m, closing => tags + '\n' + closing);
}

async function renderer() {
  assert(GlobalFonts.has(font), 'Noto Sans CJK JP をインストールしてください');
  fs.mkdirSync(dir,{recursive:true});
  const field = await loadImage('assets/board-field.jpg');
  const bear = await loadImage('assets/sleeping-bear.png');
  const icons = {};
  for(const [slug,src] of Object.entries(images)) icons[slug]=await loadImage(src);
  return function render(name, headline, ids) {
    const canvas = createCanvas(1200,630);
    const ctx = canvas.getContext('2d');
    const text = (str,y,size,width,color) => {
      ctx.fillStyle=color;
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      do {ctx.font=`bold ${size--}px "${font}"`;} while(ctx.measureText(str).width>width && size>=35);
      const chars=Array.from(str);
      while(chars.length && ctx.measureText(chars.join('')+'…').width>width) chars.pop();
      ctx.fillText(ctx.measureText(str).width<=width ? str : chars.join('')+'…',600,y);
    };
    const sky=ctx.createLinearGradient(0,0,0,245);
    sky.addColorStop(0,'#0d163d'); sky.addColorStop(1,'#1b2460');
    ctx.fillStyle=sky;ctx.fillRect(0,0,1200,630);
    ctx.drawImage(field,0,293,1200,393);
    ctx.fillStyle='#ffe995';
    for(const [x,y,r] of [[75,160,5],[228,67,3],[1120,99,6],[1016,212,3],[154,227,3],[915,66,4]]) {
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
    }
    ctx.save();ctx.beginPath();ctx.arc(600,75,53,0,2*Math.PI);ctx.clip();
    ctx.drawImage(bear,547,22,106,106);ctx.restore();
    text(ids ? site+'   /   みんなのデッキ' : 'ファンサイト',165,33,1000,'#ffe583');
    text(headline,ids ? 236 : 237,ids ? 64 : 80,1060,'#ffffff');
    if(ids) {
      assert.equal(ids.length,6);
      ids.forEach((id,i)=>ctx.drawImage(icons[id],190+i*138,408,130,130));
    } else {
      text('デッキメーカー   /   組み合わせTier表   /   カード一覧',446,31,808,'#ffffff');
    }
    const path = dir+'/'+name+'.jpg';
    fs.writeFileSync(path,canvas.toBuffer('image/jpeg',88));
    return path;
  };
}
module.exports = {social,renderer,site};
