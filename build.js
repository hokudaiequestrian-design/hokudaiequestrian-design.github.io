/**
 * 馬術部の画面を、GASのHTMLから静的サイトに組み立てる。
 *
 * なぜ外に出すか（2026-09-12）：
 * script.google.com にある画面はブラウザのGoogleセッションが必ず付く。
 * 2つ以上のアカウントに同時ログインしていると「現在、ファイルを開くことができません」になり、
 * 公開設定を「全員（匿名含む）」にしても避けられなかった（実測）。
 * 別ドメインに置いた画面からの fetch はCookieを送らないので、その振り分け自体が起きない。
 *
 * 原本はGASのプロジェクトのまま。ここでは組み立てるだけなので、二重管理にならない。
 *   1. <?!= include('style') ?> を style.html の中身に差し替える
 *   2. call() を google.script.run から fetch に差し替える
 *   3. 入口ページは コード.gs の 入口の中身() を実際に動かして中身を焼き込む
 *
 * 使い方: node build.js
 */
const fs = require('fs');
const path = require('path');
const NL = String.fromCharCode(10);

/*
  原本は改行を LF にそろえてから読む（2026-09-13）。
  このリポジトリは git の autocrlf が効いていて、チェックアウトすると原本が CRLF になる。
  下の 元のcall などの突き合わせは LF で書いてあるので、そろえないと「call() の形が原本と違う」で止まる。
*/
const 読む = (p) => fs.readFileSync(p, 'utf8').split(String.fromCharCode(13) + NL).join(NL);

/*
  画面の原本は、このリポジトリの 画面/ にある（2026-09-13、Apps Script から Cloudflare へ移すときに写した）。
  前は2つの GAS プロジェクトの HTML を直に読んでいた。GAS 側は切り替えまでの控えとしてもう触らない。
  入口の中身（入口の中身()）は、API の原本 馬術部API/src/touban.gs から読む。
*/
const 当番 = path.join(__dirname, '画面', '当番');
const 人員表 = path.join(__dirname, '画面', '人員表');
const 当番のコード = path.join(__dirname, '..', '馬術部API', 'src', 'touban.gs');   // 隣のフォルダ（どのPCでも同じ並び。2026-10-22）
const 出す先 = path.join(__dirname, 'docs');

/*
  呼び先は Cloudflare の API（馬術部API/worker）。呼び方は Apps Script のときと同じ
  （POST・text/plain・{fn,args}）なので、画面の call() から先はそのまま動く。
  前は表示を速くするための「写し」（bajutsubu-cache）も読んでいたが、API そのものが速くなったので使わない。
*/
const API元 = 'https://bajutsubu-api.hokudai-equestrian.workers.dev';
const API = {
  当番: API元 + '/touban',
  人員表: API元 + '/jinin',
};

// 出す先のファイル名。入口ページからは、この名前で相対リンクを張る。
const ページ = [
  { 出す: 'touban.html', 元: 当番 + '/member.html', api: API.当番, 題: '当番の希望を出す' },
  { 出す: 'teire.html', 元: 当番 + '/teire.html', api: API.当番, 題: '手入れの希望を出す' },
  { 出す: 'touban-admin.html', 元: 当番 + '/admin.html', api: API.当番, 題: '当番をまとめる' },
  { 出す: 'teire-chief.html', 元: 当番 + '/chief.html', api: API.当番, 題: '手入れをまとめる' },
  // 部員・馬匹管理（2026-09-15）。前の「手入れのサブをまとめて直す」（teire-subs.html）はこの中に移した
  // サブ整理（チーフ用。2026-12-28）。中身は 部員・馬匹管理 のタブと同じ部品
  { 出す: 'sub-seiri.html', 元: 当番 + '/sub-seiri.html', api: API.当番, 題: 'サブ整理' },
  { 出す: 'buin.html', 元: 当番 + '/buin.html', api: API.当番, 題: '部員・馬匹管理' },
  { 出す: 'yasumi.html', 元: 当番 + '/yasumi.html', api: API.当番, 題: '休みを申し込む' },
  { 出す: 'yasumi-admin.html', 元: 当番 + '/yasumiadmin.html', api: API.当番, 題: 'バイト・休みをまとめる' },
  // 朝の欠席確認（2026-10-04）。副将の入口からだけ
  { 出す: 'asa.html', 元: 当番 + '/asa.html', api: API.当番, 題: '朝の欠席確認' },
  // 馬休日の手入れグループ（2026-11-09）。副将の入口からだけ
  { 出す: 'umakyu-group.html', 元: 当番 + '/umakyu-group.html', api: API.当番, 題: '馬休日の手入れグループ' },
  // みんなのカレンダー（手入れ・休み）。入口のマイページから入る（2026-09-13）
  { 出す: 'calendar.html', 元: 当番 + '/calendar.html', api: API.当番, 題: 'カレンダーを見る' },
  { 出す: 'taikai.html', 元: 人員表 + '/member.html', api: API.人員表, 題: '大会の出欠を出す' },
  { 出す: 'taikai-admin.html', 元: 人員表 + '/admin.html', api: API.人員表, 題: '人員表をまとめる' },
  // 公開した人員表を部員が見る（2026-09-21 ユーザーの指示）
  { 出す: 'taikai-hyou.html', 元: 人員表 + '/hyou.html', api: API.人員表, 題: '人員表を見る' },
  // 使い方（2026-09-16 ユーザーの指示）。読むだけのページなので api は無し（call() の差し替えをしない）
  /*
    使い方は立場ごとに3つ作る（2026-09-23 ユーザーの指示：自分より上の立場の説明は見せない）。
    画面で隠すだけでは、ページの元を見れば読めてしまう。**そもそも入れずに組み立てる**。
      tsukaikata.html        … 部員用だけ
      tsukaikata-chief.html  … 部員用＋チーフ用
      tsukaikata-admin.html  … 3つとも
    入口（マイページ）が、その人の立場に合ったものへリンクする。
  */
  { 出す: 'tsukaikata.html', 元: 当番 + '/tsukaikata.html', api: null, 題: '使い方', 立場: ['buin'] },
  { 出す: 'tsukaikata-chief.html', 元: 当番 + '/tsukaikata.html', api: null, 題: '使い方（チーフ）', 立場: ['buin', 'chief'] },
  { 出す: 'tsukaikata-admin.html', 元: 当番 + '/tsukaikata.html', api: null, 題: '使い方（副将）', 立場: ['buin', 'chief', 'fukusho'] },
  // ホーム画面に置く方法（2026-10-22 ユーザーの指示）。iPhone・Android の手順。読むだけ
  { 出す: 'homegamen.html', 元: 当番 + '/homegamen.html', api: null, 題: 'ホーム画面に置く' },
];

