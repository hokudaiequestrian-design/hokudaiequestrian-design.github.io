// ===================== サブ整理（2026-09-13） =====================
// 部員・馬匹管理（副将）と sub-seiri.html（チーフ）の両方に build.js が差し込む（2026-12-28）。
// 使う側で用意するもの：$・esc・msgIn・call・TOKEN・失敗を出す(場所, e)
let ST = null;
let st開いている = '';
let st今 = {};

const st列 = () => ST.horses.filter((h) => h.active);
const st開いた = () => ST.subTerms.filter((t) => t.id === st開いている)[0] || null;
const st保存ずみ = (horseId) => ((ST.subs[st開いている] || {})[horseId]) || [];
const st名 = (t) => t.name || (t.from + ' から');
const st最新か = (t) => t === ST.subTerms[ST.subTerms.length - 1];
function st前の日(key) {
  const p = key.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2] - 1);
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function st範囲(t) {
  const 次 = ST.subTerms[ST.subTerms.indexOf(t) + 1];
  return t.from + ' から' + (次 ? ' ' + st前の日(次.from) + ' まで' : '（次のサブ整理を作るまで）');
}

async function サブ整理を読む() {
  ST = await call('adminLoadSubTerms', TOKEN);
  const 今の = ST.subTerms.filter((t) => t.id === st開いている)[0];
  const 最後 = ST.subTerms[ST.subTerms.length - 1];
  if (今の || 最後) return void st開く((今の || 最後).id, true);
  st一覧を描く();
  $('stOpenPane').style.display = 'none';
  $('stNewFold').open = true;
}

function st一覧を描く() {
  if (!ST.subTerms.length) {
    $('stList').innerHTML = '<div class="muted">まだサブ整理がありません。下の「サブ整理を新しく作る」から作ってください。</div>';
    return;
  }
  $('stList').innerHTML = ST.subTerms.map((t) =>
    '<div class="list-item is-row">' +
      '<span class="who-line">' +
        '<button type="button" class="linklike" data-stopen="' + esc(t.id) + '">' + esc(st名(t)) + '</button>' +
        '<span class="muted">' + esc(st範囲(t)) + '</span>' +
        (st最新か(t) ? '<span class="pill yes">最新</span>' : '') +
        (t.id === st開いている ? '<span class="pill">開いています</span>' : '') +
      '</span>' +
      '<span class="row-actions">' + 部品.アイコンボタン('trash', st名(t) + 'を削除', { 'data-stdel': t.id }, 'danger') + '</span>' +
    '</div>').join('');
}

function st開く(id, 確かめない) {
  if (!確かめない && st変わった馬().length && !confirm('保存していない直しがあります。ほかのサブ整理を開くと消えます。よろしいですか？')) return;
  st開いている = id;
  st今 = {};
  st列().forEach((h) => {
    st今[h.id] = {};
    st保存ずみ(h.id).forEach((m) => { st今[h.id][m] = true; });
  });
  msgIn('stSaveMsg', '', '');
  msgIn('stEditMsg', '', '');
  st一覧を描く();
  st見出しを描く();
  st描く();
}

function st見出しを描く() {
  const t = st開いた();
  if (!t) { $('stOpenPane').style.display = 'none'; return; }
  $('stOpenPane').style.display = 'block';
  $('stOpenTitle').textContent = '「' + st名(t) + '」のサブ';
  $('stEditName').value = t.name;
  $('stEditFrom').value = t.from;
  $('stOpenRange').innerHTML = esc(st範囲(t)) + '。' + (st最新か(t)
    ? '<b>いちばん新しいサブ整理です。</b>チーフが「最新のサブ整理に合わせる」を押すと、ここのサブが入ります。'
    : 'もっと新しいサブ整理があるので、チーフのボタンではここのサブは入りません。');
}

