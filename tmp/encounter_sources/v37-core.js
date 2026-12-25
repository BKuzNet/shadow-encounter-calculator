// v3.7 Core: Structured statblock line-breaks, Print Preview HTML, Bestiary Abilities Summary & Compendium Engine

const STATBLOCK_SUBLABELS = /^(?:критический\s+успех|критическая\s+удача|критический\s+провал|критпровал|успех|провал|при\s+успехе|при\s+провале|обычный\s+успех|эффект|цель|урон|бросок|дальность|область|длительность|перезарядка|примечание)$/i;

function isAttackStart(line) {
  return /^(?:Ближняя|Дальняя|Особая|Безоружная|Естественная)\s+атака(?![А-ЯЁа-яё])/i.test(line) || /^Атака\s*[—–-]/i.test(line);
}

function extractEntryTitle(str) {
  const s = String(str || '').trim();
  const idx = s.indexOf(':');
  if (idx < 2 || idx > 110) return null;
  const head = s.slice(0, idx).trim();
  if (!head || /\.\s/.test(head)) return null;
  if (!/^[А-ЯЁA-Z0-9«"]/.test(head)) return null;
  // Disallow full sentences mistakenly containing a colon
  const wordCount = head.split(/\s+/).length;
  if (!isAttackStart(head) && wordCount > 8) return null;
  return { title: head, body: s.slice(idx + 1).trim() };
}

function splitStatblockEntries(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [];
  const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);

  // Step 1: Merge soft-wrapped PDF lines while preserving true ability boundaries
  const blocks = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!blocks.length) {
      blocks.push(line);
      continue;
    }
    const prev = blocks[blocks.length - 1];
    const prevEndsIncomplete = /[,:;(\[—–\-]$/.test(prev) || /(?:^|\s)(?:с|и|в|на|от|до|по|к|из|или|за|при|под|над|без|против|для|как|что|если|когда|пока|чтобы|1|2|3|4|5)\s*$/i.test(prev);

    let startsNew = false;
    if (!prevEndsIncomplete && !/^\(/.test(line)) {
      if (isAttackStart(line)) {
        startsNew = true;
      } else {
        // Check if this line (or combined with next line for wrapped titles like "Исцелить раненого\n(Магическое):") starts a named entry
        const direct = extractEntryTitle(line);
        const combined = !direct && i + 1 < rawLines.length ? extractEntryTitle(line + ' ' + rawLines[i + 1]) : null;
        const candidate = direct || (combined && /^[А-ЯЁ]/.test(line) && line.length <= 50 && !/[.!?]$/.test(line) ? combined : null);
        if (candidate && !STATBLOCK_SUBLABELS.test(candidate.title)) {
          // Only start new if previous line ended cleanly (sentence end, closing paren, digit, or statblock header)
          if (/[.!?)»"\d]$/.test(prev) || /:$/.test(line) || direct) {
            startsNew = true;
          }
        }
      }
    }

    if (startsNew) blocks.push(line);
    else blocks[blocks.length - 1] = prev + ' ' + line;
  }

  // Step 2: Split inline-merged abilities inside a single paragraph (e.g., "(2к6). Исцелить раненого (Магическое): ...")
  const splitAll = [];
  const inlineSplitRe = /([.!?)])\s+(?=(?:Ближняя|Дальняя|Особая)\s+атака(?![А-ЯЁа-яё])|[А-ЯЁ][А-ЯЁа-яё\-]+(?:\s+[А-ЯЁа-яё\-]+){0,4}(?:\s*\((?:Магическ[а-яё]+|Перезарядка[^)]*)\))?:\s)/g;
  for (const blk of blocks) {
    const pieces = blk.replace(/\s+/g, ' ').trim().split(inlineSplitRe);
    // Re-attach captured punctuation delimiter to previous piece
    const rebuilt = [];
    for (let i = 0; i < pieces.length; i++) {
      const part = pieces[i];
      if (i % 2 === 1) {
        if (rebuilt.length) rebuilt[rebuilt.length - 1] += part;
      } else if (part && part.trim()) {
        const trimmed = part.trim();
        const cand = extractEntryTitle(trimmed);
        if (rebuilt.length && cand && STATBLOCK_SUBLABELS.test(cand.title)) {
          rebuilt[rebuilt.length - 1] += ' ' + trimmed;
        } else {
          rebuilt.push(trimmed);
        }
      }
    }
    for (const r of rebuilt) splitAll.push(r);
  }

  // Step 3: Parse each entry into { title, body, raw }
  return splitAll.map(entry => {
    const parsed = extractEntryTitle(entry);
    if (parsed && !STATBLOCK_SUBLABELS.test(parsed.title)) {
      return { title: parsed.title, body: parsed.body, raw: entry };
    }
    return { title: '', body: entry, raw: entry };
  });
}

