// v3.5 Core: Conditions, Dice Roller, Biomes & Tactical Roles, Allies, Quick Modifiers, Rank Treasure, URL Hash Share, Monster Cards Print
const CONDITIONS_DATA = __CONDITIONS_DATA__;
const TREASURE_CATALOG = __TREASURE_CATALOG__;

// Add terrain category to TRAP_CATEGORIES
if (!TRAP_CATEGORIES.some(c => c.key === 'terrain')) {
  TRAP_CATEGORIES.push({key: 'terrain', label: 'Поле боя и окружение'});
}

// --- 1. Interactive Conditions & Dice Roller ---
const CONDITION_REGEX_LIST = CONDITIONS_DATA.map(c => ({
  id: c.id,
  name: c.name,
  re: new RegExp('(^|[^А-Яа-яЁёA-Za-z0-9_])(' + c.pattern + ')(?![А-Яа-яЁёA-Za-z0-9_])', 'gi')
}));

function rollDiceFormula(expr, roll = itemDie) {
  const clean = String(expr || '').toLowerCase().replace(/\s+/g, '').replace(/−/g, '-');
  const m = clean.match(/^(\d*)([кd])(\d+)([+-]\d+)?$/i);
  if (!m) return null;
  const count = Math.min(30, Math.max(1, m[1] ? Number(m[1]) : 1));
  const sides = Math.min(100, Math.max(2, Number(m[3])));
  const bonus = m[4] ? Number(m[4]) : 0;
  const rolls = [];
  for (let i = 0; i < count; i++) rolls.push(roll(sides));
  const total = rolls.reduce((a, b) => a + b, 0) + bonus;
  return {expr: (m[1] || '') + 'к' + sides + (bonus ? (bonus > 0 ? '+' + bonus : String(bonus)) : ''), rolls, bonus, total};
}

function annotateInteractiveText(raw) {
  let html = esc(raw || '');
  if (!html) return '';
  // 1. Dice formulas (e.g. 2к6, к20, 1к6 + 2, 3к6-1)
  html = html.replace(/(^|[^А-Яа-яЁёA-Za-z0-9])(\d{0,2}к(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d{1,2})?)(?![А-Яа-яЁёA-Za-z0-9])/gi, (all, pre, dice) => {
    return pre + '<button type="button" class="dice-link" data-dice="' + esc(dice.replace(/\s+/g, '')) + '" title="Бросить ' + esc(dice) + '">' + dice + '</button>';
  });
  // 2. Conditions (only in plain text segments outside HTML tags)
  const parts = html.split(/(<[^>]+>)/g);
  let insideBtn = false;
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i];
    if (seg.startsWith('<')) {
      if (/^<button\b/i.test(seg)) insideBtn = true;
      else if (/^<\/button>/i.test(seg)) insideBtn = false;
      continue;
    }
    if (insideBtn || !seg) continue;
    let out = seg;
    for (const c of CONDITION_REGEX_LIST) {
      out = out.replace(c.re, (match, pre, word) => pre + '\u0001' + c.id + '\u0002' + word + '\u0003');
    }
    parts[i] = out.replace(/\u0001([^\u0002]+)\u0002([^\u0003]+)\u0003/g, (_, id, word) =>
      '<button type="button" class="term-link" data-cond-id="' + esc(id) + '" title="Правило состояния">' + word + '</button>'
    );
  }
  return parts.join('');
}

function extractConditionsInScene(s) {
  const texts = [];
  for (const e of (s.enemies || [])) {
    const m = e.monster || {};
    texts.push(m.свойства || '', m.действия || '', m.реакции || '', m.конец_раунда || '');
  }
  for (const a of normalizedAllies(s.allies)) {
    const m = a.monster || {};
    texts.push(m.свойства || '', m.действия || '', m.реакции || '');
  }
  for (const t of normalizedTraps(s.traps)) texts.push(t.text || '');
  const blob = texts.join(' ');
  const found = [];
  for (const c of CONDITIONS_DATA) {
    const re = new RegExp('(^|[^А-Яа-яЁё])(' + c.pattern + ')(?![А-Яа-яЁё])', 'i');
    if (re.test(blob)) found.push(c);
  }
  return found;
}

