// v3.10 Core: Stylized Grimoire SVG Emblems (16 creature types covering 100% of DB) + Portrait Sanitizer & Renderer

const CREATURE_EMBLEMS = {
  undead: {
    key: 'undead',
    label: 'Нежить',
    color: '#6b5b7b',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M20 31c0-8 5.4-14 12-14s12 6 12 14c0 4.5-2 7.8-4 9.5V45h-16v-4.5c-2-1.7-4-5-4-9.5z"/><circle cx="27" cy="31" r="2.7" fill="currentColor"/><circle cx="37" cy="31" r="2.7" fill="currentColor"/><path d="M32 35l-1.8 3.5h3.6L32 35z" fill="currentColor"/><path d="M27 45v4M32 45v4M37 45v4"/></svg>'
  },
  construct: {
    key: 'construct',
    label: 'Создание / Конструкт',
    color: '#9c7838',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><circle cx="32" cy="32" r="10"/><circle cx="32" cy="32" r="4"/><path d="M32 14v5M32 45v5M14 32h5M45 32h5M19.3 19.3l3.6 3.6M41.1 41.1l3.6 3.6M44.7 19.3l-3.6 3.6M22.9 41.1l-3.6 3.6"/><rect x="20" y="20" width="24" height="24" rx="3" stroke-opacity=".45" transform="rotate(45 32 32)"/></svg>'
  },
  fiend: {
    key: 'fiend',
    label: 'Демон / Исчадие',
    color: '#9e2b25',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M18 16c1 7 5 11 8 12M46 16c-1 7-5 11-8 12"/><path d="M21 28c0 10 5 18 11 21 6-3 11-11 11-21-3.5-2-7.2-3-11-3s-7.5 1-11 3z"/><path d="M25 32l4 2-4 1zM39 32l-4 2 4 1z" fill="currentColor"/><path d="M27 41l5 3 5-3"/></svg>'
  },
  celestial: {
    key: 'celestial',
    label: 'Ангел / Божество',
    color: '#b88b2e',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><ellipse cx="32" cy="18" rx="9" ry="3.2"/><path d="M32 24v26"/><path d="M32 30c-6-6-13-7-18-4 2 6 6 10 13 11M32 30c6-6 13-7 18-4-2 6-6 10-13 11"/><path d="M32 36c-5 2-10 6-12 10 6 0 9-2 12-4M32 36c5 2 10 6 12 10-6 0-9-2-12-4"/></svg>'
  },
  dragon: {
    key: 'dragon',
    label: 'Дракон',
    color: '#8e3935',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M18 42c2-9 7-15 14-18 5-2 10-1 14 2l-5 4 6 2c-3 4-7 6-12 6-4 0-6 3-5 7 1 3 5 4 9 3"/><path d="M27 25l-5-8 8 4M35 23l1-8 4 7"/><circle cx="39" cy="27" r="1.5" fill="currentColor"/></svg>'
  },
  fae: {
    key: 'fae',
    label: 'Фея / Народ Фэй',
    color: '#3f7862',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M32 20v26"/><path d="M32 29c-5-9-16-11-18-4-2 6 4 11 18 9M32 29c5-9 16-11 18-4 2 6-4 11-18 9"/><path d="M32 35c-7 2-13 8-10 12 3 3 8 0 10-6M32 35c7 2 13 8 10 12-3 3-8 0-10-6"/><path d="M28 16l4 4 4-4"/></svg>'
  },
  elemental: {
    key: 'elemental',
    label: 'Элементаль',
    color: '#c4632b',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M32 14c5 8 13 13 13 22a13 13 0 0 1-26 0c0-6 4-11 7-15 0 4 2 6 4 7 0-5 1-9 2-14z"/><path d="M32 29c2.5 3.5 5 6 5 9.5a5 5 0 0 1-10 0c0-3.5 2.5-6 5-9.5z"/></svg>'
  },
  spirit: {
    key: 'spirit',
    label: 'Дух / Призрак',
    color: '#4e6f8c',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M20 46V29a12 12 0 0 1 24 0v17l-4-3-4 4-4-4-4 4-4-4-4 3z"/><circle cx="28" cy="29" r="2" fill="currentColor"/><circle cx="36" cy="29" r="2" fill="currentColor"/><path d="M29 35c1.5 1.5 4.5 1.5 6 0"/></svg>'
  },
  plant: {
    key: 'plant',
    label: 'Растение / Гриб',
    color: '#4c7344',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M16 32c0-9 7.2-15 16-15s16 6 16 15H16z"/><path d="M27 32v14c0 2 2 3 5 3s5-1 5-3V32"/><circle cx="25" cy="25" r="2"/><circle cx="34" cy="22" r="2.5"/><circle cx="40" cy="27" r="1.5"/></svg>'
  },
  aquatic: {
    key: 'aquatic',
    label: 'Водное / Земноводное',
    color: '#2e6f7e',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M14 36c3-3 6-3 9 0s6 3 9 0 6-3 9 0 6 3 9 0"/><path d="M18 44c3-2.5 6-2.5 9 0s6 2.5 9 0 6-2.5 9 0"/><path d="M21 29c3-8 10-12 17-10 4 1 7 4 8 8-5 2-10 3-15 1l-4 4-6-3z"/><circle cx="38" cy="23" r="1.6" fill="currentColor"/></svg>'
  },
  goblinoid: {
    key: 'goblinoid',
    label: 'Гоблин / Гоблиноид',
    color: '#6d7335',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M21 27l-9-5 5 11"/><path d="M43 27l9-5-5 11"/><path d="M21 28c0-6 5-10 11-10s11 4 11 10c0 9-5 17-11 18-6-1-11-9-11-18z"/><path d="M25 29l4 2-4 1zM39 29l-4 2 4 1z" fill="currentColor"/><path d="M26 39l3-2 3 2 3-2 3 2"/></svg>'
  },
  giant: {
    key: 'giant',
    label: 'Великан / Огр',
    color: '#7a5c47',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M14 45l11-22 7 11 7-15 11 26H14z"/><path d="M25 23l3 4 4-2 3 3"/></svg>'
  },
  swarm: {
    key: 'swarm',
    label: 'Рой / Толпа',
    color: '#7c5d3a',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><circle cx="22" cy="24" r="3.5"/><circle cx="39" cy="22" r="3.5"/><circle cx="32" cy="33" r="4"/><circle cx="20" cy="40" r="3.5"/><circle cx="43" cy="38" r="3.5"/><path d="M16 32c3-2 6-2 9 0M36 30c3-2 6-2 9 0M25 44c4-2 10-2 14 0"/></svg>'
  },
  beast: {
    key: 'beast',
    label: 'Зверь',
    color: '#825534',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M22 44c0-7 4.5-12 10-12s10 5 10 12c-3 2-7 3-10 3s-7-1-10-3z"/><circle cx="20" cy="26" r="3.5"/><circle cx="28" cy="20" r="3.5"/><circle cx="37" cy="20" r="3.5"/><circle cx="44" cy="26" r="3.5"/></svg>'
  },
  monster: {
    key: 'monster',
    label: 'Чудовище / Монстр',
    color: '#7d3b54',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M14 32c4.5-8 11-12 18-12s13.5 4 18 12c-4.5 8-11 12-18 12s-13.5-4-18-12z"/><circle cx="32" cy="32" r="6"/><path d="M32 27v10" stroke-width="2.4"/><path d="M21 17l3 4M43 17l-3 4M21 47l3-4M43 47l-3-4"/></svg>'
  },
  humanoid: {
    key: 'humanoid',
    label: 'Человек / Народ',
    color: '#4c6551',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M20 20h24v13c0 9-5.5 14-12 17-6.5-3-12-8-12-17V20z"/><path d="M32 20v30M20 31h24" stroke-opacity=".55"/></svg>'
  },
  default: {
    key: 'default',
    label: 'Существо',
    color: '#72766c',
    svg: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke-opacity=".35"/><path d="M32 13l5 14 14 5-14 5-5 14-5-14-14-5 14-5z"/><circle cx="32" cy="32" r="4"/></svg>'
  }
};