// ===== 1. include('style') を差し替える =====
function スタイルを埋める(html, プロジェクト) {
  const style = 読む(プロジェクト + '/style.html');
  const 印 = "<?!= include('style') ?>";
  if (html.indexOf(印) < 0) throw new Error('include(style) が見つからない');
  return 部品を埋める(html, プロジェクト).split(印).join(style.trim());
}

// 2つのページで使う部品（2026-12-28 サブ整理：部員・馬匹管理 と sub-seiri.html）
function 部品を埋める(html, プロジェクト) {
  [['サブ整理の欄', '.html'], ['サブ整理の動き', '.js']].forEach(([名, 種類]) => {
    const 印 = "<?!= include('" + 名 + "') ?>";
    if (html.indexOf(印) >= 0) html = html.split(印).join(読む(プロジェクト + '/' + 名 + 種類).trimEnd());
  });
  return html;
}

/*
  使い方から、その立場に見せないところを**丸ごと取り除く**（2026-09-23 ユーザーの指示）。
  タブのボタンと、中身の <section data-usepane="…"> の両方を消す。
  display:none で隠すだけだと、ページの元を読めば見えてしまうため。
*/
function 使い方を立場でけずる(html, 立場) {
  const 全部 = ['buin', 'chief', 'fukusho'];
  let out = html;
  全部.filter((k) => 立場.indexOf(k) < 0).forEach((k) => {
    // タブのボタン
    const ボタン = new RegExp('\\s*<button type="button" data-use="' + k + '"[^>]*>[^<]*</button>', 'g');
    if (!ボタン.test(out)) throw new Error('使い方：' + k + ' のタブのボタンが見つからない');
    out = out.replace(ボタン, '');
    // 中身の節（次の <section か </main> の手前まで）
    const 頭 = out.indexOf('<section class="card use-sec" data-usepane="' + k + '"');
    if (頭 < 0) throw new Error('使い方：' + k + ' の節が見つからない');
    const 尻 = out.indexOf('</section>', 頭);
    if (尻 < 0) throw new Error('使い方：' + k + ' の節の終わりが見つからない');
    out = out.slice(0, 頭) + '<!-- ' + k + ' はこの立場には出さない（2026-09-23） -->' + out.slice(尻 + '</section>'.length);
  });
  // 残りが1つだけならタブは要らない
  if (立場.length === 1) out = out.replace(/<div class="tabs" role="tablist">[\s\S]*?<\/div>/, '');
  return out;
}

// ===== 検索避け =====
// 部員の名前が出る画面なので、検索結果には出さない。GitHub Pages は public のリポジトリしか
// 配れないので、URLは誰でも読める。robots.txt でクロールを止めたうえで、
// どこかからリンクをたどられたときのために各ページにも noindex を入れる。
function 検索避けを入れる(html) {
  const 印 = '<base target="_top">';
  if (html.indexOf(印) < 0) throw new Error('<base target="_top"> が見つからない');
  return html.split(印).join(印 + NL + '<meta name="robots" content="noindex, nofollow">' + NL + ホーム画面の部品(true));
}

