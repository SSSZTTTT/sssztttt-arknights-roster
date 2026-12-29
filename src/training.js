function editorDialogs() {
  return '<dialog class="dialog owned-confirm" id="owned-confirm" role="alertdialog" aria-labelledby="owned-title" aria-describedby="owned-description"><div class="dialog-body"><h2 id="owned-title"></h2><p class="owned-name" id="owned-name"></p><p id="owned-description"></p><div class="dialog-actions"><button class="secondary" id="owned-cancel" autofocus>キャンセル</button><button class="primary" id="owned-accept"></button></div></div></dialog><dialog class="dialog import-dialog" id="import-dialog" aria-labelledby="import-title"></dialog>';
}
function historyMarkup() {
  return (
    '<div class="history-list">' +
    (data.history.length
      ? data.history
          .map(
            (h) =>
              '<article class="history-row"><div class="history-symbol">' +
              icon('send') +
              '</div><div><strong>' +
              e(h.name) +
              '</strong><p>サポートリクエスト</p></div><time>' +
              stamp(h.time) +
              '</time></article>',
          )
          .join('')
      : '<div class="empty">' +
        icon('clock') +
        '<strong>まだリクエストはありません</strong>送信されたリクエストがここに表示されます。</div>') +
    '</div><p class="section-note">直近50件を表示します。依頼の送信記録であり、サポート枠への設定完了を示すものではありません。</p>'
  );
}
function bindEditorDialogs() {
  var logout = document.getElementById('logout');
  if (logout)
    logout.onclick = async () => {
      if (refreshing) {
        toast('一覧を更新中です。');
        return;
      }
      if (dirty || saving) {
        toast('編集中の変更を保存またはキャンセルしてからログアウトしてください。');
        return;
      }
      logout.disabled = true;
      try {
        await T.logout();
      } catch (error) {
        toast(error.message);
        logout.disabled = false;
      }
    };
  var importButton = document.getElementById('wiki-import');
  if (importButton) importButton.onclick = openImport;
  importDialog = document.getElementById('import-dialog');
  importDialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    closeImport();
  });
  importDialog.addEventListener('click', (ev) => {
    if (ev.target === importDialog) closeImport();
  });

  importDialog.addEventListener('close', restoreModalScroll);
  const confirmation = document.getElementById('owned-confirm');
  confirmation.addEventListener('close', restoreModalScroll);
  document.getElementById('owned-cancel').onclick = () => hideDialog(confirmation);
}
function confirmChange(title, description, label, onConfirm) {
  const confirmation = document.getElementById('owned-confirm');
  document.getElementById('owned-title').textContent = title;
  document.getElementById('owned-name').textContent = selected.name;
  document.getElementById('owned-description').textContent = description;
  const accept = document.getElementById('owned-accept');
  accept.textContent = label;
  accept.onclick = () => {
    hideDialog(confirmation);
    onConfirm();
  };
  showDialog(confirmation);
}
function levelField() {
  return (
    '<div class="field"><label for="edit-level">レベル</label>' +
    '<input id="edit-level" data-field="level" type="number" inputmode="numeric" min="1" max="' +
    Ark.caps[selected.rarity][1] +
    '" value="' +
    e(draft.level === '-' ? '' : draft.level) +
    '" placeholder="未入力"></div>'
  );
}
function potentialField() {
  return (
    '<div class="field"><label for="edit-potential">潜在</label><div class="potential-stepper">' +
    '<button type="button" id="potential-minus" aria-label="潜在を1減らす">−</button>' +
    '<input id="edit-potential" type="text" inputmode="numeric" value="' +
    e(draft.potential ?? '') +
    '" placeholder="未入力">' +
    '<button type="button" id="potential-plus" aria-label="潜在を1増やす">＋</button></div></div>'
  );
}
function bindPotential() {
  const input = document.getElementById('edit-potential');
  const minus = document.getElementById('potential-minus');
  const plus = document.getElementById('potential-plus');
  const limit = selected.rarity === 6 ? 9999 : 6;
  function updateButtons() {
    const raw = input.value.trim();
    const valid = /^\d+$/.test(raw) && Number(raw) >= 1 && Number(raw) <= limit;
    minus.disabled = !valid || Number(raw) <= 1;
    plus.disabled = raw !== '' && (!valid || Number(raw) >= limit);
  }
  function change(step) {
    const current = Number(input.value);
    const next = current + step;
    function apply() {
      input.value = String(next);
      input.oninput();
    }
    if (step < 0)
      confirmChange(
        '潜在を1減らしますか？',
        '潜在 ' + current + ' → ' + next + '　「変更を保存」で反映します。',
        '1減らす',
        apply,
      );
    else apply();
  }
  input.oninput = () => {
    draft.potential = input.value;
    dirty = true;
    updateButtons();
  };
  minus.onclick = () => change(-1);
  plus.onclick = () => change(1);
  updateButtons();
}
function select(k, label, options) {
  return (
    '<div class="field"><label for="edit-' +
    k +
    '">' +
    label +
    '</label><select id="edit-' +
    k +
    '" data-field="' +
    k +
    '">' +
    options
      .map(
        ([v, l]) =>
          '<option value="' + v + '" ' + (String(draft[k]) === v ? 'selected' : '') + '>' + l + '</option>',
      )
      .join('') +
    '</select></div>'
  );
}
function renderEditor() {
  var skillOptions = [
    ['', '未入力'],
    ['-', '対象外'],
    ['7', '7（未特化）'],
    ...(selected.rarity >= 4
      ? [
          ['M1', '特化1'],
          ['M2', '特化2'],
          ['M3', '特化3'],
        ]
      : []),
  ];
  dialog.innerHTML =
    '<div class="dialog-body">' +
    dialogHeader('') +
    '<label class="owned-switch" for="edit-owned"><input id="edit-owned" type="checkbox" ' +
    (draft.owned ? 'checked' : '') +
    '>所持している</label><div class="edit-section-heading"><h3>基本育成</h3><button class="text-button" id="level-max">最終昇進・Lv MAX</button></div><div class="editor-grid">' +
    select('elite', '昇進', [
      ['', '未入力'],
      ['0', '未昇進'],
      ...(selected.rarity >= 3 ? [['1', '昇進1']] : []),
      ...(selected.rarity >= 4 ? [['2', '昇進2']] : []),
    ]) +
    levelField() +
    potentialField() +
    '</div><div class="edit-section"><div class="edit-section-heading"><h3>スキル特化</h3>' +
    (selected.rarity >= 4 ? '<button class="text-button" id="all-m3">対象スキルをすべてM3</button>' : '') +
    '</div><div class="fields">' +
    ['s1', 's2', 's3'].map((k, i) => select(k, 'スキル' + (i + 1), skillOptions)).join('') +
    '</div></div><div class="edit-section"><div class="edit-section-heading"><h3>モジュール</h3></div><div class="fields modules">' +
    ['x', 'y', 'delta', 'alpha']
      .map((k, i) =>
        select(k, Ark.modules[i], [
          ['', '未入力'],
          ['-', '対象外'],
          ['0', '未開放'],
          ['1', 'Lv1'],
          ['2', 'Lv2'],
          ['3', 'Lv3'],
        ]),
      )
      .join('') +
    '</div></div><p class="dialog-message" id="dialog-message" role="status"></p></div><div class="editor-save"><button class="secondary" data-close>キャンセル</button><button class="primary" id="save-training">' +
    icon('check') +
    '変更を保存</button></div>';
  bindClose();
  document.getElementById('edit-owned').onchange = (ev) => {
    if (!ev.target.checked) {
      ev.target.checked = true;
      confirmChange(
        '未所持に変更しますか？',
        '一度入手したオペレーターは通常手放せません。記録の訂正の場合のみ変更してください。',
        '未所持に変更',
        () => {
          draft.owned = false;
          document.getElementById('edit-owned').checked = false;
          dirty = true;
        },
      );
      return;
    }
    draft.owned = ev.target.checked;
    dirty = true;
  };
  dialog.querySelectorAll('[data-field]').forEach(
    (input) =>
      (input.oninput = () => {
        draft[input.dataset.field] = input.value;
        dirty = true;
      }),
  );
  bindPotential();
  document.getElementById('level-max').onclick = () => {
    [draft.elite, draft.level] = Ark.caps[selected.rarity];
    dirty = true;
    renderEditor();
  };
  var all = document.getElementById('all-m3');
  if (all)
    all.onclick = () => {
      ['s1', 's2', 's3'].forEach((k) => {
        if (draft[k] !== '-') draft[k] = 'M3';
      });
      dirty = true;
      renderEditor();
    };
  document.getElementById('save-training').onclick = saveTraining;
}

