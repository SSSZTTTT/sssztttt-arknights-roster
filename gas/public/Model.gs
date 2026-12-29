/* 公開画面・入力画面・GASで共有する育成データのルール。 */
var Ark = (function () {
  'use strict';
  var jobs = ['先鋒', '前衛', '重装', '狙撃', '術師', '医療', '補助', '特殊'];
  var caps = { 1: [0, 30], 2: [0, 30], 3: [1, 55], 4: [2, 70], 5: [2, 80], 6: [2, 90] };
  var modules = ['X', 'Y', 'Δ', 'α'];
  var fields = ['owned', 'elite', 'level', 'potential', 's1', 's2', 's3', 'x', 'y', 'delta', 'alpha'];
  var columns = {
    owned: '所持状態',
    elite: '昇進',
    level: 'Lv',
    potential: '潜在',
    s1: 'S1',
    s2: 'S2',
    s3: 'S3',
    x: 'X',
    y: 'Y',
    delta: 'Δ',
    alpha: 'α',
  };
  function text(v) {
    return v == null ? '' : String(v).normalize('NFKC').trim();
  }
  function name(v) {
    return v == null ? '' : String(v).normalize('NFC').trim();
  }
  function number(v) {
    return text(v) === '' || text(v) === '-' ? null : Number(text(v));
  }
  // 「-」は潜在そのものが存在しない。空欄（未入力）とは区別する。
  function hasPotential(o) {
    return text(o.potential) !== '-';
  }
  function potentialValue(o) {
    const value = number(o.potential);
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  function incompletePotential(operators) {
    const recorded = [],
      missing = [];
    for (const op of operators) {
      if (!op.owned || !hasPotential(op)) continue;
      const value = potentialValue(op);
      if (value === null) missing.push(op);
      else if (value < 6) recorded.push(op);
    }
    recorded.sort((a, b) => b.rarity - a.rarity || potentialValue(b) - potentialValue(a));
    missing.sort((a, b) => b.rarity - a.rarity);
    return { recorded, missing };
  }
  function starSixPotentialTotal(operators) {
    return operators.reduce((total, o) => {
      var value = potentialValue(o);
      return total + (o.owned && o.rarity === 6 && value !== null ? value : 0);
    }, 0);
  }
  function starSixPotentialRanking(operators) {
    var rows = operators
      .filter((o) => o.owned && o.rarity === 6 && potentialValue(o) !== null)
      .map((o) => ({ name: o.name, job: o.job, potential: number(o.potential) }))
      .sort((a, b) => b.potential - a.potential || compareNames(a.name, b.name));
    var rank = 0;
    return rows.map((o, i) => {
      if (!i || o.potential !== rows[i - 1].potential) rank = i + 1;
      return { ...o, rank: rank };
    });
  }
  function skill(v) {
    var s = text(v).toUpperCase();
    return /^[123]$/.test(s) ? 'M' + s : s === '0' || s === 'M0' ? '' : s;
  }
  function maxed(o) {
    var c = caps[o.rarity];
    return !!c && o.elite === c[0] && o.level === c[1];
  }
  function mastered(o) {
    var s = o.skills.filter((v) => v !== '-');
    return o.rarity >= 4 && s.length > 0 && s.every((v) => v === 'M3');
  }
  function fromRow(row, headers) {
    var get = (k) => row[headers.indexOf(k)],
      r = Number(text(get('レア')).replace(/[★☆]/g, ''));
    var elite = number(get('昇進'));
    if (r <= 2 && text(get('昇進')) === '-') elite = 0;
    return {
      name: name(get('オペレーター名')),
      rarity: r,
      job: text(get('職業')),
      owned: get('所持状態') === true || text(get('所持状態')).toUpperCase() === 'TRUE',
      elite: elite,
      level: number(get('Lv')),
      potential: text(get('潜在')) === '-' ? '-' : number(get('潜在')),
      skills: ['S1', 'S2', 'S3'].map((k) => skill(get(k))),
      modules: modules.map((k) => text(get(k))),
    };
  }
  function emptyCounts(job) {
    return {
      job,
      available: 0,
      count: 0,
      skills: 0,
      m3: 0,
      masteryCount: 0,
      mastered: 0,
      potential: 0,
      potentialCount: 0,
      max: 0,
    };
  }
  function addOperator(counts, op) {
    counts.available++;
    if (!op.owned) return;
    counts.count++;
    if (op.rarity >= 4) {
      counts.masteryCount++;
      counts.skills += op.skills.filter((value) => value !== '-').length;
      counts.m3 += op.skills.filter((value) => value === 'M3').length;
      counts.mastered += Number(mastered(op));
    }
    counts.potential += Number(potentialValue(op) >= 6);
    counts.potentialCount += Number(hasPotential(op));
    counts.max += Number(maxed(op));
  }
  function summarize(operators, rarity) {
    const rows = jobs.map(emptyCounts),
      total = emptyCounts('全職合計');
    for (const op of operators) {
      if (rarity !== 'all' && (rarity ? op.rarity !== Number(rarity) : op.rarity < 4)) continue;
      const row = rows[jobs.indexOf(op.job)];
      if (!row) continue;
      addOperator(row, op);
    }
    for (const row of rows) for (const key of Object.keys(total)) if (key !== 'job') total[key] += row[key];
    return { rows, total };
  }
  function summaryGroups(operators) {
    const group = (label, masteryApplicable = true) => ({ ...emptyCounts(label), label, masteryApplicable });
    const all = group('全体');
    const eligible = group('★4〜6');
    const byRarity = new Map([6, 5, 4, 3, 2, 1].map((rarity) => [rarity, group('★' + rarity, rarity >= 4)]));
    for (const op of operators) {
      if (!jobs.includes(op.job) || !caps[op.rarity]) continue;
      addOperator(all, op);
      if (op.rarity >= 4) addOperator(eligible, op);
      addOperator(byRarity.get(op.rarity), op);
    }
    return [all, eligible, ...byRarity.values()];
  }
  // 漢字名は後方へ。提示されたゲーム内の7名の順序に一致するピンイン順を使用。
  // ゲーム内部の全ソート仕様を確認したものではない。読み仮名や個別名の決め打ちはしない。
  var kanaOrder, hanOrder;
  function compareNames(a, b) {
    var an = text(a),
      bn = text(b),
      ah = /^\p{Script=Han}/u.test(an),
      bh = /^\p{Script=Han}/u.test(bn);
    if (ah !== bh) return ah ? 1 : -1;
    kanaOrder = kanaOrder || new Intl.Collator('ja', { numeric: true });
    hanOrder = hanOrder || new Intl.Collator('zh-u-co-pinyin', { numeric: true });
    return (ah ? hanOrder : kanaOrder).compare(an, bn) || (an < bn ? -1 : an > bn ? 1 : 0);
  }
  function numericOrder(a, b, direction) {
    var an = number(a),
      bn = number(b),
      am = an == null || !Number.isFinite(an),
      bm = bn == null || !Number.isFinite(bn);
    if (am !== bm) return am ? 1 : -1;
    return am ? 0 : direction === 'asc' ? an - bn : bn - an;
  }
  function textOrder(a, b, direction, compare) {
    var an = text(a),
      bn = text(b);
    if (!an !== !bn) return an ? -1 : 1;
    return an ? (direction === 'asc' ? 1 : -1) * compare(an, bn) : 0;
  }
  function levelOrder(a, b, direction) {
    var jobRank = (j) => (jobs.includes(j) ? jobs.indexOf(j) : jobs.length);
    return (
      numericOrder(a.elite, b.elite, direction) ||
      numericOrder(a.level, b.level, direction) ||
      jobRank(a.job) - jobRank(b.job) ||
      compareNames(a.name, b.name)
    );
  }
  function searchName(value) {
    return text(value)
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
  }
  function filterOperators(operators, filters, getSearchName) {
    var query = searchName(filters.query || ''),
      rarity = Number(filters.rarity);
    return operators.filter(
      (o) =>
        (!filters.job || o.job === filters.job) &&
        (!filters.rarity || o.rarity === rarity) &&
        (!query || getSearchName(o).includes(query)),
    );
  }
  function sortType(sort) {
    return sort === 'recent' ? 'recent' : 'level';
  }
  function sortDirection(direction) {
    return direction === 'asc' ? 'asc' : 'desc';
  }
  function operatorOrder(sort, direction) {
    sort = sortType(sort);
    direction = sortDirection(direction);
    // 同値の場合は従来のレベル順へ戻す。昇降を切り替えても職業・同名内の並びを反転しない。
    if (sort === 'recent')
      return (a, b) =>
        textOrder(a.date, b.date, direction, (an, bn) => an.localeCompare(bn)) || levelOrder(a, b);
    return (a, b) => levelOrder(a, b, direction);
  }
  function search(operators, filters) {
    return filterOperators(operators, filters, (o) => searchName(o.name)).sort(
      operatorOrder(filters.sort, filters.direction),
    );
  }
  function prepareSearch(operators) {
    var snapshot = operators.slice(),
      orders = new Map(),
      names = new Map();
    function normalizedName(o) {
      if (!names.has(o)) names.set(o, searchName(o.name));
      return names.get(o);
    }
    return (filters) => {
      var sort = sortType(filters.sort),
        direction = sortDirection(filters.direction),
        key = sort + ':' + direction;
      if (!orders.has(key)) orders.set(key, snapshot.slice().sort(operatorOrder(sort, direction)));
      return filterOperators(orders.get(key), filters, normalizedName);
    };
  }
  function validate(values, rarity) {
    if (
      !values ||
      typeof values !== 'object' ||
      Array.isArray(values) ||
      Object.keys(values).length !== fields.length ||
      fields.some((k) => !Object.prototype.hasOwnProperty.call(values, k))
    )
      throw Error('入力項目が一致しません。再読み込みしてください。');
    if (typeof values.owned !== 'boolean') throw Error('所持状態が不正です。');
    var c = caps[rarity];
    if (!c) throw Error('レアリティが不正です。');
    var out = { owned: values.owned };
    function integer(key, min, max, label) {
      var v = text(values[key]);
      if (v === '' || v === '-') {
        out[key] = v;
        return;
      }
      if (!/^\d+$/.test(v) || Number(v) < min || Number(v) > max)
        throw Error(label + 'は' + min + '〜' + max + 'の整数で入力してください。');
      out[key] = Number(v);
    }
    integer('elite', 0, c[0], '昇進');
    integer('level', 1, c[1], 'レベル');
    integer('potential', 1, rarity === 6 ? 9999 : 6, '潜在');
    ['s1', 's2', 's3'].forEach((k) => {
      var v = skill(values[k]);
      if (!['', '-', '7', 'M1', 'M2', 'M3'].includes(v) || (rarity < 4 && /^M/.test(v)))
        throw Error('スキルの値が不正です。');
      out[k] = v;
    });
    ['x', 'y', 'delta', 'alpha'].forEach((k) => {
      var v = text(values[k]);
      if (!['', '-', '0', '1', '2', '3'].includes(v)) throw Error('モジュールは1〜3で選択してください。');
      out[k] = v === '' || v === '-' ? v : Number(v);
    });
    return out;
  }
  return {
    summaryGroups,
    incompletePotential,
    potentialValue,
    jobs: jobs,
    caps: caps,
    modules: modules,
    fields: fields,
    columns: columns,
    text: text,
    name: name,
    fromRow: fromRow,
    maxed: maxed,
    mastered: mastered,
    hasPotential: hasPotential,
    starSixPotentialTotal: starSixPotentialTotal,
    starSixPotentialRanking: starSixPotentialRanking,
    summarize: summarize,
    search: search,
    prepareSearch: prepareSearch,
    validate: validate,
  };
})();
if (typeof module !== 'undefined') module.exports = Ark;
