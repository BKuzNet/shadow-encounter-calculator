// v3.6 Core: Scene Spark (Secrets of the Weird Wizard pp. 23-28, 49) & 1-Page GM Screen Table Print
const SPARK_CLIMATES = [
  {key: 'subtropical', label: 'Субтропический (Приграничье, +2 к осадкам)', mod: 2},
  {key: 'continental', label: 'Континентальный (+0, зимой +3)', mod: 0},
  {key: 'continental-winter', label: 'Континентальный — зима (+3 к осадкам)', mod: 3},
  {key: 'tropical', label: 'Тропический (+5 к осадкам)', mod: 5},
  {key: 'dry', label: 'Сухой / пустынный (−5 к осадкам)', mod: -5},
  {key: 'alpine', label: 'Высокогорный (−5 к осадкам)', mod: -5},
  {key: 'polar', label: 'Полярный (−5 к осадкам)', mod: -5}
];

// Official k20 table: «Ключевые слова мест», Secrets p. 28 (PDF 29)
const SPARK_LOCATION_KEYWORDS = [
  'Холодное', 'Туманное', 'Обугленное', 'Дварфское', 'С обломками',
  'Зловонное', 'Кровавое', 'Грязное', 'Пыльное', 'Религиозное',
  'За шторами', 'С костями', 'Лесистое', 'С призраками', 'Непристойное',
  'Красочное', 'Фейское', 'Странное', 'Демоническое', 'Древнее'
];

// Official k20 table: «Случайные побочные задания», Secrets p. 27 (PDF 28)
const SPARK_SIDE_QUESTS = [
  'Деревушка или ферма внезапно покинута: еда на столах, бельё сушится, двери и окна открыты.',
  'Над горящими повозками поднимается дым. Мёртвых много, но следы показывают, что выживших утащили.',
  'Закрытая дверь в боку огромного валуна ведёт в крошечное фейское царство.',
  'Ряд курганов давно умерших воинов. Один вскрыт: обломки каменной двери лежат на земле.',
  'Подпалины на земле образуют странный узор.',
  'На низком холме стоят руины заброшенной крепости.',
  'Стадо скота или диких зверей несётся по местности, преследуемое чудовищными охотниками.',
  'Из кратера поднимаются пар и дым. Следы показывают, что упавшее сюда нечто ушло само или было унесено.',
  'Семья беженцев оплакивает близкого: нечто утащило его из лагеря прошлой ночью.',
  'Странный алтарь из костей и камней источает угрозу.',
  'Вдали противостоят друг другу два небольших отряда из Старой страны.',
  'Вдали десятки зомби бредут единой толпой.',
  'Не отмеченная на картах деревушка выглядит обычной, пока жители не начинают вести себя странно.',
  'Вход в пещеру ведёт глубоко под землю; на стенах тревожные рисунки, повсюду человеческие и звериные кости.',
  'Вдали огромными шагами идёт великан.',
  'Посреди безлюдных земель стоит огромное кладбище за высокой стеной с одними воротами. Ночью внутри что-то движется.',
  'Странный кусок металла на земле оказывается магическим или механическим устройством, которое тянет осмотреть.',
  'Из тумана вылетают дикие охотники с волками и уносят смертных; местные умоляют о помощи.',
  'Вдали видно квадратное здание из чёрного камня с открытым порталом и зловещей аурой.',
  'Каменная лестница поднимается в воздух, словно никуда не ведёт.'
];

// Official hazard damage table by tier: «Особенности, наносящие урон», Secrets p. 49 (PDF 50)
const HAZARD_DAMAGE_TABLE = {
  novice: {label: 'Новичок', single: ['1к6', '2к6', '4к6', '8к6'], multi: ['1', '1к6', '2к6', '4к6']},
  expert: {label: 'Эксперт', single: ['2к6', '3к6', '6к6', '12к6'], multi: ['1к6', '2к6', '3к6', '6к6']},
  master: {label: 'Мастер', single: ['3к6', '6к6', '12к6', '24к6'], multi: ['2к6', '3к6', '6к6', '12к6']}
};

// Author prompts (explicitly labeled as Sage prompts, inspired by Secrets pp. 46-49)
const SPARK_REACTIONS = [
  'Враждебны сразу: считают героев нарушителями или лёгкой добычей.',
  'Насторожены и готовы к торгу: нападут, только если герои проявят слабость или грубость.',
  'Заняты ссорой или делёжкой добычи: на первом раунде отвлечены, их можно застать врасплох или стравить.',
  'Ищут помощи или укрытия от более сильной угрозы поблизости.',
  'Охраняют проход, пленника или ритуал: готовы отступить, если цель будет потеряна или лидер падёт.',
  'Устраивают засаду: сначала выманивают приманкой или загоняют в неудобную местность.'
];

