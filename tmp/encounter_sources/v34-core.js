const TRAPS_CATALOG = __TRAPS_DATA__;
const PARTY_SCALES = [
  {value: 0.75, label: '×0,75 · Осторожно', note: '1-й уровень или истощённая группа'},
  {value: 1, label: '×1,0 · По книге', note: 'Стандартный расчёт таблиц'},
  {value: 1.25, label: '×1,25 · Сильная группа', note: 'Хорошая синергия или предметы'},
  {value: 1.5, label: '×1,5 · Оптимизация', note: 'Опытные игроки 5+ уровня'}
];
const TRAP_CATEGORIES = [
  {key: 'all', label: 'Все категории'},
  {key: 'mechanical', label: 'Механические ловушки'},
  {key: 'magic', label: 'Магические ловушки'},
  {key: 'natural', label: 'Природные опасности'},
  {key: 'magic-zone', label: 'Магические зоны'},
  {key: 'place', label: 'Особые места и явления'}
];
const LETHALITY_LABELS = {low: 'Низкий риск', medium: 'Средний риск', high: 'Высокий риск', deadly: 'Смертельно для новичков'};

function normalizedPartyScale(v) {
  const n = Number(v);
  return PARTY_SCALES.some(x => x.value === n) ? n : 1;
}
function normalizedBrief(b) {
  return {
    goal: typeof b?.goal === 'string' ? b.goal.slice(0, 300) : '',
    tactics: typeof b?.tactics === 'string' ? b.tactics.slice(0, 500) : '',
    terrain: typeof b?.terrain === 'string' ? b.terrain.slice(0, 500) : ''
  };
}
function validTrapEntry(t) {
  return Boolean(t && typeof t === 'object' && typeof t.id === 'string' && t.id && typeof t.name === 'string' && t.name);
}
function normalizedTraps(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(), out = [];
  for (const t of list) {
    if (!validTrapEntry(t) || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push({
      id: String(t.id).slice(0, 80),
      name: String(t.name).slice(0, 120),
      category: String(t.category || 'mechanical').slice(0, 40),
      categoryLabel: String(t.categoryLabel || 'Ловушка').slice(0, 60),
      source: String(t.source || '').slice(0, 120),
      bookPage: String(t.bookPage || '').slice(0, 20),
      pdfPage: String(t.pdfPage || '').slice(0, 20),
      lethality: String(t.lethality || 'medium').slice(0, 20),
      summary: String(t.summary || '').slice(0, 300),
      text: String(t.text || '').slice(0, 2000)
    });
    if (out.length >= 30) break;
  }
  return out;
}
function validLootEntry(x) {
  return Boolean(x && typeof x === 'object' && typeof x.id === 'string' && x.id && typeof x.name === 'string' && x.name);
}
function normalizedLootList(list, limit = 50) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const x of list) {
    if (!validLootEntry(x)) continue;
    out.push({
      id: String(x.id).slice(0, 80),
      kind: String(x.kind || 'Находка').slice(0, 40),
      name: String(x.name).slice(0, 140),
      source: String(x.source || '').slice(0, 140),
      appearance: String(x.appearance || '').slice(0, 600),
      power: String(x.power || '').slice(0, 1400),
      secret: String(x.secret || '').slice(0, 1400),
      notes: String(x.notes || '').slice(0, 1000)
    });
    if (out.length >= limit) break;
  }
  return out;
}
function enemyDisplayName(e) {
  const custom = typeof e?.customName === 'string' ? e.customName.trim() : '';
  return custom || (e?.monster?.название || '');
}
function scaledBudgetValue(rawBudget, scale) {
  const s = normalizedPartyScale(scale);
  return Math.round(rawBudget * s * 2) / 2;
}
function effectiveTargetBudget(s) {
  const bs = budgets(s.party, s.profile);
  const key = PROFILES[s.profile].keys.includes(s.target) ? s.target : 'medium';
  const base = bs.find(b => b.key === key) || bs[1];
  const scale = normalizedPartyScale(s.partyScale);
  return {base: base.value, scaled: scaledBudgetValue(base.value, scale), scale, label: base.label, key: base.key};
}
function sotwwBalanceInsights(s) {
  const insights = [];
  const activeEnemies = s.waveMode === 'waves'
    ? s.enemies.filter(e => e.waveId === s.activeWave)
    : s.enemies;
  const partyCount = s.party.reduce((sum, r) => sum + r.count, 0);
  const hasNovice = s.party.some(r => r.rank === 'novice');
  const highestRank = s.party.some(r => r.rank === 'master') ? 'master' : s.party.some(r => r.rank === 'expert') ? 'expert' : 'novice';
  const targetInfo = effectiveTargetBudget(s);
  const waveCost = totalCost(activeEnemies);
  const enemyCount = activeEnemies.reduce((sum, e) => sum + e.count, 0);

  if (activeEnemies.length) {
    // 1. One-shot / single-monster spike warning (especially important in SotWW where monsters act before players unless players take initiative)
    const spikeThreshold = hasNovice ? 4 : highestRank === 'expert' ? 16 : 32;
    const spikers = activeEnemies.filter(e => typeof e.monster.сложность === 'number' && e.monster.сложность >= spikeThreshold && (e.monster.сложность >= targetInfo.base * 0.55 || hasNovice && e.monster.сложность >= 4));
    if (spikers.length) {
      insights.push({
        level: 'warn',
        code: 'spike',
        title: 'Риск резкого пробоя / ваншота',
        text: spikers.map(e => enemyDisplayName(e) + ' (' + num(e.monster.сложность) + ' оч.)').join(', ') + ' - высокая одиночная сложность для ' + (hasNovice ? 'новичков' : highestRank === 'expert' ? 'экспертов' : 'группы') + '. В «Тени» монстры по умолчанию ходят первыми, пока игроки не перехватят инициативу.'
      });
    }

    // 2. Action economy & solo boss warning
    const multiActionCount = activeEnemies.reduce((sum, e) => {
      const tags = riskTags(e.monster).map(t => t.key);
      return sum + ((tags.includes('actions') || tags.includes('attacks')) ? e.count : 0);
    }, 0);
    if (enemyCount === 1 && partyCount >= 3 && multiActionCount === 0) {
      insights.push({
        level: 'warn',
        code: 'solo-boss',
        title: 'Одиночный босс без свиты и доп. действий',
        text: 'Против ' + partyCount + ' героев один противник без дополнительных действий или атак часто падает за 1-2 раунда. Добавьте помощников, укрытия или ловушку.'
      });
    } else if (enemyCount >= partyCount * 2.5 && enemyCount >= 6) {
      insights.push({
        level: 'info',
        code: 'action-flood',
        title: 'Перевес противников по числу ходов (' + enemyCount + ' против ' + partyCount + ')',
        text: 'Большое число отдельных ходов затягивает раунд и усиливает фокус-огонь. Проверьте, не лучше ли разделить их на волны.'
      });
    }

    // 3. Mob template suggestion from Weird Menagerie
    const largeWeakStacks = activeEnemies.filter(e => e.count >= 8 && typeof e.monster.сложность === 'number' && e.monster.сложность > 0 && e.monster.сложность <= 2 && !/толп/i.test(e.monster.название));
    if (largeWeakStacks.length) {
      insights.push({
        level: 'tip',
        code: 'mob-hint',
        title: 'Подсказка: шаблон «Толпа» из Зверинца',
        text: largeWeakStacks.map(e => enemyDisplayName(e) + ' × ' + e.count).join(', ') + ' удобно свернуть в 1-2 карточки «Толпа» (сложность 4/8/16), чтобы не делать десятки однотипных бросков за раунд.'
      });
    }

    // 4. Party scale note
    if (targetInfo.scale !== 1) {
      const diff = waveCost - targetInfo.scaled;
      insights.push({
        level: diff > 0 ? 'warn' : 'info',
        code: 'party-scale',
        title: 'Поправка под партию ' + PARTY_SCALES.find(x => x.value === targetInfo.scale).label,
        text: 'Книжный ориентир: ' + num(targetInfo.base) + ' оч., с поправкой: ' + num(targetInfo.scaled) + ' оч. Текущий состав: ' + num(waveCost) + ' оч.'
      });
    }
  }

  // 5. Deadly traps warning for novices
  const traps = normalizedTraps(s.traps);
  if (hasNovice && traps.some(t => t.lethality === 'deadly')) {
    const names = traps.filter(t => t.lethality === 'deadly').map(t => t.name).join(', ');
    insights.push({
      level: 'warn',
      code: 'deadly-trap',
      title: 'Смертельная ловушка для новичков',
      text: names + ' - высокий урон (4к6-20к6 или мгновенная гибель). «Тайны», с. 30 прямо предупреждают учитывать ранг партии и оставлять заметные признаки опасности.'
    });
  }

  return insights;
}