// ===== ホーム画面に置けるようにする（PWA、2026-10-03） =====
/*
  アイコンの原本は アイコン/ の PNG（写真から作るのは アイコン/作る.ps1）。ここで docs/ に写す。
  viewport は Apps Script のときは doGet の addMetaTag が付けていたので、原本の HTML には無い。
  静的サイトに移してから抜けていた（スマホで PC 幅に縮んで見える）。
  2026-10-04：一度 device-width（スマホ向けの並び）で入れたが、ユーザーが「PC版の頃くらい情報量を増やしたい」。
  **スマホでも PC の幅（980px）で並べて縮めて見せる**＝入れる前の見え方。指で拡大はできる。device-width に戻さない。
  manifest は入口（index.html）にだけ置き、立場ごとに別のもの（start_url に ?role= が付く）を差す。
  service worker は置かない：中身は全部 API から取るので、オフラインで開けても使えない。
  覚えておくと push しても古い画面が出る心配のほうが大きい。
*/
const テーマ色 = '#2b58b1';   // 当番の --accent（oklch(48% 0.150 262)）
const アイコンたち = ['icon-512.png', 'icon-192.png', 'apple-touch-icon.png', 'favicon-32.png'];
const アプリ = {
  links: { file: 'manifest.webmanifest', name: '北大馬術部', short: '馬術部', start: './' },
  chieflinks: { file: 'manifest-chief.webmanifest', name: '北大馬術部（チーフ）', short: '馬術部チーフ', start: './?role=chieflinks' },
  admlinks: { file: 'manifest-adm.webmanifest', name: '北大馬術部（副将）', short: '馬術部副将', start: './?role=admlinks' },
  // 監督用（2026-12-13）。入口ではなく kantoku.html を開く
  kantoku: { file: 'manifest-kantoku.webmanifest', name: '北大馬術部（監督）', short: '馬術部監督', start: './kantoku.html' },
};
function ホーム画面の部品(viewportも) {
  return (viewportも ? '<meta name="viewport" content="width=980">' + NL : '') +
    '<meta name="theme-color" content="' + テーマ色 + '">' + NL +
    '<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">' + NL +
    '<link rel="apple-touch-icon" href="apple-touch-icon.png">' + NL +
    '<meta name="mobile-web-app-capable" content="yes">' + NL +
    '<meta name="apple-mobile-web-app-capable" content="yes">' + NL +
    '<meta name="apple-mobile-web-app-title" content="' + アプリ.links.short + '">';
}
/*
  入口だけ。立場は ?role= で決まるので、manifest の <link> は**書いておかず**、立場を見てから足す。
  2026-10-04：最初は部員用の <link> を書いておいて直後に href を差し替えていたが、
  ホーム画面に置くとチーフ・副将も部員用で開いた。ブラウザが script より先に
  （先読みで）部員用の manifest を取ってしまうため。最初から正しい1つだけを見せる。
*/
function manifestを差す(html) {
  const 表 = {};
  Object.keys(アプリ).forEach((k) => { 表[k] = [アプリ[k].file, アプリ[k].short]; });
  const 部品 =
    '<script>(function () { var t = ' + JSON.stringify(表) + ', a = t[new URLSearchParams(location.search).get("role")] || t.links;' +
    ' var l = document.createElement("link"); l.rel = "manifest"; l.href = a[0]; document.head.appendChild(l);' +
    ' document.querySelector(\'meta[name="apple-mobile-web-app-title"]\').content = a[1]; })();</script>';
  const 印 = '<meta name="apple-mobile-web-app-title"';
  const i = html.indexOf(印), j = html.indexOf('>', i);
  if (i < 0) throw new Error('入口に apple-mobile-web-app-title が見つからない');
  return html.slice(0, j + 1) + NL + 部品 + html.slice(j + 1);
}
function ホーム画面のファイルを出す() {
  アイコンたち.forEach((f) => fs.copyFileSync(path.join(__dirname, 'アイコン', f), path.join(出す先, f)));
  Object.keys(アプリ).forEach((k) => {
    const a = アプリ[k];
    const m = {
      id: a.start, name: a.name, short_name: a.short, lang: 'ja',
      start_url: a.start, scope: './', display: 'standalone',
      theme_color: テーマ色, background_color: '#ffffff',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        // 写真をいっぱいに使ったアイコンなので、そのまま Android の丸や角丸に切らせてよい
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    };
    fs.writeFileSync(path.join(出す先, a.file), JSON.stringify(m, null, 2) + NL, 'utf8');
  });
}

// ===== 2. call() を fetch に差し替える =====
// この build.js 自身が CRLF で置かれることがあるので、**中に書いた見本も LF にそろえてから**使う
// 原本の call() は google.script.run を Promise に包んだだけのもの。
// 呼び出し側（call('login', ...) など）はそのまま使えるように、名前も引数も返りも合わせる。
const 元のcall = `function call(fn) {
  const args = Array.prototype.slice.call(arguments, 1);
  busy(true);
  return new Promise((resolve, reject) => {
    google.script.run
      .withSuccessHandler((r) => { busy(false); resolve(r); })
      .withFailureHandler((e) => { busy(false); reject(e); })[fn].apply(null, args);
  });
}`.split(String.fromCharCode(13) + NL).join(NL);

const 新しいcall = (api) => `const API = '${api}';

/**
 * サーバ（Apps Script）を呼ぶ。
 *
 * この画面は script.google.com の外に置いてあるので、GASの画面用の呼び出し口は使えない。
 * かわりに fetch で叩く。**別オリジンなのでCookieが飛ばない**ぶん、
 * 複数のGoogleアカウントに同時ログインしていても「ファイルを開くことができません」にならない。
 * 画面を外に出したのはそのため。
 *
 * Content-Type を text/plain にしているのは、application/json にすると
 * ブラウザが事前確認（preflight の OPTIONS）を投げ、Apps Script がそれを受けられないため。
 *
 * 通信のせいで失敗したとき（つながらない・HTMLのエラーページが返った）は、エラーに 通信: true を付ける。
 * サーバが断ったとき（入力の誤りなど）と分けて、送り直してよいかを画面が判断できるようにするため。
 *
 * **送信（submitResponse）だけは keepalive で送る。** 押してすぐ画面を閉じたり
 * マイページへ戻ったりしても、ブラウザが最後まで届けてくれる。keepalive で失敗したときは
 * 普通の送り方でもう一度だけ試す（出欠の送信は同じ中身で何度送っても結果が変わらない）。
 */
const 閉じても届ける = ['submitResponse'];

/*
 * 副将の鍵が切れたら、この端末に覚えた副将パスワードで入り直して1回だけ送り直す（2026-10-21 ユーザーの指示：
 * 副将の画面でパスワードを聞かない）。鍵は6時間で切れるので、入口で1回入れて覚えたパスワードで取り直す。
 * 画面は古い鍵を持ったままなので、古い鍵 → 新しい鍵 の対を覚え、次からは送る前に差し替える。
 */
const 副将の鍵の場所 = API.slice(-6) === '/jinin' ? 'fukusho:jinin' : 'fukusho:touban';
const 鍵の差し替え = {};
const 覚えたパスワード = () => { try { return localStorage.getItem('fukusho:pw') || ''; } catch (e) { return ''; } };
const 差し替える = (args) => args.map((a) => (typeof a === 'string' && 鍵の差し替え[a]) || a);

function call(fn) {
  const args = Array.prototype.slice.call(arguments, 1);
  busy(true);
  return 送って受ける(fn, 差し替える(args)).catch((e) => {
    const 古い = 差し替える(args)[0];
    const pw = 覚えたパスワード();
    if (e.通信 || fn === 'login' || !pw || typeof 古い !== 'string' || !/有効期限/.test(e.message || '')) throw e;
    return 送って受ける('login', [pw]).then((新) => {
      鍵の差し替え[古い] = 新;
      鍵の差し替え[args[0]] = 新;
      try { localStorage.setItem(副将の鍵の場所, 新); } catch (err) { /* 置けなくてもこの画面では差し替えで動く */ }
      return 送って受ける(fn, 差し替える(args));
    }, (err) => {
      // パスワードが変わっていた：覚えたものを消し、入口で入れ直してもらう
      if (!err.通信) { try { localStorage.removeItem('fukusho:pw'); } catch (x) { /* 消せなくても次も断られるだけ */ } }
      throw e;
    });
  }).finally(() => { busy(false); });
}

function 送って受ける(fn, args) {
  const 本文 = JSON.stringify({ fn: fn, args: args });
  const 送る = (keepalive) => fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: 本文,
    keepalive: keepalive,
  });
  const 届ける = 閉じても届ける.indexOf(fn) >= 0 && 本文.length < 60000;
  return (届ける ? 送る(true).catch(() => 送る(false)) : 送る(false)).then((res) => {
    if (!res.ok) throw new Error('つながりませんでした（' + res.status + '）。少し待ってから開き直してください。');
    return res.json();
  }).catch((e) => {
    const err = /^つながりませんでした/.test((e && e.message) || '') ? e
      : new Error('つながりませんでした。電波の良いところで、少し待ってから開き直してください。');
    err.通信 = true;
    throw err;
  }).then((r) => {
    if (!r.ok) throw new Error(r.error || '不明なエラーが起きました。');
    return r.value;
  });
}`;