const SPARK_TWISTS = [
  'Пожар и дым: огонь быстро перекидывается на окружение, дым ограничивает видимость (с. 49).',
  'Обрушение опоры: потолок, пол или лестница начинают трещать от громких звуков и тяжёлых ударов (с. 49).',
  'Внезапный порыв ветра или поток воды: в конце раунда на 6 по к6 участников сдвигает на 1к6 ярдов (с. 49).',
  'Подкрепление на шум: через 2 раунда на звуки боя выйдут посторонние, если не действовать тихо.',
  'Свет гаснет: порыв ветра или удар гасит факелы, оставляя поле боя в сумерках или темноте.',
  'Интерактивный козырь: на поле боя есть рычаг, люстра, жаровня с углями или телега на склоне, которыми может воспользоваться любая сторона (с. 49).'
];

function rollWeather(climateKey = 'subtropical', roll = itemDie) {
  const climate = SPARK_CLIMATES.find(c => c.key === climateKey) || SPARK_CLIMATES[0];
  const rWind = roll(20), rSky = roll(20), rTemp = roll(20), rPrecipRaw = roll(20);
  const rPrecip = rPrecipRaw + climate.mod;
  const wind = rWind <= 5 ? 'Штиль' : rWind <= 15 ? 'Слабый ветер' : rWind <= 17 ? 'Слабый ветер с сильными порывами' : rWind <= 19 ? 'Сильный ветер с резкими порывами' : 'Буря, ураган или смерч (2к6 часов)';
  const sky = rSky <= 5 ? 'Ясно' : rSky <= 10 ? 'Мало облаков' : rSky <= 15 ? 'Облачно' : 'Пасмурно';
  const temp = rTemp <= 4 ? 'Не по сезону холодно' : rTemp <= 16 ? 'Обычно для сезона' : 'Не по сезону жарко';
  const precip = rPrecip <= 10 ? 'Без осадков' : rPrecip <= 15 ? 'Временами туман, морось или лёгкий снег' : rPrecip <= 19 ? 'Дождь или снег' : 'Ливень или метель';
  return {
    climate: climate.label,
    wind, sky, temp, precip,
    summary: sky + ', ' + temp.toLocaleLowerCase('ru') + ', ' + wind.toLocaleLowerCase('ru') + ', ' + precip.toLocaleLowerCase('ru'),
    rolls: {wind: rWind, sky: rSky, temp: rTemp, precipRaw: rPrecipRaw, precipMod: climate.mod}
  };
}

function rollTravelEvent(roll = itemDie) {
  const r1 = roll(6), r2 = roll(6), r3 = roll(6);
  const sum = r1 + r2 + r3;
  let outcome, detail;
  if (sum === 3) { outcome = 'Большая неудача'; detail = '+1к6 дней к пути, заблудились или налетела буря (с. 26).'; }
  else if (sum <= 5) { outcome = 'Насилие'; detail = 'Столкновение с врагами по рангу группы (с. 26).'; }
  else if (sum <= 8) { outcome = 'Малая неудача'; detail = '−1 день продвижения: испорченные припасы, препятствие или болезнь (с. 26).'; }
  else if (sum <= 12) { outcome = 'Спокойный день'; detail = 'Ничего необычного не происходит (с. 26).'; }
  else if (sum <= 15) { outcome = 'Малая удача'; detail = 'Короткий путь (−1–3 дня), припасы, исцеление 1к6, убежище или полезное открытие (с. 26).'; }
  else if (sum <= 17) { outcome = 'Побочное задание'; detail = SPARK_SIDE_QUESTS[roll(20) - 1]; }
  else { outcome = 'Большая удача'; detail = 'Путь сокращается на 1к6 или 2к6 дней либо группа сразу выходит к цели (с. 26–27).'; }
  return {sum, rolls: [r1, r2, r3], outcome, detail};
}

function generateSceneSpark(climateKey = 'subtropical', rank = 'novice', roll = itemDie) {
  const kw1Idx = roll(20) - 1;
  let kw2Idx = roll(20) - 1;
  if (kw2Idx === kw1Idx) kw2Idx = (kw2Idx + 1) % 20;
  const weather = rollWeather(climateKey, roll);
  const travel = rollTravelEvent(roll);
  const hook = SPARK_SIDE_QUESTS[roll(20) - 1];
  const reaction = SPARK_REACTIONS[roll(SPARK_REACTIONS.length) - 1];
  const twist = SPARK_TWISTS[roll(SPARK_TWISTS.length) - 1];
  const dmg = HAZARD_DAMAGE_TABLE[rank] || HAZARD_DAMAGE_TABLE.novice;
  return {
    keywords: [SPARK_LOCATION_KEYWORDS[kw1Idx], SPARK_LOCATION_KEYWORDS[kw2Idx]],
    weather,
    travel,
    hook,
    reaction,
    twist,
    hazardDamage: dmg
  };
}