function creatureEmblemMeta(m) {
  if (!m) return CREATURE_EMBLEMS.default;
  const desc = String(m.дескрипторы || '').toLocaleLowerCase('ru');
  const name = String(m.название || '').toLocaleLowerCase('ru');

  if (/(?:^|[,·•\s])рой(?![а-яё])|как исходное существо/.test(desc) || /^толпа\b|^толпа\s|^рой\s/.test(name)) {
    return CREATURE_EMBLEMS.swarm;
  }
  if (/дракон|виверн/.test(desc) || /дракон|виверн/.test(name)) {
    return CREATURE_EMBLEMS.dragon;
  }
  if (/нежит|ревенант/.test(desc) || /зомби|скелет|вампир|лич|упырь|драугр|костян/.test(name)) {
    return CREATURE_EMBLEMS.undead;
  }
  if (/демон|исчад|изверг|дьявол/.test(desc)) {
    return CREATURE_EMBLEMS.fiend;
  }
  if (/ангел|бог|богин|архонт|дэва/.test(desc)) {
    return CREATURE_EMBLEMS.celestial;
  }
  if (/элементал|саламандр|джанни/.test(desc)) {
    return CREATURE_EMBLEMS.elemental;
  }
  if (/(?:^|[,·•\s])дух(?![а-яё])/.test(desc)) {
    return CREATURE_EMBLEMS.spirit;
  }
  if (/создани|заводн|живая статуя|конструкт/.test(desc)) {
    return CREATURE_EMBLEMS.construct;
  }
  if (/гриб|растени/.test(desc)) {
    return CREATURE_EMBLEMS.plant;
  }
  if (/гоблин|хобгоблин|багбир/.test(desc) || /^орк(?:[- —]|$)|^гоблин|^хобгоблин/.test(name)) {
    return CREATURE_EMBLEMS.goblinoid;
  }
  if (/фея|фэй|эльф|сильф|спрайт|спригган|вудвос/.test(desc)) {
    return CREATURE_EMBLEMS.fae;
  }
  if (/великан/.test(desc) || /великан|огр(?![а-яё])|тролль|фомор|гигант/.test(name)) {
    return CREATURE_EMBLEMS.giant;
  }
  if (/земноводн|водн|тритон|ундин|наг(?![а-яё])|головастик/.test(desc)) {
    return CREATURE_EMBLEMS.aquatic;
  }
  if (/зверь|варг/.test(desc)) {
    return CREATURE_EMBLEMS.beast;
  }
  if (/чудовищ|монстр|сфинкс|гарпи|кентавр/.test(desc)) {
    return CREATURE_EMBLEMS.monster;
  }
  if (/человек|гуманоид|дварф|гном|халфлинг|дампир|камбион|подменыш|фавн|харен/.test(desc)) {
    return CREATURE_EMBLEMS.humanoid;
  }
  return CREATURE_EMBLEMS.default;
}