// ===== 2.2 Cloudflare の写しから読む =====
/**
 * 出欠の画面に「写しから読む(名前)」を差し込む。**原本（GASの画面）には無い**ので、
 * 画面は typeof で有無を見て、無ければ今までどおり Apps Script に聞く。
 * 5秒で返ってこなければ諦めて Apps Script に聞く（写しの窓口が止まっていても画面は動く）。
 */
const 写しの読み口 = (url) => `<script>
const 写しのURL = '${url}';
function 写しから読む(名) {
  const 止める = typeof AbortController === 'function' ? new AbortController() : null;
  const 時間切れ = setTimeout(() => { if (止める) 止める.abort(); }, 5000);
  return fetch(写しのURL + '/jinin/taikai?name=' + encodeURIComponent(名 || ''), {
    cache: 'no-store', signal: 止める ? 止める.signal : undefined,
  }).then((res) => {
    if (!res.ok) throw new Error('写しを読めませんでした（' + res.status + '）');
    return res.json();
  }).then((r) => {
    if (!r.ok) throw new Error(r.error || '写しを読めませんでした');
    return r.value;
  }).finally(() => clearTimeout(時間切れ));
}
<` + `/script>`;

function 写しを足す(html, url) {
  if (html.indexOf('</head>') < 0) throw new Error('</head> が見つからない');
  return html.replace('</head>', 写しの読み口(url) + NL + '</head>');
}

// 原本には call() の上に「google.script.run をPromiseで扱えるようにする」という
// 説明が付いているファイルがある。差し替えたあとに残ると嘘になるので、そこも消す。
function callを差し替える(html, api) {
  html = html.split('// google.script.run をPromiseで扱えるようにする' + String.fromCharCode(10)).join('');
  if (html.indexOf(元のcall) < 0) {
    throw new Error('call() の形が原本と違う。build.js の 元のcall を合わせ直すこと');
  }
  return html.split(元のcall).join(新しいcall(api));
}

// ===== 2.5 「マイページに戻る」 =====
/**
 * 入口（マイページ）へ戻るリンクを、各ページの見出し帯に足す。
 *
 * **原本（GASの画面）には入れない。** 入口ページは静的サイトにしか無く、
 * script.google.com 側に置くと行き先の無いリンクになるため、ここで足す。
 *
 * 立場（部員／チーフ／副将）は入口が localStorage に覚えるので、戻り先にも付け直す。
 * 覚えていなければただの index.html（＝部員用）に戻る。
 */