// --- Super-Compact 1-Page GM Screen Table Print ---
function shortMainAttack(m) {
  const raw = String(m?.действия || m?.свойства || '').trim();
  if (!raw) return '—';
  const firstLine = raw.split(/\r?\n/).map(x => x.trim()).find(Boolean) || raw;
  return briefText(firstLine, 115);
}

function printableScreenTable(s) {
  const targetInfo = effectiveTargetBudget(s);
  const brief = normalizedBrief(s.sceneBrief);
  const traps = normalizedTraps(s.traps);
  const loot = normalizedLootList(s.loot, 50);
  const allies = normalizedAllies(s.allies);
  const rows = [
    ...(s.enemies || []).map(e => ({
      side: s.waveMode === 'waves' ? (s.waves.find(w => w.id === e.waveId)?.name || 'Враг') : 'Враг',
      name: enemyDisplayName(e) + (e.modKey && e.modKey !== 'normal' ? ' [' + (e.modKey === 'weak' ? 'Осл.' : 'Вет.') + ']' : ''),
      count: e.count,
      cost: e.monster.сложность === '' ? '?' : num(e.monster.сложность),
      def: e.monster.защита || '-',
      hp: e.monster.здоровье || '-',
      spd: e.monster.скорость || '-',
      atk: shortMainAttack(e.monster),
      risks: riskTags(e.monster).map(r => r.label).join(', ') || '-'
    })),
    ...allies.map(a => ({
      side: a.side === 'ally' ? 'Союзник' : '3-я сторона',
      name: enemyDisplayName(a),
      count: a.count,
      cost: a.monster.сложность === '' ? '?' : num(a.monster.сложность),
      def: a.monster.защита || '-',
      hp: a.monster.здоровье || '-',
      spd: a.monster.скорость || '-',
      atk: shortMainAttack(a.monster),
      risks: riskTags(a.monster).map(r => r.label).join(', ') || '-'
    }))
  ];

  return '<div class="screen-sheet">' +
    '<div class="screen-head"><div><h1>' + esc(s.name || 'Таблица для ширмы') + '</h1><p>' +
    esc(s.party.map(r => rankNames[r.rank] + ' × ' + r.count).join(', ')) + ' · цель: ' + esc(targetInfo.label) + ' (' + num(targetInfo.base) + ' оч.' + (targetInfo.scale !== 1 ? ', с поправкой ' + num(targetInfo.scaled) + ' оч.' : '') + ') · сумма врагов: ' + num(totalCost(s.enemies)) + ' оч.</p></div></div>' +
    '<table class="screen-table"><thead><tr><th>Сторона</th><th>Существо</th><th>×</th><th>Сл.</th><th>Защ</th><th>Зд</th><th>Скор</th><th>Главная атака / действие</th><th>Риски</th></tr></thead><tbody>' +
    rows.map(r => '<tr><td>' + esc(r.side) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + r.count + '</td><td>' + esc(r.cost) + '</td><td>' + esc(r.def) + '</td><td>' + esc(r.hp) + '</td><td>' + esc(r.spd) + '</td><td>' + esc(r.atk) + '</td><td>' + esc(r.risks) + '</td></tr>').join('') +
    '</tbody></table>' +
    '<div class="screen-foot-grid">' +
    ((brief.goal || brief.tactics || brief.terrain || s.notes) ? '<div class="screen-box"><h3>План и заметки</h3>' +
      (brief.goal ? '<p><b>Цель:</b> ' + esc(brief.goal) + '</p>' : '') +
      (brief.tactics ? '<p><b>Тактика:</b> ' + esc(brief.tactics) + '</p>' : '') +
      (brief.terrain ? '<p><b>Поле боя:</b> ' + esc(brief.terrain) + '</p>' : '') +
      (s.notes ? '<p><b>Заметки:</b> ' + esc(briefText(s.notes, 320)) + '</p>' : '') + '</div>' : '') +
    ((traps.length || loot.length) ? '<div class="screen-box"><h3>Ловушки и находки</h3>' +
      traps.map(t => '<p><b>' + esc(t.name) + '</b> (с. ' + esc(t.bookPage) + '): ' + esc(t.summary || briefText(t.text, 120)) + '</p>').join('') +
      loot.map(l => '<p><b>[Находка] ' + esc(l.name) + ':</b> ' + esc(briefText(l.power || l.appearance, 120)) + '</p>').join('') + '</div>' : '') +
    '</div></div>';
}