$('stList').addEventListener('click', async (e) => {
  const o = e.target.closest('[data-stopen]');
  if (o) return void st開く(o.dataset.stopen);
  const d = e.target.closest('[data-stdel]');
  if (!d) return;
  const t = ST.subTerms.filter((x) => x.id === d.dataset.stdel)[0];
  if (!confirm('「' + st名(t) + '」を削除します。\n馬ごとの基本のサブも消えます（作ってある各馬の期間のサブは変わりません）。よろしいですか？')) return;
  try {
    const r = await call('adminDeleteSubTerm', TOKEN, t.id);
    ST = r.all;
    if (st開いている === t.id) {
      st開いている = '';
      st今 = {};
      const 最後 = ST.subTerms[ST.subTerms.length - 1];
      if (最後) st開く(最後.id, true);
      else { st一覧を描く(); st見出しを描く(); }
    } else {
      st一覧を描く();
      st見出しを描く();
    }
    msgIn('stMsg', 'success', '「' + st名(t) + '」を削除しました。');
  } catch (err) { 失敗を出す('stMsg', err); }
});

$('stNewBtn').addEventListener('click', async () => {
  if (!$('stNewFrom').value) return void msgIn('stNewMsg', 'error', '開始日を入れてください。');
  if (st変わった馬().length && !confirm('保存していない直しがあります。新しいサブ整理を開くと消えます。よろしいですか？')) return;
  try {
    const r = await call('adminSaveSubTerm', TOKEN, { name: $('stNewName').value, from: $('stNewFrom').value, 写す: $('stNewCopy').checked });
    ST = r.all;
    $('stNewName').value = '';
    $('stNewFrom').value = '';
    st開く(r.id, true);
    msgIn('stNewMsg', 'success', 'サブ整理を作りました。' + (r.写した ? '「' + r.写した + '」のサブを写してあります。' : ''));
  } catch (e) { 失敗を出す('stNewMsg', e); }
});

$('stSaveTermBtn').addEventListener('click', async () => {
  if (!$('stEditFrom').value) return void msgIn('stEditMsg', 'error', '開始日を入れてください。');
  try {
    const r = await call('adminSaveSubTerm', TOKEN, { id: st開いている, name: $('stEditName').value, from: $('stEditFrom').value });
    ST = r.all;
    st一覧を描く();
    st見出しを描く();
    st数を出し直す();
    msgIn('stEditMsg', 'success', '名前と開始日を保存しました。');
  } catch (e) { 失敗を出す('stEditMsg', e); }
});

function st描く() {
  if (!st開いた()) return;
  const cols = st列();
  const 前の位置 = { x: $('stGrid').scrollLeft, y: $('stGrid').scrollTop };
  const 頭 = '<thead><tr><th class="rowhead" scope="col">部員<span class="sub">担当する馬の数</span></th>' +
    cols.map((h) => '<th scope="col">' + esc(h.name) + '<span class="sub" data-stcol="' + esc(h.id) + '"></span></th>').join('') +
    '</tr></thead>';
  const 体 = ST.members.map((m) => '<tr>' +
    '<th class="rowhead" scope="row">' + esc(m.name) + (m.grade ? ' <span class="muted">' + m.grade + '年</span>' : '') +
    '<span class="sub" data-strow="' + esc(m.id) + '"></span></th>' +
    cols.map((h) => {
      const on = !!st今[h.id][m.id];
      const チーフ = !!h.chief && h.chief === m.name;
      return '<td data-stcell="' + esc(h.id + '|' + m.id) + '"><label>' +
        '<input type="checkbox" data-sthorse="' + esc(h.id) + '" data-stmember="' + esc(m.id) + '"' + (on ? ' checked' : '') +
        ' aria-label="' + esc(m.name + ' を ' + h.name + ' の基本のサブにする' + (チーフ ? '（チーフ）' : '')) + '">' +
        (チーフ ? '<span class="tag" aria-hidden="true">チーフ</span>' : '') +
        '</label></td>';
    }).join('') + '</tr>').join('');
  $('stGrid').innerHTML = '<table class="subs-grid">' + 頭 + '<tbody>' + 体 + '</tbody></table>';
  $('stGrid').scrollLeft = 前の位置.x;
  $('stGrid').scrollTop = 前の位置.y;
  st数を出し直す();
}