function highlightSublabelsHTML(html) {
  return html.replace(/(^|[.!?)]\s+)(Критический успех|Критическая удача|Критический провал|Критпровал|При успехе|При провале|Успех|Провал):/g, '$1<strong class="sb-sub">$2:</strong>');
}

function formatStatblockHTML(raw, opts = {}) {
  const interactive = Boolean(opts.interactive);
  const maxChars = typeof opts.maxChars === 'number' && opts.maxChars > 0 ? opts.maxChars : 0;
  const entryClass = opts.entryClass || 'sb-entry';
  const entries = splitStatblockEntries(raw);
  if (!entries.length) return '';

  let used = 0;
  const out = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    let body = e.body;
    let truncated = false;
    if (maxChars) {
      const titleLen = e.title ? e.title.length + 2 : 0;
      const remain = maxChars - used - titleLen;
      if (remain < 24 && out.length > 0) {
        out.push('<div class="' + entryClass + ' sb-more">… ещё ' + (entries.length - i) + '</div>');
        break;
      }
      if (body.length > remain && remain > 16) {
        body = body.slice(0, remain - 1).trimEnd() + '…';
        truncated = true;
      }
      used += titleLen + body.length;
    }
    const bodyHtml = interactive && typeof annotateInteractiveText === 'function'
      ? highlightSublabelsHTML(annotateInteractiveText(body))
      : highlightSublabelsHTML(esc(body));
    if (e.title) {
      out.push('<div class="' + entryClass + '"><strong class="sb-title">' + esc(e.title) + ':</strong> ' + bodyHtml + '</div>');
    } else {
      out.push('<div class="' + entryClass + '">' + bodyHtml + '</div>');
    }
    if (truncated) break;
  }
  return out.join('');
}

function monsterAbilitiesBadgeText(m) {
  const parts = [];
  const a = splitStatblockEntries(m?.действия || '').length;
  const t = splitStatblockEntries(m?.свойства || '').length;
  const r = splitStatblockEntries(m?.реакции || '').length;
  const e = splitStatblockEntries(m?.конец_раунда || '').length;
  if (a) parts.push(a + ' ' + (a === 1 ? 'действие' : a <= 4 ? 'действия' : 'действий'));
  if (t) parts.push(t + ' ' + (t === 1 ? 'свойство' : t <= 4 ? 'свойства' : 'свойств'));
  if (r) parts.push(r + ' ' + (r === 1 ? 'реакция' : r <= 4 ? 'реакции' : 'реакций'));
  if (e) parts.push('конец раунда');
  return parts.length ? parts.join(' · ') : 'только базовые статы';
}

