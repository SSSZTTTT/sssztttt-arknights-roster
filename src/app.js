const T = ArkTransport;
var refreshing = false;
var root = document.getElementById('app'),
  data = null,
  view = 'roster',
  summaryRarity = 'all',
  searchOpen = false,
  filters = defaultFilters(),
  dialog = null,
  selected = null,
  draft = null,
  saving = false,
  dirty = false,
  remainingUntil = Number(T.storage.get(T.demo ? 'ark_demo_ct' : 'ark_ct') || 0);
function defaultFilters() {
  return { query: '', rarity: '', job: '', sort: admin ? 'recent' : 'level', direction: 'desc' };
}
var rosterSearch,
  renderedOperators = null,
  stampFormat,
  cooldownTimer;
function renderScreen(initialRows) {
  var titles = { roster: admin ? '育成を記録' : 'オペレーター一覧', summary: '統計' };
  if (admin) titles.history = 'リクエスト履歴';
  var html =
    (T.demo
      ? '<div class="preview-banner"><span>プレビュー · 保存やDiscord通知は実行されません</span><a href="?demo=1' +
        (admin ? '' : '&screen=admin') +
        '">' +
        (admin ? '公開画面を見る' : '入力画面を見る') +
        ' ↗</a></div>'
      : '') +
    (view === 'roster'
      ? '<h1 class="sr-only">' + titles[view] + '</h1>'
      : '<div class="page-heading"><div><h1>' + titles[view] + '</h1></div></div>');
  if (view === 'roster') {
    html += rosterMarkup();
  } else if (view === 'summary') {
    html +=
      summaryOverview() +
      '<h2 class="summary-section-title">職業別の育成状況</h2>' +
      '<div class="summary-switch" role="group" aria-label="集計のレアリティ">' +
      [['all', '全体'], ['', '★4〜6'], ...[6, 5, 4, 3, 2, 1].map((r) => [String(r), '★' + r])]
        .map(
          ([v, l]) =>
            '<button data-summary="' +
            v +
            '" class="' +
            (summaryRarity === v ? 'active' : '') +
            '" aria-pressed="' +
            (summaryRarity === v) +
            '">' +
            l +
            '</button>',
        )
        .join('') +
      '</div><div id="summary-content"></div>';
  } else if (admin && view === 'history') {
    html += historyMarkup();
  }
  document.getElementById('screen').innerHTML = html;
  renderedOperators = null;
  var searchToggle = document.getElementById('toggle-search');
  searchToggle.hidden = view !== 'roster';
  searchToggle.setAttribute('aria-expanded', String(searchOpen));
  searchToggle.setAttribute('aria-label', searchOpen ? '検索を閉じる' : '検索');
  if (view === 'roster') {
    bindRoster(initialRows);
  } else if (view === 'summary') {
    var summaryButtons = document.querySelectorAll('[data-summary]');
    summaryButtons.forEach(
      (b) =>
        (b.onclick = () => {
          summaryRarity = b.dataset.summary;
          summaryButtons.forEach((el) => {
            el.classList.toggle('active', el === b);
            el.setAttribute('aria-pressed', String(el === b));
          });
          renderSummary();
        }),
    );
    renderSummary();
  }
}
async function load(refresh) {
  if (refreshing || saving || dirty || dialog?.open || importDialog?.open) return false;
  refreshing = true;
  var b = document.getElementById('refresh'),
    loader = null,
    previousData = data,
    previousSearch = rosterSearch;
  if (b) b.disabled = true;
  try {
    var loaded = await T.get();
    if (!loaded || !Array.isArray(loaded.operators) || (admin && !Array.isArray(loaded.history)))
      throw Error('取得データの形式が一致しません。');
    loader = root.querySelector('.initial');
    var loadingMotion = await freezeInitialLoading(loader);
    data = loaded;
    rosterSearch = Ark.prepareSearch(data.operators);
    var initialRows = prepareInitialRows();
    // 黒い画面を保ったまま、その下に一覧のDOMも構築する。mainのIDは新しい一覧に譲る。
    if (loader) {
      loader.removeAttribute('id');
      document.body.append(loader);
    }
    shell(initialRows);
    // 必要な一覧レイアウトも黒い画面のうちに確定し、接続後の描画負荷を減らす。
    if (loader) root.getBoundingClientRect();
    await finishInitialLoading(loader, loadingMotion);
    if (refresh) toast('最新の記録に更新しました');
    return true;
  } catch (err) {
    data = previousData;
    rosterSearch = previousSearch;
    if (data) {
      toast(err.message);
      if (b) b.disabled = false;
    } else
      root.innerHTML =
        '<main class="main"><div class="page-heading"><div><p class="eyebrow">ARK RECORD</p><h1>アークナイツ育成記録</h1></div></div><div class="error-box"><h2>記録を読み込めませんでした</h2><p>' +
        e(err.message) +
        '</p><button class="secondary" id="retry-load">再読み込み</button></div></main>';
    var retry = document.getElementById('retry-load');
    if (retry) retry.onclick = () => load(false);
    return false;
  } finally {
    refreshing = false;
    if (loader) loader.remove();
  }
}
window.addEventListener('beforeunload', (ev) => {
  if (dirty || saving) {
    ev.preventDefault();
    ev.returnValue = '';
  }
});
async function start() {
  await load(false);
  if (data && !admin) {
    var previous = await T.recover();
    if (previous) {
      if (previous.retryAt) setCooldown(previous.retryAt);
      toast(
        previous.status === 'sent'
          ? '前回のリクエストは送信済みです。'
          : previous.message || '前回の送信結果をご確認ください。',
      );
    }
  }
}