function st数を出し直す() {
  const 馬で引く = {};
  st列().forEach((h) => { 馬で引く[h.id] = h; });
  document.querySelectorAll('[data-stcol]').forEach((el) => {
    const h = 馬で引く[el.dataset.stcol];
    const ids = Object.keys(st今[h.id] || {});
    const 文 = [ids.length + '人'];
    let だめ = false;
    if (!h.chief) 文.push('チーフ未定');
    else if (ids.length) {
      const チーフ = ST.members.filter((m) => m.name === h.chief)[0];
      if (!チーフ) { 文.push('チーフ「' + h.chief + '」が名簿にない'); だめ = true; }
      else if (!st今[h.id][チーフ.id]) { 文.push('チーフが入っていない'); だめ = true; }
    }
    el.textContent = 文.join('・');
    el.className = 'sub' + (だめ ? ' ng' : '');
  });
  document.querySelectorAll('[data-strow]').forEach((el) => {
    el.textContent = st列().filter((h) => (st今[h.id] || {})[el.dataset.strow]).length + '頭';
  });
  document.querySelectorAll('[data-stcell]').forEach((td) => {
    const p = td.dataset.stcell.split('|');
    const on = !!(st今[p[0]] || {})[p[1]];
    const 前 = st保存ずみ(p[0]).indexOf(p[1]) >= 0;
    td.className = (on ? 'on' : '') + (on !== 前 ? ' changed' : '');
  });
  const 変わった = st変わった馬();
  msgIn('stDirty', 変わった.length ? 'warning' : '', 変わった.length
    ? 'まだ保存していない馬：' + 変わった.map((h) => h.name).join('、') + '（' + 変わった.length + '頭）' : '');
}

function st変わった馬() {
  if (!ST || !st開いている) return [];
  return st列().filter((h) => {
    const 前 = st保存ずみ(h.id);
    const 後 = st今[h.id] || {};
    return 前.length !== Object.keys(後).length || 前.some((id) => !後[id]);
  });
}

$('stGrid').addEventListener('change', (e) => {
  const c = e.target.closest('input[data-sthorse]');
  if (!c) return;
  if (c.checked) st今[c.dataset.sthorse][c.dataset.stmember] = true;
  else delete st今[c.dataset.sthorse][c.dataset.stmember];
  msgIn('stSaveMsg', '', '');
  st数を出し直す();
});

$('stSaveBtn').addEventListener('click', async () => {
  const 変わった = st変わった馬();
  if (!変わった.length) return void msgIn('stSaveMsg', 'warning', '変えたところがありません。チェックを付けたり外したりしてから押してください。');
  const 送る = {};
  変わった.forEach((h) => { 送る[h.id] = Object.keys(st今[h.id]); });
  const 光らせるマス = Array.prototype.map.call(document.querySelectorAll('#stGrid td.changed'), (td) => td.dataset.stcell);
  try {
    const r = await call('adminSaveBaseSubs', TOKEN, st開いている, 送る);
    ST = r.all;
    st開く(st開いている, true);
    部品.光らせる(光らせるマス.map((k) => document.querySelector('#stGrid [data-stcell="' + CSS.escape(k) + '"]')));
    msgIn('stSaveMsg', 'success', 変わった.length + '頭ぶんの基本のサブを保存しました（' + 変わった.map((h) => h.name).join('、') + '）。');
  } catch (e) { 失敗を出す('stSaveMsg', e); }
});

$('stDiscardBtn').addEventListener('click', () => {
  if (!st変わった馬().length) return void msgIn('stSaveMsg', 'warning', '取り消す直しはありません。');
  if (!confirm('直したのを取り消して、保存されているサブに戻します。よろしいですか？')) return;
  st開く(st開いている, true);
});
