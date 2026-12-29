function setSearchOpen(open) {
  searchOpen = open;
  var toggle = document.getElementById('toggle-search'),
    input = document.getElementById('search');
  document.getElementById('search-panel').hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? '検索を閉じる' : '検索');
  if (!open) input.value = filters.query = '';
  renderRows();
  (open ? input : toggle).focus();
}
function sortButtons() {
  const choices = [
    ['level', 'レベル順'],
    ['recent', '実装日順'],
  ];
  return (
    '<div class="sort-options" id="sort" role="group" aria-label="並び順">' +
    choices
      .map(
        ([key, label]) =>
          '<button type="button" data-sort="' +
          key +
          '" aria-pressed="' +
          (filters.sort === key) +
          '">' +
          label +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function skills(o, cls) {
  return (
    '<div class="skill-pills ' +
    (cls || '') +
    '">' +
    o.skills
      .map((s, i) => {
        var value = s === '-' ? '—' : s === '' ? '未入力' : e(s);
        return (
          '<span class="skill-pill ' +
          (s === 'M3' ? 'complete' : s === '-' ? 'absent' : s === '' ? 'unfilled' : '') +
          '"><b>S' +
          (i + 1) +
          (cls === 'request-skills' ? ':' : '') +
          '</b> ' +
          (cls === 'row-skills' ? '<span class="skill-value">' + value + '</span>' : value) +
          '</span>'
        );
      })
      .join('') +
    '</div>'
  );
}
function modules(o, cls) {
  var list =
    o.modules
      .map((v, i) =>
        v && v !== '-' && v !== '0'
          ? '<span class="module-pill"><i>' + Ark.modules[i] + '</i>' + e(v) + '</span>'
          : '',
      )
      .join('') || '<span class="muted">—</span>';
  return (
    '<div class="module-pills ' +
    (cls || '') +
    '">' +
    (cls === 'row-modules'
      ? '<span class="module-heading">Mod</span><span class="module-values">' + list + '</span>'
      : list) +
    '</div>'
  );
}
function operatorRow(o) {
  var rowClass = 'oprow rarity-banded',
    rarityAttribute = ' data-rarity="' + o.rarity + '"';
  var opening = admin
    ? '<button class="' +
      rowClass +
      '"' +
      rarityAttribute +
      ' data-edit-name="' +
      e(o.name) +
      '" aria-label="' +
      e(o.name) +
      ' 星' +
      o.rarity +
      ' 育成を編集">'
    : '<article class="' + rowClass + ' public-oprow"' + rarityAttribute + ' aria-label="' + e(o.name) + '">';
  var identity =
    '<span class="op-identity"><span class="op-heading"><span class="op-name">' +
    e(o.name) +
    '</span><span class="stars" role="img" aria-label="星' +
    o.rarity +
    '"></span>' +
    (!o.owned ? '<span class="op-meta"><span class="unowned">未所持</span></span>' : '') +
    '</span></span>';
  var training =
    '<span class="op-stats"><span class="op-elite"><small>昇進</small><strong>' +
    n(o.elite) +
    '</strong></span><span class="op-level"><small>Lv.</small><strong>' +
    n(o.level) +
    '</strong></span><span class="op-potential"><small>潜在</small><strong>' +
    n(o.potential) +
    '</strong></span></span><span class="op-training">' +
    skills(o, 'row-skills') +
    modules(o, 'row-modules') +
    '</span>';
  var action = admin
    ? '<span class="row-action"><span class="action-label">編集</span>' + icon('edit') + '</span>'
    : '<button type="button" class="row-action support-action" data-request-name="' +
      e(o.name) +
      '" aria-label="' +
      e(o.name) +
      'をリクエスト" title="リクエスト">' +
      icon('support') +
      '</button>';
  return opening + identity + training + action + (admin ? '</button>' : '</article>');
}
function rowMarkup(list) {
  return list.length
    ? list.map(operatorRow).join('')
    : '<div class="empty">' +
        icon('search') +
        '<strong>該当するオペレーターがいません</strong>名前や絞り込み条件を変えてみてください。<br><button class="text-button" id="reset-filters">絞り込みをリセット</button></div>';
}
function handleRosterClick(event) {
  var button = event.target.closest('[data-edit-name],[data-request-name],#reset-filters');
  if (!button) return;
  if (button.id === 'reset-filters') {
    filters = defaultFilters();
    renderScreen();
    return;
  }
  var name = button.dataset.editName || button.dataset.requestName;
  var operator = data.operators.find((o) => o.name === name);
  if (operator) openOperator(operator);
}
function renderRows(initialRows) {
  var list = initialRows ? initialRows.operators : rosterSearch(filters);
  if (
    !renderedOperators ||
    list.length !== renderedOperators.length ||
    list.some((operator, i) => operator !== renderedOperators[i])
  ) {
    document.getElementById('result-count').innerHTML =
      '<strong>' +
      list.length +
      '</strong> / ' +
      data.operators.length +
      '<span class="count-unit"> OPERATORS</span>';
    document.getElementById('roster').innerHTML = initialRows ? initialRows.html : rowMarkup(list);
    renderedOperators = list;
  }
  var region = document.querySelector('.roster-scroll'),
    mobile = window.matchMedia('(max-width:760px)').matches;
  region.tabIndex = mobile ? -1 : 0;
  if (mobile) window.scrollTo({ top: 0, behavior: 'instant' });
  else region.scrollTop = 0;
}

function rosterMarkup() {
  return (
    '<div class="roster-controls"><div id="cooldown" class="cooldown" role="status"></div><div class="toolbar" id="search-panel"' +
    (searchOpen ? '' : ' hidden') +
    '><label class="search">' +
    icon('search') +
    '<input type="search" id="search" aria-label="オペレーター名で検索" placeholder="オペレーター名で検索" value="' +
    e(filters.query) +
    '" autocomplete="off"></label></div><div class="class-tabs" role="group" aria-label="職業・レアリティで絞り込み">' +
    ['', ...Ark.jobs]
      .map(
        (job) =>
          '<button class="class-tab ' +
          (filters.job === job ? 'active' : '') +
          '" data-job="' +
          job +
          '" aria-pressed="' +
          (filters.job === job) +
          '">' +
          (job || 'すべて') +
          '</button>',
      )
      .join('') +
    '<label class="rarity-filter"><span aria-hidden="true"><span id="rarity-value">★' +
    e(filters.rarity) +
    '</span> ▾</span><select class="rarity-select" id="rarity" aria-label="レアリティ"><option value="">すべてのレアリティ</option>' +
    [6, 5, 4, 3, 2, 1]
      .map(
        (r) =>
          '<option value="' +
          r +
          '" ' +
          (String(r) === filters.rarity ? 'selected' : '') +
          '>★' +
          r +
          '</option>',
      )
      .join('') +
    '</select></label></div><div class="list-meta"><span id="result-count"></span>' +
    '<div class="sort-controls" role="group" aria-label="並び替え">' +
    sortButtons() +
    '<button type="button" class="sort-direction" id="direction" role="switch" aria-label="昇順で表示" aria-checked="' +
    (filters.direction === 'asc') +
    '"><span id="direction-label">' +
    (filters.direction === 'asc' ? '↑ 昇順' : '↓ 降順') +
    '</span></button></div></div></div><div class="roster-scroll" tabindex="0" role="region" aria-label="オペレーター一覧のスクロール領域"><div class="roster" id="roster"></div><div class="list-footer"><span id="last-update">最終取得 ' +
    stamp(data.updatedAt) +
    '</span><span>' +
    (admin ? '変更は保存ボタンで反映' : 'サポートアイコンからリクエスト') +
    '</span></div></div>'
  );
}
function bindRoster(initialRows) {
  document.getElementById('search').oninput = (ev) => {
    filters.query = ev.target.value;
    renderRows();
  };
  document.getElementById('search').onkeydown = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      setSearchOpen(false);
    }
  };
  document.getElementById('rarity').onchange = (ev) => {
    filters.rarity = ev.target.value;
    document.getElementById('rarity-value').textContent = '★' + filters.rarity;
    renderRows();
  };
  const sort = document.getElementById('sort');
  sort.onclick = (ev) => {
    const choice = ev.target.closest('[data-sort]');
    if (!choice || choice.dataset.sort === filters.sort) return;
    filters.sort = choice.dataset.sort;
    sort
      .querySelectorAll('[data-sort]')
      .forEach((button) => button.setAttribute('aria-pressed', String(button === choice)));
    renderRows();
  };
  document.getElementById('direction').onclick = () => {
    filters.direction = filters.direction === 'asc' ? 'desc' : 'asc';
    document.getElementById('direction').setAttribute('aria-checked', String(filters.direction === 'asc'));
    document.getElementById('direction-label').textContent =
      filters.direction === 'asc' ? '↑ 昇順' : '↓ 降順';
    renderRows();
  };
  document.querySelectorAll('[data-job]').forEach(
    (b) =>
      (b.onclick = () => {
        filters.job = b.dataset.job;
        document.querySelectorAll('[data-job]').forEach((el) => {
          el.classList.toggle('active', el === b);
          el.setAttribute('aria-pressed', String(el === b));
        });
        renderRows();
      }),
  );
  document.getElementById('roster').onclick = handleRosterClick;
  renderRows(initialRows);
  if (!admin) tick();
}