// --- 2. Biomes & Tactical Roles (auto-inferred with optional CSV overrides) ---
const BIOME_OPTIONS = [
  {key: 'city', label: 'Город и поселения'},
  {key: 'dungeon', label: 'Подземелья и руины'},
  {key: 'forest', label: 'Лес и чаща'},
  {key: 'swamp', label: 'Болота и топи'},
  {key: 'mountains', label: 'Горы и холмы'},
  {key: 'plains', label: 'Равнины и дороги'},
  {key: 'water', label: 'Вода и побережье'},
  {key: 'otherworldly', label: 'Иные планы и скверна'}
];
const ROLE_OPTIONS = [
  {key: 'brute', label: 'Ближний бой / силач'},
  {key: 'skirmisher', label: 'Быстрый / засадник'},
  {key: 'ranged', label: 'Стрелок / дальний бой'},
  {key: 'caster', label: 'Заклинатель'},
  {key: 'controller', label: 'Контроль и помехи'},
  {key: 'support', label: 'Поддержка / лидер'}
];

const BIOME_STEMS = {
  city: /город|поселен|улиц|таверн/,
  dungeon: /подзем|руин|пещер|гробниц|склеп/,
  forest: /лес|чащ|рощ/,
  swamp: /болот|топ|трясин/,
  mountains: /гор|холм|скал/,
  plains: /равнин|дорог|степ|пол/,
  water: /вод|мор|реч|озер|побереж/,
  otherworldly: /ин|план|скверн|бездн|ад/
};
const ROLE_STEMS = {
  brute: /ближн|силач|танк|воин/,
  skirmisher: /быстр|засад|развед|убийц/,
  ranged: /стрел|дальн|лучник/,
  caster: /заклинат|маг|жрец|ведьм/,
  controller: /контрол|помех|оглуш/,
  support: /поддерж|лидер|вожак|лекар/
};

function inferMonsterBiomes(m) {
  if (m && typeof m.биом === 'string' && m.биом.trim()) {
    const raw = m.биом.toLocaleLowerCase('ru');
    const custom = BIOME_OPTIONS.filter(b => raw.includes(b.key) || BIOME_STEMS[b.key].test(raw)).map(b => b.key);
    if (custom.length) return custom;
  }
  const text = [m?.название, m?.дескрипторы, m?.источник, m?.скорость, m?.описание, m?.свойства].join(' ').toLocaleLowerCase('ru');
  const out = new Set();
  if (/город|страж|бандит|разбойник|культист|жрец|преступник|простолюдин|плут|наёмник|солдат|рыцарь|трактир|торгов|воришк|goblin city|город гоблинов/.test(text)) out.add('city');
  if (/подзем|гробниц|катакомб|руин|склеп|пещер|нежить|скелет|зомби|муми|призрак|привиден|гуль|лич|вампир|горгуль|слизь|троглодит|кобольд|дварф|механикал|статуя|заводн|паук|аттеркоп/.test(text)) out.add('dungeon');
  if (/лес|фея|фей|друид|леший|спригган|дриад|волк|медвед|олень|паук|аттеркоп|вудвос|единорог|эльф|гоблин|хобгоблин|багбир|пикси|спрайт|дерев/.test(text)) out.add('forest');
  if (/болот|топ|трясин|лягуш|ящеролюд|гидра|слиз|карга|тролль|плесен|гриб|фунген|келпи/.test(text)) out.add('swamp');
  if (/гор|холм|скал|великан|огр|циклоп|дракон|виверн|гарпи|мантикор|грифон|тролль|орк|камен/.test(text)) out.add('mountains');
  if (/равнин|дорог|степ|всадник|конь|лошад|кентавр|бандит|налётчик|разведчик|волк|варг|орк|гоблин|зверь/.test(text)) out.add('plains');
  if (/вод|море|морск|речн|озер|берег|плаван|рыб|кракен|тритон|ундин|левиафан|пират|корабл|акул|щупальц/.test(text)) out.add('water');
  if (/демон|дьявол|ангел|серафим|ад|бездн|пустот|ужас|иномир|элементал|дух|тень|божеств|дэва|имп|камбион|ктулиан/.test(text)) out.add('otherworldly');
  if (!out.size) out.add('dungeon');
  return [...out];
}

