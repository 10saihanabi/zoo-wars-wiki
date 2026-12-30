# 動物園ウォーズ攻略Wiki 編集ガイド

[公開サイト](https://10saihanabi.github.io/zoo-wars-wiki/) ｜ [公開処理の履歴](https://github.com/10saihanabi/zoo-wars-wiki/actions)

## 更新履歴を残す

- 利用者向けの新機能・攻略ページ追加・大きな使い勝手の変更を公開する場合、同じ変更に `wiki-history.html` の更新も含めてください。
- 日本時間の公開日を使用し、同じ日付の節があれば追記、未掲載なら最上部に新しい日付の節を追加します。関連ページへのリンクと、利用者にとって何が変わったかを簡潔に記載してください。
- 小さな修正はまとめ、内部リファクタリングや日次のデッキ同期などは原則省略します。ゲーム本体の更新は `updates.html` と区別し、Apps Scriptなどの未反映・未検証の機能は公開済みと書かないでください。

## 初めての編集

まずは [index.html](index.html) の下にある「攻略ガイド」の一文を直す練習がおすすめです。保存せずに編集画面を閉じれば、公開ページは変わりません。

1. ファイルを開き、鉛筆のマークで編集画面に入ります。
2. 「トップページ下部の攻略ガイド」を検索します。Windows は Ctrl + F、Mac は ⌘ + F です。
3. 下の例で「6枚の役割と〜」の部分を書き換えます。リンクの文字は「初心者向けデッキの組み方」、リンク先は `beginner.html` です。

```html
<li>
  <a href="beginner.html">初心者向けデッキの組み方</a>　6枚の役割と対戦中に見るポイントを知る。
</li>
```

4. 差分で意図した文字だけが変わったか確認します。公開する場合は **Commit changes** で変更内容を短く書きます。例「トップの初心者ガイドの説明を短くする」。
5. **main に直接保存すると自動公開されます。** 下書きにしたいときは新しいブランチに保存し、内容を確認してから main に統合します。
6. Actions の「pages build and deployment」が成功したら、公開ページを開いて文とリンク先を確認します。古い表示が残るときは再読み込みします。

## どこを直す？

ファイル名を押すとコードが開きます。行番号は更新で変わるので、表の右側の言葉を検索してください。

| 直したいもの | ファイル | 検索する言葉 |
| --- | --- | --- |
| トップの案内・投稿欄 | [index.html](index.html) | デッキメーカー上部、投稿フォーム |
| メニュー・Wiki内検索 | [common-menu.js](assets/common-menu.js) | 共通メニュー、検索の候補 |
| NEW の期限・HOT | [common-menu.js](assets/common-menu.js) | newUntil、hotPages |
| デッキの初期6枚・表示件数 | [deck-community.js](assets/deck-community.js) | const initial、const pageSize |
| デッキ検索の画面 | [find-decks.html](find-decks.html) | カード名、並び |
| 攻略の説明文 | [beginner.html](beginner.html)・[trivia.html](trivia.html) | 画面に出ている見出し |
| 読み物・ストア価格 | [notes.html](notes.html)・[stores.html](stores.html) | 著者名、ストア名 |
| ダメージ計算 | [damage-calculator.html](damage-calculator.html) | function update、function solve、function show |
| Tier表の色・選択操作 | [combo-tier.js](assets/combo-tier.js) | const colors、function updateSelection |
| 盤面のアイコン | [board.js](assets/board.js) | function icon |
| 固定の動画と投稿動画 | [clips.html](clips.html)・[clips.js](assets/clips.js) | 固定掲載、function showItems |
| サイト全体の色・スマホ表示 | [style.css](assets/style.css) | :root、@media |
| デッキの見た目 | [deck-community.css](assets/deck-community.css) | .deck-actions、.deck-fields |

## よくある変更

### メニューに項目を足す

[common-menu.js](assets/common-menu.js) の「攻略」の下にある次の1行をコピーし、同じリスト内でリンク先と表示名を変えます。上から順に並びます。

```html
<li><a href="damage-calculator.html">ダメージ計算機</a></li>
```

新しいページを作ったときは、同じファイルの `const items` にも検索候補を追加し、[sitemap.xml](sitemap.xml) に公開URLを1件追加します。小ネタ動画は独立リンクです。「その他」に重ねて入れる必要はありません。

### NEW を付ける

`newUntil` の中に、下の形で1行追加します。例では日本時間の1月5日午前0時に消えます。既に同じページの行があれば日付だけ変えます。

```js
'damage-calculator.html': '2027-01-05T00:00:00+09:00',
```

小ネタ動画の新着はブラウザごとの閲覧状況で決まります。

### カードの数値を直す

[data/wiki-data.js](data/wiki-data.js) でカード名を検索します。`hp` は体力、`damage` は攻撃ダメージ、`cost` はコストです。`slug` は画像・投稿・リンクで共有する識別名です。例えばゴリラは `gorilla` です。

- 検索機能でも読み込むため、データ内にはコメントを入れず、二重引用符とカンマの位置を保ちます。末尾の項目にはカンマを付けません。
- 数値と文字列を区別します。例は `"hp": 700` と `"damage": "200"` です。突撃、範囲、複数弾などの表記も計算に使います。
- [ゴリラの詳細](gorilla.html)など、HTMLに直接書かれた数値・説明は別途確認します。バージョン更新時は投稿フォームの初期値や体験版のURLも確認します。
- ダメージ計算機の動作確認には、ゴリラの残りHP560、シロクマ・リンゴ・パイナポーを使えます。Ver.1.5.1 では全7通り、最小コスト3です。

## 編集前に知っておくこと

- HTML は文章とページ構成、CSS は色や配置、JavaScript はタップしたときの動作などを担当します。`id`、`class`、`name` は複数ファイルをつなぐ目印です。
- Wiki上の編集は元の本文を使って照合します。編集済みの段落をGitHubで書き換える前に、[Wiki編集履歴](https://10saihanabi.github.io/zoo-wars-wiki/wiki-history.html)も確認してください。
- 画像や棋譜が長い英数字や数値の行になっている部分は、通常の文言修正では触りません。
- 投稿の管理には管理用スプレッドシートを使います。[デッキ設定](DECK_SETUP.md)・[動画管理](apps-script/CLIPS.md)・[大会設定](TOURNAMENT_SETUP.md)も参照できます。GitHub上の .gs ファイルを変えても、稼働中の Google Apps Script には自動反映されません。
- 公開リポジトリにパスワードや非公開の管理情報を書かないでください。

## 変更を戻す

対象ファイルの **History** から変更前の版を開き、戻したい箇所だけを現在のファイルにコピーして保存します。後から入った別の修正まで消さないよう、差分を確認してください。

## 公開デッキの個別ページと検索向けの集計

下記の共有画像の準備後、ルートで `node scripts/publish.mjs` を実行できます。公開中のデッキと組み合わせTier表だけを取得し、個別ページ・一覧・採用率・各カードの組み合わせ例・サイトマップを更新します。編集画面と投票は引き続き最新の共有データを使います。

- カードの使い方と対策は `scripts/tips.json` の順に「使う時」「相手が使った時」「関連する豆知識の番号（任意）」です。更新後に再生成します。調整があれば、数値を含む解説と `faq.html` も見直してください。
- HTMLの `public:start` と `public:end` の間、`deck-library.html`、`deck-投稿ID.html`、`assets/published-decks.js`、サイトマップのlibrary部分は自動生成です。投稿本文を直接編集せず、元データを修正して再生成します。
- 生成時に削除済みの個別ページも消えるため、公開前に差分と削除対象を確認してください。取得異常や大量削除のときは公開せず調査します。過去のGit履歴・検索キャッシュは別途対応が必要です。
- ローカル検証には公開APIの応答を list.json と tier.json に保存し、`node scripts/publish.mjs --local` を使えます。生の応答はコミットしません。

### SNSの共有画像

日次更新には Node.js 20以上、curl、Noto Sans CJK JP（Linuxでは fonts-noto-cjk）、@napi-rs/canvas 0.1.100 を使います。未導入なら npm install --no-save --no-package-lock @napi-rs/canvas@0.1.100 を実行してください。node_modules は公開しません。

- 公開デッキの作成・変更・削除時は、assets/share/ 内の同名JPGとHTMLを同じコミットで反映します。投稿者名や解説文は画像に含めません。
- scripts/share.cjs で文字とカードの配置を編集します。共通デザインやカード画像を変えたら node scripts/publish.mjs --all-images で再生成します。
- 同じURLの画像をSNSがキャッシュすることがあります。画像が不要な場合は個別ページの「このデッキを共有」からDiscord用のリンクをコピーできます。

### 韓国語版（段階公開）

- `ko.html`（デッキメーカー）、`ko-find-decks.html`（検索）、`ko-cards.html`（カード一覧）、`ko-tier.html`（Tier表）が日本語ページの対応版です。日本語版への言語切替、相互 hreflang、サイトマップ登録を維持してください。
- `data/wiki-ko.js` の辞書はUI表示とカード説明の翻訳です。投稿データ、カードslug、数値、同一のApps Script、保存済みデッキ・投票の仕組みを日韓で共有します。未確認のゲーム内正式名称はファン翻訳として記載しています。
- `assets/deck-community.js` と `assets/combo-tier.js` は韓国語ページでも同じファイルを読み込み、`t()` で表示テキストのみ翻訳します。新しいUI文言の追加時は辞書にも追加してください。カード数値は常に `data/wiki-data.js` が元です。説明が更新された場合は旧翻訳を流用せず原文を表示するため、韓国語辞書を合わせて更新してください。
- 韓国語版の投稿者の言葉は翻訳・改変せず原文で公開されます。個別攻略、投稿個別ページ等は日本語版リンク（日本語として明記）です。韓国語版は同じGA4プロパティにプライバシー設定を維持したまま計測します。