function monsterStatblockSectionsHTML(m, opts = {}) {
  const interactive = Boolean(opts.interactive);
  const compact = Boolean(opts.compact);
  const maxChars = opts.maxChars || 0;
  const parts = [];

  const misc = ['языки', 'чувства', 'невосприимчивость']
    .filter(k => m[k] && !(m.свойства || '').toLowerCase().includes(k + ':'))
    .map(k => '<span><b>' + esc(k[0].toUpperCase() + k.slice(1)) + ':</b> ' + esc(m[k]) + '</span>');
  if (misc.length) parts.push('<div class="sb-misc">' + misc.join(' · ') + '</div>');

  if (!compact && m.описание) {
    parts.push('<div class="sb-desc">' + esc(m.описание) + '</div>');
  }

  for (const [field, label] of [
    ['свойства', 'Свойства и таланты'],
    ['действия', 'Действия'],
    ['реакции', 'Реакции'],
    ['конец_раунда', 'Конец раунда']
  ]) {
    if (!m[field]) continue;
    parts.push('<div class="sb-section"><div class="sb-section-head">' + label + '</div>' +
      formatStatblockHTML(m[field], { interactive, maxChars }) + '</div>');
  }

  if (compact && m.описание) {
    parts.push('<div class="sb-desc sb-desc-compact">' + esc(briefText(m.описание, 260)) + '</div>');
  }
  if (!parts.length && m.полный_статблок) {
    parts.push('<div class="sb-section">' + formatStatblockHTML(m.полный_статблок, { interactive, maxChars }) + '</div>');
  }
  if (m.примечание) {
    parts.push('<div class="notice" style="margin-top:8px">' + esc(m.примечание) + '</div>');
  }
  return parts.join('');
}