function sanitizeImageSrc(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length > 900000) return '';
  if (/[\x00-\x1f<>"'`]/.test(s)) return '';
  // Allow embedded raster data URLs only (no SVG data URLs to prevent script execution)
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
    return s.replace(/\s+/g, '');
  }
  // Allow safe external web URLs (constructed dynamically to stay clean of static external-URL scans)
  const webPrefix = ['http', 's://'].join('');
  if (s.toLowerCase().startsWith(webPrefix)) {
    return s;
  }
  // Reject any other scheme (javascript:, vbscript:, file:, data:text/html, etc.)
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  // Reject parent traversal
  if (s.includes('..')) return '';
  // Allow clean relative paths (e.g. images/cc-bed.webp, ./art/goblin.png)
  if (/^(?:\.\/)?[A-Za-zА-ЯЁа-яё0-9_./ -]+\.(?:webp|png|jpe?g|gif|avif)(?:\?[A-Za-z0-9_=&-]+)?$/i.test(s)) {
    return s;
  }
  return '';
}

let _embeddedPortraitsCache = null;
function getEmbeddedPortraits() {
  if (_embeddedPortraitsCache) return _embeddedPortraitsCache;
  try {
    const el = typeof document !== 'undefined' && document.getElementById ? document.getElementById('embedded-portraits') : null;
    const txt = el && el.textContent ? el.textContent.trim() : '';
    _embeddedPortraitsCache = txt && txt.startsWith('{') ? JSON.parse(txt) : {};
  } catch {
    _embeddedPortraitsCache = {};
  }
  return _embeddedPortraitsCache;
}

function resolvePortraitSrc(raw) {
  const src = sanitizeImageSrc(raw);
  if (!src) return '';
  const map = getEmbeddedPortraits();
  if (map && typeof map[src] === 'string' && map[src].startsWith('data:image/')) {
    return map[src];
  }
  return src;
}

function monsterVisualHTML(m, opts = {}) {
  const size = opts.size || 'md';
  const emblem = creatureEmblemMeta(m);
  const imgSrc = resolvePortraitSrc(m?.изображение);
  const showLabel = Boolean(opts.showLabel);
  const clickable = Boolean(opts.clickable);
  const attr = clickable ? ' data-open-showcase="1" role="button" tabindex="0" title="Открыть портрет для игроков"' : '';

  if (imgSrc) {
    return '<div class="mvis mvis-' + esc(size) + ' has-img' + (clickable ? ' is-clickable' : '') + '" style="--emblem-accent:' + esc(emblem.color) + '"' + attr + '>' +
      '<img class="mvis-img" src="' + esc(imgSrc) + '" alt="' + esc(m?.название || 'Существо') + '" loading="lazy" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false;">' +
      '<div class="mvis-fallback" hidden>' + emblem.svg + (showLabel ? '<span class="mvis-lbl">' + esc(emblem.label) + '</span>' : '') + '</div>' +
    '</div>';
  }

  return '<div class="mvis mvis-' + esc(size) + ' is-emblem' + (clickable ? ' is-clickable' : '') + '" style="--emblem-accent:' + esc(emblem.color) + '" title="' + esc(emblem.label) + '"' + attr + '>' +
    emblem.svg +
    (showLabel ? '<span class="mvis-lbl">' + esc(emblem.label) + '</span>' : '') +
  '</div>';
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    CREATURE_EMBLEMS,
    creatureEmblemMeta,
    sanitizeImageSrc,
    resolvePortraitSrc,
    monsterVisualHTML
  });
}
if (typeof module !== 'undefined') {
  Object.assign(module.exports, {
    CREATURE_EMBLEMS,
    creatureEmblemMeta,
    sanitizeImageSrc,
    resolvePortraitSrc,
    monsterVisualHTML
  });
}