const 戻るの印 = /<header class="appbar([^"]*)">/;
const 戻るリンク = '<a class="backhome" href="index.html">← マイページ</a>';
const 戻るのCSS = `<style>
/* 「マイページに戻る」は**いつでも左上**に出す（2026-09-13にユーザーが決めた）。
   見出し帯ごと貼り付けておけば、下まで読んでいる途中でも戻れる。 */
header.appbar { position: sticky; top: 0; z-index: var(--z-sticky); }
header.appbar > span { margin-right: auto; }   /* 題が伸びて、ほかのリンクは右に寄る */
header.appbar a.backhome {
  border: 1px solid rgba(255, 255, 255, 0.75); border-radius: var(--radius-pill);
  padding: 4px 14px; text-decoration: none; font-weight: 700;
}
header.appbar a.backhome:hover { background: rgba(255, 255, 255, 0.15); }

/* 出し終わったときに、知らせの下に出すボタン（2026-09-13にユーザーが決めた）。
   出したあとは次の画面へ移ることが多いので、帯まで戻らなくても押せるところに置く。 */
a.donehome {
  display: inline-flex; align-items: center; justify-content: center;
  min-height: var(--tap); margin-top: var(--space-sm); padding: var(--space-xs) var(--space-lg);
  background: var(--accent); color: #fff; font-size: var(--text-base); font-weight: 700;
  border-radius: var(--radius-input); text-decoration: none;
}
a.donehome:hover { background: var(--accent-dark); }
</style>`;
const 戻るのJS = `<script>
/*
  入口（マイページ）へ戻る道を2つ用意する。どちらも静的サイトだけのもの。
    1. 見出し帯の「← マイページ」…… いつでも左上に見えている
    2. 出し終わったときのボタン …… 送信できた知らせの下に足す

  2は、知らせを出すところが画面ごとにバラバラ（show() だったり innerHTML だったり）なので、
  **出てきた「成功の知らせ」を見つけて足す**形にしてある。そのぶん画面側は触らずに済む。
*/
(function () {
  let 戻り先 = 'index.html';
  try {
    const 立場 = localStorage.getItem('role');
    if (立場 && 立場 !== 'links') 戻り先 = 'index.html?role=' + encodeURIComponent(立場);
  } catch (e) { /* 保存できない設定でも、部員用の入口には戻れる */ }
  // 監督用ページ（2026-12-13）から開いたカレンダー・人員表は、監督用に戻る（この窓の中だけ覚える）
  try { if (sessionStorage.getItem('backto') === 'kantoku.html') 戻り先 = 'kantoku.html'; } catch (e) { /* 覚えられなければ入口へ */ }
  document.querySelectorAll('a.backhome').forEach((a) => { a.href = 戻り先; if (戻り先 === 'kantoku.html') a.textContent = '← 監督用'; });

  // 「前回の回答を読み込みました」のような成功の知らせもあるので、**出し終わった知らせだけ**に付ける
  const 出し終わった = /(送信しました|出しました|申し込みました|受け付けました|登録しました|保存しました)/;

  const 足す = (el) => {
    if (!el || el.dataset.home === '1' || !出し終わった.test(el.textContent || '')) return;
    el.dataset.home = '1';
    // マイページが、サーバの返事を待たずに「まだ出していないもの」から消せるようにしておく
    try {
      localStorage.setItem('mypage:出したところ', JSON.stringify({
        url: location.pathname.split('/').pop(), 時刻: Date.now(),
      }));
    } catch (e) { /* 保存できない設定なら、次に読んだときに正しくなる */ }
    const a = document.createElement('a');
    a.className = 'donehome';
    a.href = 戻り先;
    a.textContent = 'マイページに戻る';
    el.insertAdjacentElement('afterend', a);
  };
  const 見る = (根) => {
    if (!根 || 根.querySelectorAll === undefined) return;
    if (根.classList && 根.classList.contains('msg') && 根.classList.contains('success')) 足す(根);
    根.querySelectorAll('.msg.success').forEach(足す);
  };
  new MutationObserver((記録) => {
    記録.forEach((m) => m.addedNodes.forEach(見る));
  }).observe(document.body, { childList: true, subtree: true });
  見る(document.body);
})();
<` + `/script>`;

function 戻るを足す(html) {
  if (!戻るの印.test(html)) throw new Error('見出し帯（<header class="appbar">）が見つからない');
  // 帯のいちばん**前**に入れる。題より左＝画面の左上に出したいため
  html = html.replace(戻るの印, (帯) => 帯 + NL + '  ' + 戻るリンク);
  if (html.indexOf('</head>') < 0) throw new Error('</head> が見つからない');
  html = html.replace('</head>', 戻るのCSS + NL + '</head>');
  if (html.indexOf('</body>') < 0) throw new Error('</body> が見つからない');
  return html.replace('</body>', 戻るのJS + NL + '</body>');
}

// ===== 3. 入口ページ =====
// コード.gs の 入口の中身() をそのまま動かして、題や説明を焼き込む。
// URLだけは、同じフォルダに並ぶ静的ページへの相対リンクに差し替える。
function 入口の中身たち() {
  const src = 読む(当番のコード);
  const lines = src.split(NL);
  const grab = (name) => {
    const head = 'function ' + name + '(';
    const i = lines.findIndex((l) => l.indexOf(head) === 0);
    if (i < 0) throw new Error('見つからない: ' + name);
    let j = i + 1;
    while (j < lines.length && lines[j] !== '}') j++;
    return lines.slice(i, j + 1).join(NL);
  };
  // URLを返すところだけ、こちらのファイル名に置き換える
  const 配るURL一覧 = () => ({
    当番_部員: 'touban.html',
    当番_副将: 'touban-admin.html',
    手入れ_部員: 'teire.html',
    手入れ_チーフ: 'teire-chief.html',
    サブ整理: 'sub-seiri.html',
    部員管理: 'buin.html',
    休み_部員: 'yasumi.html',
    休み_副将: 'yasumi-admin.html',
    朝の確認: 'asa.html',
    馬休日グループ: 'umakyu-group.html',
  });
  // 2026-09-23：'hyou'（公開した人員表を見る）を知らず出欠に落としていた。API 側の 人員表URL() と同じ3通りにそろえる
  const 人員表URL = (page) => (page === 'admin' ? 'taikai-admin.html' : page === 'hyou' ? 'taikai-hyou.html' : 'taikai.html');
  const 入口の中身 = eval('(' + grab('入口の中身').replace('function 入口の中身(', 'function (') + ')');
  return {
    links: 入口の中身('links'),
    chieflinks: 入口の中身('chieflinks'),
    admlinks: 入口の中身('admlinks'),
  };
}

/**
 * hub.html から、静的な入口ページを作る。
 * 見た目（CSS・SVGの印・「開かないときは」）は原本のまま使い、
 * スクリプトレットで組んでいたところだけ、焼き込んだ中身から画面側で組み立てる。
 */
