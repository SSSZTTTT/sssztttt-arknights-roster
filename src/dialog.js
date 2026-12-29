var modalScroll = null;
function showDialog(el) {
  if (!modalScroll) {
    var region = document.querySelector('.roster-scroll'),
      html = document.documentElement;
    modalScroll = { x: window.scrollX, y: window.scrollY, listTop: region ? region.scrollTop : 0 };
    html.style.setProperty('--modal-scroll-top', -modalScroll.y + 'px');
    html.style.setProperty('--modal-page-width', html.clientWidth + 'px');
    html.classList.add('modal-scroll-locked');
  }
  try {
    el.showModal();
  } catch (error) {
    restoreModalScroll();
    throw error;
  }
}
function restoreModalScroll() {
  if (!modalScroll || document.querySelector('dialog:modal')) return;
  var saved = modalScroll,
    html = document.documentElement;
  modalScroll = null;
  html.classList.remove('modal-scroll-locked');
  html.style.removeProperty('--modal-scroll-top');
  html.style.removeProperty('--modal-page-width');
  var region = document.querySelector('.roster-scroll');
  if (region) region.scrollTop = saved.listTop;
  window.scrollTo({ left: saved.x, top: saved.y, behavior: 'instant' });
}
function hideDialog(el) {
  el.close();
  restoreModalScroll();
}
function openOperator(o) {
  if (refreshing) {
    toast('一覧を更新中です。');
    return;
  }
  selected = o;
  dirty = false;
  saving = false;
  dialog.classList.toggle('editor-dialog', admin);
  if (admin) {
    draft = { ...o.training };
    renderEditor();
  } else renderRequest();
  showDialog(dialog);
}
function dialogHeader(eyebrow) {
  var title = '<h2 id="dialog-title">' + e(selected.name) + '</h2>';
  return (
    '<div class="dialog-top">' +
    (admin ? title : '<p class="eyebrow">' + eyebrow + '</p>') +
    '<button class="icon-button" data-close aria-label="閉じる">' +
    icon('close') +
    '</button></div>' +
    (admin ? '<p class="dialog-sub">★' + selected.rarity + ' · ' + e(selected.job) + '</p>' : title)
  );
}
function bindClose() {
  dialog.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeDialog));
}
function closeDialog() {
  if (saving) return;
  if (admin && dirty) {
    confirmChange('変更を破棄しますか？', '保存していない内容は失われます。', '破棄する', discardDraft);
    return;
  }
  discardDraft();
}
function discardDraft() {
  hideDialog(dialog);
  dirty = false;
  selected = null;
  draft = null;
}