// Structured printable scene with clean per-attack line breaks (optionally full text or compact)
function printableSceneStructured(s, opts = {}) {
  const fullTextMode = opts.fullText !== false;
  const withConditions = opts.withConditions !== false;
  const analysis = waveAnalysis(s);
  const brief = normalizedBrief(s.sceneBrief);
  const traps = normalizedTraps(s.traps);
  const loot = normalizedLootList(s.loot, 50);
  const allies = normalizedAllies(s.allies);

  const limits = fullTextMode
    ? { traits: 0, actions: 0, reactions: 0, end: 0 }
    : { traits: 240, actions: 480, reactions: 220, end: 180 };

  const renderMonster = (e, extraBadge = '') => {
    const m = e.monster;
    const title = enemyDisplayName(e);
    const baseNote = e.customName && e.customName.trim() && e.customName.trim() !== m.название ? ' (база: ' + m.название + ')' : '';
    const modNote = e.modKey && e.modKey !== 'normal' ? ' · ' + (e.modKey === 'weak' ? 'Ослабленный' : 'Ветеран') : '';
    return '<article class="print-monster">' +
      '<h3>' + esc(title + baseNote) + ' × ' + e.count + ' <small>' +
      (extraBadge ? esc(extraBadge) + ' · ' : '') +
      'Сложность ' + (m.сложность === '' ? '?' : num(m.сложность)) +
      (e.manualDifficulty ? ' (ручная; исходная ' + esc(e.originalDifficulty) + ')' : '') +
      esc(modNote) +
      '; Защита ' + esc(m.защита || '-') + '; Здоровье ' + esc(m.здоровье || '-') + '</small></h3>' +
      '<p class="print-stats-line">Сила ' + esc(m.сила || '-') + ' · Ловкость ' + esc(m.ловкость || '-') + ' · Интеллект ' + esc(m.интеллект || '-') + ' · Воля ' + esc(m.воля || '-') + ' · Размер ' + esc(m.размер || '-') + ' · Скорость ' + esc(m.скорость || '-') + '</p>' +
      (m.свойства ? '<div class="print-block"><div class="print-block-label">Свойства и таланты:</div>' + formatStatblockHTML(m.свойства, { maxChars: limits.traits, entryClass: 'print-entry' }) + '</div>' : '') +
      (m.действия ? '<div class="print-block"><div class="print-block-label">Действия:</div>' + formatStatblockHTML(m.действия, { maxChars: limits.actions, entryClass: 'print-entry' }) + '</div>' : '') +
      (m.реакции ? '<div class="print-block"><div class="print-block-label">Реакции:</div>' + formatStatblockHTML(m.реакции, { maxChars: limits.reactions, entryClass: 'print-entry' }) + '</div>' : '') +
      (m.конец_раунда ? '<div class="print-block"><div class="print-block-label">Конец раунда:</div>' + formatStatblockHTML(m.конец_раунда, { maxChars: limits.end, entryClass: 'print-entry' }) + '</div>' : '') +
      '<p class="print-source">' + esc(m.источник || 'Свой монстр') + (m.страница_книги ? ' · с. ' + esc(m.страница_книги) : '') + (m.страница_pdf ? ' · PDF ' + esc(m.страница_pdf) : '') + '</p>' +
      '</article>';
  };

  let html = '<h1>' + esc(s.name || 'Памятка сцены') + '</h1>' +
    '<p>' + esc(PROFILES[s.profile].name) + ' · ' + s.party.map(r => rankNames[r.rank] + ' × ' + r.count).join(', ') + ' · общая сумма ' + num(totalCost(s.enemies)) + ' оч.</p>' +
    (s.notes ? '<p>' + esc(s.notes) + '</p>' : '') +
    analysis.map(w => '<section class="print-wave"><h2>' + esc(s.waveMode === 'waves' ? w.name : 'Состав') + ' · ' + num(w.rating.total) + ' оч. · ' + esc(w.rating.label) + '</h2>' + (w.trigger ? '<p>' + esc(w.trigger) + '</p>' : '') + w.enemies.map(e => renderMonster(e)).join('') + '</section>').join('');

  if (brief.goal || brief.tactics || brief.terrain) {
    html += '<section class="print-wave"><h2>План сцены</h2>' +
      (brief.goal ? '<p><b>Цель:</b> ' + esc(brief.goal) + '</p>' : '') +
      (brief.tactics ? '<p><b>Тактика и мораль:</b> ' + esc(brief.tactics) + '</p>' : '') +
      (brief.terrain ? '<p><b>Поле боя:</b> ' + esc(brief.terrain) + '</p>' : '') + '</section>';
  }
  if (allies.length) {
    html += '<section class="print-wave"><h2>Союзники и третья сторона</h2>' +
      allies.map(a => renderMonster(a, a.side === 'ally' ? 'Союзник героев' : 'Третья сторона')).join('') + '</section>';
  }
  if (traps.length) {
    html += '<section class="print-wave"><h2>Ловушки, опасности и условия</h2>' +
      traps.map(t => '<article class="print-monster"><h3>' + esc(t.name) + ' <small>' + esc(t.categoryLabel) + ' · ' + esc(LETHALITY_LABELS[t.lethality] || '') + '</small></h3><p>' + esc(t.text) + '</p><p class="print-source">' + esc(t.source) + (t.bookPage ? ' · с. ' + esc(t.bookPage) : '') + (t.pdfPage && t.pdfPage !== t.bookPage ? ' · PDF ' + esc(t.pdfPage) : '') + '</p></article>').join('') + '</section>';
  }
  if (loot.length) {
    html += '<section class="print-wave"><h2>Находки и сокровища</h2>' +
      loot.map(item => '<article class="print-monster"><h3>' + esc(item.name) + ' <small>' + esc(item.kind) + '</small></h3>' +
        (item.appearance ? '<p><b>Вид:</b> ' + esc(item.appearance) + '</p>' : '') +
        (item.power ? '<p><b>Свойства:</b> ' + esc(item.power) + '</p>' : '') +
        (item.secret ? '<p><b>Тайна / цена (Мудрецу):</b> ' + esc(item.secret) + '</p>' : '') +
        (item.source ? '<p class="print-source">' + esc(item.source) + '</p>' : '') + '</article>').join('') + '</section>';
  }
  if (withConditions) {
    const matched = extractConditionsInScene(s);
    if (matched.length) {
      html += '<section class="print-wave"><h2>Шпаргалка состояний сцены</h2>' +
        matched.map(c => '<p><b>' + esc(c.name) + '</b> (с. ' + esc(c.page) + '): ' + esc(c.shortText) + '</p>').join('') + '</section>';
    }
  }
  html += '<p class="print-foot">' + (fullTextMode ? 'Полная памятка сцены с переносом атак и способностей на отдельные строки. ' : 'Сокращённая памятка: многоточие обозначает сокращение. ') + (s.waveMode === 'waves' ? 'Для раздельных волн общая сумма не равна оценке единовременного состава. ' : '') + 'Мера опасности v3.7.</p>';
  return html;
}