function inferMonsterRoles(m) {
  if (m && typeof m.роль === 'string' && m.роль.trim()) {
    const raw = m.роль.toLocaleLowerCase('ru');
    const custom = ROLE_OPTIONS.filter(r => raw.includes(r.key) || ROLE_STEMS[r.key].test(raw)).map(r => r.key);
    if (custom.length) return custom;
  }
  const acts = [m?.свойства, m?.действия, m?.реакции, m?.конец_раунда].join(' ').toLocaleLowerCase('ru');
  const nameDesc = [m?.название, m?.дескрипторы].join(' ').toLocaleLowerCase('ru');
  const out = new Set();
  if (isCaster(m)) out.add('caster');
  if (/дальняя атака|лук|арбалет|праща|дротик|копьё \(метат|метательн|выстрел|плевок|луч/.test(acts)) out.add('ranged');
  const tags = riskTags(m).map(t => t.key);
  if (tags.includes('control') || tags.includes('stun') || /обездвиж|испуган|ослепл|растерян|ослаблен|замедл|паутин|проклят/.test(acts)) out.add('controller');
  if (/исцел|союзник|вдохнов|призыв|командир|вожак|жрец|шаман|лидер|благослов|преимуществ.*союз/.test(acts + ' ' + nameDesc)) out.add('support');
  const spdMatch = String(m?.скорость || '').match(/\d+/);
  const spd = spdMatch ? Number(spdMatch[0]) : 5;
  if (spd >= 7 || /полёт|невидим|скрытн|неуловим|телепорт|прыжок|засад|разведчик|убийц|плут/.test(acts + ' ' + nameDesc)) out.add('skirmisher');
  const hpMatch = String(m?.здоровье || '').match(/\d+/);
  const hp = hpMatch ? Number(hpMatch[0]) : 0;
  if (/ближняя атака/.test(acts) && (hp >= 25 || !out.size)) out.add('brute');
  if (!out.size) out.add('brute');
  return [...out];
}

// --- 3. Allies & Third Party ---
function normalizedAllies(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const a of list) {
    if (!a || !validMonster(a.monster)) continue;
    const count = Number.isInteger(a.count) ? Math.min(999, Math.max(1, a.count)) : 1;
    const side = a.side === 'third' ? 'third' : 'ally';
    const customName = typeof a.customName === 'string' ? a.customName.trim().slice(0, 120) : '';
    out.push({
      id: typeof a.id === 'string' && a.id ? a.id : ('al-' + a.monster.id + '-' + side),
      monster: clone(a.monster),
      count,
      side,
      ...(customName ? {customName} : {})
    });
    if (out.length >= 50) break;
  }
  return out;
}

function allyBalanceSummary(s) {
  const allies = normalizedAllies(s.allies);
  const allyRows = allies.filter(a => a.side === 'ally');
  const thirdRows = allies.filter(a => a.side === 'third');
  const allyCost = totalCost(allyRows);
  const thirdCost = totalCost(thirdRows);
  const enemyCost = totalCost(s.waveMode === 'waves' ? s.enemies.filter(e => e.waveId === s.activeWave) : s.enemies);
  const netEnemyLoad = Math.max(0, Math.round((enemyCost - allyCost) * 2) / 2);
  return {
    allyCount: allyRows.reduce((n, a) => n + a.count, 0),
    thirdCount: thirdRows.reduce((n, a) => n + a.count, 0),
    allyCost,
    thirdCost,
    enemyCost,
    netEnemyLoad
  };
}

// --- 4. Quick Scene Modifiers (Weak / Veteran) & 1-Click Collapse to Mob ---
const MONSTER_MODIFIERS = {
  normal: {key: 'normal', label: 'Обычный (по книге)', costMul: 1, hpMul: 1, defDelta: 0},
  weak: {key: 'weak', label: 'Ослабленный / раненый (−25% Зд, −1 Защ, ×0,75)', costMul: 0.75, hpMul: 0.75, defDelta: -1},
  veteran: {key: 'veteran', label: 'Ветеран / вожак (+35% Зд, +1 Защ, ×1,5)', costMul: 1.5, hpMul: 1.35, defDelta: 1}
};