function 入口を作る() {
  const src = 読む(当番 + '/hub.html');
  let html = スタイルを埋める(src, 当番);
  html = 検索避けを入れる(html);
  // マイページだけはスマホの幅で並べる（2026-12-24 ホーム画面の形にしたため）。中の画面は 980 のまま
  html = html.replace('<meta name="viewport" content="width=980">', '<meta name="viewport" content="width=device-width, initial-scale=1">');
  html = manifestを差す(html);

  // マイページぶんのCSS。hub.html 自身の <style> の末尾に足す
  const 印 = '</style>' + NL + '</head>';
  if (html.indexOf(印) < 0) throw new Error('入口の </style></head> が見つからない');
  html = html.split(印).join(読む(path.join(__dirname, 'mypage.css')) + 印);

  // 色はスクリプトレットで入っていたので、CSS変数に逃がして画面側から差す
  html = html.split('background: <?= 中身.色 ?>;').join('background: var(--hub-color, var(--accent));');

  // <header> と <main> の中の、スクリプトレットで組んでいた部分を差し替える
  const 頭 = html.indexOf('<header class="hub-head">');
  const 尻 = html.indexOf('<p class="hint">このページをブックマークしておくと');
  if (頭 < 0 || 尻 < 0) throw new Error('入口ページの差し替え位置が見つからない');

  /*
    2026-12-24 ユーザーの指示：マイページをホーム画面の形に（設計/2026-12-20-ホーム画面と通知-design.md）。
    並びは 体調不良 → 馬配 → 名前の欄（選んだら隠す）→ アイコン（右上に赤丸）→ 1週間など。
    アイコンの部品は今の hub-group / hub-list / hub-link の class を残す（副将のログインがこれを探す）。
  */
  const 入れ替え = `<header class="hub-head app-head">
  <div class="ah-t"><h1>北大馬術部</h1><p id="hub-role"></p></div>
  <button type="button" id="meAvatar" class="me-avatar" aria-label="名前を変える" hidden></button>
</header>

<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <g id="i-cal" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>
    <path d="M7 13h2M11 13h2M15 13h2M7 16.5h2M11 16.5h2"/>
  </g>
  <g id="i-care-cal" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M8.5 15l2.5 2.5 4.5-5"/>
  </g>
  <g id="i-more" fill="currentColor" stroke="none"><circle cx="6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18" cy="12" r="1.9"/></g>
</defs></svg>

<main>
  <!-- 名前を選ぶのが先。選んだら隠し、右上の丸から選び直す（2026-12-24） -->
  <section class="me-pick">
    <label for="meSelect">あなたの名前</label>
    <select id="meSelect"><option value="">読み込んでいます…</option></select>
    <p class="hint">選ぶと、あなたのぶんをここに出します。次からは覚えているので選び直さなくて済みます。</p>
  </section>

  <div id="hub-home"></div>
  <div id="hub-more" class="hub-group" hidden>
    <div class="hub-list app-grid">
      <a class="hub-link app" href="homegamen.html"><span class="ico" style="--c:var(--muted)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-homegamen"/></svg></span><span class="nm">ホームに置く</span></a>
      <a class="hub-link app" href="debanhyo.html"><span class="ico" style="--c:var(--muted)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-debanhyo"/></svg></span><span class="nm">出番表</span></a>
      <a class="hub-link app" href="kaikei.html"><span class="ico" style="--c:var(--muted)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-kaikei"/></svg></span><span class="nm">会計</span></a>
    </div>
  </div>

  <!-- 通知を受け取る（2026-12-28）。中身は mypage.js -->
  <div id="mePush"></div>
  <div id="meBody"></div>

  `;
  html = html.slice(0, 頭) + 入れ替え + html.slice(尻);

  const 中身 = 入口の中身たち();
  const 組み立て = `
<script>
/*
  入口の中身は、当番・手入れシステムの コード.gs の 入口の中身() を
  build.js が実際に動かして焼き込んだもの。題や説明を直すときは向こうを直して組み直す。
  リンクは同じフォルダのページを指す相対リンクなので、置き場所を変えても付いていく。
*/
const HUB = ${JSON.stringify(中身, null, 2)};

const 立場 = new URLSearchParams(location.search).get('role') || 'links';
// 中のページの「マイページに戻る」が、同じ立場の入口に戻れるように覚えておく
try { localStorage.setItem('role', 立場); } catch (e) { /* 保存できない設定でも、部員用には戻れる */ }
try { sessionStorage.removeItem('backto'); } catch (e) { /* 監督用から来ていなければ何も無い */ }
const 中身 = HUB[立場] || HUB.links;

document.documentElement.style.setProperty('--hub-color', 中身.色);
document.getElementById('hub-role').textContent = 中身.題;

/*
  使い方は立場ごとに別のファイル（2026-09-23 ユーザーの指示）。
  上の立場の説明は、そのファイルに入っていない（画面で隠すだけだと元を読めば見えてしまうため）。
*/
const 使い方のURL = { chieflinks: 'tsukaikata-chief.html', admlinks: 'tsukaikata-admin.html' }[立場] || 'tsukaikata.html';
document.title = '馬術部（' + 中身.題 + '）';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/*
  アイコン（2026-12-24 ユーザーの指示：ホーム画面のように。文字は短く）。
  url → [印, 短い名前, 色, 赤丸の数え先]。印は hub.html の線の絵（絵文字は機種で形が変わるので使わない）。
  赤丸の数え先は mypage.js の まだのものを集める の ページ と同じ名前。
*/
const アイコン表 = {
  'teire.html': ['care-vote', '手入れ', 'var(--care)', 'teire.html'],
  'touban.html': ['duty-vote', '当番', 'var(--accent)', 'touban.html'],
  'yasumi.html': ['yasumi-vote', '休み', 'var(--warning)'],
  'taikai.html': ['taikai-vote', '大会', 'var(--danger)', 'taikai.html'],
  'taikai-hyou.html': ['taikai-make', '人員表', 'oklch(45% 0.13 350)'],
  'calendar.html?tab=cal': ['cal', 'カレンダー', 'var(--baito)'],
  'calendar.html?tab=teire': ['care-cal', '手入れ表', 'oklch(40% 0.08 165)'],
  'asa.html': ['asa-check', '朝の確認', 'var(--accent-dark)'],
  'taikai-admin.html': ['taikai-make', '人員表作り', 'var(--accent-dark)'],
  'yasumi-admin.html': ['yasumi-make', '休み管理', 'var(--accent-dark)'],
  'touban-admin.html': ['duty-make', '当番作り', 'var(--accent-dark)'],
  'buin.html': ['roster-make', '名簿', 'var(--accent-dark)'],
  'teire-chief.html': ['care-make', '手入れ作り', 'var(--care)'],
  'sub-seiri.html': ['roster-make', 'サブ整理', 'var(--care)'],
  'umakyu-group.html': ['asa-check', '馬休G', 'var(--accent-dark)'],
};
const アイコン = (url, 上書き) => {
  const a = 上書き || アイコン表[url] || ['go', url, 'var(--muted)'];
  return '<a class="hub-link app" href="' + esc(url) + '"' + (a[3] ? ' data-badge="' + esc(a[3]) + '"' : '') + '>' +
    '<span class="ico" style="--c:' + a[2] + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-' + esc(a[0]) + '"/></svg></span>' +
    '<span class="nm">' + esc(a[1]) + '</span></a>';
};
// 部員のアイコンの順（2026-12-24）：手入れ・当番・休み・大会・人員表・カレンダー・手入れ表・使い方・その他
const 部員の順 = ['teire.html', 'touban.html', 'yasumi.html', 'taikai.html', 'taikai-hyou.html'];
const 部員のリンク = (中身.groups[0] || { links: [] }).links.map((x) => x.url);
const 部員のアイコン = 部員の順.filter((u) => 部員のリンク.indexOf(u) >= 0)
  .concat(部員のリンク.filter((u) => 部員の順.indexOf(u) < 0))
  .map((u) => アイコン(u))
  .concat([アイコン('calendar.html?tab=cal'), アイコン('calendar.html?tab=teire'),
    アイコン(使い方のURL, ['tsukaikata', '使い方', 'var(--muted)']),
    '<button type="button" class="hub-link app" id="hubMoreBtn" aria-expanded="false" aria-controls="hub-more">' +
      '<span class="ico" style="--c:var(--muted)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-more"/></svg></span>' +
      '<span class="nm">その他</span></button>']);
// 2つめからの束（チーフ・副将の「まとめる」）。ログインの枠は mypage.js が束の .hub-list の前に入れる
const 束たち = 中身.groups.slice(1).map((g) =>
  '<section class="hub-group"><h2>' + esc(g.題) + '</h2>' +
  '<div class="hub-list app-grid">' + g.links.map((x) => アイコン(x.url)).join('') + '</div></section>');
document.getElementById('hub-home').innerHTML =
  '<section class="hub-group"><div class="hub-list app-grid">' + 部員のアイコン.join('') + '</div></section>' + 束たち.join('');
document.getElementById('hubMoreBtn').addEventListener('click', function () {
  const 箱 = document.getElementById('hub-more');
  箱.hidden = !箱.hidden;
  this.setAttribute('aria-expanded', String(!箱.hidden));
});
</script>
`;
  // マイページの中身。API の2本をここで渡す（mypage.js から見えるようにする）
  const マイページ = '<script>' + NL +
    'const API = ' + JSON.stringify(API, null, 2) + ';' + NL +
    'const ページの版 = "__ページの版__";' + NL +   // 入口を書き出すときに中身の指紋に置き換える（2026-11-15）
    読む(path.join(__dirname, 'mypage.js')) + NL +
    '<' + '/script>' + NL;

  html = html.split('</main>').join('</main>' + 組み立て + マイページ);
  return html;
}