function printableSingleMonster(m) {
  return '<div class="print-single-monster">' +
    '<h1>' + esc(m.название) + '</h1>' +
    '<p><b>' + esc(m.дескрипторы || 'Существо') + '</b> · Сложность ' + (m.сложность === '' ? '?' : num(m.сложность)) + ' · Защита ' + esc(m.защита || '-') + ' · Здоровье ' + esc(m.здоровье || '-') + '</p>' +
    '<p class="print-stats-line">Сила ' + esc(m.сила || '-') + ' · Ловкость ' + esc(m.ловкость || '-') + ' · Интеллект ' + esc(m.интеллект || '-') + ' · Воля ' + esc(m.воля || '-') + ' · Размер ' + esc(m.размер || '-') + ' · Скорость ' + esc(m.скорость || '-') + '</p>' +
    (m.описание ? '<p>' + esc(m.описание) + '</p>' : '') +
    (m.свойства ? '<div class="print-block"><div class="print-block-label">Свойства и таланты</div>' + formatStatblockHTML(m.свойства, { entryClass: 'print-entry' }) + '</div>' : '') +
    (m.действия ? '<div class="print-block"><div class="print-block-label">Действия</div>' + formatStatblockHTML(m.действия, { entryClass: 'print-entry' }) + '</div>' : '') +
    (m.реакции ? '<div class="print-block"><div class="print-block-label">Реакции</div>' + formatStatblockHTML(m.реакции, { entryClass: 'print-entry' }) + '</div>' : '') +
    (m.конец_раунда ? '<div class="print-block"><div class="print-block-label">Конец раунда</div>' + formatStatblockHTML(m.конец_раунда, { entryClass: 'print-entry' }) + '</div>' : '') +
    '<p class="print-source">' + esc(m.источник || 'Свой монстр') + (m.страница_книги ? ' · с. ' + esc(m.страница_книги) : '') + (m.страница_pdf ? ' · PDF ' + esc(m.страница_pdf) : '') + '</p>' +
    '</div>';
}

function buildStandalonePrintHtml(title, bodyHtml) {
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>' + esc(title || 'Памятка сцены') + '</title><style>' +
    'body{font:10.5pt/1.4 Arial,Helvetica,sans-serif;color:#111;background:#fff;max-width:860px;margin:20px auto;padding:0 16px}' +
    'h1{font:20pt Georgia,serif;margin:0 0 6px}h2{font:13pt Georgia,serif;margin:14px 0 6px;border-bottom:1px solid #666;padding-bottom:2px}h3{font-size:11pt;margin:0 0 4px}small{font-weight:400;color:#444}' +
    '.print-monster{break-inside:avoid;padding:8px 0;border-bottom:1px solid #ccc}.print-stats-line{color:#333;margin:3px 0 6px}' +
    '.print-block{margin:5px 0}.print-block-label{font-weight:700;font-size:9.2pt;text-transform:uppercase;letter-spacing:.04em;color:#333;margin-bottom:2px}' +
    '.print-entry{margin:3px 0 3px 10px;text-indent:-10px}.sb-title,.sb-sub{font-weight:700}' +
    '.print-source,.print-foot{font-size:8pt;color:#555;margin-top:6px}' +
    '.screen-table{width:100%;border-collapse:collapse;font-size:9pt}.screen-table th,.screen-table td{border:1px solid #888;padding:4px 6px;text-align:left;vertical-align:top}.screen-table th{background:#eee}' +
    '.print-cut-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.print-cut-card{border:1px solid #888;border-radius:6px;padding:8px;break-inside:avoid}' +
    '@media print{body{margin:0;max-width:none;padding:0}}' +
    '</style></head><body>' + bodyHtml + '</body></html>';
}

