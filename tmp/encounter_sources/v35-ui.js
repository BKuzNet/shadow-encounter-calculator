// v3.5 UI: Clickable Conditions & Dice, Biomes & Tactical Roles, Allies/Third-party, Quick Modifiers & 1-Click Mob, Rank Treasure & 56 Book Items, 2x2 Cards Print, Share Hash
(function(){
  state.allies = normalizedAllies(state.allies);
  let lastTreasure = null;
  let lastRollExpr = null;

  // Add optional biome/role fields to monster editor
  editKeys.push('биом', 'роль');

  // --- 1. Extend snapshot / state / Markdown / print cleanly for allies & modifiers ---
  const beforeV35Snapshot = planningSnapshot;
  planningSnapshot = function(s){
    const snap = beforeV35Snapshot(s);
    const allies = normalizedAllies(s?.allies);
    if (allies.length) snap.allies = allies;
    if (Array.isArray(s?.enemies) && Array.isArray(snap.enemies)) {
      snap.enemies.forEach((e, i) => {
        const src = s.enemies[i];
        if (src?.modKey && src.modKey !== 'normal') {
          e.modKey = src.modKey;
          if (src.baseMonster) e.baseMonster = clone(src.baseMonster);
          if (src.modManualCost) e.modManualCost = true;
        }
      });
    }
    return snap;
  };

  const beforeV35PlanningState = planningState;
  planningState = function(s){
    const res = beforeV35PlanningState(s);
    res.allies = normalizedAllies(s?.allies);
    return res;
  };

  const beforeV35ApplyWorkspace = applyWorkspace;
  applyWorkspace = function(x){
    beforeV35ApplyWorkspace(x);
    state.allies = normalizedAllies(x?.scene?.allies);
    renderV35All();
  };

  const beforeV35Restore = restoreSnapshot;
  restoreSnapshot = function(s){
    state.allies = normalizedAllies(s?.allies);
    beforeV35Restore(s);
    renderV35All();
  };

  // --- 2. Interactive Conditions & Dice Roller (Grimoire UX style) ---
  function showConditionPopup(condId){
    const c = CONDITIONS_DATA.find(x => x.id === condId);
    if (!c) return;
    $('termTitle').textContent = c.name;
    $('termMeta').textContent = (c.source || 'Тень Странного Волшебника') + (c.page ? ' · с. ' + c.page : '');
    $('termChips').innerHTML = (c.chips || []).map(ch => '<span class="risk-pill high">' + esc(ch) + '</span>').join('');
    $('termBody').textContent = c.text || c.shortText;
    $('termDialog').showModal?.();
  }
  $('closeTermDialog').onclick = () => $('termDialog').close?.();

  function triggerDiceRoll(expr){
    const res = rollDiceFormula(expr);
    if (!res) return;
    lastRollExpr = res.expr;
    const detail = res.rolls.length > 1 || res.bonus
      ? ' (' + res.rolls.join(' + ') + (res.bonus ? (res.bonus > 0 ? ' + ' + res.bonus : ' − ' + Math.abs(res.bonus)) : '') + ')'
      : '';
    $('rollBarText').innerHTML = 'Бросок <b>' + esc(res.expr) + '</b> = <strong>' + res.total + '</strong>' + esc(detail);
    $('rollBar').hidden = false;
  }
  $('rollBarAgain').onclick = () => { if (lastRollExpr) triggerDiceRoll(lastRollExpr); };
  $('rollBarClose').onclick = () => { $('rollBar').hidden = true; };

  function handleInteractiveClick(e){
    const condBtn = e.target?.closest?.('[data-cond-id]');
    if (condBtn) {
      e.preventDefault?.();
      showConditionPopup(condBtn.dataset.condId);
      return true;
    }
    const diceBtn = e.target?.closest?.('[data-dice]');
    if (diceBtn) {
      e.preventDefault?.();
      triggerDiceRoll(diceBtn.dataset.dice);
      return true;
    }
    return false;
  }

  for (const id of ['cardBody', 'trapPreview', 'sceneTrapsSection']) {
    const prev = $(id).onclick;
    $(id).onclick = e => {
      if (handleInteractiveClick(e)) return;
      prev?.(e);
    };
  }

  // Annotate monster card body with clickable conditions & dice
  const beforeV35OpenCard = openCard;
  openCard = function(m){
    beforeV35OpenCard(m);
    const body = $('cardBody');
    const blocks = body.querySelectorAll?.('.blocktext');
    if (blocks && blocks.length) {
      blocks.forEach(el => {
        el.innerHTML = annotateInteractiveText(el.textContent || '');
      });
    }
  };

  // Annotate trap previews & attached traps with clickable conditions & dice
  const trapSelectOld = $('trapSelect').onchange;
  function annotateTrapContainer(id){
    const node = $(id);
    if (!node || !node.querySelectorAll) return;
    node.querySelectorAll('p').forEach(p => {
      if (!p.querySelector('strong') && !p.classList?.contains('hint') && p.textContent && p.textContent.length > 25) {
        p.innerHTML = annotateInteractiveText(p.textContent);
      }
    });
  }
  $('trapSelect').onchange = e => { trapSelectOld?.(e); annotateTrapContainer('trapPreview'); };
  $('trapCategory').addEventListener?.('change', () => annotateTrapContainer('trapPreview'));
  $('trapSearch').addEventListener?.('input', () => annotateTrapContainer('trapPreview'));

  // Populate 18 conditions reference inside Help Dialog
  $('conditionsRefList').innerHTML = CONDITIONS_DATA.map(c =>
    '<div class="cond-ref-item"><strong>' + esc(c.name) + ' <small class="muted">с. ' + esc(c.page) + '</small></strong><div class="cond-ref-chips">' + (c.chips || []).map(ch => '<span class="tag">' + esc(ch) + '</span>').join('') + '</div><p>' + esc(c.shortText) + '</p></div>'
  ).join('');

  // --- 3. Biomes & Tactical Roles Filters ---
  $('biomeFilter').innerHTML = '<option value="">Любой биом</option>' + BIOME_OPTIONS.map(b => '<option value="' + esc(b.key) + '">' + esc(b.label) + '</option>').join('');
  $('roleFilter').innerHTML = '<option value="">Любая роль</option>' + ROLE_OPTIONS.map(r => '<option value="' + esc(r.key) + '">' + esc(r.label) + '</option>').join('');

  const beforeV35Filtered = filtered;
  filtered = function(){
    const list = beforeV35Filtered();
    const biome = $('biomeFilter').value || '';
    const role = $('roleFilter').value || '';
    if (!biome && !role) return list;
    return list.filter(m => (!biome || inferMonsterBiomes(m).includes(biome)) && (!role || inferMonsterRoles(m).includes(role)));
  };

  const beforeV35Context = contextKey;
  contextKey = function(){
    return beforeV35Context() + JSON.stringify([$('biomeFilter').value || '', $('roleFilter').value || '']);
  };

  const beforeV35Chips = renderFilterChips;
  renderFilterChips = function(){
    beforeV35Chips();
    const biome = $('biomeFilter').value || '';
    const role = $('roleFilter').value || '';
    if (!biome && !role) return;
    const extra = [];
    if (biome) {
      const label = BIOME_OPTIONS.find(b => b.key === biome)?.label || biome;
      extra.push('<button class="filter-chip" data-chip-kind="biomeFilter" data-chip-value="" title="Убрать фильтр"><span>Биом: ' + esc(label) + '</span> ×</button>');
    }
    if (role) {
      const label = ROLE_OPTIONS.find(r => r.key === role)?.label || role;
      extra.push('<button class="filter-chip" data-chip-kind="roleFilter" data-chip-value="" title="Убрать фильтр"><span>Роль: ' + esc(label) + '</span> ×</button>');
    }
    $('filterChips').innerHTML += extra.join('');
    $('filterChips').hidden = false;
  };

  const beforeV35ChipsClick = $('filterChips').onclick;
  $('filterChips').onclick = e => {
    const b = e.target?.closest?.('button');
    if (b && (b.dataset.chipKind === 'biomeFilter' || b.dataset.chipKind === 'roleFilter')) {
      $(b.dataset.chipKind).value = '';
      visible = 12;
      renderCatalog();
      return;
    }
    beforeV35ChipsClick?.(e);
  };

  const beforeV35Reset = $('resetFilters').onclick;
  $('resetFilters').onclick = () => {
    $('biomeFilter').value = '';
    $('roleFilter').value = '';
    beforeV35Reset?.();
  };

  for (const id of ['biomeFilter', 'roleFilter']) {
    $(id).onchange = () => { visible = 12; renderCatalog(); };
  }

  // --- 4. Allies & Third Party ---
  function populateAllyQuickSelect(){
    const sel = $('allyQuickSelect');
    const prev = sel.value;
    sel.innerHTML = '<option value="">Выбрать существо из бестиария…</option>' +
      db.slice().sort((a, b) => a.название.localeCompare(b.название, 'ru'))
        .map(m => '<option value="' + esc(m.id) + '">' + esc(m.название) + ' (' + (m.сложность === '' ? '?' : num(m.сложность)) + ' оч.)</option>').join('');
    if (prev && db.some(m => m.id === prev)) sel.value = prev;
  }

  function addAllyEntry(m, side){
    if (!m) return;
    const list = normalizedAllies(state.allies);
    const existing = list.find(a => a.monster.id === m.id && a.side === side);
    actionLabel = side === 'third' ? 'Добавление третьей стороны' : 'Добавление союзника';
    if (existing) existing.count = Math.min(999, existing.count + 1);
    else list.push({id: 'al-' + m.id + '-' + side + '-' + Date.now().toString(36), monster: clone(m), count: 1, side});
    state.allies = list;
    renderAlliesUI();
    persist();
    toast((side === 'third' ? 'Третья сторона: ' : 'Союзник героев: ') + m.название);
  }

  function renderAlliesUI(){
    const list = normalizedAllies(state.allies);
    const summary = allyBalanceSummary(state);
    $('alliesCount').textContent = list.length ? '· ' + list.reduce((n, a) => n + a.count, 0) : '';
    const note = $('alliesBalanceNote');
    if (summary.allyCount || summary.thirdCount) {
      const parts = [];
      if (summary.allyCount) parts.push('Союзники героев: ' + summary.allyCount + ' (' + num(summary.allyCost) + ' оч.) · ориентир чистой нагрузки врагов: ' + num(summary.netEnemyLoad) + ' оч.');
      if (summary.thirdCount) parts.push('Третья сторона: ' + summary.thirdCount + ' (' + num(summary.thirdCost) + ' оч.) - действует независимо.');
      note.textContent = parts.join(' ');
      note.hidden = false;
    } else {
      note.hidden = true;
      note.textContent = '';
    }
    $('alliesList').innerHTML = list.map((a, i) =>
      '<article class="attached-trap-card ally-row" style="margin-top:8px"><div><button class="namebutton" type="button" data-ally-open="' + i + '">' + esc(enemyDisplayName(a)) + '</button>' +
      '<div class="trap-meta" style="margin-top:4px"><span class="tag">' + (a.side === 'ally' ? 'Союзник героев' : 'Третья сторона') + '</span><span class="hint" style="margin:0">' + (a.monster.сложность === '' ? '?' : num(a.count * a.monster.сложность) + ' оч.') + '</span></div></div>' +
      '<div class="tools"><select class="small" data-ally-side="' + i + '" aria-label="Сторона" style="width:auto;min-height:34px;padding:4px 8px"><option value="ally" ' + (a.side === 'ally' ? 'selected' : '') + '>Союзник</option><option value="third" ' + (a.side === 'third' ? 'selected' : '') + '>3-я сторона</option></select>' +
      '<button class="small" type="button" data-ally-minus="' + i + '">−</button><b>' + a.count + '</b><button class="small" type="button" data-ally-plus="' + i + '">+</button>' +
      '<button class="small icon" type="button" data-ally-del="' + i + '" aria-label="Убрать">×</button></div></article>'
    ).join('') || '<p class="hint">Союзники и третья сторона не добавлены. Можно выбрать выше или из карточки любого существа.</p>';
  }

  $('addAllyBtn').onclick = () => {
    const m = db.find(x => x.id === $('allyQuickSelect').value);
    if (!m) return toast('Сначала выберите существо из списка.');
    addAllyEntry(m, $('allySideSelect').value === 'third' ? 'third' : 'ally');
  };
  $('cardAddAlly').onclick = () => { if (selected) addAllyEntry(selected, 'ally'); };
  $('cardAddThird').onclick = () => { if (selected) addAllyEntry(selected, 'third'); };

  $('alliesList').onclick = e => {
    const b = e.target?.closest?.('button');
    if (!b) return;
    const d = b.dataset;
    const list = normalizedAllies(state.allies);
    if (d.allyOpen !== undefined && list[+d.allyOpen]) return openCard(list[+d.allyOpen].monster);
    if (d.allyMinus !== undefined && list[+d.allyMinus]) {
      actionLabel = 'Изменение союзников';
      if (list[+d.allyMinus].count > 1) list[+d.allyMinus].count--;
      else list.splice(+d.allyMinus, 1);
    } else if (d.allyPlus !== undefined && list[+d.allyPlus]) {
      actionLabel = 'Изменение союзников';
      list[+d.allyPlus].count = Math.min(999, list[+d.allyPlus].count + 1);
    } else if (d.allyDel !== undefined && list[+d.allyDel]) {
      actionLabel = 'Удаление союзника';
      list.splice(+d.allyDel, 1);
    } else return;
    state.allies = list;
    renderAlliesUI();
    persist();
  };
  $('alliesList').onchange = e => {
    const idx = e.target?.dataset?.allySide;
    if (idx === undefined) return;
    const list = normalizedAllies(state.allies);
    if (!list[+idx]) return;
    actionLabel = 'Смена стороны участника';
    list[+idx].side = e.target.value === 'third' ? 'third' : 'ally';
    state.allies = list;
    renderAlliesUI();
    persist();
  };

  // --- 5. Quick Scene Modifiers (Weak/Veteran) & 1-Click Collapse to Mob ---
  const beforeV35Result = renderResult;
  renderResult = function(){
    beforeV35Result();
    const cards = $('enemies').querySelectorAll?.('article.enemy');
    if (cards && cards.length === state.enemies.length) {
      cards.forEach((card, i) => {
        const e = state.enemies[i];
        const details = card.querySelector('details.row-options');
        if (details && !details.querySelector('[data-mod-key]')) {
          const curMod = e.modKey || 'normal';
          const lbl = document.createElement('label');
          lbl.innerHTML = 'Модификатор в сцене (авторский)<select data-mod-key="' + i + '">' +
            Object.values(MONSTER_MODIFIERS).map(m => '<option value="' + esc(m.key) + '" ' + (curMod === m.key ? 'selected' : '') + '>' + esc(m.label) + '</option>').join('') +
            '</select>';
          details.appendChild?.(lbl);
        }
        if (e.modKey && e.modKey !== 'normal') {
          const orig = card.querySelector('.origin');
          if (orig && !orig.textContent.includes('Ослабленный') && !orig.textContent.includes('Ветеран')) {
            orig.textContent = (e.modKey === 'weak' ? 'Ослабленный · ' : 'Ветеран · ') + orig.textContent;
          }
        }
      });
    }
    // Add 1-click collapse-to-mob button inside SotWW insights
    const mobBtn = $('sotwwInsights').querySelector?.('[data-find-mob]');
    if (mobBtn && !$('sotwwInsights').querySelector?.('[data-collapse-mob]')) {
      const collapse = document.createElement('button');
      collapse.className = 'small primary';
      collapse.type = 'button';
      collapse.dataset.collapseMob = '1';
      collapse.style.marginTop = '6px';
      collapse.style.marginRight = '6px';
      collapse.textContent = 'Свернуть стек в «Толпу» (1 клик)';
      mobBtn.before?.(collapse);
    }
    renderAlliesUI();
    annotateTrapContainer('sceneTrapsSection');
  };

  const beforeV35EnemyChange = $('enemies').onchange;
  $('enemies').onchange = e => {
    if (e.target?.dataset?.modKey !== undefined) {
      const i = Number(e.target.dataset.modKey);
      if (state.enemies[i]) {
        actionLabel = 'Модификатор существа в сцене';
        state.enemies[i] = applyMonsterModifier(state.enemies[i], e.target.value);
        renderResult();
        persist();
      }
      return;
    }
    beforeV35EnemyChange?.(e);
  };

  const beforeV35InsightsClick = $('sotwwInsights').onclick;
  $('sotwwInsights').onclick = e => {
    if (e.target?.closest?.('[data-collapse-mob]')) {
      const idx = state.enemies.findIndex(x => (state.waveMode !== 'waves' || x.waveId === state.activeWave) && x.count >= 8 && typeof x.monster.сложность === 'number' && x.monster.сложность > 0 && x.monster.сложность <= 2 && !/толп/i.test(x.monster.название));
      if (idx < 0) return toast('Нет подходящего стека от 8 слабых существ.');
      const mob = collapseToMobEntry(state.enemies[idx], db);
      if (!mob) return toast('В текущей базе нет карточек шаблона «Толпа».');
      actionLabel = 'Свёртывание стека в Толпу';
      state.enemies[idx] = mob;
      renderResult();
      persist();
      toast('Свёрнуто в «' + mob.customName + '» (можно отменить Ctrl+Z).');
      return;
    }
    beforeV35InsightsClick?.(e);
  };

  // --- 6. Regular Rank Treasure Generator & Full 56-item Book Catalog ---
  function renderTreasureOutput(){
    if (!lastTreasure) return;
    const t = lastTreasure;
    const itemsHtml = t.items.length
      ? '<ul>' + t.items.map(it => '<li><b>' + esc(it.name) + '</b> (' + esc(it.price || it.rarity) + ') — ' + esc(it.text) + ' <small class="muted">[' + esc(it.source) + (it.page ? ', с. ' + esc(it.page) : '') + ']</small></li>').join('') + '</ul>'
      : '<p class="hint">В этот раз вся награда выдана монетами.</p>';
    $('treasureOutput').innerHTML = '<h3>Награда · ' + esc(t.rankLabel) + ' · ' + esc(t.generosityLabel) + '</h3>' +
      '<p class="hint">Ориентир «Тайн» (с. 50): ' + esc(t.bookRange) + ' × ' + t.heroes + ' = ' + num(t.totalGold) + ' зм (предметы учтены за полцены)</p>' +
      '<p><strong>Монеты:</strong> ' + esc(t.coinsText) + '</p>' +
      '<p><strong>Расходники и безделушки:</strong></p>' + itemsHtml +
      '<div class="item-actions">' +
      '<button class="small primary" type="button" data-tr-act="attach">+ В сцену</button>' +
      '<button class="small" type="button" data-tr-act="save">Сохранить</button>' +
      '<button class="small" type="button" data-tr-act="player">Карточка игрока</button></div>';
  }

  function treasureToLootEntry(t){
    return {
      id: 'tr-' + Date.now().toString(36),
      kind: 'Добыча (' + t.generosityLabel + ')',
      name: 'Добыча: ' + t.coinsText.split(' (')[0] + (t.items.length ? ' + ' + t.items.map(x => x.name).join(', ') : ''),
      source: '«Тайны Странного волшебника», с. 50',
      appearance: 'Монеты: ' + t.coinsText,
      power: t.items.map(x => x.name + ' (' + x.price + '): ' + x.text).join('\n') || 'Денежная награда без магических предметов.',
      secret: 'Бюджет награды: ' + num(t.totalGold) + ' зм (' + t.rankLabel + ', ' + t.heroes + ' героев).',
      notes: ''
    };
  }

  $('rollTreasure').onclick = () => {
    const rank = $('treasureRank').value || (state.party[0]?.rank || 'novice');
    const gen = $('treasureGenerosity').value || 'average';
    const heroes = Number($('treasureHeroes').value) || state.party.reduce((n, r) => n + r.count, 0) || 4;
    lastTreasure = generateRankTreasure(rank, gen, heroes, $('treasureWithItems').checked);
    renderTreasureOutput();
  };

  $('treasureOutput').onclick = e => {
    const b = e.target?.closest?.('[data-tr-act]');
    if (!b || !lastTreasure) return;
    const entry = treasureToLootEntry(lastTreasure);
    if (b.dataset.trAct === 'attach') {
      actionLabel = 'Добавление добычи в сцену';
      state.loot = [...normalizedLootList(state.loot, 50), entry];
      renderAll();
      persist();
      toast('Добыча прикреплена к сцене.');
    } else if (b.dataset.trAct === 'save') {
      actionLabel = 'Сохранение добычи';
      state.savedLoot = [entry, ...normalizedLootList(state.savedLoot, 200)];
      renderAll();
      persist();
      toast('Добыча сохранена в коллекцию.');
    } else if (b.dataset.trAct === 'player') {
      // Reuse player card dialog through existing inputs
      $('playerCardPreview').textContent = playerHandoutText(entry, {name: true, kind: true, appearance: true, power: true, secret: false, notes: false});
      $('pcShowName').checked = true; $('pcShowKind').checked = true; $('pcShowAppearance').checked = true; $('pcShowPower').checked = true; $('pcShowSecret').checked = false; $('pcShowNotes').checked = false;
      $('playerCardDialog').showModal?.();
    }
  };

  // Full 56-item book catalog browser in Items
  const bookLootSources = [...new Set(TREASURE_CATALOG.map(x => x.source))].sort((a, b) => a.localeCompare(b, 'ru'));
  $('bookLootSource').innerHTML = '<option value="all">Все книги (' + TREASURE_CATALOG.length + ')</option>' + bookLootSources.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('');

  function filteredBookLoot(){
    const src = $('bookLootSource').value || 'all';
    const kind = $('bookLootKind').value || 'all';
    const q = ($('bookLootSearch').value || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
    return TREASURE_CATALOG.filter(it => {
      if (src !== 'all' && it.source !== src) return false;
      if (kind !== 'all' && it.kind !== kind) return false;
      if (!q) return true;
      return [it.name, it.text, it.category, it.rarity].join(' ').toLocaleLowerCase('ru').replace(/ё/g, 'е').includes(q);
    });
  }

  function renderBookLootSelect(){
    const list = filteredBookLoot();
    const prev = $('bookLootSelect').value;
    $('bookLootSelect').innerHTML = list.map(it => '<option value="' + esc(it.id) + '">' + esc(it.name) + ' · ' + esc(it.price || it.rarity) + '</option>').join('') || '<option value="">Ничего не найдено</option>';
    if (list.some(it => it.id === prev)) $('bookLootSelect').value = prev;
    else if (list.length) $('bookLootSelect').value = list[0].id;
    renderBookLootPreview();
  }

  function selectedBookLoot(){
    return TREASURE_CATALOG.find(it => it.id === $('bookLootSelect').value) || null;
  }

  function renderBookLootPreview(){
    const it = selectedBookLoot();
    $('bookLootAttach').disabled = !it;
    $('bookLootSave').disabled = !it;
    if (!it) { $('bookLootPreview').textContent = 'Нет совпадений по фильтру.'; return; }
    $('bookLootPreview').innerHTML = '<div class="trap-meta"><span class="tag">' + esc(it.category) + '</span><span class="tag">' + esc(it.price || it.rarity) + '</span><span class="hint" style="margin:0">' + esc(it.source) + (it.page ? ' · с. ' + esc(it.page) : '') + '</span></div><p>' + annotateInteractiveText(it.text) + '</p>';
  }

  $('bookLootPreview').onclick = e => handleInteractiveClick(e);
  $('bookLootSource').onchange = renderBookLootSelect;
  $('bookLootKind').onchange = renderBookLootSelect;
  $('bookLootSearch').oninput = renderBookLootSelect;
  $('bookLootSelect').onchange = renderBookLootPreview;

  function bookItemToLootEntry(it){
    return {
      id: 'bl-' + it.id + '-' + Date.now().toString(36),
      kind: it.kind === 'consumable' ? 'Расходник' : 'Безделушка',
      name: it.name,
      source: it.source + (it.page ? ', с. ' + it.page : ''),
      appearance: it.category + ' · ' + it.rarity + (it.price ? ' · ' + it.price : ''),
      power: it.text,
      secret: '',
      notes: ''
    };
  }
  $('bookLootAttach').onclick = () => {
    const it = selectedBookLoot(); if (!it) return;
    actionLabel = 'Прикрепление книжного предмета';
    state.loot = [...normalizedLootList(state.loot, 50), bookItemToLootEntry(it)];
    renderAll(); persist(); toast('Прикреплено к сцене: ' + it.name);
  };
  $('bookLootSave').onclick = () => {
    const it = selectedBookLoot(); if (!it) return;
    actionLabel = 'Сохранение книжного предмета';
    state.savedLoot = [bookItemToLootEntry(it), ...normalizedLootList(state.savedLoot, 200)];
    renderAll(); persist(); toast('Сохранено в коллекцию: ' + it.name);
  };

  // --- 7. 2x2 Monster Cards Print + Conditions Cheat Sheet + Markdown Allies ---
  const beforeV35Markdown = sceneToMarkdown;
  sceneToMarkdown = function(s){
    let md = beforeV35Markdown(s);
    const allies = normalizedAllies(s.allies);
    if (allies.length) {
      const lines = ['', '## Союзники и третья сторона'];
      for (const a of allies) {
        const m = a.monster;
        lines.push('### ' + enemyDisplayName(a) + ' × ' + a.count + ' (' + (a.side === 'ally' ? 'Союзник героев' : 'Третья сторона') + ')');
        lines.push('- **Сложность:** ' + (m.сложность === '' ? '?' : num(m.сложность)) + ' | **Защита:** ' + (m.защита || '-') + ' | **Здоровье:** ' + (m.здоровье || '-'));
        if (m.действия) lines.push('- **Действия:** ' + briefText(m.действия, 360));
      }
      md = md.trimEnd() + '\n' + lines.join('\n') + '\n';
    }
    return md;
  };

  const beforeV35Printable = printableScene;
  printableScene = function(s){
    let html = beforeV35Printable(s);
    const allies = normalizedAllies(s.allies);
    if (allies.length) {
      const block = '<section class="print-wave"><h2>Союзники и третья сторона</h2>' +
        allies.map(a => {
          const m = a.monster;
          return '<article class="print-monster"><h3>' + esc(enemyDisplayName(a)) + ' × ' + a.count + ' <small>' + (a.side === 'ally' ? 'Союзник героев' : 'Третья сторона') + ' · сложность ' + esc(m.сложность) + '; защита ' + esc(m.защита || '-') + '; здоровье ' + esc(m.здоровье || '-') + '</small></h3>' + (m.действия ? '<p><b>Действия:</b> ' + esc(briefText(m.действия, 340)) + '</p>' : '') + '</article>';
        }).join('') + '</section>';
      const footIdx = html.lastIndexOf('<p class="print-foot">');
      html = footIdx >= 0 ? html.slice(0, footIdx) + block + html.slice(footIdx) : html + block;
    }
    if ($('printWithConditions')?.checked) {
      const matched = extractConditionsInScene(s);
      if (matched.length) {
        const condBlock = '<section class="print-wave"><h2>Шпаргалка состояний сцены</h2>' +
          matched.map(c => '<p><b>' + esc(c.name) + '</b> (с. ' + esc(c.page) + '): ' + esc(c.shortText) + '</p>').join('') + '</section>';
        const footIdx = html.lastIndexOf('<p class="print-foot">');
        html = footIdx >= 0 ? html.slice(0, footIdx) + condBlock + html.slice(footIdx) : html + condBlock;
      }
    }
    return html;
  };

  $('printCards').onclick = () => {
    const snap = planningSnapshot(state);
    if (!snap.enemies.length && !normalizedAllies(snap.allies).length) return toast('Сначала добавьте существ в сцену.');
    $('printSheet').innerHTML = printableMonsterCards(snap, $('printWithConditions').checked);
    window.print();
  };

  // --- 8. Shareable Scene Hash (#scene=...) ---
  $('copyShareLink').onclick = () => {
    const hash = encodeSceneHash(planningSnapshot(state), db);
    const base = (typeof location !== 'undefined' && location.href) ? location.href.split('#')[0] : '';
    const full = base ? base + hash : hash;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(() => toast('Ссылка на сцену скопирована (' + hash.length + ' симв.).'), () => prompt('Скопируйте ссылку на сцену:', full));
        return;
      }
    } catch {}
    prompt('Скопируйте ссылку на сцену:', full);
  };

  $('importShareLink').onclick = () => {
    const raw = prompt('Вставьте ссылку на сцену (#scene=…) от другого ведущего:');
    if (!raw?.trim()) return;
    const res = decodeSceneHash(raw, db);
    if (!res.ok) return toast(res.error);
    actionLabel = 'Загрузка сцены по ссылке';
    restoreSnapshot(res.scene);
    showWorkflow('3', 'composition');
    toast(res.missingIds.length ? 'Сцена загружена (не найдено в базе: ' + res.missingIds.length + ').' : 'Сцена загружена по ссылке.');
  };

  // Auto-detect incoming #scene= hash on startup
  let pendingHashScene = null;
  try {
    if (typeof location !== 'undefined' && location.hash && location.hash.startsWith('#scene=')) {
      const parsed = decodeSceneHash(location.hash, db);
      if (parsed.ok) {
        pendingHashScene = parsed.scene;
        $('hashImportTitle').textContent = 'В ссылке передана сцена «' + (parsed.scene.name || 'Без названия') + '» (' + parsed.scene.enemies.reduce((n, e) => n + e.count, 0) + ' существ).';
        $('hashImportBanner').hidden = false;
      }
    }
  } catch {}
  $('hashImportAccept').onclick = () => {
    if (!pendingHashScene) return;
    actionLabel = 'Открытие сцены из ссылки';
    restoreSnapshot(pendingHashScene);
    pendingHashScene = null;
    $('hashImportBanner').hidden = true;
    try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    showWorkflow('3', 'composition');
    toast('Сцена открыта из ссылки.');
  };
  $('hashImportDismiss').onclick = () => {
    pendingHashScene = null;
    $('hashImportBanner').hidden = true;
  };

  // --- Sync ---
  function renderV35All(){
    populateAllyQuickSelect();
    renderAlliesUI();
    renderBookLootSelect();
    $('treasureRank').value = state.party[0]?.rank || 'novice';
    $('treasureHeroes').value = String(state.party.reduce((n, r) => n + r.count, 0) || 4);
    annotateTrapContainer('trapPreview');
    annotateTrapContainer('sceneTrapsSection');
  }

  const beforeV35Setup = setupFilters;
  setupFilters = function(){
    beforeV35Setup();
    populateAllyQuickSelect();
  };

  const beforeV35All = renderAll;
  renderAll = function(){
    beforeV35All();
    renderV35All();
  };

  const beforeV35Clear = $('clearBattle').onclick;
  $('clearBattle').onclick = () => {
    beforeV35Clear?.();
    if (!state.enemies.length) {
      state.allies = [];
      renderAlliesUI();
      persist();
    }
  };

  renderV35All();
})();
