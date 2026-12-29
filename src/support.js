function renderRequest() {
  dialog.innerHTML =
    '<div class="dialog-body request-body">' +
    dialogHeader('SUPPORT REQUEST') +
    '<div class="detail-stats"><div><small>昇進</small><strong>' +
    n(selected.elite) +
    '</strong></div><div><small>レベル</small><strong>' +
    n(selected.level) +
    '</strong></div><div><small>潜在</small><strong>' +
    n(selected.potential) +
    '</strong></div></div><div class="detail-section"><p>スキル</p>' +
    skills(selected, 'request-skills') +
    '</div><div class="detail-section"><p>モジュール</p>' +
    modules(selected) +
    '</div><p class="dialog-notice">このオペレーターをリクエストしますか？<br>送信ボタンを押すとDiscordに通知します。連続したリクエストは3分間のCTがあります。</p><div class="dialog-actions"><button class="primary" id="send-request">' +
    icon('send') +
    'リクエスト送信</button><button class="secondary" data-close>キャンセル</button></div><p class="dialog-message" id="dialog-message" role="status"></p></div>';
  bindClose();
  document.getElementById('send-request').onclick = sendRequest;
  tick();
}
async function sendRequest() {
  if (saving || remainingUntil > Date.now()) return;
  saving = true;
  var b = document.getElementById('send-request'),
    m = document.getElementById('dialog-message');
  b.disabled = true;
  b.innerHTML = '<span class="spinner"></span>送信結果を確認中…';
  m.textContent = 'この画面を開いたままお待ちください。';
  try {
    var result = await T.request(selected.name);
    if (result.retryAt) setCooldown(result.retryAt);
    if (result.status === 'sent') {
      m.textContent = T.demo
        ? 'プレビュー：実際の通知は送信していません。'
        : 'Discordにリクエストを送信しました。';
      b.textContent = '送信しました';
    } else {
      m.classList.add('error');
      m.textContent = result.message || '送信できませんでした。時間をおいてお試しください。';
      if (result.status === 'uncertain') setCooldown(Math.max(remainingUntil, Date.now() + 180000));
      b.textContent = 'リクエスト送信';
    }
  } catch (err) {
    m.classList.add('error');
    m.textContent = err.message;
    setCooldown(Date.now() + 180000);
    b.textContent = '送信結果を確認できません';
  } finally {
    saving = false;
    tick();
  }
}
function setCooldown(time) {
  remainingUntil = Math.max(remainingUntil, Number(time) || 0);
  T.storage.set(T.demo ? 'ark_demo_ct' : 'ark_ct', remainingUntil);
  tick();
}
function tick() {
  clearTimeout(cooldownTimer);
  if (admin) return;
  var remaining = remainingUntil - Date.now(),
    seconds = Math.max(0, Math.ceil(remaining / 1000)),
    active = seconds > 0;
  var banner = document.getElementById('cooldown');
  if (banner) {
    banner.classList.toggle('active', active);
    var label = active
      ? '次のサポート依頼まで ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
      : '';
    if (banner.textContent !== label) banner.textContent = label;
  }
  var button = document.getElementById('send-request');
  if (button && !saving) {
    button.disabled = active;
    if (button.textContent !== '送信しました') {
      if (active) {
        var waitLabel = 'あと ' + seconds + ' 秒で依頼できます';
        if (button.textContent !== waitLabel) button.textContent = waitLabel;
      } else if (!button.querySelector('svg')) button.innerHTML = icon('send') + 'リクエスト送信';
    }
  }
  if (active) cooldownTimer = setTimeout(tick, Math.min(1000, remaining));
}
