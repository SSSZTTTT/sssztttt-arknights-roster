let importPlan = null,
  importBusy = false;
function closeImport() {
  if (!importBusy && !saving) {
    hideDialog(importDialog);
    importPlan = null;
  }
}
function importContents(message, error) {
  var p = importPlan,
    hasChanges = p && (p.additions.length || p.updates.length || p.summaryReferenceUpdate);
  function rows(list) {
    return (
      '<ul class="import-list">' +
      list
        .map(
          (o) =>
            '<li><strong>' +
            e(o.name) +
            '</strong><span>★' +
            e(o.rarity) +
            ' · ' +
            e(o.job) +
            '</span><small>実装日 ' +
            e(o.date) +
            '</small></li>',
        )
        .join('') +
      '</ul>'
    );
  }
  var details = p
    ? '<p class="dialog-notice">新規 ' +
      p.additions.length +
      '人' +
      (p.updates.length ? '・基本情報の訂正 ' + p.updates.length + '人' : '') +
      '</p>' +
      rows(p.additions) +
      (p.updates.length
        ? '<h3>基本情報の訂正</h3><ul class="import-list">' +
          p.updates
            .map(
              (u) =>
                '<li><strong>' +
                e(u.name) +
                '</strong>' +
                u.fields
                  .map((field) => {
                    var key = { 実装日: 'date', 職業: 'job', レア: 'rarity' }[field];
                    return (
                      '<span>' + e(field) + '：' + e(u.before[key]) + ' → ' + e(u.after[key]) + '</span>'
                    );
                  })
                  .join('') +
                '</li>',
            )
            .join('') +
          '</ul>'
        : '') +
      (p.newYears.length
        ? '<p class="dialog-notice">' + p.newYears.map(e).join('・') + 'シートを作成します。</p>'
        : '') +
      (p.summaryReferenceUpdate ? '<p class="dialog-notice">統計の参照先も更新します。</p>' : '') +
      (hasChanges
        ? '<p class="dialog-notice">新規オペレーターは未所持で追加します。既存の育成状況は保持します。</p>'
        : '<p class="dialog-notice">追加・訂正するオペレーターはありません。</p>')
    : '';
  importDialog.innerHTML =
    '<div class="dialog-body"><div class="dialog-top"><h2 id="import-title">Wikiから新規取得</h2><button class="icon-button" data-import-close aria-label="閉じる" ' +
    (importBusy ? 'disabled' : '') +
    '>' +
    icon('close') +
    '</button></div>' +
    details +
    '<p class="dialog-message ' +
    (error ? 'error' : '') +
    '" id="import-message" role="status">' +
    (importBusy ? '<span class="spinner"></span> ' : '') +
    e(message || '') +
    '</p><div class="dialog-actions">' +
    (hasChanges
      ? '<button class="primary" id="import-confirm" ' +
        (importBusy ? 'disabled' : '') +
        '>' +
        (p.additions.length ? 'OK・追加する' : 'OK・反映する') +
        '</button>'
      : '') +
    (!importBusy && !p ? '<button class="secondary" id="import-retry">もう一度取得</button>' : '') +
    '<button class="secondary" data-import-close ' +
    (importBusy ? 'disabled' : '') +
    '>' +
    (hasChanges ? 'キャンセル' : '閉じる') +
    '</button></div></div>';
  importDialog.querySelectorAll('[data-import-close]').forEach((b) => (b.onclick = closeImport));
  var confirm = document.getElementById('import-confirm');
  if (confirm) confirm.onclick = commitImport;
  var retry = document.getElementById('import-retry');
  if (retry) retry.onclick = scanImport;
}
function openImport() {
  if (refreshing) {
    toast('一覧を更新中です。');
    return;
  }
  if (dirty || saving || importBusy) {
    toast('編集中の変更を保存またはキャンセルしてから取得してください。');
    return;
  }
  importPlan = null;
  importContents('');
  showDialog(importDialog);
  scanImport();
}
async function scanImport() {
  if (importBusy) return;
  importPlan = null;
  importBusy = true;
  importContents('日本実装済みのオペレーターを確認しています…');
  try {
    importPlan = await T.importPreview();
    importBusy = false;
    importContents('');
  } catch (error) {
    importBusy = false;
    importContents(
      error.code === 'INVALID'
        ? '取得機能を利用するには、入力用GASを最新版に更新してください。'
        : error.message,
      true,
    );
  }
}
async function commitImport() {
  if (importBusy || !importPlan) return;
  importBusy = true;
  saving = true;
  importContents('確認した内容を反映しています…');
  try {
    var result = await T.importCommit(importPlan.planId);
    saving = false;
    importBusy = false;
    hideDialog(importDialog);
    importPlan = null;
    if (!(await load(false))) {
      toast('シートへの反映は完了しました。一覧を再読み込みしてください。');
      return;
    }
    toast(
      '新規 ' +
        result.added +
        '人を追加しました' +
        (result.updated ? '（基本情報の訂正 ' + result.updated + '人）' : ''),
    );
  } catch (error) {
    saving = false;
    importBusy = false;
    importPlan = null;
    importContents(error.message, true);
  }
}
