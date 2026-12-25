// v3.8 Core: Full-Detail 1-Page GM Screen Table (zero-loss attacks/damage/crits) & Monster Pocket Coins («Странный зверинец», с. 16 / PDF 17)

// --- 1. Compact yet Zero-Loss Telegraphic Formatter for GM Screen Table ---
function compressActionBody(body, compactMode = true) {
  let s = String(body || '').replace(/\s+/g, ' ').trim();
  if (!compactMode) return s;
  s = s
    .replace(/с\s+(\d+)\s+преимуществ(?:ом|ами)/gi, '+$1 преим.')
    .replace(/с\s+(\d+)\s+помех(?:ой|ами)/gi, '$1 пом.')
    .replace(/\(завершается удачей\)/gi, '(уд.)')
    .replace(/Критический успех:/gi, 'Крит:')
    .replace(/Критическая удача:/gi, 'Крит:')
    .replace(/Критический провал:/gi, 'Критпровал:')
    .replace(/При успехе\b/gi, 'Успех:')
    .replace(/При провале\b/gi, 'Провал:')
    .replace(/Сделайте бросок\s+/gi, 'Бросок ')
    .replace(/Выберите одно существо/gi, '1 сущ.')
    .replace(/в пределах\s+(\d+\s*ярд[а-яё]*)/gi, 'в $1')
    .replace(/в досягаемости/gi, 'в досяг.')
    .replace(/до конца следующего хода/gi, 'до кон. след. хода')
    .replace(/до начала следующего хода/gi, 'до нач. след. хода')
    .replace(/из плоти и крови/gi, 'из плоти')
    .replace(/становится\s+/gi, '→ ')
    .replace(/получает\s+(\d*к\d+[^\s.,;]*)\s+урона/gi, '$1 ур.');
  return s;
}

function compressActionTitle(title, compactMode = true) {
  let t = String(title || '').trim();
  if (!compactMode) return t;
  t = t
    .replace(/^Ближняя атака\s*[—–-]\s*/i, 'Ближ. — ')
    .replace(/^Дальняя атака\s*[—–-]\s*/i, 'Дальн. — ')
    .replace(/^Особая атака\s*[—–-]\s*/i, 'Особ. — ')
    .replace(/\s*\(Магическ[а-яё]+\)/gi, ' (Маг.)');
  return t;
}

function extractModOnly(statStr) {
  const s = String(statStr || '').trim();
  if (!s || s === '—' || s === '-') return '—';
  const m = s.match(/\(([+\-−–]?\d+)\)/);
  if (m) return m[1].replace('–', '−');
  return s;
}

function screenTableCombatCellHTML(m, compactMode = true) {
  const lines = [];
  const fmtEntry = (e, prefixBadge = '') => {
    const title = e.title ? compressActionTitle(e.title, compactMode) : '';
    const body = compressActionBody(e.body, compactMode);
    const bodyHtml = esc(body)
      .replace(/(^|[.!?);]\s*)(Крит:|Критпровал:|Критический успех:|Успех:|Провал:)/g, '$1<strong class="st-crit">$2</strong>')
      .replace(/(^|[^А-ЯЁа-яёA-Za-z0-9])(\d*к\d+(?:\s*[+\-−]\s*\d+)?)(?![А-ЯЁа-яёA-Za-z0-9])/gi, '$1<strong class="st-dice">$2</strong>');
    const prefix = prefixBadge ? '<span class="st-badge">' + esc(prefixBadge) + '</span> ' : '';
    if (title) {
      return '<div class="st-line">' + prefix + '<strong class="st-act-name">' + esc(title) + ':</strong> ' + bodyHtml + '</div>';
    }
    return '<div class="st-line">' + prefix + bodyHtml + '</div>';
  };

  // All Actions (NEVER drop damage or crits!)
  const actions = splitStatblockEntries(m?.действия || '');
  for (const a of actions) lines.push(fmtEntry(a));

  // All Reactions
  const reactions = splitStatblockEntries(m?.реакции || '');
  for (const r of reactions) lines.push(fmtEntry(r, 'Реакция'));

  // End of round
  const endRound = splitStatblockEntries(m?.конец_раунда || '');
  for (const er of endRound) lines.push(fmtEntry(er, 'Кон. раунда'));

  // Key Traits (skip verbose Languages, keep Immunities & tactical traits)
  const traits = splitStatblockEntries(m?.свойства || '');
  for (const tr of traits) {
    if (/^Языки$/i.test(tr.title)) continue;
    if (/^Чувства$/i.test(tr.title)) {
      lines.push('<div class="st-line st-trait"><span class="st-badge">Чувства</span> ' + esc(tr.body) + '</div>');
      continue;
    }
    if (/^Невосприимчивость$/i.test(tr.title)) {
      lines.push('<div class="st-line st-trait"><span class="st-badge">Иммун.</span> ' + esc(tr.body) + '</div>');
      continue;
    }
    lines.push(fmtEntry(tr, 'Свойство'));
  }

  return lines.join('') || '<div class="st-line">—</div>';
}

