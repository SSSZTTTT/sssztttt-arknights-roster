function incompletePotentialList(operators) {
  const { recorded, missing } = Ark.incompletePotential(operators);
  function table(list) {
    const rows = list.map((operator) => {
      const value = Ark.potentialValue(operator);
      const potential = value !== null ? value + ' / 6' : '未入力';
      return (
        '<tr><td>★' +
        e(operator.rarity) +
        '</td><th scope="row">' +
        e(operator.name) +
        '</th><td>' +
        e(operator.job) +
        '</td><td>' +
        potential +
        '</td></tr>'
      );
    });
    return (
      '<table class="potential-ranking-table incomplete-table"><thead><tr><th scope="col">レア</th>' +
      '<th scope="col">オペレーター</th><th scope="col">職業</th><th scope="col">潜在</th></tr></thead><tbody>' +
      rows.join('') +
      '</tbody></table>'
    );
  }
  function group(list, label, primary) {
    if (!list.length) return primary ? '<p class="section-note">潜在1〜5の記録はありません</p>' : '';
    const count = list.length + '人';
    if (menuMedia.matches) {
      const heading = primary ? '' : '<h3>潜在未入力 ' + count + '</h3>';
      return heading + table(list);
    }
    return '<details><summary>' + label + ' ' + count + 'を表示</summary>' + table(list) + '</details>';
  }
  const count = menuMedia.matches ? ' <small>' + recorded.length + '人</small>' : '';
  return (
    '<section class="potential-ranking" aria-labelledby="incomplete-title"><h2 id="incomplete-title">未完凸オペレーター' +
    count +
    '</h2>' +
    group(recorded, '未完凸', true) +
    group(missing, '潜在未入力', false) +
    '</section>'
  );
}
function potentialPanels() {
  const incomplete = incompletePotentialList(data.operators);
  const ranking = potentialRanking();
  return menuMedia.matches ? ranking + incomplete : incomplete + ranking;
}
function potentialRanking() {
  var rows = Ark.starSixPotentialRanking(data.operators);
  function table(list) {
    return (
      '<table class="potential-ranking-table"><thead><tr><th scope="col">順位</th><th scope="col">オペレーター</th><th scope="col">職業</th><th scope="col">潜在</th></tr></thead><tbody>' +
      list
        .map(
          (o) =>
            '<tr><td>' +
            o.rank +
            '</td><th scope="row">' +
            e(o.name) +
            '</th><td>' +
            e(o.job) +
            '</td><td>' +
            o.potential +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table>'
    );
  }
  return (
    '<section class="potential-ranking" aria-labelledby="potential-ranking-title"><h2 id="potential-ranking-title">★6 凸数ランキング</h2>' +
    (rows.length
      ? table(rows.slice(0, 10)) +
        (rows.length > 10
          ? '<details><summary>残り' +
            (rows.length - 10) +
            '人を表示</summary>' +
            table(rows.slice(10)) +
            '</details>'
          : '')
      : '<p class="section-note">集計できる潜在の記録がありません</p>') +
    '</section>'
  );
}
function summaryOverview() {
  const groups = Ark.summaryGroups(data.operators);
  var metrics = [
    ['所持オペレーター', 'count', 'available', 'list'],
    ['レベルMAX', 'max', 'count', 'chart'],
    ['全スキル特化3', 'mastered', 'masteryCount', 'check'],
    ['完凸', 'potential', 'potentialCount', 'chart'],
  ];
  return (
    '<div class="overview summary-overview">' +
    metrics
      .map(
        ([label, key, denominator, ic]) =>
          '<section class="metric"><h2 class="metric-label">' +
          label +
          icon(ic) +
          '</h2><dl class="metric-comparison">' +
          groups
            .map(
              (g) =>
                '<div><dt>' +
                g.label +
                '</dt><dd>' +
                (key === 'mastered' && !g.masteryApplicable
                  ? '<strong>-</strong><small aria-hidden="true">&nbsp;</small>'
                  : '<strong>' +
                    g[key] +
                    '</strong><span> / ' +
                    g[denominator] +
                    '</span><small>' +
                    percent(g[key], g[denominator]) +
                    '</small>') +
                '</dd></div>',
            )
            .join('') +
          '</dl></section>',
      )
      .join('') +
    '</div><section class="potential-total" aria-labelledby="potential-total-title"><div><h2 id="potential-total-title">★6 潜在合計</h2><p>所持している★6の記録値（6超も含む）</p></div><strong>' +
    Ark.starSixPotentialTotal(data.operators).toLocaleString('ja-JP') +
    '</strong></section><p class="section-note summary-scope">完凸率の集計からはコラボオペレーターなどの潜在がないオペレーターは除外しています</p><div id="potential-panels">' +
    potentialPanels() +
    '</div>'
  );
}
function renderSummary() {
  var s = Ark.summarize(data.operators, summaryRarity),
    noMastery = ['1', '2', '3'].includes(summaryRarity);
  function fraction(value, total, rate) {
    return value + ' / ' + total + (rate ? '<small>' + percent(value, total) + '</small>' : '');
  }
  document.getElementById('summary-content').innerHTML =
    '<div class="summary-table-wrap"><table class="summary-table"><thead><tr><th scope="col">職業</th><th scope="col">所持</th><th scope="col">Lv MAX</th><th scope="col">特化3<small>スキル数</small></th><th scope="col">全特化<small>人数</small></th><th scope="col">完凸</th></tr></thead><tbody>' +
    [...s.rows, s.total]
      .map(
        (c) =>
          '<tr><th scope="row">' +
          c.job +
          '</th><td>' +
          fraction(c.count, c.available, false) +
          '</td><td>' +
          fraction(c.max, c.count, true) +
          '</td><td>' +
          (noMastery ? '-' : fraction(c.m3, c.skills, true)) +
          '</td><td>' +
          (noMastery ? '-' : fraction(c.mastered, c.masteryCount, true)) +
          '</td><td>' +
          fraction(c.potential, c.potentialCount, true) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>';
}
