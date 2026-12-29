function prepareInitialRows() {
  if (!root.querySelector('.initial')) return;
  // 接続完了を示す前に、一覧のカードHTMLまで準備する。
  var operators = rosterSearch(filters);
  return { operators: operators, html: rowMarkup(operators) };
}
async function freezeInitialLoading(loader) {
  if (!loader || document.hidden || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  var lines = Array.from(loader.querySelectorAll('.initial-line'));
  if (!lines.length) return;
  // 描画側の停止が確定してから位置を取得する。重い一覧構築中の先行・巻き戻りを防ぐ。
  var paused = await new Promise((resolve) => {
    var frame,
      deadline,
      done = false,
      fallback = false,
      pauses = [];
    function finish(synchronized) {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      clearTimeout(deadline);
      document.removeEventListener('visibilitychange', visibility);
      resolve(synchronized);
    }
    function visibility() {
      if (document.hidden) finish(false);
    }
    function paintFallback() {
      if (done || fallback) return;
      fallback = true;
      lines.forEach((line) => {
        line.style.animationPlayState = 'paused';
      });
      frame = requestAnimationFrame(() => {
        if (!done) frame = requestAnimationFrame(() => finish(true));
      });
    }
    document.addEventListener('visibilitychange', visibility);
    // 同期できない環境では古い位置へ戻さず、演出を省略して一覧を表示する。
    deadline = setTimeout(() => finish(false), 500);
    try {
      lines.forEach((line) => {
        var pending =
          typeof line.getAnimations === 'function'
            ? line.getAnimations().filter((animation) => animation.animationName === 'initial-connect')
            : [];
        if (!pending.length) throw Error('Loading animation unavailable');
        pending.forEach((animation) => {
          animation.pause();
          // pause前のreadyやcurrentTimeでは、描画側の進行に追いついていないことがある。
          var ready = animation.ready;
          if (!ready || typeof ready.then !== 'function') throw Error('Loading animation pause unavailable');
          pauses.push(ready);
        });
      });
      Promise.all(pauses).then(() => finish(true), paintFallback);
    } catch (_) {
      Promise.all(pauses).catch(() => {});
      paintFallback();
    }
    if (document.hidden) finish(false);
  });
  if (!paused || document.hidden || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  // DOMの移動でCSSアニメーションが再開しないよう、停止済みの位置を固定する。
  var scales = lines.map((line) => {
    var m = /^matrix(?:3d)?\(([^,]+)/.exec(window.getComputedStyle(line).transform || 'none');
    return m ? Math.max(0, Math.min(1, Number(m[1]))) : 1;
  });
  lines.forEach((line, i) => {
    line.style.transform = 'scaleX(' + scales[i] + ')';
  });
  loader.classList.add('is-finishing');
  return { lines: lines, scales: scales };
}
function waitForInitialLoadingPaint() {
  return new Promise((resolve) => {
    var frame,
      deadline,
      done = false,
      paintDeadlineMs = 500;
    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      clearTimeout(deadline);
      document.removeEventListener('visibilitychange', visibility);
      resolve();
    }
    function visibility() {
      if (document.hidden) finish();
    }
    document.addEventListener('visibilitychange', visibility);
    deadline = setTimeout(finish, paintDeadlineMs);
    // 一覧背面の重い初回描画を先に通し、接続アニメーションの時間を使わせない。
    frame = requestAnimationFrame(() => {
      if (!done) frame = requestAnimationFrame(finish);
    });
    if (document.hidden) finish();
  });
}
async function finishInitialLoading(loader, motion) {
  if (!loader) return;
  if (!motion || document.hidden || window.matchMedia('(prefers-reduced-motion:reduce)').matches) {
    loader.classList.add('is-complete');
    return;
  }
  await waitForInitialLoadingPaint();
  if (document.hidden || window.matchMedia('(prefers-reduced-motion:reduce)').matches) {
    loader.classList.add('is-complete');
    return;
  }
  var lines = motion.lines,
    progress = Math.min(...motion.scales);
  var finishNearMs = 260,
    finishFarMs = 450,
    connectedHoldMs = 80,
    deadlineGraceMs = 120;
  var duration = Math.round(finishNearMs + (finishFarMs - finishNearMs) * (1 - Math.min(progress / 0.97, 1)));
  await new Promise((resolve) => {
    var animations = [],
      deadline,
      hold,
      connected = false,
      done = false;
    function cancelAnimations() {
      animations.forEach((animation) => animation.cancel());
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      clearTimeout(hold);
      document.removeEventListener('visibilitychange', visibility);
      cancelAnimations();
      resolve();
    }
    function complete() {
      if (done || connected) return;
      connected = true;
      clearTimeout(deadline);
      lines.forEach((line) => {
        line.style.transform = 'scaleX(1)';
      });
      loader.classList.add('is-complete');
      cancelAnimations();
      hold = setTimeout(finish, connectedHoldMs);
    }
    function visibility() {
      if (document.hidden) finish();
    }
    document.addEventListener('visibilitychange', visibility);
    // 完了イベントが止まる環境でも、黒い画面を保持し続けない。
    deadline = setTimeout(complete, duration + deadlineGraceMs);
    try {
      var completions = lines.map((line, i) => {
        // matrix(0,…)からの補間は離散切替になるため、両端を同じscaleX形式にする。
        var animation = line.animate(
          [{ transform: 'scaleX(' + motion.scales[i] + ')' }, { transform: 'scaleX(1)' }],
          { duration: duration, easing: 'ease-in-out', fill: 'forwards' },
        );
        animations.push(animation);
        // 後続の開始失敗や非表示化でcancelしても、finishedの拒否を必ず処理する。
        return Promise.resolve(animation.finished).catch(complete);
      });
      Promise.all(completions).then(complete);
    } catch (_) {
      complete();
    }
    if (document.hidden) finish();
  });
}