function adjustStatNumber(str, delta, mul = 1) {
  const s = String(str || '').trim();
  const m = s.match(/^(\d+)([\s\S]*)$/);
  if (!m) return s;
  const base = Number(m[1]);
  const next = Math.max(1, Math.round(base * mul) + delta);
  return String(next) + m[2];
}

function applyMonsterModifier(entry, modKey) {
  const key = Object.hasOwn(MONSTER_MODIFIERS, modKey) ? modKey : 'normal';
  const next = clone(entry);
  const base = next.baseMonster ? clone(next.baseMonster) : clone(next.monster);
  if (key === 'normal') {
    next.monster = base;
    delete next.baseMonster;
    delete next.modKey;
    if (next.modManualCost) {
      delete next.manualDifficulty;
      delete next.originalDifficulty;
      delete next.modManualCost;
    }
    return next;
  }
  const mod = MONSTER_MODIFIERS[key];
  next.baseMonster = base;
  next.modKey = key;
  next.monster = clone(base);
  if (base.здоровье) next.monster.здоровье = adjustStatNumber(base.здоровье, 0, mod.hpMul);
  if (base.защита) next.monster.защита = adjustStatNumber(base.защита, mod.defDelta, 1);
  if (typeof base.сложность === 'number' && Number.isFinite(base.сложность)) {
    const newCost = Math.max(0.5, Math.round(base.сложность * mod.costMul * 2) / 2);
    next.originalDifficulty = base.сложность;
    next.monster.сложность = newCost;
    next.manualDifficulty = true;
    next.modManualCost = true;
  }
  return next;
}

function collapseToMobEntry(entry, catalog) {
  const mobs = (catalog || []).filter(m => /толп/i.test(m.название) && typeof m.сложность === 'number').sort((a, b) => a.сложность - b.сложность);
  if (!mobs.length) return null;
  const targetCost = (typeof entry.monster.сложность === 'number' ? entry.monster.сложность : 1) * entry.count;
  let best = mobs[0], bestDiff = Math.abs(mobs[0].сложность - targetCost);
  for (const m of mobs) {
    const d = Math.abs(m.сложность - targetCost);
    if (d < bestDiff) { best = m; bestDiff = d; }
  }
  const count = Math.max(1, Math.min(4, Math.round(targetCost / best.сложность)));
  return {
    monster: clone(best),
    count,
    locked: Boolean(entry.locked),
    waveId: entry.waveId,
    customName: 'Толпа: ' + enemyDisplayName(entry) + ' (вместо ×' + entry.count + ')'
  };
}

// --- 5. Rank-Based Regular Treasure Generator («Тайны», с. 50 / PDF 51) ---
const TREASURE_TIERS = {
  novice: {label: 'Новичок (1–2 ур.)', meager: [0.5, 1], average: [1, 2], generous: [2, 5]},
  expert: {label: 'Эксперт (3–6 ур.)', meager: [1, 2], average: [2, 5], generous: [5, 10]},
  master: {label: 'Мастер (7–10 ур.)', meager: [5, 10], average: [10, 20], generous: [20, 40]}
};
const TREASURE_GENEROSITY = {meager: 'Скудные', average: 'Средние', generous: 'Щедрые'};

function formatCoinsFromCopper(cp, rank) {
  const totalCp = Math.max(0, Math.round(cp));
  if (!totalCp) return 'Без монет (вся награда в предметах)';
  // On novice tier, show more silver and copper as advised on Secrets p. 50
  if (rank === 'novice') {
    const gp = Math.floor(totalCp / 200); // keep half in silver/copper
    const rem1 = totalCp - gp * 100;
    const sp = Math.floor(rem1 / 12);
    const remCp = rem1 - sp * 10;
    const parts = [];
    if (gp) parts.push(gp + ' зм');
    if (sp) parts.push(sp + ' см');
    if (remCp) parts.push(remCp + ' мм');
    return parts.join(', ') + ' (итого ' + num(totalCp / 100) + ' зм)';
  }
  const gp = Math.floor(totalCp / 100);
  const rem = totalCp % 100;
  const sp = Math.floor(rem / 10);
  const remCp = rem % 10;
  const parts = [];
  if (gp) parts.push(gp + ' зм');
  if (sp) parts.push(sp + ' см');
  if (remCp) parts.push(remCp + ' мм');
  return parts.join(', ');
}

