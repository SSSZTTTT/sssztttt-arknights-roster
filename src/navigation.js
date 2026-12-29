var icons = {
  support:
    '<circle cx="12" cy="9" r="3.5"/><path d="M5 11V8a7 7 0 0 1 14 0v5a3 3 0 0 1-3 3h-3M4 22v-2a5 5 0 0 1 5-5m6 1a5 5 0 0 1 5 4v2"/><rect x="3" y="8" width="3" height="5" rx="1"/><rect x="18" y="8" width="3" height="5" rx="1"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01"/>',
  chart: '<path d="M4 20V10m8 10V4m8 16v-7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M19 11a7 7 0 0 0-12-6L4 8m1 5a7 7 0 0 0 12 6l3-3"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  send: '<path d="m21 3-7 18-4-7-7-4 18-7ZM10 14 21 3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  edit: '<path d="m14 4 6 6M4 20l4-1L21 6l-4-4L4 15v5Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
function icon(n) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    (n === 'support' ? '<use href="#ark-support-icon"/>' : icons[n] || icons.list) +
    '</svg>'
  );
}
function e(v) {
  return String(v == null ? '' : v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function n(v) {
  return v == null ? '—' : e(v);
}
function percent(a, b) {
  return b ? ((a / b) * 100).toFixed(1) + '%' : '—';
}
function stamp(date) {
  if (!date) return '—';
  var d = new Date(date);
  if (Number.isNaN(+d)) return e(date);
  if (!stampFormat)
    stampFormat = new Intl.DateTimeFormat('ja-JP', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Tokyo',
    });
  return stampFormat.format(d);
}
function toast(message) {
  var el = document.getElementById('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.hidden = true), 4000);
}
var menuMedia = window.matchMedia('(min-width:761px)'),
  menuAnimation = null,
  menuVersion = 0,
  menuWanted = false;
var headerObserver,
  menuDialog = null,
  importDialog = null;
function observeHeader() {
  if (headerObserver) headerObserver.disconnect();
  var header = document.querySelector('.site-header');
  function measure() {
    document.documentElement.style.setProperty(
      '--mobile-header-height',
      header.getBoundingClientRect().height + 'px',
    );
    var region = document.querySelector('.roster-scroll');
    if (region) region.tabIndex = window.matchMedia('(max-width:760px)').matches ? -1 : 0;
  }
  measure();
  headerObserver = new ResizeObserver(measure);
  headerObserver.observe(header);
}
function friendProfile() {
  var profile = window.ARK_FRIEND_PROFILE;
  if (!profile || !/^\d{8}$/.test(profile.id)) return '';
  var image = new URL(profile.image, document.baseURI);
  if (image.origin !== location.origin) return '';
  return (
    '<section class="friend-profile" aria-label="フレンド申請"><h3>フレンド申請</h3><button type="button" class="friend-profile-link" id="open-profile" aria-haspopup="dialog" aria-controls="profile-dialog" aria-label="プロフィール画像を拡大"><img src="' +
    e(image.href) +
    '" alt="ドクターのプロフィール" width="1280" height="603" loading="lazy"></button><button type="button" class="friend-copy" id="copy-friend-id" aria-label="フレンドID ' +
    e(profile.id) +
    'をコピー"><strong>' +
    e(profile.id) +
    '</strong><span>IDをコピー</span></button></section>'
  );
}
async function copyFriendId() {
  var id = window.ARK_FRIEND_PROFILE.id,
    button = document.getElementById('copy-friend-id');
  try {
    await navigator.clipboard.writeText(id);
    button.querySelector('span').textContent = 'コピーしました';
    toast('フレンドIDをコピーしました');
  } catch (_) {
    button.querySelector('span').textContent = 'コピーできません';
    toast('コピーできませんでした。IDを長押ししてコピーしてください。');
  }
}
function shell(initialRows) {
  menuVersion++;
  if (menuAnimation) menuAnimation.cancel();
  menuAnimation = null;
  menuWanted = false;
  root.querySelectorAll('dialog[open]').forEach((el) => el.close());
  restoreModalScroll();
  var menuItems = [
    ['roster', admin ? '育成を記録' : 'オペレーター', 'list'],
    ['summary', '統計', 'chart'],
  ];
  if (admin) menuItems.push(['history', 'リクエスト履歴', 'clock']);
  var supportIcon = admin
    ? ''
    : '<svg aria-hidden="true" style="position:absolute;width:0;height:0"><defs><g id="ark-support-icon">' +
      icons.support +
      '</g></defs></svg>';
  root.innerHTML =
    supportIcon +
    '<div class="shell' +
    (admin ? ' admin-shell' : '') +
    '"><header class="site-header"><div class="brand"><div><div class="brand-name">OPERATOR</div><div class="brand-sub">ROSTER</div></div></div><div class="top-actions">' +
    (admin && T.importPreview
      ? '<button class="text-button wiki-import-button" id="wiki-import" title="Wikiから新規オペレーターを取得" aria-label="Wikiから新規オペレーターを取得">取得</button>'
      : '') +
    (T.logout
      ? '<button class="icon-button" id="logout" aria-label="ログアウト" title="ログアウト">' +
        icon('lock') +
        '</button>'
      : '') +
    '<button class="icon-button" id="toggle-search" aria-label="検索" aria-controls="search-panel" aria-expanded="false">' +
    icon('search') +
    '</button><button class="icon-button" id="refresh" aria-label="最新の記録に更新">' +
    icon('refresh') +
    '</button><button class="icon-button menu-toggle" id="open-menu" aria-label="メニューを開く" aria-controls="navigation-dialog" aria-haspopup="dialog" aria-expanded="false">' +
    icon('menu') +
    '</button></div></header><main class="main" id="main"><div id="screen"></div></main></div><dialog class="dialog nav-dialog" id="navigation-dialog" aria-labelledby="navigation-title"><div class="nav-dialog-heading"><h2 id="navigation-title">メニュー</h2><button class="icon-button" id="close-menu" aria-label="メニューを閉じる">' +
    icon('close') +
    '</button></div><nav class="navigation" aria-label="メインメニュー">' +
    menuItems
      .map(
        ([key, label, ic]) =>
          '<button class="nav-item" data-view="' +
          key +
          '" ' +
          (key === view ? 'aria-current="page"' : '') +
          '>' +
          icon(ic) +
          label +
          '</button>',
      )
      .join('') +
    '</nav>' +
    friendProfile() +
    '<p class="nav-dialog-foot">非公式の個人記録サイト</p></dialog><dialog class="profile-viewer" id="profile-dialog" aria-label="プロフィール画像"><button type="button" class="icon-button profile-close" id="close-profile" aria-label="プロフィール画像を閉じる" autofocus>' +
    icon('close') +
    '</button><img id="profile-large" alt="ドクターのプロフィール"></dialog><dialog class="dialog" id="detail-dialog" aria-labelledby="dialog-title"></dialog>' +
    (admin ? editorDialogs() : '') +
    '<div class="toast" id="toast" role="status" hidden></div>';
  menuDialog = document.getElementById('navigation-dialog');
  var friendButton = document.getElementById('copy-friend-id');
  if (friendButton) friendButton.onclick = copyFriendId;
  var profileDialog = document.getElementById('profile-dialog'),
    profileButton = document.getElementById('open-profile');
  if (profileButton)
    profileButton.onclick = () => {
      document.getElementById('profile-large').src = profileButton.querySelector('img').src;
      showDialog(profileDialog);
    };
  document.getElementById('close-profile').onclick = () => hideDialog(profileDialog);
  profileDialog.addEventListener('click', (ev) => {
    if (ev.target === profileDialog) hideDialog(profileDialog);
  });
  profileDialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    hideDialog(profileDialog);
  });
  profileDialog.addEventListener('close', restoreModalScroll);
  document.getElementById('open-menu').onclick = () => (menuWanted ? closeMenu() : openMenu());
  document.getElementById('close-menu').onclick = closeMenu;
  menuDialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    closeMenu();
  });
  menuDialog.addEventListener('click', (ev) => {
    if (ev.target === menuDialog) {
      var r = menuDialog.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
        closeMenu();
    }
  });
  menuDialog.addEventListener('close', () => {
    if (menuDialog.open) return;
    setMenuState(false);
    restoreModalScroll();
  });
  observeHeader();
  dialog = document.getElementById('detail-dialog');
  if (admin) bindEditorDialogs();
  dialog.addEventListener('close', restoreModalScroll);
  dialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    closeDialog();
  });
  dialog.addEventListener('click', (ev) => {
    if (ev.target === dialog) closeDialog();
  });
  document.querySelectorAll('[data-view]').forEach(
    (b) =>
      (b.onclick = async () => {
        if (!menuMedia.matches) await closeMenu();
        view = b.dataset.view;
        document.querySelectorAll('[data-view]').forEach((el) => {
          if (el === b) el.setAttribute('aria-current', 'page');
          else el.removeAttribute('aria-current');
        });
        renderScreen();
        window.scrollTo({ top: 0 });
      }),
  );
  document.getElementById('refresh').onclick = () => load(true);
  document.getElementById('toggle-search').onclick = () => setSearchOpen(!searchOpen);
  renderScreen(initialRows);
}
function setMenuState(open) {
  menuWanted = open;
  var button = document.getElementById('open-menu');
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  document.querySelector('.shell').classList.toggle('menu-docked', open && menuMedia.matches);
}
function menuMotion(from, to, duration) {
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return null;
  return menuDialog.animate([{ transform: from }, { transform: to }], {
    duration: duration,
    easing: 'cubic-bezier(.2,.7,.2,1)',
  });
}
function openMenu(options) {
  menuVersion++;
  if (menuAnimation) menuAnimation.cancel();
  if (!menuDialog.open) {
    if (menuMedia.matches) menuDialog.show();
    else showDialog(menuDialog);
  }
  setMenuState(true);
  menuAnimation =
    options && options.animate === false ? null : menuMotion('translateX(100%)', 'translateX(0)', 240);
}
async function closeMenu(options) {
  if (!menuDialog || !menuDialog.open) return;
  var version = ++menuVersion;
  if (menuAnimation) menuAnimation.cancel();
  setMenuState(false);
  menuAnimation =
    options && options.animate === false ? null : menuMotion('translateX(0)', 'translateX(100%)', 180);
  if (menuAnimation) {
    try {
      await menuAnimation.finished;
    } catch (_) {
      return;
    }
  }
  if (version !== menuVersion) return;
  menuAnimation = null;
  hideDialog(menuDialog);
}
menuMedia.addEventListener('change', () => {
  closeMenu({ animate: false });
  const panels = document.getElementById('potential-panels');
  if (panels && data && view === 'summary') panels.innerHTML = potentialPanels();
});
