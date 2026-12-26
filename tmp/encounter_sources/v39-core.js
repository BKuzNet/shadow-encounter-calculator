// v3.9 Core: «Странные враги: Жуткие создания» (SWW 2618, ред. 2026)
// - Awakened Object Customizer (5 official forms + 3 Hard Mode options, p. 5)
// - Awakened Object Treasure Table (k6*, p. 3, with auto-reroll on missing 3)
// - 7 official encounter locations (p. 3)

const AWAKENED_UNUSUAL_RE = /^(?:пробужд[её]нный огонь|сбивающая с толку простыня|смертельная кровать|летающий меч|прожорливый сундук|семенящий арбалет|каменный кавалер|водяной змей)(?:\s*\(|$)/i;
const AWAKENED_BASE_SIZES_RE = /^(?:малый|средний|большой|огромный)\s+пробужд[её]нный предмет(?:\s*\(|$)/i;
const AWAKENED_ANY_RE = /пробужд[её]нн(?:ый|ых)\s+предмет/i;

const AWAKENED_FORMS = [
  {
    key: 'fragile',
    label: 'Хрупкий',
    examples: 'витражные окна, зеркала, хрустальные изваяния',
    summary: 'Свойство «Рассыпающееся тело» (+1к6 урона себе и осколки в 2 ярдах)',
    trait: 'Рассыпающееся тело: раз в раунд, получая урон, пробуждённый предмет получает ещё 1к6 урона, и от него разлетаются острые осколки. Выберите одно существо в пределах 2 ярдов от предмета. Цель делает бросок Ловкости; при провале она получает урон, равный урону атаки «Тело или конечность» этого предмета. Предмет теряет доступ к этому свойству, пока ранен.'
  },
  {
    key: 'metallic',
    label: 'Металлический',
    examples: 'бронзовые статуи, металлические двери, железные девы',
    summary: 'Защита −5, Здоровье +20%, Скорость −2, свойство «Тяжеловесный боец» (1 помеха, +1к6 урона)',
    defDelta: -5,
    hpFactor: 1.2,
    spdDelta: -2,
    trait: 'Тяжеловесный боец: пробуждённый предмет делает броски атак с 1 помехой, но его атака наносит дополнительно 1к6 урона.'
  },
  {
    key: 'limbs',
    label: 'Множество конечностей',
    examples: 'комоды, длинные столы, платяные шкафы',
    summary: 'Новое действие «Хлещущие конечности» (все в 1 ярде: бросок Ловкости или урон)',
    action: 'Хлещущие конечности: каждое существо в пределах 1 ярда от предмета делает бросок Ловкости. При провале оно получает урон, равный урону атаки «Тело или конечность» этого существа.'
  },
  {
    key: 'smothering',
    label: 'Душащий',
    examples: 'ковры, гобелены, простыни, скатерти',
    summary: 'Свойства «Мягкий боец» (половина урона, 1 помеха на освобождение) и «Удушающая хватка»',
    trait: 'Мягкий боец: ближние атаки пробуждённого предмета наносят половину урона. Существа, пытающиеся освободиться от захвата предмета, делают бросок с 1 помехой.\nУдушающая хватка: совершая ближнюю атаку по цели своего Размера или меньше, пробуждённый предмет может попытаться захватить её в рамках того же действия. Захватив цель, предмет может действием автоматически нанести ей урон, равный урону своей атаки «Тело или конечность», и продлить захват до конца своего следующего хода.'
  },
  {
    key: 'wheeled',
    label: 'На колёсах',
    examples: 'повозки, колесницы, тачки',
    summary: 'Скорость +2 и свойство «Неуловимый»',
    spdDelta: 2,
    addElusive: true
  }
];

const AWAKENED_HARD_MODE = [
  {
    key: 'plainSight',
    label: 'На самом видном месте',
    summary: 'Перехват инициативы только если враги распознали природу до 1-го хода',
    trait: 'На самом видном месте: пробуждённые предметы выглядят как обычные вещи. Враги могут перехватить инициативу только в том случае, если распознают их истинную природу до того, как те сделают свой первый ход.'
  },
  {
    key: 'relentless',
    label: 'Неумолимый натиск',
    summary: 'При провале атаки: получить 1к6 урона и перебросить',
    trait: 'Неумолимый натиск: когда пробуждённый предмет проваливает бросок атаки, он может отменить результат, получить 1к6 урона и сделать новый бросок.'
  },
  {
    key: 'reassembly',
    label: 'Неожиданная сборка (Магическое)',
    summary: 'При 0 Зд: бросок удачи -> исцеляет урон = Сложности и +1 преим. (1 раз)',
    trait: 'Неожиданная сборка (Магическое): когда сумма урона пробуждённого предмета достигает значения его Здоровья, сделайте бросок удачи. При успехе предмет исцеляет урон, равный его Сложности, и делает броски атак с 1 преимуществом до конца своего следующего хода. При успехе или провале предмет теряет доступ к этому свойству.'
  }
];

const AWAKENED_LOCATIONS = [
  {
    name: 'Заброшенная лаборатория алхимика',
    hook: 'Колбы, перегонные кубы, шкафы с реактивами и рабочий стол пропитаны остатками алхимических эликсиров. Любое прикосновение может разбудить сразу несколько вещей.'
  },
  {
    name: 'Старая башня волшебника',
    hook: 'Когда-то здесь ставили опыты по оживлению обстановки. Стражи-предметы пережили своего хозяина и бросаются на любого, кто переступит порог.'
  },
  {
    name: 'Дом с привидениями или иное проклятое место',
    hook: 'Обыденная мебель, простыни, зеркала и сундуки в тёмных комнатах замирают на виду у гостей, чтобы нанести удар в спину.'
  },
  {
    name: 'Храм Абраксуса',
    hook: 'Остаточная божественная и чародейская мощь в святилище оживляет статуи, подсвечники, двери и храмовую утварь.'
  },
  {
    name: 'Хижина ведьмы',
    hook: 'Котёл на очаге, веник у двери, сундук с травами и лоскутные ковры стерегут жилище без ведома или после исчезновения хозяйки.'
  },
  {
    name: 'Руины после магической катастрофы',
    hook: 'Среди обломков и уцелевших телег бродят обломки прежнего мира, напитанные сорвавшимся заклинанием.'
  },
  {
    name: 'Место, запятнанное безудержным применением магии Хаоса',
    hook: 'Непредсказуемые всплески Хаоса заставляют оживать даже пламя в жаровне, воду в чаше и груды мелкой утвари.'
  }
];

function isAwakenedObject(m) {
  if (!m) return false;
  if (m.ccBaseId) return true;
  const name = String(m.название || '').trim();
  const src = String(m.источник || '');
  if (/Жуткие создания/i.test(src)) return true;
  return AWAKENED_ANY_RE.test(name) || AWAKENED_UNUSUAL_RE.test(name);
}

function isCustomizableAwakenedBase(m) {
  if (!m) return false;
  const name = String(m.название || '').trim();
  return AWAKENED_BASE_SIZES_RE.test(name);
}

function modifyNumericLeading(str, fn) {
  const s = String(str || '').trim();
  const match = s.match(/^(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) return s;
  const numVal = Number(match[1].replace(',', '.'));
  const nextVal = fn(numVal);
  return String(nextVal) + match[2];
}

function appendSpeedTag(speedStr, tag) {
  const s = String(speedStr || '').trim();
  if (new RegExp(tag, 'i').test(s)) return s;
  const paren = s.match(/^(.*?)\(([^)]*)\)(.*)$/);
  if (paren) {
    const inside = paren[2].trim();
    return (paren[1] + '(' + tag + (inside ? '; ' + inside : '') + ')' + paren[3]).trim();
  }
  return s + ' (' + tag + ')';
}

function buildCustomizedAwakenedObject(baseMonster, opts = {}) {
  if (!baseMonster) return null;
  const allowForms = isCustomizableAwakenedBase(baseMonster);
  const formKeys = allowForms && Array.isArray(opts.forms)
    ? AWAKENED_FORMS.map(f => f.key).filter(k => opts.forms.includes(k))
    : [];
  const hardKeys = Array.isArray(opts.hardMode)
    ? AWAKENED_HARD_MODE.map(h => h.key).filter(k => opts.hardMode.includes(k))
    : [];

  if (!formKeys.length && !hardKeys.length) {
    return JSON.parse(JSON.stringify(baseMonster));
  }

  const m = JSON.parse(JSON.stringify(baseMonster));
  const forms = formKeys.map(k => AWAKENED_FORMS.find(f => f.key === k)).filter(Boolean);
  const hards = hardKeys.map(k => AWAKENED_HARD_MODE.find(h => h.key === k)).filter(Boolean);

  let defDelta = 0;
  let hpFactor = 1;
  let spdDelta = 0;
  let addElusive = false;
  const extraTraits = [];
  const extraActions = [];

  for (const f of forms) {
    if (f.defDelta) defDelta += f.defDelta;
    if (f.hpFactor) hpFactor *= f.hpFactor;
    if (f.spdDelta) spdDelta += f.spdDelta;
    if (f.addElusive) addElusive = true;
    if (f.trait) extraTraits.push(f.trait);
    if (f.action) extraActions.push(f.action);
  }
  for (const h of hards) {
    if (h.trait) extraTraits.push(h.trait);
  }

  if (defDelta !== 0) {
    m.защита = modifyNumericLeading(m.защита, v => Math.max(1, Math.round(v + defDelta)));
  }
  if (hpFactor !== 1) {
    m.здоровье = modifyNumericLeading(m.здоровье, v => Math.max(1, Math.round(v * hpFactor)));
  }
  if (spdDelta !== 0) {
    m.скорость = modifyNumericLeading(m.скорость, v => Math.max(0, Math.round(v + spdDelta)));
  }
  if (addElusive) {
    m.скорость = appendSpeedTag(m.скорость, 'Неуловимый');
  }

  if (extraTraits.length) {
    m.свойства = [m.свойства, ...extraTraits].filter(Boolean).join('\n');
  }
  if (extraActions.length) {
    m.действия = [m.действия, ...extraActions].filter(Boolean).join('\n');
  }

  const tagLabels = forms.map(f => f.label);
  if (hards.length === AWAKENED_HARD_MODE.length) {
    tagLabels.push('Тяжёлый режим');
  } else if (hards.length > 0) {
    tagLabels.push('Тяжёлый режим: ' + hards.map(h => h.label).join(', '));
  }

  const suffixKey = [...formKeys, ...(hardKeys.length ? ['hm_' + hardKeys.join('_')] : [])].join('_');
  m.ccBaseId = baseMonster.id;
  m.id = baseMonster.id + '__cc_' + suffixKey;
  m.название = baseMonster.название + ' (' + tagLabels.join(', ') + ')';

  const cfgNote = 'Настройка «Жуткие создания» (с. 5): ' + tagLabels.join('; ') + '.';
  m.примечание = [baseMonster.примечание, cfgNote].filter(Boolean).join(' ');

  const parts = [
    m.название.toUpperCase(),
    (m.дескрипторы || 'СОЗДАНИЕ').toUpperCase() + ' · СЛОЖНОСТЬ ' + m.сложность,
    'Защита: ' + m.защита + ', Здоровье: ' + m.здоровье,
    'Сила: ' + m.сила + ', Ловкость: ' + m.ловкость,
    'Размер: ' + m.размер + ', Скорость: ' + m.скорость,
    m.свойства || '',
    m.действия ? 'ДЕЙСТВИЯ\n' + m.действия : '',
    m.реакции ? 'РЕАКЦИИ\n' + m.реакции : '',
    m.конец_раунда ? 'КОНЕЦ РАУНДА\n' + m.конец_раунда : ''
  ].filter(Boolean);
  m.полный_статблок = parts.join('\n');

  return m;
}

// Official Awakened Object Treasure table («Странные враги: Жуткие создания», с. 3)
// 1: Ничего | 2: 1к6 мм | (3 omitted in original PDF -> automatic reroll) | 4: 2к6 мм | 5: 3к6 мм | 6: 6к6 мм
const AWAKENED_TREASURE_DICE = { 1: 0, 2: 1, 4: 2, 5: 3, 6: 6 };

function rollAwakenedObjectTreasure(rollFn) {
  const roll = typeof rollFn === 'function' ? rollFn : itemDie;
  let tableRoll = roll(6);
  let rerolledFrom3 = false;
  let guard = 0;
  while (tableRoll === 3 && guard < 12) {
    rerolledFrom3 = true;
    tableRoll = roll(6);
    guard++;
  }
  if (!Object.hasOwn(AWAKENED_TREASURE_DICE, tableRoll)) {
    // Deterministic fallback if a mocked rollFn always returns 3
    tableRoll = 2;
    rerolledFrom3 = true;
  }
  const diceCount = AWAKENED_TREASURE_DICE[tableRoll];
  const diceRolls = [];
  for (let i = 0; i < diceCount; i++) diceRolls.push(roll(6));
  const copper = diceRolls.reduce((s, n) => s + n, 0);
  const rollLabel = diceCount === 0
    ? '0 мм (к6*=' + tableRoll + (rerolledFrom3 ? ', переброс с 3' : '') + ': ничего)'
    : copper + ' мм (к6*=' + tableRoll + (rerolledFrom3 ? ', переброс с 3' : '') + ' -> ' + diceCount + 'к6: ' + diceRolls.join('+') + ')';
  return { tableRoll, rerolledFrom3, diceCount, diceRolls, copper, rollLabel };
}

// Extend v3.8 Pocket Coins helpers cleanly so Awakened Objects automatically use their official p. 3 table!
if (typeof likelyCarriesCoins === 'function') {
  const baseLikelyCarriesCoins = likelyCarriesCoins;
  likelyCarriesCoins = function(m) {
    if (isAwakenedObject(m)) return true;
    return baseLikelyCarriesCoins(m);
  };
}

if (typeof normalizedPocketLoot === 'function') {
  const baseNormalizedPocketLoot = normalizedPocketLoot;
  normalizedPocketLoot = function(p) {
    const res = baseNormalizedPocketLoot(p);
    if (!res || !Array.isArray(p?.rows)) return res;
    res.rows.forEach((r, idx) => {
      const srcRow = p.rows[idx];
      if (srcRow && Array.isArray(srcRow.rollLabels)) {
        r.rollLabels = srcRow.rollLabels.map(x => String(x || '').slice(0, 120));
      }
      if (srcRow && srcRow.sourceRule) {
        r.sourceRule = String(srcRow.sourceRule).slice(0, 40);
      }
    });
    return res;
  };
}

if (typeof rollScenePocketCoins === 'function') {
  const baseRollScenePocketCoins = rollScenePocketCoins;
  rollScenePocketCoins = function(enemies, opts = {}) {
    const list = enemies || [];
    const hasAwakened = list.some(e => isAwakenedObject(e?.monster));
    if (!hasAwakened) return baseRollScenePocketCoins(list, opts);

    const mode = opts.mode === 'extended' ? 'extended' : 'book';
    const roll = typeof opts.roll === 'function' ? opts.roll : itemDie;
    const enabledMap = opts.enabledMap || null;
    const rows = [];

    list.forEach((e, idx) => {
      const m = e.monster || {};
      const included = enabledMap
        ? Boolean(enabledMap instanceof Map ? enabledMap.get(idx) : enabledMap[idx])
        : likelyCarriesCoins(m);
      if (!included) return;

      if (isAwakenedObject(m)) {
        const count = Math.max(1, Math.min(999, e.count || 1));
        const rolls = [];
        const perEnemyCp = [];
        const rollLabels = [];
        let anyReroll3 = false;
        for (let i = 0; i < count; i++) {
          const t = rollAwakenedObjectTreasure(roll);
          rolls.push(t.tableRoll);
          perEnemyCp.push(t.copper);
          rollLabels.push(t.rollLabel);
          if (t.rerolledFrom3) anyReroll3 = true;
        }
        const totalCp = perEnemyCp.reduce((a, b) => a + b, 0);
        rows.push({
          name: enemyDisplayName(e),
          count,
          difficulty: m.сложность,
          rolls,
          perEnemyCp,
          rollLabels,
          sourceRule: 'awakened',
          totalCp,
          coinsText: formatCopperBreakdown(totalCp),
          note: 'Таблица «Жуткие создания» (с. 3, к6*): ценность самого предмета или внутри него' + (anyReroll3 ? ' (выпала пропущенная в оригинале 3 — переброс)' : '')
        });
      } else {
        const single = baseRollScenePocketCoins([e], { mode, roll, enabledMap: { 0: true } });
        rows.push(...single.rows);
      }
    });

    const totalCopper = rows.reduce((sum, r) => sum + r.totalCp, 0);
    return {
      mode,
      rows,
      totalCopper,
      totalText: formatCopperBreakdown(totalCopper)
    };
  };
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    AWAKENED_FORMS,
    AWAKENED_HARD_MODE,
    AWAKENED_LOCATIONS,
    isAwakenedObject,
    isCustomizableAwakenedBase,
    buildCustomizedAwakenedObject,
    rollAwakenedObjectTreasure
  });
}
if (typeof module !== 'undefined') {
  Object.assign(module.exports, {
    AWAKENED_FORMS,
    AWAKENED_HARD_MODE,
    AWAKENED_LOCATIONS,
    isAwakenedObject,
    isCustomizableAwakenedBase,
    buildCustomizedAwakenedObject,
    rollAwakenedObjectTreasure
  });
}