function generateRankTreasure(rank, generosity, partyCount, includeItems = true, roll = itemDie) {
  const tier = TREASURE_TIERS[rank] || TREASURE_TIERS.novice;
  const range = tier[generosity] || tier.average;
  const heroes = Math.max(1, Math.min(20, Math.round(Number(partyCount) || 4)));
  // Roll per-hero gold within official book range
  const stepCount = Math.max(1, Math.round((range[1] - range[0]) * 2));
  const perHeroGold = range[0] + (roll(stepCount + 1) - 1) * 0.5;
  const totalCopper = Math.round(perHeroGold * heroes * 100);

  const pickedItems = [];
  let spentCopper = 0;
  if (includeItems && TREASURE_CATALOG.length) {
    // Official rule (Secrets p. 50): half the item's price counts toward expected treasure
    const maxItemBudget = Math.round(totalCopper * 0.65);
    const maxItems = generosity === 'generous' ? 2 : 1;
    const pool = TREASURE_CATALOG.filter(it => {
      const half = Math.round(it.copper / 2);
      if (half > maxItemBudget) return false;
      if (rank === 'novice' && it.rarity === 'Экзотическая') return false;
      return true;
    });
    const usedIds = new Set();
    for (let k = 0; k < maxItems; k++) {
      const avail = pool.filter(it => !usedIds.has(it.id) && spentCopper + Math.round(it.copper / 2) <= maxItemBudget);
      if (!avail.length) break;
      const pick = avail[roll(avail.length) - 1];
      usedIds.add(pick.id);
      pickedItems.push(pick);
      spentCopper += Math.round(pick.copper / 2);
    }
  }
  const coinsCopper = Math.max(0, totalCopper - spentCopper);
  return {
    rank,
    rankLabel: tier.label,
    generosity,
    generosityLabel: TREASURE_GENEROSITY[generosity] || 'Средние',
    heroes,
    bookRange: num(range[0]) + '–' + num(range[1]) + ' зм/герой',
    totalGold: totalCopper / 100,
    coinsText: formatCoinsFromCopper(coinsCopper, rank),
    items: pickedItems
  };
}

