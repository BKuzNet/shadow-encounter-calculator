// v3.9 UI: «Странные враги: Жуткие создания»
// - Live Awakened Object Configurator inside #card dialog (5 forms + Hard Mode)
// - Quick Awakened Object Workshop inside Step 2 (#creepyCreationsBox)
// - 7 official encounter locations picker on Step 1 (#creepyPlacesBox)
(function(){
  // --- 1. Step 1: 7 Official Encounter Locations (p. 3) ---
  function initCreepyLocations(){
    const sel = $('ccPlaceSelect');
    const prev = $('ccPlacePreview');
    sel.innerHTML = AWAKENED_LOCATIONS.map((loc, i) => '<option value="' + i + '">' + esc(loc.name) + '</option>').join('');
    function renderLoc(){
      const loc = AWAKENED_LOCATIONS[Number(sel.value)] || AWAKENED_LOCATIONS[0];
      prev.textContent = loc.name + ' · «Жуткие создания», с. 3. ' + loc.hook;
    }
    sel.onchange = renderLoc;
    renderLoc();

    $('ccPlaceRandom').onclick = () => {
      const idx = Math.floor(Math.random() * AWAKENED_LOCATIONS.length);
      sel.value = String(idx);
      renderLoc();
    };

    $('ccPlaceAdd').onclick = () => {
      const loc = AWAKENED_LOCATIONS[Number(sel.value)] || AWAKENED_LOCATIONS[0];
      const note = 'Место встречи: ' + loc.name + ' («Жуткие создания», с. 3)\n' + loc.hook;
      if (state.notes.includes(note)) return toast('Эта локация уже есть в заметках сцены.');
      $('notes').value = [state.notes, note].filter(Boolean).join('\n\n');
      $('notes').oninput();
      toast('Локация добавлена в заметки сцены.');
    };
  }

  // --- 2. Reusable checkboxes builder ---
  function renderCheckboxesHTML(prefix, items, selectedKeys){
    const set = new Set(selectedKeys || []);
    return items.map(it =>
      '<label class="cc-opt-item" title="' + esc(it.examples ? 'Примеры: ' + it.examples : it.summary) + '">' +
        '<input type="checkbox" data-' + prefix + '="' + esc(it.key) + '" ' + (set.has(it.key) ? 'checked' : '') + '>' +
        '<span><b>' + esc(it.label) + '</b><small>' + esc(it.summary) + '</small></span>' +
      '</label>'
    ).join('');
  }

  // --- 3. Live Configurator inside Monster Card Modal (#card) ---
  let cardAwakenedBase = null;
  let cardAwakenedForms = [];
  let cardAwakenedHard = [];

  function applyCardAwakenedPreview(){
    if (!cardAwakenedBase) return;
    const custom = buildCustomizedAwakenedObject(cardAwakenedBase, {
      forms: cardAwakenedForms,
      hardMode: cardAwakenedHard
    });
    selected = custom;
    $('cardName').textContent = custom.название;
    $('cardStats').innerHTML = ['защита','здоровье','сила','ловкость','интеллект','воля','размер','скорость']
      .filter(k => custom[k])
      .map(k => {
        const changed = custom[k] !== cardAwakenedBase[k];
        return '<div class="stat' + (changed ? ' cc-stat-changed' : '') + '"><span>' + esc(k) + '</span><b>' + esc(custom[k]) + '</b></div>';
      }).join('');
    $('cardBody').innerHTML = monsterStatblockSectionsHTML(custom, { interactive: true, compact: false });
  }

  function renderCardAwakenedPanel(m){
    const box = $('awakenedConfigurator');
    if (!isAwakenedObject(m)) {
      cardAwakenedBase = null;
      cardAwakenedForms = [];
      cardAwakenedHard = [];
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    // If user opened an already-customized snapshot from the scene, offer quick rebuild from base
    if (m.ccBaseId) {
      const base = db.find(x => x.id === m.ccBaseId);
      cardAwakenedBase = null;
      box.hidden = false;
      box.innerHTML =
        '<div class="cc-cfg-head"><strong>Настроенный пробуждённый предмет</strong><span class="tag">Жуткие создания, с. 5</span></div>' +
        (base ? '<div class="tools" style="margin-top:8px"><button type="button" class="small" data-cc-rebuild="' + esc(base.id) + '">Пересобрать из базовой карточки</button></div>' : '');
      return;
    }

    cardAwakenedBase = m;
    cardAwakenedForms = [];
    cardAwakenedHard = [];
    const allowForms = isCustomizableAwakenedBase(m);

    box.hidden = false;
    box.innerHTML =
      '<div class="cc-cfg-head"><strong>Конструктор «Жутких созданий» (с. 5)</strong><button type="button" class="small" data-cc-card-reset="1">Сбросить</button></div>' +
      (allowForms
        ? '<div class="cc-cfg-group"><div class="cc-cfg-label">Облик предмета (можно сочетать):</div><div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-form', AWAKENED_FORMS, cardAwakenedForms) + '</div></div>'
        : '<p class="hint" style="margin:4px 0 8px">Для особых пробуждённых предметов и роя доступны усиления «Тяжёлого режима» (с. 5).</p>') +
      '<div class="cc-cfg-group">' +
        '<div class="cc-cfg-label-row"><span class="cc-cfg-label">Тяжёлый режим:</span><button type="button" class="small" data-cc-card-allhard="1">Включить все 3</button></div>' +
        '<div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-hard', AWAKENED_HARD_MODE, cardAwakenedHard) + '</div>' +
      '</div>';
  }

  $('awakenedConfigurator').onchange = e => {
    const t = e.target;
    if (!t || !cardAwakenedBase) return;
    if (t.dataset?.ccCardForm) {
      const key = t.dataset.ccCardForm;
      cardAwakenedForms = t.checked
        ? [...new Set([...cardAwakenedForms, key])]
        : cardAwakenedForms.filter(k => k !== key);
      applyCardAwakenedPreview();
    } else if (t.dataset?.ccCardHard) {
      const key = t.dataset.ccCardHard;
      cardAwakenedHard = t.checked
        ? [...new Set([...cardAwakenedHard, key])]
        : cardAwakenedHard.filter(k => k !== key);
      applyCardAwakenedPreview();
    }
  };

  $('awakenedConfigurator').onclick = e => {
    const rebuildBtn = e.target?.closest?.('[data-cc-rebuild]');
    if (rebuildBtn) {
      const base = db.find(x => x.id === rebuildBtn.dataset.ccRebuild);
      if (base) openCard(base);
      return;
    }
    if (!cardAwakenedBase) return;
    if (e.target?.closest?.('[data-cc-card-reset]')) {
      cardAwakenedForms = [];
      cardAwakenedHard = [];
      renderCardAwakenedPanel(cardAwakenedBase);
      applyCardAwakenedPreview();
    } else if (e.target?.closest?.('[data-cc-card-allhard]')) {
      const allSelected = cardAwakenedHard.length === AWAKENED_HARD_MODE.length;
      cardAwakenedHard = allSelected ? [] : AWAKENED_HARD_MODE.map(h => h.key);
      const allowForms = isCustomizableAwakenedBase(cardAwakenedBase);
      $('awakenedConfigurator').innerHTML =
        '<div class="cc-cfg-head"><strong>Конструктор «Жутких созданий» (с. 5)</strong><button type="button" class="small" data-cc-card-reset="1">Сбросить</button></div>' +
        (allowForms
          ? '<div class="cc-cfg-group"><div class="cc-cfg-label">Облик предмета (можно сочетать):</div><div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-form', AWAKENED_FORMS, cardAwakenedForms) + '</div></div>'
          : '<p class="hint" style="margin:4px 0 8px">Для особых пробуждённых предметов и роя доступны усиления «Тяжёлого режима» (с. 5).</p>') +
        '<div class="cc-cfg-group">' +
          '<div class="cc-cfg-label-row"><span class="cc-cfg-label">Тяжёлый режим:</span><button type="button" class="small" data-cc-card-allhard="1">' + (cardAwakenedHard.length === AWAKENED_HARD_MODE.length ? 'Снять все 3' : 'Включить все 3') + '</button></div>' +
          '<div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-hard', AWAKENED_HARD_MODE, cardAwakenedHard) + '</div>' +
        '</div>';
      applyCardAwakenedPreview();
    }
  };

  const beforeV39OpenCard = openCard;
  openCard = function(m){
    beforeV39OpenCard(m);
    renderCardAwakenedPanel(m);
  };

  // --- 4. Step 2 Quick Workshop (#creepyCreationsBox) ---
  let wsForms = [];
  let wsHard = [];

  function creepyBookCreatures(){
    const order = ['cc-small','cc-medium','cc-large','cc-huge','cc-swarm','cc-sheet','cc-crossbow','cc-chest','cc-bed','cc-sword','cc-cavalier','cc-serpent','cc-fire'];
    const found = order.map(id => db.find(m => m.id === id)).filter(Boolean);
    if (found.length) return found;
    return db.filter(m => isAwakenedObject(m));
  }

  function currentWorkshopMonster(){
    const base = db.find(m => m.id === $('ccBaseSelect').value) || creepyBookCreatures()[0];
    if (!base) return null;
    return buildCustomizedAwakenedObject(base, { forms: wsForms, hardMode: wsHard });
  }

  function renderWorkshop(){
    const base = db.find(m => m.id === $('ccBaseSelect').value) || creepyBookCreatures()[0];
    if (!base) {
      $('ccPreview').innerHTML = '<p class="hint">Карточки дополнения «Жуткие создания» не найдены в текущей базе CSV.</p>';
      return;
    }
    const allowForms = isCustomizableAwakenedBase(base);
    if (!allowForms && wsForms.length) wsForms = [];
    $('ccFormsWrap').hidden = !allowForms;
    $('ccFormsBox').innerHTML = allowForms ? renderCheckboxesHTML('cc-ws-form', AWAKENED_FORMS, wsForms) : '';
    $('ccHardBox').innerHTML = renderCheckboxesHTML('cc-ws-hard', AWAKENED_HARD_MODE, wsHard);

    const custom = currentWorkshopMonster();
    const diffDef = custom.защита !== base.защита;
    const diffHp = custom.здоровье !== base.здоровье;
    const diffSpd = custom.скорость !== base.скорость;
    $('ccPreview').innerHTML =
      '<div class="cc-ws-card">' +
        '<div class="cc-ws-title"><b>' + esc(custom.название) + '</b> <span class="tag">Сл. ' + esc(num(custom.сложность)) + '</span></div>' +
        '<div class="cc-ws-stats">' +
          '<span' + (diffDef ? ' class="cc-hl"' : '') + '><b>Защ</b> ' + esc(custom.защита) + '</span> · ' +
          '<span' + (diffHp ? ' class="cc-hl"' : '') + '><b>Зд</b> ' + esc(custom.здоровье) + '</span> · ' +
          '<span><b>Разм</b> ' + esc(custom.размер) + '</span> · ' +
          '<span' + (diffSpd ? ' class="cc-hl"' : '') + '><b>Скор</b> ' + esc(custom.скорость) + '</span>' +
        '</div>' +
        '<div class="cc-ws-act">' + esc((custom.действия || '').split('\n')[0] || '') + '</div>' +
        (wsForms.length || wsHard.length
          ? '<div class="cc-ws-added">Добавлено: ' + esc([...wsForms.map(k => AWAKENED_FORMS.find(f => f.key === k)?.label), ...wsHard.map(k => AWAKENED_HARD_MODE.find(h => h.key === k)?.label)].filter(Boolean).join(', ')) + '</div>'
          : '') +
      '</div>';
  }

  function initWorkshop(){
    const list = creepyBookCreatures();
    const sel = $('ccBaseSelect');
    const prevVal = sel.value;
    sel.innerHTML = list.map(m => '<option value="' + esc(m.id) + '">' + esc(m.название) + ' (Сл. ' + esc(num(m.сложность)) + ')</option>').join('');
    if (list.some(m => m.id === prevVal)) sel.value = prevVal;
    renderWorkshop();
  }

  $('ccBaseSelect').onchange = () => {
    renderWorkshop();
  };
  $('ccFormsBox').onchange = e => {
    const key = e.target?.dataset?.ccWsForm;
    if (!key) return;
    wsForms = e.target.checked ? [...new Set([...wsForms, key])] : wsForms.filter(k => k !== key);
    renderWorkshop();
  };
  $('ccHardBox').onchange = e => {
    const key = e.target?.dataset?.ccWsHard;
    if (!key) return;
    wsHard = e.target.checked ? [...new Set([...wsHard, key])] : wsHard.filter(k => k !== key);
    renderWorkshop();
  };
  $('ccWsAllHard').onclick = () => {
    wsHard = wsHard.length === AWAKENED_HARD_MODE.length ? [] : AWAKENED_HARD_MODE.map(h => h.key);
    renderWorkshop();
  };
  $('ccAddBtn').onclick = () => {
    const custom = currentWorkshopMonster();
    if (!custom) return;
    add(custom);
  };
  $('ccOpenCardBtn').onclick = () => {
    const custom = currentWorkshopMonster();
    if (!custom) return;
    const base = db.find(m => m.id === $('ccBaseSelect').value);
    if (base && (wsForms.length || wsHard.length)) {
      openCard(base);
      cardAwakenedForms = [...wsForms];
      cardAwakenedHard = [...wsHard];
      // sync UI inside modal
      const allowForms = isCustomizableAwakenedBase(base);
      $('awakenedConfigurator').innerHTML =
        '<div class="cc-cfg-head"><strong>Конструктор «Жутких созданий» (с. 5)</strong><button type="button" class="small" data-cc-card-reset="1">Сбросить</button></div>' +
        (allowForms
          ? '<div class="cc-cfg-group"><div class="cc-cfg-label">Облик предмета (можно сочетать):</div><div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-form', AWAKENED_FORMS, cardAwakenedForms) + '</div></div>'
          : '<p class="hint" style="margin:4px 0 8px">Для особых пробуждённых предметов и роя доступны усиления «Тяжёлого режима» (с. 5).</p>') +
        '<div class="cc-cfg-group">' +
          '<div class="cc-cfg-label-row"><span class="cc-cfg-label">Тяжёлый режим:</span><button type="button" class="small" data-cc-card-allhard="1">' + (cardAwakenedHard.length === AWAKENED_HARD_MODE.length ? 'Снять все 3' : 'Включить все 3') + '</button></div>' +
          '<div class="cc-opt-grid">' + renderCheckboxesHTML('cc-card-hard', AWAKENED_HARD_MODE, cardAwakenedHard) + '</div>' +
        '</div>';
      applyCardAwakenedPreview();
    } else if (base) {
      openCard(base);
    }
  };

  const beforeV39SetupFilters = setupFilters;
  setupFilters = function(){
    beforeV39SetupFilters();
    initWorkshop();
  };

  initCreepyLocations();
  initWorkshop();
})();