function applySavedOperator(op) {
  const index = data.operators.findIndex((item) => item.name === op.name);
  if (index < 0 || op.name !== selected.name) throw Error('保存対象が一致しません。');
  const previous = renderedOperators.findIndex((item) => item.name === op.name);
  data.operators[index] = op;
  rosterSearch = Ark.prepareSearch(data.operators);
  data.updatedAt = new Date().toISOString();
  const list = rosterSearch(filters);
  const next = list.indexOf(op);
  const roster = document.getElementById('roster');
  const oldRow = roster.children[previous];
  if (oldRow && next >= 0 && list.length === renderedOperators.length) {
    // 編集した行だけを新しいソート位置に移し、他の行のDOMを維持する。
    const row = document.createElement('template');
    row.innerHTML = operatorRow(op);
    oldRow.remove();
    roster.insertBefore(row.content, roster.children[next] || null);
    renderedOperators = list;
    document.getElementById('last-update').textContent = '最終更新 ' + stamp(data.updatedAt);
  } else renderRows();
  hideDialog(dialog);
  if (previous !== next) {
    const target = roster.children[next];
    if (target) target.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}
async function saveTraining() {
  if (saving) return;
  const message = document.getElementById('dialog-message');
  const enabled = dialog.querySelectorAll('button:enabled,input:enabled,select:enabled');
  const save = document.getElementById('save-training');
  const original = save.innerHTML;
  try {
    const values = Ark.validate(draft, selected.rarity);
    saving = true;
    enabled.forEach((el) => (el.disabled = true));
    save.innerHTML = '<span class="spinner"></span>保存中…';
    const op = await T.save(selected, values);
    dirty = false;
    try {
      applySavedOperator(op);
      toast(T.demo ? 'プレビュー内に保存しました（シートは変更していません）' : '育成記録を保存しました');
    } catch (error) {
      hideDialog(dialog);
      toast('保存済みです。一覧を再読み込みしてください。');
    }
    selected = null;
    draft = null;
  } catch (error) {
    message.classList.add('error');
    message.textContent = error.message;
    enabled.forEach((el) => (el.disabled = false));
    save.innerHTML = original;
  } finally {
    saving = false;
  }
}