function monsterToCleanText(m) {
  const lines = [
    m.название + ' (Сложность ' + (m.сложность === '' ? '?' : num(m.сложность)) + ')',
    m.дескрипторы || '',
    'Защита ' + (m.защита || '-') + ' | Здоровье ' + (m.здоровье || '-') + ' | Размер ' + (m.размер || '-') + ' | Скорость ' + (m.скорость || '-'),
    'Сила ' + (m.сила || '-') + ' | Ловкость ' + (m.ловкость || '-') + ' | Интеллект ' + (m.интеллект || '-') + ' | Воля ' + (m.воля || '-')
  ].filter(Boolean);
  for (const [field, label] of [['свойства', 'СВОЙСТВА'], ['действия', 'ДЕЙСТВИЯ'], ['реакции', 'РЕАКЦИИ'], ['конец_раунда', 'КОНЕЦ РАУНДА']]) {
    const entries = splitStatblockEntries(m[field] || '');
    if (!entries.length) continue;
    lines.push('', label);
    for (const e of entries) lines.push('- ' + (e.title ? e.title + ': ' + e.body : e.body));
  }
  if (m.описание) lines.push('', 'ОПИСАНИЕ', m.описание);
  lines.push('', 'Источник: ' + (m.источник || 'Свой монстр') + (m.страница_книги ? ', с. ' + m.страница_книги : '') + (m.страница_pdf ? ' (PDF ' + m.страница_pdf + ')' : ''));
  return lines.join('\n');
}

function filterCompendiumList(catalog, opts = {}) {
  const q = String(opts.query || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
  const src = opts.source || '';
  const type = opts.type || '';
  const biome = opts.biome || '';
  const role = opts.role || '';
  const risk = opts.risk || '';
  const minCost = opts.minCost !== undefined && opts.minCost !== '' ? Number(opts.minCost) : null;
  const maxCost = opts.maxCost !== undefined && opts.maxCost !== '' ? Number(opts.maxCost) : null;
  const sort = opts.sort || 'name';

  const list = (catalog || []).filter(m => {
    if (src && (m.источник || 'Свой монстр') !== src) return false;
    if (type) {
      const tags = (m.дескрипторы || '').toLocaleLowerCase('ru').split(/[,·•]/).map(x => x.trim());
      if (!tags.includes(type)) return false;
    }
    if (biome && !inferMonsterBiomes(m).includes(biome)) return false;
    if (role && !inferMonsterRoles(m).includes(role)) return false;
    if (risk && !riskTags(m).some(r => r.key === risk)) return false;
    if (minCost !== null && Number.isFinite(minCost) && (m.сложность === '' || m.сложность < minCost)) return false;
    if (maxCost !== null && Number.isFinite(maxCost) && (m.сложность === '' || m.сложность > maxCost)) return false;
    if (q) {
      const hay = [m.название, m.дескрипторы, m.описание, m.свойства, m.действия, m.реакции, m.конец_раунда, m.источник]
        .join(' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const statNum = v => { const m = String(v || '').match(/\d+/); return m ? Number(m[0]) : -1; };
  const costNum = v => (typeof v === 'number' && Number.isFinite(v)) ? v : 999999;

  list.sort((a, b) => {
    if (sort === 'cost-asc') return costNum(a.сложность) - costNum(b.сложность) || a.название.localeCompare(b.название, 'ru');
    if (sort === 'cost-desc') return (costNum(b.сложность) === 999999 ? -1 : costNum(b.сложность)) - (costNum(a.сложность) === 999999 ? -1 : costNum(a.сложность)) || a.название.localeCompare(b.название, 'ru');
    if (sort === 'hp-desc') return statNum(b.здоровье) - statNum(a.здоровье) || a.название.localeCompare(b.название, 'ru');
    if (sort === 'def-desc') return statNum(b.защита) - statNum(a.защита) || a.название.localeCompare(b.название, 'ru');
    return a.название.localeCompare(b.название, 'ru');
  });
  return list;
}

if (typeof module !== 'undefined') {
  Object.assign(module.exports, {
    splitStatblockEntries,
    formatStatblockHTML,
    monsterAbilitiesBadgeText,
    monsterStatblockSectionsHTML,
    printableSceneStructured,
    printableSingleMonster,
    buildStandalonePrintHtml,
    monsterToCleanText,
    filterCompendiumList
  });
}