function printableScreenTableV38(s, opts = {}) {
  const compactMode = opts.compact !== false;
  const targetInfo = effectiveTargetBudget(s);
  const brief = normalizedBrief(s.sceneBrief);
  const traps = normalizedTraps(s.traps);
  const loot = normalizedLootList(s.loot, 50);
  const allies = normalizedAllies(s.allies);
  const pocket = normalizedPocketLoot(s.pocketLoot);

  const makeRow = (entry, sideLabel) => {
    const m = entry.monster;
    const modTag = entry.modKey && entry.modKey !== 'normal' ? (entry.modKey === 'weak' ? 'Осл.' : 'Вет.') : '';
    const risks = riskTags(m).map(r => r.label);
    const attrs = 'С' + extractModOnly(m.сила) + ' Л' + extractModOnly(m.ловкость) + ' И' + extractModOnly(m.интеллект) + ' В' + extractModOnly(m.воля);
    const metaBadges = [sideLabel, modTag, m.размер ? 'Разм. ' + m.размер : '', ...risks].filter(Boolean);
    return {
      name: enemyDisplayName(entry),
      meta: metaBadges.join(' · '),
      count: entry.count,
      cost: m.сложность === '' ? '?' : num(m.сложность),
      def: m.защита || '-',
      hp: m.здоровье || '-',
      spd: m.скорость || '-',
      attrs,
      combatHtml: screenTableCombatCellHTML(m, compactMode)
    };
  };

  const rows = [
    ...(s.enemies || []).map(e => makeRow(e, s.waveMode === 'waves' ? (s.waves.find(w => w.id === e.waveId)?.name || 'Враг') : '')),
    ...allies.map(a => makeRow(a, a.side === 'ally' ? 'Союзник' : '3-я сторона'))
  ];

  const footBoxes = [];
  if (brief.goal || brief.tactics || brief.terrain || s.notes) {
    footBoxes.push('<div class="screen-box"><h3>План и заметки</h3>' +
      (brief.goal ? '<p><b>Цель:</b> ' + esc(brief.goal) + '</p>' : '') +
      (brief.tactics ? '<p><b>Тактика:</b> ' + esc(brief.tactics) + '</p>' : '') +
      (brief.terrain ? '<p><b>Поле боя:</b> ' + esc(brief.terrain) + '</p>' : '') +
      (s.notes ? '<p><b>Заметки:</b> ' + esc(s.notes) + '</p>' : '') + '</div>');
  }
  if (traps.length || loot.length || (pocket && pocket.totalCopper >= 0 && pocket.rows.length)) {
    footBoxes.push('<div class="screen-box"><h3>Ловушки, находки и монеты</h3>' +
      (pocket && pocket.rows.length ? '<p><b>Монеты с тел («Зверинец», с. 16):</b> ' + esc(pocket.totalText) + ' (' + pocket.rows.map(r => esc(r.name) + ': ' + esc(r.coinsText)).join('; ') + ')</p>' : '') +
      traps.map(t => '<p><b>[Ловушка] ' + esc(t.name) + '</b> (с. ' + esc(t.bookPage) + '): ' + esc(t.summary || briefText(t.text, 140)) + '</p>').join('') +
      loot.map(l => '<p><b>[Находка] ' + esc(l.name) + ':</b> ' + esc(l.power || l.appearance) + '</p>').join('') + '</div>');
  }

  return '<div class="screen-sheet screen-sheet-v38">' +
    '<div class="screen-head"><div><h1>' + esc(s.name || 'Таблица для ширмы') + '</h1><p>' +
    esc(s.party.map(r => rankNames[r.rank] + ' × ' + r.count).join(', ')) + ' · цель: ' + esc(targetInfo.label) + ' (' + num(targetInfo.base) + ' оч.' + (targetInfo.scale !== 1 ? ', с поправкой ' + num(targetInfo.scaled) + ' оч.' : '') + ') · сумма врагов: ' + num(totalCost(s.enemies)) + ' оч.</p></div></div>' +
    '<table class="screen-table screen-table-v38"><thead><tr><th class="col-name">Существо</th><th class="col-qty">× / Сл</th><th class="col-stats">Защ / Зд / Скор / Хар-ки</th><th class="col-acts">Атаки, урон, криты и ключевые способности</th></tr></thead><tbody>' +
    rows.map(r =>
      '<tr>' +
      '<td class="col-name"><b>' + esc(r.name) + '</b>' + (r.meta ? '<div class="st-meta">' + esc(r.meta) + '</div>' : '') + '</td>' +
      '<td class="col-qty"><b>×' + r.count + '</b><div class="st-meta">Сл ' + esc(r.cost) + '</div></td>' +
      '<td class="col-stats"><div><b>Защ</b> ' + esc(r.def) + ' · <b>Зд</b> ' + esc(r.hp) + '</div><div><b>Скор</b> ' + esc(r.spd) + '</div><div class="st-attrs">' + esc(r.attrs) + '</div></td>' +
      '<td class="col-acts">' + r.combatHtml + '</td>' +
      '</tr>'
    ).join('') +
    '</tbody></table>' +
    (footBoxes.length ? '<div class="screen-foot-grid">' + footBoxes.join('') + '</div>' : '') +
    '<p class="print-foot">Таблица для ширмы v3.8: показаны все атаки, урон, критические эффекты, реакции и свойства без обрезки. (уд.) = завершается удачей.</p>' +
    '</div>';
}