// ===== 動き（2026-10-21 ユーザーの指示：全般にアニメーションをふんだんに） =====
// 動き.css を </head> の手前、動き.js を </body> の手前に入れる。出番表・会計の写しには入れない（別の道具）
function 動きを差す(html) {
  if (html.indexOf('</head>') < 0 || html.lastIndexOf('</body>') < 0) throw new Error('動き：</head> か </body> が見つからない');
  html = html.replace('</head>', '<style>' + NL + 読む(path.join(__dirname, '動き.css')) + NL + '</style>' + NL + '</head>');
  const i = html.lastIndexOf('</body>');
  return html.slice(0, i) + '<script>' + NL + 読む(path.join(__dirname, '動き.js')) + NL + '<' + '/script>' + NL + html.slice(i);
}

// ===== 組み立てる =====
fs.mkdirSync(出す先, { recursive: true });

let 件 = 0;
ページ.forEach((p) => {
  const プロジェクト = path.dirname(p.元);
  let html = 読む(p.元);
  if (p.立場) html = 使い方を立場でけずる(html, p.立場);   // 上の立場の説明は入れない（2026-09-23）
  html = スタイルを埋める(html, プロジェクト);
  html = 検索避けを入れる(html);
  if (p.api) html = callを差し替える(html, p.api);   // 読むだけのページ（使い方）は call() を持たない
  if (p.写し) html = 写しを足す(html, API.写し);
  html = 戻るを足す(html);
  html = 動きを差す(html);
  if (html.indexOf('google.script.run') >= 0) {
    throw new Error(p.出す + ' に google.script.run が残っている');
  }
  fs.writeFileSync(path.join(出す先, p.出す), html, 'utf8');
  console.log('  ' + p.出す + '  ← ' + path.basename(プロジェクト) + '/' + path.basename(p.元));
  件++;
});