function sceneToMarkdown(s) {
  const analysis = waveAnalysis(s);
  const partyText = s.party.map(r => rankNames[r.rank] + ' × ' + r.count).join(', ');
  const targetInfo = effectiveTargetBudget(s);
  const brief = normalizedBrief(s.sceneBrief);
  const traps = normalizedTraps(s.traps);
  const loot = normalizedLootList(s.loot);
  const lines = [];
  lines.push('# ' + (s.name || 'Сцена без названия'));
  lines.push('');
  lines.push('- **Группа:** ' + partyText);
  lines.push('- **Таблица:** ' + PROFILES[s.profile].name + ' · цель: ' + targetInfo.label + ' (' + num(targetInfo.base) + ' оч.' + (targetInfo.scale !== 1 ? ', с поправкой ×' + num(targetInfo.scale) + ' = ' + num(targetInfo.scaled) + ' оч.' : '') + ')');
  lines.push('- **Сумма противников:** ' + num(totalCost(s.enemies)) + ' оч. · существ: ' + s.enemies.reduce((n, e) => n + e.count, 0));

  if (brief.goal || brief.tactics || brief.terrain) {
    lines.push('');
    lines.push('## План сцены');
    if (brief.goal) lines.push('- **Цель сцены:** ' + brief.goal);
    if (brief.tactics) lines.push('- **Тактика и мораль:** ' + brief.tactics);
    if (brief.terrain) lines.push('- **Поле боя и особенности:** ' + brief.terrain);
  }

  if (s.notes && s.notes.trim()) {
    lines.push('');
    lines.push('## Заметки');
    lines.push(s.notes.trim());
  }

  for (const w of analysis) {
    lines.push('');
    lines.push('## ' + (s.waveMode === 'waves' ? w.name : 'Противники') + ' (' + num(w.rating.total) + ' оч. · ' + w.rating.label + ')');
    if (s.waveMode === 'waves' && w.trigger) lines.push('*Условие появления:* ' + w.trigger);
    if (!w.enemies.length) {
      lines.push('*Противников нет.*');
      continue;
    }
    for (const e of w.enemies) {
      const m = e.monster;
      const shownName = enemyDisplayName(e);
      const baseNote = e.customName && e.customName.trim() && e.customName.trim() !== m.название ? ' *(база: ' + m.название + ')*' : '';
      lines.push('');
      lines.push('### ' + shownName + ' × ' + e.count + baseNote);
      lines.push('- **Сложность:** ' + (m.сложность === '' ? '?' : num(m.сложность)) + (e.manualDifficulty ? ' (ручная; исходная ' + (e.originalDifficulty === '' ? '?' : num(e.originalDifficulty)) + ')' : '') + ' | **Защита:** ' + (m.защита || '-') + ' | **Здоровье:** ' + (m.здоровье || '-'));
      lines.push('- **Характеристики:** С ' + (m.сила || '-') + ', Л ' + (m.ловкость || '-') + ', И ' + (m.интеллект || '-') + ', В ' + (m.воля || '-') + ' | Размер ' + (m.размер || '-') + ' | Скорость ' + (m.скорость || '-'));
      if (m.свойства) lines.push('- **Свойства:** ' + briefText(m.свойства, 320));
      if (m.действия) lines.push('- **Действия:** ' + briefText(m.действия, 500));
      if (m.реакции) lines.push('- **Реакции:** ' + briefText(m.реакции, 240));
      if (m.конец_раунда) lines.push('- **Конец раунда:** ' + briefText(m.конец_раунда, 200));
      lines.push('- *Источник:* ' + (m.источник || 'Свой монстр') + (m.страница_книги ? ', с. ' + m.страница_книги : '') + (m.страница_pdf ? ' (PDF ' + m.страница_pdf + ')' : ''));
    }
  }

  if (traps.length) {
    lines.push('');
    lines.push('## Ловушки, опасности и условия');
    for (const t of traps) {
      lines.push('### ' + t.name + ' (' + t.categoryLabel + ')');
      lines.push(t.text);
      if (t.source) lines.push('*Источник:* ' + t.source + (t.bookPage ? ', с. ' + t.bookPage : '') + (t.pdfPage ? ' (PDF ' + t.pdfPage + ')' : ''));
      lines.push('');
    }
  }

  if (loot.length) {
    lines.push('');
    lines.push('## Находки и сокровища');
    for (const item of loot) {
      lines.push('### ' + item.name + ' (' + item.kind + ')');
      if (item.appearance) lines.push('- **Внешний вид:** ' + item.appearance);
      if (item.power) lines.push('- **Свойства:** ' + item.power);
      if (item.secret) lines.push('- **Тайна / цена (для Мудреца):** ' + item.secret);
      if (item.notes) lines.push('- **Заметка:** ' + item.notes);
      if (item.source) lines.push('- *Источник:* ' + item.source);
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

function playerHandoutText(item, opts = {}) {
  const showName = opts.name !== false;
  const showKind = opts.kind !== false;
  const showAppearance = opts.appearance !== false;
  const showPower = opts.power !== false;
  const showSecret = opts.secret === true;
  const showNotes = opts.notes === true;
  const lines = [];
  if (showName) lines.push(item.name + (showKind && item.kind ? ' (' + item.kind + ')' : ''));
  else if (showKind && item.kind) lines.push(item.kind);
  if (showAppearance && item.appearance) lines.push('\nВнешний вид:\n' + item.appearance);
  if (showPower && item.power) lines.push('\nИзвестные свойства:\n' + item.power);
  if (showSecret && item.secret) lines.push('\nЦена и скрытые сведения:\n' + item.secret);
  if (showNotes && item.notes) lines.push('\nЗаметки:\n' + item.notes);
  return lines.join('\n').trim();
}