// --- 2. Monster Pocket Coins Calculator («Странный зверинец — том I», с. 16 / PDF 17) ---
// Official rule: Enemies that typically carry money and have Difficulty <= 4 carry max(0, Difficulty + 1d6 - 3) cp each.
// Optional author extension for Difficulty > 4: max(0, Difficulty + 1d6 - 3) sp (explicitly labeled as author option).

function likelyCarriesCoins(m) {
  if (!m) return false;
  const desc = String(m.дескрипторы || '').toLocaleLowerCase('ru');
  const name = String(m.название || '').toLocaleLowerCase('ru');
  const langs = String(m.языки || '').toLocaleLowerCase('ru');
  // Non-coin-carrying creatures by default
  if (/зверь|растение|слиз|рой|насеком|червь|животное/.test(desc)) return false;
  if (/нежить|конструкт|создание|демон|ангел|элементал|чудовище|дракон/.test(desc) && !/вампир|лич|рыцарь|разбойник|культист|жрец|маг|бандит|страж|наёмник|солдат|пират|вор|убийц/.test(name)) {
    return false;
  }
  // Classic humanoids / civilized folk / goblins / giants / fae with pockets
  if (/человек|гуманоид|гоблин|хобгоблин|багбир|дварф|гном|орк|огр|тролль|великан|эльф|фэй|фея|человекоподобн/.test(desc + ' ' + name)) return true;
  if (/бандит|разбойник|культист|страж|солдат|наёмник|воин|маг|жрец|вор|убийц|пират|рыцарь|агент|крестьянин|торговец|охотник|адепт|госпитальер|прорицатель/.test(name)) return true;
  if (langs && /общий|гоблин|королевск|дварф|эльф/.test(langs)) return true;
  return false;
}

function formatCopperBreakdown(cp) {
  const n = Math.max(0, Math.round(Number(cp) || 0));
  if (n === 0) return '0 мм';
  if (n < 10) return n + ' мм';
  const gp = Math.floor(n / 100);
  const sp = Math.floor((n % 100) / 10);
  const rem = n % 10;
  const parts = [];
  if (gp) parts.push(gp + ' зм');
  if (sp) parts.push(sp + ' см');
  if (rem) parts.push(rem + ' мм');
  return parts.join(' ') + ' (' + n + ' мм)';
}