// ===== 運営ツール：出番表作成（2026-09-22） =====
/*
  原本は別プロジェクト 出番表システム の配布用1ファイル（ライブラリ埋め込み・オフラインで動く）。
  ここでは noindex と「← マイページ」を足して写すだけ。直すときは向こうを直して
  node build.js（向こう）→ node build.js（こちら）。サーバは呼ばない（api なし）。
*/
const 運営ツール = [
  { 原本: path.join(__dirname, '..', '出番表システム', 'dist', '出番表作成.html'), 出す: 'debanhyo.html', 題: '出番表作成' },
  { 原本: path.join(__dirname, '..', '出番表システム', 'dist', '会計.html'), 出す: 'kaikei.html', 題: '会計：エントリー料' },
];
function 出番表を写す() { 運営ツール.forEach(運営ツールを写す); }
function 運営ツールを写す(道具) {
  let html = 読む(道具.原本);
  const 印 = '<meta charset="UTF-8">';
  if (html.indexOf(印) < 0) throw new Error(道具.題 + ' の <meta charset> が見つからない');
  html = html.replace(印, 印 + NL + '<meta name="robots" content="noindex, nofollow">' + NL + ホーム画面の部品(false));   // viewport は原本にある
  // 見出しは、ほかのページと同じ青い帯（<header class="appbar">）にする。戻るを足す() が「← マイページ」を左上に入れる
  const 頭 = '<header>' + NL + '  <h1>' + 道具.題 + '</h1>' + NL + '  <p>';
  const i = html.indexOf(頭), j = html.indexOf('</p>' + NL + '</header>', i);
  if (i < 0 || j < 0) throw new Error(道具.題 + ' の見出しが見つからない');
  const 説明 = html.slice(i + 頭.length, j);
  html = html.slice(0, i) + '<header class="appbar"><span>' + 道具.題 + '</span></header>' + NL + '<p class="lead">' + 説明 + '</p>' + html.slice(j + ('</p>' + NL + '</header>').length);
  const 帯のCSS = `<style>
/* 馬術部サイトに置くときだけ足す帯（build.js が入れる）。戻るのCSS が使う変数もここで決める */
:root { --z-sticky: 10; --radius-pill: 999px; --radius-input: 6px; --tap: 44px; --space-xs: 4px; --space-sm: 8px; --space-lg: 24px; --text-base: 16px; --accent: #0f5fa8; --accent-dark: #0b4a85; }
header.appbar { display: flex; align-items: center; gap: 12px; background: var(--accent); color: #fff; padding: 10px 24px; font-size: 18px; font-weight: 700; }
header.appbar a.backhome { color: #fff; }
p.lead { max-width: 1100px; margin: 12px auto 0; padding: 0 16px; color: #555; font-size: 14px; }
</style>`;
  if (html.indexOf('</head>') < 0) throw new Error(道具.題 + ' の </head> が見つからない');
  html = html.replace('</head>', 帯のCSS + NL + '</head>');
  html = 戻るを足す(html);
  fs.writeFileSync(path.join(出す先, 道具.出す), html, 'utf8');
  console.log('  ' + 道具.出す + '  ← ' + 道具.原本.split('/').slice(-2).join('/'));
  件++;
}
出番表を写す();

/*
  監督用ページ（2026-12-13 ユーザーの指示）。原本は 画面/当番/kantoku.html（ほかのページと違い1枚で完結）。
  APIのURL・検索避け・ホーム画面の部品（manifest は監督用）を差し込むだけ。viewport は原本の device-width のまま。
*/
function 監督を作る() {
  let html = 読む(path.join(当番, 'kantoku.html'));
  const 頭 = '<meta name="robots" content="noindex, nofollow">' + NL +
    ホーム画面の部品(false).replace('content="' + アプリ.links.short + '"', 'content="' + アプリ.kantoku.short + '"') + NL +
    '<link rel="manifest" href="' + アプリ.kantoku.file + '">';
  ['__頭__', '__当番API__', '__人員表API__'].forEach((k) => { if (html.indexOf(k) < 0) throw new Error('kantoku.html に ' + k + ' が無い'); });
  html = html.replace('__頭__', 頭).replace("'__当番API__'", JSON.stringify(API.当番)).replace("'__人員表API__'", JSON.stringify(API.人員表));
  fs.writeFileSync(path.join(出す先, 'kantoku.html'), html, 'utf8');
  console.log('  kantoku.html  ← 当番/kantoku.html（監督用）');
  件++;
}
監督を作る();


/*
  2026-11-15：iPhone のホーム画面のアプリは、開いたままの古い画面を使い続けることがある（公開した掃除の欄が出なかった）。
  入口の中身の指紋を、ページの中（ページの版）と version.txt の両方に書く。
  マイページは画面に戻ったときに version.txt を読み、違えば読み直す（mypage.js 新しい版を見張る）。
  指紋は中身だけで決まるので、何も変えずに組み立て直しても変わらない。
*/
{
  const 入口 = 動きを差す(入口を作る());
  const 版 = require('crypto').createHash('sha1').update(入口).digest('hex').slice(0, 12);
  if (入口.indexOf('"__ページの版__"') < 0) throw new Error('入口に ページの版 の印が無い');
  fs.writeFileSync(path.join(出す先, 'index.html'), 入口.replace('"__ページの版__"', JSON.stringify(版)), 'utf8');
  fs.writeFileSync(path.join(出す先, 'version.txt'), 版 + NL, 'utf8');
}
console.log('  index.html  ← 当番/hub.html（?role=chieflinks / admlinks で切り替え）');
件++;

ホーム画面のファイルを出す();
// 通知を受けて出すだけの service worker（2026-12-28）。キャッシュはしない
fs.writeFileSync(path.join(出す先, 'sw.js'), 読む(path.join(__dirname, 'sw.js')), 'utf8');

// 検索避け。noindex は各ページにも入れてあるが、そもそもクロールさせない。
fs.writeFileSync(path.join(出す先, 'robots.txt'), 'User-agent: *' + NL + 'Disallow: /' + NL, 'utf8');

// GitHub Pages に Jekyll の処理をさせない（_ で始まるファイルなどを触らせない）
fs.writeFileSync(path.join(出す先, '.nojekyll'), '', 'utf8');

console.log(件 + 'ページ組み立てました → ' + 出す先);