// --- 6. Short Shareable URL Hash (#scene=...) ---
const B64U_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function utf8ToBase64Url(str) {
  const bytes = [];
  const encoded = encodeURIComponent(str);
  for (let i = 0; i < encoded.length; i++) {
    if (encoded[i] === '%') {
      bytes.push(parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(encoded.charCodeAt(i));
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64U_CHARS[(n >> 18) & 63] + B64U_CHARS[(n >> 12) & 63] +
      (i + 1 < bytes.length ? B64U_CHARS[(n >> 6) & 63] : '') +
      (i + 2 < bytes.length ? B64U_CHARS[n & 63] : '');
  }
  return out;
}

function base64UrlToUtf8(b64u) {
  const clean = String(b64u || '').replace(/[^A-Za-z0-9\-_]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = B64U_CHARS.indexOf(clean[i]);
    const c2 = B64U_CHARS.indexOf(clean[i + 1]);
    const c3 = i + 2 < clean.length ? B64U_CHARS.indexOf(clean[i + 2]) : -1;
    const c4 = i + 3 < clean.length ? B64U_CHARS.indexOf(clean[i + 3]) : -1;
    if (c1 < 0 || c2 < 0) break;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
  }
  let pct = '';
  for (const b of bytes) pct += '%' + b.toString(16).padStart(2, '0');
  return decodeURIComponent(pct);
}

function encodeSceneHash(snap, catalog) {
  const byId = new Set((catalog || []).map(m => m.id));
  const payload = {
    v: 1,
    p: snap.profile,
    g: snap.party.map(r => [r.rank[0], r.count]),
    t: snap.target,
    s: normalizedPartyScale(snap.partyScale),
    m: snap.waveMode === 'waves' ? 'w' : 's',
    n: snap.name || '',
    nt: snap.notes || '',
    b: normalizedBrief(snap.sceneBrief),
    w: (snap.waves || []).map(w => [w.id, w.name, w.trigger || '']),
    e: (snap.enemies || []).map(e => {
      const refId = e.baseMonster ? e.baseMonster.id : e.monster.id;
      const item = {c: e.count, w: e.waveId};
      if (byId.has(refId)) item.id = refId;
      else item.cm = {id: e.monster.id, название: e.monster.название, сложность: e.monster.сложность, защита: e.monster.защита || '', здоровье: e.monster.здоровье || '', дескрипторы: e.monster.дескрипторы || '', действия: e.monster.действия || ''};
      if (e.locked) item.l = 1;
      if (e.customName) item.cn = e.customName;
      if (e.modKey && e.modKey !== 'normal') item.mk = e.modKey;
      else if (e.manualDifficulty) item.md = e.monster.сложность;
      return item;
    }),
    a: normalizedAllies(snap.allies).map(a => ({id: byId.has(a.monster.id) ? a.monster.id : null, cm: byId.has(a.monster.id) ? undefined : {id: a.monster.id, название: a.monster.название, сложность: a.monster.сложность}, c: a.count, s: a.side === 'third' ? 't' : 'a', cn: a.customName || ''})),
    tr: normalizedTraps(snap.traps).map(t => t.id),
    lt: normalizedLootList(snap.loot, 50)
  };
  return '#scene=' + utf8ToBase64Url(JSON.stringify(payload));
}

function decodeSceneHash(hash, catalog) {
  const str = String(hash || '').trim();
  const match = str.match(/#?scene=([A-Za-z0-9_-]+)/);
  if (!match) return {ok: false, error: 'В ссылке нет данных сцены.'};
  try {
    const p = JSON.parse(base64UrlToUtf8(match[1]));
    if (!p || p.v !== 1 || !Object.hasOwn(PROFILES, p.p)) throw Error('Неподдерживаемый формат ссылки.');
    const rankMap = {n: 'novice', e: 'expert', m: 'master'};
    const party = (p.g || []).map(([r, c]) => ({rank: rankMap[r] || 'novice', count: Number(c) || 1}));
    const waves = Array.isArray(p.w) && p.w.length
      ? p.w.map(([id, name, trigger]) => ({id: String(id), name: String(name || 'Волна'), trigger: String(trigger || '')}))
      : clone(DEFAULT_WAVES);
    const byId = new Map((catalog || []).map(m => [m.id, m]));
    const missingIds = [];
    const enemies = [];
    for (const item of (p.e || [])) {
      let base = item.id ? byId.get(item.id) : item.cm;
      if (!base) { missingIds.push(item.id); continue; }
      let entry = {monster: clone(base), count: Math.max(1, Math.min(999, Number(item.c) || 1)), locked: Boolean(item.l), waveId: waves.some(w => w.id === item.w) ? item.w : waves[0].id};
      if (item.cn) entry.customName = String(item.cn).slice(0, 120);
      if (item.mk && Object.hasOwn(MONSTER_MODIFIERS, item.mk)) entry = applyMonsterModifier(entry, item.mk);
      else if (item.md !== undefined) entry = setSceneDifficulty(entry, Number(item.md));
      enemies.push(entry);
    }
    const allies = [];
    for (const item of (p.a || [])) {
      const base = item.id ? byId.get(item.id) : item.cm;
      if (!base) continue;
      allies.push({id: 'al-' + base.id + '-' + item.s, monster: clone(base), count: Math.max(1, Number(item.c) || 1), side: item.s === 't' ? 'third' : 'ally', ...(item.cn ? {customName: String(item.cn).slice(0, 120)} : {})});
    }
    const traps = (p.tr || []).map(id => TRAPS_CATALOG.find(t => t.id === id)).filter(Boolean).map(clone);
    const scene = {
      profile: p.p,
      party,
      target: p.t || 'medium',
      partyScale: normalizedPartyScale(p.s),
      waveMode: p.m === 'w' ? 'waves' : 'single',
      waves,
      activeWave: waves[0].id,
      name: String(p.n || ''),
      notes: String(p.nt || ''),
      sceneBrief: normalizedBrief(p.b),
      enemies,
      allies,
      traps,
      loot: normalizedLootList(p.lt, 50)
    };
    if (!validSnapshot(scene)) throw Error('Ссылка повреждена или содержит неверные значения.');
    return {ok: true, scene, missingIds};
  } catch (err) {
    return {ok: false, error: err.message || 'Не удалось прочитать ссылку.'};
  }
}

// --- 7. Compact Monster Cards (2x2 A4) & Conditions Cheat Sheet Print ---
function printableMonsterCards(s, withConditions = true) {
  const allEntries = [
    ...(s.enemies || []).map(e => ({...e, roleBadge: s.waveMode === 'waves' ? (s.waves.find(w => w.id === e.waveId)?.name || 'Противник') : 'Противник'})),
    ...normalizedAllies(s.allies).map(a => ({...a, roleBadge: a.side === 'ally' ? 'Союзник героев' : 'Третья сторона'}))
  ];
  const cardsHtml = allEntries.map(e => {
    const m = e.monster;
    const title = enemyDisplayName(e);
    const modLabel = e.modKey && e.modKey !== 'normal' ? ' · ' + (e.modKey === 'weak' ? 'Ослабленный' : 'Ветеран') : '';
    return '<article class="print-cut-card">' +
      '<div class="pcc-head"><div><small>' + esc(e.roleBadge) + esc(modLabel) + '</small><h3>' + esc(title) + ' × ' + e.count + '</h3></div><span class="pcc-cr">' + (m.сложность === '' ? '?' : num(m.сложность)) + '</span></div>' +
      '<div class="pcc-stats"><b>Защ</b> ' + esc(m.защита || '-') + ' · <b>Зд</b> ' + esc(m.здоровье || '-') + ' · <b>Скор</b> ' + esc(m.скорость || '-') + ' · <b>Разм</b> ' + esc(m.размер || '-') + '</div>' +
      '<div class="pcc-stats">С ' + esc(m.сила || '-') + ' · Л ' + esc(m.ловкость || '-') + ' · И ' + esc(m.интеллект || '-') + ' · В ' + esc(m.воля || '-') + '</div>' +
      (m.свойства ? '<p><b>Свойства:</b> ' + esc(briefText(m.свойства, 190)) + '</p>' : '') +
      (m.действия ? '<p><b>Действия:</b> ' + esc(briefText(m.действия, 260)) + '</p>' : '') +
      (m.реакции ? '<p><b>Реакции:</b> ' + esc(briefText(m.реакции, 140)) + '</p>' : '') +
      '<div class="pcc-foot">' + esc(m.источник || 'Свой монстр') + (m.страница_книги ? ', с. ' + esc(m.страница_книги) : '') + '</div></article>';
  }).join('');

  let condHtml = '';
  if (withConditions) {
    const matched = extractConditionsInScene(s);
    const list = matched.length ? matched : CONDITIONS_DATA;
    condHtml = '<section class="print-conditions-page"><h2>Памятка состояний' + (matched.length ? ' (встречаются в этой сцене)' : ' · «Тень Странного Волшебника»') + '</h2><div class="print-cond-grid">' +
      list.map(c => '<article class="print-cond-item"><b>' + esc(c.name) + '</b> <small>с. ' + esc(c.page) + '</small><p>' + esc(c.shortText) + '</p></article>').join('') +
      '</div></section>';
  }
  return '<div class="print-cards-head"><h1>Карточки сцены: ' + esc(s.name || 'Без названия') + '</h1><p>' + esc(s.party.map(r => rankNames[r.rank] + ' × ' + r.count).join(', ')) + '</p></div><div class="print-cut-grid">' + cardsHtml + '</div>' + condHtml;
}