function normalizedPocketLoot(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.rows)) return null;
  const rows = p.rows.slice(0, 100).map(r => ({
    name: String(r.name || '').slice(0, 120),
    count: Math.max(1, Math.min(999, Math.round(Number(r.count) || 1))),
    difficulty: r.difficulty === '' ? '' : Number(r.difficulty),
    rolls: Array.isArray(r.rolls) ? r.rolls.map(x => Number(x) || 0) : [],
    perEnemyCp: Array.isArray(r.perEnemyCp) ? r.perEnemyCp.map(x => Math.max(0, Number(x) || 0)) : [],
    totalCp: Math.max(0, Math.round(Number(r.totalCp) || 0)),
    coinsText: String(r.coinsText || formatCopperBreakdown(r.totalCp || 0)),
    note: String(r.note || '').slice(0, 160)
  }));
  const totalCopper = rows.reduce((sum, r) => sum + r.totalCp, 0);
  return {
    mode: p.mode === 'extended' ? 'extended' : 'book',
    rows,
    totalCopper,
    totalText: formatCopperBreakdown(totalCopper)
  };
}

function rollScenePocketCoins(enemies, opts = {}) {
  const mode = opts.mode === 'extended' ? 'extended' : 'book';
  const roll = typeof opts.roll === 'function' ? opts.roll : itemDie;
  const enabledMap = opts.enabledMap || null; // Map or plain object index -> boolean
  const rows = [];

  (enemies || []).forEach((e, idx) => {
    const m = e.monster || {};
    const included = enabledMap
      ? Boolean(enabledMap instanceof Map ? enabledMap.get(idx) : enabledMap[idx])
      : likelyCarriesCoins(m);
    if (!included) return;

    const diff = typeof m.сложность === 'number' && Number.isFinite(m.сложность) ? m.сложность : 0;
    const isMob = /толп/i.test(m.название || '');
    // Official Menagerie p.16 rule: (Difficulty + 1d6) - 3 cp (min 0) for Difficulty <= 4
    const count = Math.max(1, Math.min(999, e.count || 1));
    const rolls = [];
    const perEnemyCp = [];
    let note = '';

    if (diff <= 4) {
      const effDiff = Math.round(diff);
      for (let i = 0; i < count; i++) {
        const d6 = roll(6);
        rolls.push(d6);
        perEnemyCp.push(Math.max(0, effDiff + d6 - 3));
      }
      note = isMob ? 'Толпа (Сл. ≤ 4): по формуле книги' : 'Формула «Зверинца» (с. 16): (Сл ' + num(diff) + ' + 1к6) − 3 мм';
    } else if (mode === 'extended') {
      // Author extension for high-difficulty humanoids: (Difficulty + 1d6 - 3) sp (= *10 cp)
      const effDiff = Math.round(diff);
      for (let i = 0; i < count; i++) {
        const d6 = roll(6);
        rolls.push(d6);
        perEnemyCp.push(Math.max(0, effDiff + d6 - 3) * 10);
      }
      note = 'Авторский ориентир (Сл. > 4): (Сл ' + num(diff) + ' + 1к6) − 3 см';
    } else {
      note = 'Сложность ' + num(diff) + ' > 4: книга задаёт формулу только до Сл. 4 (включите расширенный режим или задайте награду сцены по «Тайнам», с. 50)';
    }

    const totalCp = perEnemyCp.reduce((a, b) => a + b, 0);
    rows.push({
      name: enemyDisplayName(e),
      count,
      difficulty: m.сложность,
      rolls,
      perEnemyCp,
      totalCp,
      coinsText: formatCopperBreakdown(totalCp),
      note
    });
  });

  const totalCopper = rows.reduce((sum, r) => sum + r.totalCp, 0);
  return {
    mode,
    rows,
    totalCopper,
    totalText: formatCopperBreakdown(totalCopper)
  };
}

if (typeof module !== 'undefined') {
  Object.assign(module.exports, {
    compressActionBody,
    compressActionTitle,
    screenTableCombatCellHTML,
    printableScreenTableV38,
    likelyCarriesCoins,
    formatCopperBreakdown,
    normalizedPocketLoot,
    rollScenePocketCoins
  });
}
