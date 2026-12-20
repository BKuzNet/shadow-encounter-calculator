// v3.4 UI layer: Nielsen UX, PC live roster, Traps & Hazards, SotWW insights, Items & Player Cards, Markdown & Session Plan
(function(){
  state.partyScale = normalizedPartyScale(state.partyScale);
  state.sceneBrief = normalizedBrief(state.sceneBrief);
  state.traps = normalizedTraps(state.traps);
  state.loot = normalizedLootList(state.loot, 50);
  state.savedLoot = normalizedLootList(state.savedLoot, 200);

  let activeSaveId = null;
  let lastCurio = null;
  let lastPower = null;
  let activePlayerLoot = null;
  let editingLootTarget = null; // {mode:'saved'|'curio'|'power'|'scene', id?:string}

  // --- 1. Extend snapshot / state / backup validation cleanly & backwards-compatibly ---
  const beforeV34Snapshot = planningSnapshot;
  planningSnapshot = function(s){
    const snap = beforeV34Snapshot(s);
    const scale = normalizedPartyScale(s?.partyScale);
    if (scale !== 1) snap.partyScale = scale;
    const brief = normalizedBrief(s?.sceneBrief);
    if (brief.goal || brief.tactics || brief.terrain) snap.sceneBrief = brief;
    const traps = normalizedTraps(s?.traps);
    if (traps.length) snap.traps = traps;
    const loot = normalizedLootList(s?.loot, 50);
    if (loot.length) snap.loot = loot;
    if (Array.isArray(s?.enemies) && Array.isArray(snap.enemies)) {
      snap.enemies.forEach((e, i) => {
        const cn = typeof s.enemies[i]?.customName === 'string' ? s.enemies[i].customName.trim().slice(0, 120) : '';
        if (cn) e.customName = cn;
      });
    }
    return snap;
  };

  const beforeV34PlanningState = planningState;
  planningState = function(s){
    const res = beforeV34PlanningState(s);
    res.partyScale = normalizedPartyScale(s?.partyScale);
    res.sceneBrief = normalizedBrief(s?.sceneBrief);
    res.traps = normalizedTraps(s?.traps);
    res.loot = normalizedLootList(s?.loot, 50);
    res.savedLoot = normalizedLootList(s?.savedLoot, 200);
    return res;
  };

  const beforeV34WorkspaceData = workspaceData;
  workspaceData = function(){
    const d = beforeV34WorkspaceData();
    d.savedLoot = clone(normalizedLootList(state.savedLoot, 200));
    return d;
  };

  const beforeV34ApplyWorkspace = applyWorkspace;
  applyWorkspace = function(x){
    if (x && Array.isArray(x.savedLoot)) state.savedLoot = normalizedLootList(x.savedLoot, 200);
    beforeV34ApplyWorkspace(x);
    state.partyScale = normalizedPartyScale(x?.scene?.partyScale);
    state.sceneBrief = normalizedBrief(x?.scene?.sceneBrief);
    state.traps = normalizedTraps(x?.scene?.traps);
    state.loot = normalizedLootList(x?.scene?.loot, 50);
    renderV34All();
  };

  const beforeV34Restore = restoreSnapshot;
  restoreSnapshot = function(s){
    state.partyScale = normalizedPartyScale(s?.partyScale);
    state.sceneBrief = normalizedBrief(s?.sceneBrief);
    state.traps = normalizedTraps(s?.traps);
    state.loot = normalizedLootList(s?.loot, 50);
    beforeV34Restore(s);
    renderV34All();
  };

  // --- 2. Helpers ---
  function copyTextToClipboard(text, okMsg){
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => toast(okMsg), () => fallbackCopy(text, okMsg));
        return;
      }
    } catch {}
    fallbackCopy(text, okMsg);
  }
  function fallbackCopy(text, okMsg){
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select?.();
      document.execCommand?.('copy');
      ta.remove?.();
      toast(okMsg);
    } catch {
      toast('Не удалось скопировать в буфер. Используйте скачивание файла.');
    }
  }
  function safeFileSlug(name, fallback){
    const slug = String(name || '').trim().toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return slug || fallback;
  }

  // --- 3. Step 1: Quick Saved Party, Party Scale, Scene Brief, Traps & Hazards ---
  function renderQuickPartySelect(){
    const wrap = $('quickPartyWrap'), sel = $('quickPartySelect');
    const parties = (state.saved || []).filter(s => s.kind === 'party');
    wrap.hidden = !parties.length;
    if (!parties.length) return;
    sel.innerHTML = '<option value="">Выбрать сохранённую группу (' + parties.length + ')…</option>' +
      parties.map(p => '<option value="' + esc(p.id) + '">' + esc(p.title) + ' · ' + esc(p.data.map(r => rankNames[r.rank] + ' × ' + r.count).join(' + ')) + '</option>').join('');
    sel.value = '';
  }

  $('quickPartySelect').onchange = () => {
    const id = $('quickPartySelect').value;
    if (!id) return;
    const p = state.saved.find(s => s.id === id && s.kind === 'party');
    if (!p) return;
    actionLabel = 'Выбор сохранённой группы';
    state.party = clone(p.data);
    renderParty();
    renderResult();
    persist();
    toast('Загружена группа: ' + p.title);
    $('quickPartySelect').value = '';
  };

  function renderPartyScaleUI(){
    const scale = normalizedPartyScale(state.partyScale);
    $('partyScale').value = String(scale);
    const info = effectiveTargetBudget(state);
    const note = $('partyScaleNote');
    note.hidden = scale === 1;
    if (scale !== 1) {
      const scObj = PARTY_SCALES.find(x => x.value === scale);
      note.textContent = 'Ориентир с поправкой (' + scObj.label + '): ' + num(info.scaled) + ' оч. вместо книжных ' + num(info.base) + ' оч. (' + scObj.note + ').';
    }
  }

  $('partyScale').onchange = () => {
    actionLabel = 'Поправка под партию';
    state.partyScale = normalizedPartyScale($('partyScale').value);
    renderPartyScaleUI();
    renderResult();
    persist();
  };

  function renderBriefUI(){
    const b = normalizedBrief(state.sceneBrief);
    $('briefGoal').value = b.goal;
    $('briefTactics').value = b.tactics;
    $('briefTerrain').value = b.terrain;
    const filled = [b.goal, b.tactics, b.terrain].filter(Boolean).length;
    $('sceneBriefCount').textContent = filled ? '· заполнено ' + filled + '/3' : '';

    const box = $('sceneBriefSummary');
    box.hidden = !filled;
    if (filled) {
      const parts = [];
      if (b.goal) parts.push('<p><b>Цель сцены:</b> ' + esc(b.goal) + '</p>');
      if (b.tactics) parts.push('<p><b>Тактика и мораль:</b> ' + esc(b.tactics) + '</p>');
      if (b.terrain) parts.push('<p><b>Поле боя:</b> ' + esc(b.terrain) + '</p>');
      box.innerHTML = '<h3>План сцены</h3>' + parts.join('');
    } else {
      box.innerHTML = '';
    }
  }

  for (const [id, key] of [['briefGoal', 'goal'], ['briefTactics', 'tactics'], ['briefTerrain', 'terrain']]) {
    $(id).oninput = () => {
      actionLabel = 'План живой сцены';
      state.sceneBrief = normalizedBrief({...state.sceneBrief, [key]: $(id).value});
      renderBriefUI();
      persist();
    };
  }

  // Traps & Hazards Unified Browser
  $('trapCategory').innerHTML = TRAP_CATEGORIES.map(c => '<option value="' + esc(c.key) + '">' + esc(c.label) + '</option>').join('');

  function filteredTraps(){
    const cat = $('trapCategory').value || 'all';
    const q = ($('trapSearch').value || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
    return TRAPS_CATALOG.filter(t => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (!q) return true;
      return [t.name, t.categoryLabel, t.source, t.summary, t.text].join(' ').toLocaleLowerCase('ru').replace(/ё/g, 'е').includes(q);
    });
  }

  function renderTrapSelect(){
    const list = filteredTraps();
    const prev = $('trapSelect').value;
    $('trapSelect').innerHTML = list.map(t => '<option value="' + esc(t.id) + '">' + esc(t.name) + ' · ' + esc(t.categoryLabel) + (t.bookPage ? ' (с. ' + esc(t.bookPage) + ')' : '') + '</option>').join('') || '<option value="">Ничего не найдено</option>';
    if (list.some(t => t.id === prev)) $('trapSelect').value = prev;
    else if (list.length) $('trapSelect').value = list[0].id;
    renderTrapPreview();
  }

  function selectedTrapObj(){
    const id = $('trapSelect').value;
    return TRAPS_CATALOG.find(t => t.id === id) || null;
  }

  function renderTrapPreview(){
    const t = selectedTrapObj();
    const box = $('trapPreview');
    $('trapAttach').disabled = !t;
    $('trapToNotes').disabled = !t;
    if (!t) {
      box.innerHTML = '<p class="hint">По фильтру ничего не найдено. Очистите поиск или смените категорию.</p>';
      return;
    }
    const pageInfo = (t.bookPage ? 'с. ' + t.bookPage : '') + (t.pdfPage && t.pdfPage !== t.bookPage ? ' · PDF ' + t.pdfPage : '');
    const attached = normalizedTraps(state.traps).some(x => x.id === t.id);
    $('trapAttach').textContent = attached ? 'Уже прикреплено к сцене' : 'Прикрепить к сцене';
    box.innerHTML = '<div class="trap-meta"><span class="tag">' + esc(t.categoryLabel) + '</span><span class="risk-pill ' + esc(t.lethality) + '">' + esc(LETHALITY_LABELS[t.lethality] || 'Опасность') + '</span><span class="hint" style="margin:0">' + esc(t.source) + (pageInfo ? ' · ' + esc(pageInfo) : '') + '</span></div>' +
      '<p><strong>' + esc(t.name) + '</strong></p><p style="margin-top:4px">' + esc(t.text) + '</p>';
  }

  function renderAttachedTraps(){
    const traps = normalizedTraps(state.traps);
    $('attachedTrapsCount').textContent = traps.length ? 'Прикреплено: ' + traps.length : 'Не выбрано';
    $('attachedTrapsList').innerHTML = traps.map((t, i) =>
      '<article class="attached-trap-card"><div><strong>' + esc(t.name) + ' <span class="risk-pill ' + esc(t.lethality) + '">' + esc(LETHALITY_LABELS[t.lethality] || '') + '</span></strong><p>' + esc(t.summary || t.text.slice(0, 140)) + '</p><p>' + esc(t.source) + (t.bookPage ? ', с. ' + esc(t.bookPage) : '') + '</p></div><button class="small icon" type="button" data-remove-trap="' + i + '" aria-label="Убрать ловушку ' + esc(t.name) + '">×</button></article>'
    ).join('');

    const sec = $('sceneTrapsSection');
    sec.hidden = !traps.length;
    if (traps.length) {
      sec.innerHTML = '<h3>Ловушки, опасности и условия (' + traps.length + ')</h3>' +
        traps.map((t, i) => '<article class="attached-trap-card" style="margin-top:8px"><div><strong>' + esc(t.name) + ' <span class="tag">' + esc(t.categoryLabel) + '</span> <span class="risk-pill ' + esc(t.lethality) + '">' + esc(LETHALITY_LABELS[t.lethality] || '') + '</span></strong><p style="color:var(--ink);margin-top:5px">' + esc(t.text) + '</p><p>' + esc(t.source) + (t.bookPage ? ', с. ' + esc(t.bookPage) : '') + (t.pdfPage && t.pdfPage !== t.bookPage ? ' (PDF ' + esc(t.pdfPage) + ')' : '') + '</p></div><button class="small icon" type="button" data-remove-trap="' + i + '" aria-label="Убрать ' + esc(t.name) + '">×</button></article>').join('');
    } else {
      sec.innerHTML = '';
    }

    $('liveRosterTraps').innerHTML = traps.length
      ? '<b>Ловушки и условия (' + traps.length + '):</b> ' + traps.map(t => esc(t.name)).join(', ')
      : '';
    renderTrapPreview();
  }

  $('trapCategory').onchange = renderTrapSelect;
  $('trapSearch').oninput = renderTrapSelect;
  $('trapSelect').onchange = renderTrapPreview;
  $('rollRandomTrap').onclick = () => {
    const list = filteredTraps();
    if (!list.length) return toast('В выбранной категории нет ловушек.');
    const pick = list[Math.floor(Math.random() * list.length)];
    $('trapSelect').value = pick.id;
    renderTrapPreview();
    toast('Выбрано случайно: ' + pick.name);
  };
  $('trapAttach').onclick = () => {
    const t = selectedTrapObj();
    if (!t) return;
    const current = normalizedTraps(state.traps);
    if (current.some(x => x.id === t.id)) return toast('Уже прикреплено к сцене.');
    actionLabel = 'Добавление ловушки или условия';
    state.traps = [...current, clone(t)];
    renderAttachedTraps();
    renderSotwwInsights();
    persist();
    toast('Прикреплено к сцене: ' + t.name);
  };
  $('trapToNotes').onclick = () => {
    const t = selectedTrapObj();
    if (!t) return;
    const block = t.name + ' (' + t.categoryLabel + ' · ' + t.source + (t.bookPage ? ', с. ' + t.bookPage : '') + ')\n' + t.text;
    if (state.notes.includes(block)) return toast('Уже есть в заметках сцены.');
    actionLabel = 'Добавление ловушки в заметки';
    $('notes').value = [state.notes, block].filter(Boolean).join('\n\n');
    $('notes').oninput();
    toast('Добавлено в заметки сцены.');
  };
  function handleRemoveTrapClick(e){
    const b = e.target.closest('[data-remove-trap]');
    if (!b) return;
    const idx = Number(b.dataset.removeTrap);
    const list = normalizedTraps(state.traps);
    if (!list[idx]) return;
    actionLabel = 'Удаление ловушки';
    const removed = list.splice(idx, 1)[0];
    state.traps = list;
    renderAttachedTraps();
    renderSotwwInsights();
    persist();
    toast('Убрано из сцены: ' + removed.name);
  }
  $('attachedTrapsList').onclick = handleRemoveTrapClick;
  $('sceneTrapsSection').onclick = handleRemoveTrapClick;

  // --- 4. Step 2: Live Budget Bar, Inline Catalog Counters & Risks, Live Roster, Error Recovery ---
  function renderLiveWorkspace(){
    const rows = state.waveMode === 'waves' ? waveRows() : state.enemies;
    const targetInfo = effectiveTargetBudget(state);
    const goalBudget = targetInfo.scale !== 1 ? targetInfo.scaled : targetInfo.base;
    const sum = totalCost(rows);
    const count = rows.reduce((n, e) => n + e.count, 0);
    const rating = rate(rows, state.party, state.profile);
    const pct = goalBudget > 0 ? Math.min(100, Math.round(sum / goalBudget * 100)) : 0;
    const over = sum > goalBudget;
    const activeWaveName = state.waveMode === 'waves' ? (state.waves.find(w => w.id === state.activeWave)?.name || 'Волна') : 'Состав сцены';

    $('liveBudgetBar').className = 'live-budget-bar' + (over ? ' over' : '');
    $('liveBudgetTitle').textContent = activeWaveName + ' · ' + rating.label + (over ? ' (выше цели)' : '');
    $('liveBudgetStats').textContent = num(sum) + ' / ' + num(goalBudget) + ' оч.' + (targetInfo.scale !== 1 ? ' (×' + num(targetInfo.scale) + ')' : '') + ' · существ: ' + count;
    $('liveBudgetMeter').style.width = pct + '%';

    $('liveRosterBadge').textContent = count + ' · ' + num(sum) + ' оч.';
    $('liveRosterSub').textContent = state.waveMode === 'waves' ? 'Волна: ' + activeWaveName : 'Изменения сразу видны и на шаге 3';

    if (!rows.length) {
      $('liveRosterList').innerHTML = '<div class="empty" style="padding:18px 12px;margin:0">Пока пусто. Нажмите «+» в бестиарии или выберите вариант автоподбора.</div>';
    } else {
      $('liveRosterList').innerHTML = rows.map(e => {
        const idx = state.enemies.indexOf(e);
        const shown = enemyDisplayName(e);
        return '<article class="live-roster-item"><div class="live-roster-head"><button class="namebutton" type="button" data-live-open="' + idx + '">' + esc(shown) + '</button><button class="small icon" type="button" data-live-remove="' + idx + '" aria-label="Убрать ' + esc(shown) + '">×</button></div>' +
          '<div class="live-roster-controls"><button class="small" type="button" data-live-minus="' + idx + '" aria-label="Уменьшить">−</button><b>' + e.count + '</b><button class="small" type="button" data-live-plus="' + idx + '" aria-label="Увеличить">+</button><span class="enemy-total">' + (e.monster.сложность === '' ? '?' : num(e.count * e.monster.сложность) + ' оч.') + '</span></div></article>';
      }).join('');
    }

    const insights = sotwwBalanceInsights(state);
    $('liveRosterInsights').innerHTML = insights.slice(0, 3).map(ins =>
      '<div class="insight-card ' + esc(ins.level) + '"><strong>' + esc(ins.title) + '</strong><span>' + esc(ins.text) + '</span></div>'
    ).join('');
    $('liveGoScene').disabled = !state.enemies.length && !normalizedTraps(state.traps).length;
  }

  $('liveRosterList').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.liveOpen !== undefined) return openCard(state.enemies[+d.liveOpen].monster);
    if (d.liveRemove !== undefined) {
      actionLabel = 'Удаление из живого состава';
      state.enemies.splice(+d.liveRemove, 1);
    } else if (d.liveMinus !== undefined) {
      actionLabel = 'Изменение количества';
      const item = state.enemies[+d.liveMinus];
      if (item.count > 1) item.count--;
      else state.enemies.splice(+d.liveMinus, 1);
    } else if (d.livePlus !== undefined) {
      actionLabel = 'Изменение количества';
      state.enemies[+d.livePlus].count = Math.min(999, state.enemies[+d.livePlus].count + 1);
    } else return;
    renderResult();
    persist();
  };
  $('liveGoScene').onclick = () => showWorkflow('3', 'composition');

  // Enhance catalog rows with inline - N + counters and risk tags
  const beforeV34Catalog = renderCatalog;
  renderCatalog = function(){
    beforeV34Catalog();
    const list = filtered().slice(0, visible);
    const waveCounts = new Map();
    for (const e of (state.waveMode === 'waves' ? waveRows() : state.enemies)) {
      waveCounts.set(e.monster.id, (waveCounts.get(e.monster.id) || 0) + e.count);
    }
    const articles = $('catalog').querySelectorAll?.('article.creature');
    if (!articles || !articles.length) return;
    articles.forEach((art, i) => {
      const m = list[i];
      if (!m) return;
      const risks = riskTags(m);
      if (risks.length && !art.querySelector('.catalog-risks')) {
        const origin = art.querySelector('.origin');
        if (origin) {
          const div = document.createElement('div');
          div.className = 'catalog-risks';
          div.innerHTML = risks.map(r => '<span class="mini-risk">' + esc(r.label) + '</span>').join('');
          origin.after?.(div);
        }
      }
      const qty = waveCounts.get(m.id) || 0;
      const addBtn = art.querySelector('[data-add]');
      if (qty > 0 && addBtn) {
        const box = document.createElement('div');
        box.className = 'catalog-qty';
        box.innerHTML = '<button class="small icon" type="button" data-cat-minus="' + esc(m.id) + '" aria-label="Убрать один ' + esc(m.название) + '">−</button><span class="qty-badge" title="Уже в текущей волне">' + qty + '</span><button class="small icon" type="button" data-add="' + esc(m.id) + '" aria-label="Добавить ещё ' + esc(m.название) + '">+</button>';
        addBtn.replaceWith?.(box);
      }
    });
  };

  const beforeV34CatalogClick = $('catalog').onclick;
  $('catalog').onclick = e => {
    const minus = e.target.closest?.('[data-cat-minus]');
    if (minus) {
      const id = minus.dataset.catMinus;
      const idx = state.enemies.findIndex(x => x.monster.id === id && (state.waveMode !== 'waves' || x.waveId === state.activeWave));
      if (idx >= 0) {
        actionLabel = 'Уменьшение количества';
        if (state.enemies[idx].count > 1) state.enemies[idx].count--;
        else state.enemies.splice(idx, 1);
        renderResult();
        persist();
      }
      return;
    }
    beforeV34CatalogClick?.(e);
  };

  // Recovery buttons when auto-generation yields 0 offers
  function renderGenRecovery(){
    const box = $('genRecovery');
    if (offers.length || !$('genNote').textContent) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const btns = [];
    const scopes = effectiveScopes();
    const hasFilters = scopes.sources.length || scopes.types.length || $('search').value.trim() || $('riskFilter').value || $('minCost').value !== '' || $('maxCost').value !== '';
    if (hasFilters) btns.push('<button class="small" type="button" data-recover="filters">Сбросить фильтры и повторить</button>');
    const ex = normalizedExclusions(state.exclusions);
    if (ex.control || ex.stun || ex.oneCaster) btns.push('<button class="small" type="button" data-recover="exclusions">Снять исключения и повторить</button>');
    if ($('cohesionGroup').value) btns.push('<button class="small" type="button" data-recover="group">Любая группа и повторить</button>');
    if ($('scenario').value && $('scenario').value !== 'auto') btns.push('<button class="small" type="button" data-recover="scenario">Любой состав и повторить</button>');
    box.hidden = !btns.length;
    box.innerHTML = btns.join('');
  }

  $('genRecovery').onclick = e => {
    const b = e.target.closest?.('[data-recover]');
    if (!b) return;
    const mode = b.dataset.recover;
    if (mode === 'filters') $('resetFilters').onclick();
    else if (mode === 'exclusions') {
      $('excludeControl').checked = false;
      $('excludeStun').checked = false;
      $('oneCaster').checked = false;
      state.exclusions = {control: false, stun: false, oneCaster: false};
      renderSelectionSummary();
    } else if (mode === 'group') {
      $('cohesionGroup').value = '';
      $('cohesionGroup').onchange?.();
    } else if (mode === 'scenario') {
      $('scenario').value = 'auto';
      state.scenario = 'auto';
      syncRadioChoices();
    }
    $('generate').onclick();
  };

  const beforeV34Generate = $('generate').onclick;
  $('generate').onclick = e => {
    beforeV34Generate(e);
    renderGenRecovery();
  };

  // --- 5. Step 3: SotWW Insights, Reskin Name, Scene Loot, Active Save Update, Markdown ---
  function renderSotwwInsights(){
    const insights = sotwwBalanceInsights(state);
    $('sotwwInsights').innerHTML = insights.map(ins =>
      '<article class="insight-card ' + esc(ins.level) + '"><strong>' + esc(ins.title) + '</strong><span>' + esc(ins.text) + '</span>' +
      (ins.code === 'mob-hint' ? ' <button class="small" type="button" data-find-mob="1" style="margin-top:6px">Найти шаблон «Толпа» в бестиарии</button>' : '') +
      '</article>'
    ).join('');
  }

  $('sotwwInsights').onclick = e => {
    if (!e.target.closest?.('[data-find-mob]')) return;
    setChoiceMode('manual');
    $('search').value = 'Толпа';
    visible = 12;
    renderCatalog();
    showWorkflow('2');
    toast('Показаны шаблоны «Толпа» из Зверинца.');
  };

  function renderSceneLoot(){
    const list = normalizedLootList(state.loot, 50);
    const sec = $('sceneLootSection');
    sec.hidden = !list.length;
    if (!list.length) { sec.innerHTML = ''; return; }
    sec.innerHTML = '<h3>Находки в этой сцене (' + list.length + ')</h3>' +
      list.map((item, i) =>
        '<article class="attached-trap-card" style="margin-top:8px"><div><strong>' + esc(item.name) + ' <span class="tag">' + esc(item.kind) + '</span></strong>' +
        (item.appearance ? '<p>' + esc(item.appearance) + '</p>' : '') +
        (item.power ? '<p style="color:var(--ink)">' + esc(item.power) + '</p>' : '') +
        (item.secret ? '<p><b>Тайна Мудреца:</b> ' + esc(item.secret) + '</p>' : '') +
        '</div><div class="tools"><button class="small" type="button" data-scene-loot-card="' + i + '">Игроку</button><button class="small icon" type="button" data-remove-scene-loot="' + i + '" aria-label="Убрать находку">×</button></div></article>'
      ).join('');
  }

  $('sceneLootSection').onclick = e => {
    const cardBtn = e.target.closest?.('[data-scene-loot-card]');
    if (cardBtn) {
      const item = normalizedLootList(state.loot, 50)[Number(cardBtn.dataset.sceneLootCard)];
      if (item) openPlayerCardDialog(item);
      return;
    }
    const remBtn = e.target.closest?.('[data-remove-scene-loot]');
    if (remBtn) {
      const idx = Number(remBtn.dataset.removeSceneLoot);
      const list = normalizedLootList(state.loot, 50);
      if (!list[idx]) return;
      actionLabel = 'Удаление находки из сцены';
      list.splice(idx, 1);
      state.loot = list;
      renderSceneLoot();
      persist();
    }
  };

  function renderActiveSaveBar(){
    const bar = $('activeSaveBar');
    const rec = activeSaveId ? state.saved.find(s => s.id === activeSaveId && s.kind === 'battle') : null;
    if (!rec) {
      activeSaveId = null;
      bar.hidden = true;
      return;
    }
    const dirty = JSON.stringify(planningSnapshot(rec.data)) !== JSON.stringify(planningSnapshot(state));
    bar.hidden = false;
    bar.className = 'active-save-bar' + (dirty ? ' dirty' : '');
    $('activeSaveStatus').textContent = 'Открыта сцена «' + rec.title + '»' + (dirty ? ' · есть несохранённые изменения' : ' · совпадает с сохранённой');
    $('updateBattle').disabled = !dirty;
  }

  $('updateBattle').onclick = () => {
    const rec = activeSaveId ? state.saved.find(s => s.id === activeSaveId && s.kind === 'battle') : null;
    if (!rec) return;
    const snap = planningSnapshot(state);
    const doUpdate = () => {
      actionLabel = 'Обновление сохранённой сцены';
      rec.data = snap;
      if (state.name.trim()) rec.title = state.name.trim().slice(0, 100);
      renderSaved();
      renderActiveSaveBar();
      persist();
      toast('Обновлена сцена: ' + rec.title);
    };
    const issues = sceneProblems(snap);
    if (issues.length) {
      pendingSave = doUpdate;
      $('saveWarnings').innerHTML = '<ul>' + issues.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
      $('saveCheckDialog').showModal();
    } else {
      doUpdate();
    }
  };

  // Inject customName (reskin) field into each enemy card on Step 3
  const beforeV34Result = renderResult;
  renderResult = function(){
    beforeV34Result();
    const enemiesBox = $('enemies');
    const cards = enemiesBox.querySelectorAll?.('article.enemy');
    if (cards && cards.length === state.enemies.length) {
      cards.forEach((card, i) => {
        const e = state.enemies[i];
        const shown = enemyDisplayName(e);
        if (e.customName && e.customName.trim() && e.customName.trim() !== e.monster.название) {
          const btn = card.querySelector('[data-enemy-open]');
          if (btn) btn.textContent = shown;
          const orig = card.querySelector('.origin');
          if (orig) orig.textContent = 'База: ' + e.monster.название + ' · ' + orig.textContent;
        }
        const details = card.querySelector('details.row-options');
        if (details && !details.querySelector('[data-custom-name]')) {
          const lbl = document.createElement('label');
          lbl.innerHTML = 'Название в этой сцене (рескин)<input type="text" maxlength="120" data-custom-name="' + i + '" value="' + esc(e.customName || '') + '" placeholder="' + esc(e.monster.название) + '">';
          const firstLabel = details.querySelector('label');
          if (firstLabel) firstLabel.after?.(lbl);
          else details.appendChild?.(lbl);
        }
      });
    }
    renderPartyScaleUI();
    renderSotwwInsights();
    renderLiveWorkspace();
    renderCatalog();
    renderActiveSaveBar();
    renderNavBadges();
  };

  const beforeV34EnemyChange = $('enemies').onchange;
  $('enemies').onchange = e => {
    if (e.target.dataset?.customName !== undefined) {
      const i = Number(e.target.dataset.customName);
      if (state.enemies[i]) {
        actionLabel = 'Переименование противника в сцене';
        const val = String(e.target.value || '').trim().slice(0, 120);
        if (val) state.enemies[i].customName = val;
        else delete state.enemies[i].customName;
        renderResult();
        persist();
      }
      return;
    }
    beforeV34EnemyChange?.(e);
  };

  // Markdown export buttons
  function doCopyMarkdown(){
    copyTextToClipboard(sceneToMarkdown(planningSnapshot(state)), 'Сцена скопирована в формате Markdown.');
  }
  $('copyMarkdown').onclick = doCopyMarkdown;
  $('copyMarkdownQuick').onclick = doCopyMarkdown;
  $('downloadMarkdown').onclick = () => {
    const snap = planningSnapshot(state);
    download(safeFileSlug(snap.name, 'shadow-scene') + '.md', sceneToMarkdown(snap), 'text/markdown;charset=utf-8');
  };

  // Enhance printableScene to include Brief, Reskin, Traps and Loot
  const beforeV34Printable = printableScene;
  printableScene = function(s){
    const displayClone = clone(s);
    for (const e of displayClone.enemies) {
      if (e.customName && e.customName.trim() && e.customName.trim() !== e.monster.название) {
        e.monster.название = e.customName.trim() + ' (база: ' + e.monster.название + ')';
      }
    }
    let html = beforeV34Printable(displayClone);
    const brief = normalizedBrief(s.sceneBrief);
    const traps = normalizedTraps(s.traps);
    const loot = normalizedLootList(s.loot, 50);
    const extraBlocks = [];
    if (brief.goal || brief.tactics || brief.terrain) {
      extraBlocks.push('<section class="print-wave"><h2>План сцены</h2>' +
        (brief.goal ? '<p><b>Цель:</b> ' + esc(brief.goal) + '</p>' : '') +
        (brief.tactics ? '<p><b>Тактика и мораль:</b> ' + esc(brief.tactics) + '</p>' : '') +
        (brief.terrain ? '<p><b>Поле боя:</b> ' + esc(brief.terrain) + '</p>' : '') + '</section>');
    }
    if (traps.length) {
      extraBlocks.push('<section class="print-wave"><h2>Ловушки, опасности и условия</h2>' +
        traps.map(t => '<article class="print-monster"><h3>' + esc(t.name) + ' <small>' + esc(t.categoryLabel) + ' · ' + esc(LETHALITY_LABELS[t.lethality] || '') + '</small></h3><p>' + esc(t.text) + '</p><p class="print-source">' + esc(t.source) + (t.bookPage ? ' · с. ' + esc(t.bookPage) : '') + (t.pdfPage && t.pdfPage !== t.bookPage ? ' · PDF ' + esc(t.pdfPage) : '') + '</p></article>').join('') + '</section>');
    }
    if (loot.length) {
      extraBlocks.push('<section class="print-wave"><h2>Находки и сокровища</h2>' +
        loot.map(item => '<article class="print-monster"><h3>' + esc(item.name) + ' <small>' + esc(item.kind) + '</small></h3>' +
          (item.appearance ? '<p><b>Вид:</b> ' + esc(item.appearance) + '</p>' : '') +
          (item.power ? '<p><b>Свойства:</b> ' + esc(item.power) + '</p>' : '') +
          (item.secret ? '<p><b>Тайна / цена (Мудрецу):</b> ' + esc(item.secret) + '</p>' : '') +
          (item.source ? '<p class="print-source">' + esc(item.source) + '</p>' : '') + '</article>').join('') + '</section>');
    }
    if (extraBlocks.length) {
      const footIdx = html.lastIndexOf('<p class="print-foot">');
      if (footIdx >= 0) html = html.slice(0, footIdx) + extraBlocks.join('') + html.slice(footIdx);
      else html += extraBlocks.join('');
    }
    return html;
  };

  // Allow printing even if scene has traps/notes without enemies
  $('print').onclick = () => {
    if (!state.enemies.length && !normalizedTraps(state.traps).length && !normalizedLootList(state.loot).length) {
      return toast('Сначала добавьте противников, ловушки или находки.');
    }
    $('printSheet').innerHTML = printableScene(planningSnapshot(state));
    window.print();
  };

  // Track activeSaveId when loading or saving a battle
  const beforeV34SavedClick = $('saved').onclick;
  $('saved').onclick = e => {
    const b = e.target.closest?.('button');
    const loadId = b?.dataset?.load;
    const beforeState = JSON.stringify([state.name, state.enemies, state.notes, state.traps]);
    beforeV34SavedClick?.(e);
    if (loadId) {
      const rec = state.saved.find(s => s.id === loadId);
      if (rec && rec.kind === 'battle' && JSON.stringify([state.name, state.enemies, state.notes, state.traps]) !== beforeState || rec && rec.kind === 'battle' && state.name === rec.data.name) {
        activeSaveId = rec.id;
        renderActiveSaveBar();
      }
    }
    renderQuickPartySelect();
    renderSessionPlan();
    renderNavBadges();
  };

  // --- 6. Saved section: richer previews + Session Plan & Folder Batch Print/Markdown ---
  function currentFolderBattles(){
    const filter = $('folderFilter').value || 'all';
    return state.saved.filter(s => s.kind === 'battle' && (filter === 'all' || (filter === 'unfiled' ? !s.folderId : s.folderId === filter)));
  }

  function renderSessionPlan(){
    const battles = currentFolderBattles();
    const panel = $('sessionPlanPanel');
    panel.hidden = !battles.length;
    if (!battles.length) return;
    const totalPoints = battles.reduce((sum, b) => sum + totalCost(b.data.enemies || []), 0);
    const totalMonsters = battles.reduce((sum, b) => sum + (b.data.enemies || []).reduce((n, e) => n + e.count, 0), 0);
    const totalTraps = battles.reduce((sum, b) => sum + normalizedTraps(b.data.traps).length, 0);
    $('sessionPlanSummary').textContent = 'Сцен: ' + battles.length + ' · суммарная сложность: ' + num(totalPoints) + ' оч. · существ: ' + totalMonsters + (totalTraps ? ' · ловушек: ' + totalTraps : '') + (battles.length >= 3 ? ' · продумайте отдых после 2-3 сцен' : '');
    $('sessionPlanList').innerHTML = battles.map((b, i) => {
      const pts = totalCost(b.data.enemies || []);
      const cnt = (b.data.enemies || []).reduce((n, e) => n + e.count, 0);
      const tr = normalizedTraps(b.data.traps).length;
      return '<div class="session-plan-row"><span class="sp-order">' + (i + 1) + '.</span><div class="sp-main"><b>' + esc(b.title) + '</b><div class="hint" style="margin:0">' + num(pts) + ' оч. · существ: ' + cnt + (tr ? ' · ловушек: ' + tr : '') + '</div></div>' +
        '<button class="small icon" type="button" data-sp-up="' + esc(b.id) + '" ' + (i === 0 ? 'disabled' : '') + ' aria-label="Выше">↑</button>' +
        '<button class="small icon" type="button" data-sp-down="' + esc(b.id) + '" ' + (i === battles.length - 1 ? 'disabled' : '') + ' aria-label="Ниже">↓</button></div>';
    }).join('');
  }

  $('sessionPlanList').onclick = e => {
    const b = e.target.closest?.('button');
    if (!b) return;
    const upId = b.dataset.spUp, downId = b.dataset.spDown;
    const id = upId || downId;
    if (!id) return;
    const battles = currentFolderBattles();
    const pos = battles.findIndex(x => x.id === id);
    const targetPos = upId ? pos - 1 : pos + 1;
    if (pos < 0 || targetPos < 0 || targetPos >= battles.length) return;
    const idxA = state.saved.findIndex(x => x.id === battles[pos].id);
    const idxB = state.saved.findIndex(x => x.id === battles[targetPos].id);
    actionLabel = 'Порядок сцен в сессии';
    const tmp = state.saved[idxA];
    state.saved[idxA] = state.saved[idxB];
    state.saved[idxB] = tmp;
    renderSaved();
    persist();
  };

  $('printFolder').onclick = () => {
    const battles = currentFolderBattles();
    if (!battles.length) return toast('В выбранной папке нет сцен.');
    $('printSheet').innerHTML = battles.map((b, i) =>
      '<div style="' + (i > 0 ? 'page-break-before:always;break-before:page;' : '') + '">' + printableScene(planningSnapshot(b.data)) + '</div>'
    ).join('');
    window.print();
  };

  $('exportFolderMd').onclick = () => {
    const battles = currentFolderBattles();
    if (!battles.length) return toast('В выбранной папке нет сцен.');
    const folderId = $('folderFilter').value;
    const folderTitle = folderId === 'all' ? 'Все сцены' : folderId === 'unfiled' ? 'Без папки' : (folderPath(state.folders, folderId) || 'Сессия');
    const md = '# План сессии: ' + folderTitle + '\n\n' + battles.map((b, i) => '---\n\n<!-- Сцена ' + (i + 1) + ' -->\n\n' + sceneToMarkdown(planningSnapshot(b.data))).join('\n');
    download(safeFileSlug(folderTitle, 'session-plan') + '.md', md, 'text/markdown;charset=utf-8');
  };

  const beforeV34Saved = renderSaved;
  renderSaved = function(){
    beforeV34Saved();
    const cards = $('saved').querySelectorAll?.('article.savedscene');
    if (cards && cards.length) {
      const filter = $('folderFilter').value || 'all';
      const records = state.saved.filter(s => filter === 'all' || (filter === 'unfiled' ? !s.folderId : s.folderId === filter));
      cards.forEach((card, i) => {
        const s = records[i];
        if (!s || card.querySelector('.saved-meta')) return;
        const meta = document.createElement('p');
        meta.className = 'saved-meta';
        if (s.kind === 'party') {
          meta.textContent = s.data.map(r => rankNames[r.rank] + ' × ' + r.count).join(' + ');
        } else {
          const pts = totalCost(s.data.enemies || []);
          const cnt = (s.data.enemies || []).reduce((n, e) => n + e.count, 0);
          const tr = normalizedTraps(s.data.traps).length;
          const lt = normalizedLootList(s.data.loot).length;
          meta.textContent = num(pts) + ' оч. · существ: ' + cnt + (tr ? ' · ловушек: ' + tr : '') + (lt ? ' · находок: ' + lt : '');
        }
        const btn = card.querySelector('.load');
        if (btn) btn.after?.(meta);
      });
    }
    renderQuickPartySelect();
    renderSessionPlan();
    renderActiveSaveBar();
    renderNavBadges();
  };

  // --- 7. Items: Partial Reroll, Edit, Persistent Saved Loot, Attach to Scene, Player Card ---
  function curioToLootEntry(item){
    const parts = item.form.split(' — ');
    return {
      id: 'loot-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      kind: 'Диковина',
      name: parts[0],
      source: '«Тайны Странного волшебника», с. 51–55',
      appearance: parts[1] ? 'Примеры формы: ' + parts[1] : '',
      power: item.properties.map((p, i) => 'Свойство ' + (i + 1) + ' (с. ' + p.page + '): ' + p.text).join('\n'),
      secret: '',
      notes: 'Броски: ' + item.trace.join('; ')
    };
  }

  function powerToLootEntry(item){
    return {
      id: 'loot-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      kind: item.kind,
      name: item.name,
      source: '«Тайны Странного волшебника», с. 55–56 (авторская заготовка)',
      appearance: item.origin,
      power: item.gift,
      secret: 'Цена: ' + item.cost + '\nЗадание для мастеров: ' + item.quest + '\nКак расстаться: ' + item.end,
      notes: ''
    };
  }

  function moonToLootEntry(){
    const idx = Number($('moonLoot').value) || 0;
    const [name, type, page, body] = moonLoot[idx] || moonLoot[0];
    return {
      id: 'loot-moon-' + idx + '-' + Date.now().toString(36),
      kind: 'Книжная находка',
      name,
      source: '«Мистерии Старых богов — Сестра-Луна», с. ' + page,
      appearance: type,
      power: body,
      secret: '',
      notes: ''
    };
  }

  function renderCurioOutput(){
    if (!lastCurio) return;
    const item = lastCurio;
    $('curioOutput').innerHTML = '<h3>' + esc(item.form.split(' — ')[0]) + '</h3>' +
      itemParagraph('Примеры формы', item.form.split(' — ')[1] || '') +
      item.properties.map((p, i) => itemParagraph('Свойство ' + (i + 1) + ' · с. ' + p.page, p.text)).join('') +
      '<details><summary>Броски кубиков</summary><ul>' + item.trace.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></details>' +
      '<div class="item-actions">' +
      '<button class="small" type="button" data-curio-act="reroll-form">Другая форма</button>' +
      '<button class="small" type="button" data-curio-act="reroll-prop">Другое свойство</button>' +
      '<button class="small" type="button" data-curio-act="save">Сохранить</button>' +
      '<button class="small primary" type="button" data-curio-act="attach">+ В сцену</button>' +
      '<button class="small" type="button" data-curio-act="edit">Изменить</button>' +
      '<button class="small" type="button" data-curio-act="player">Карточка игрока</button></div>';
  }

  function renderPowerOutput(){
    if (!lastPower) return;
    const item = lastPower;
    $('powerOutput').innerHTML = '<h3>' + esc(item.name) + '</h3><small>' + esc(item.kind) + '</small>' +
      [['Происхождение', item.origin], ['Сила', item.gift], ['Цена', item.cost], ['Задание для мастеров', item.quest], ['Как расстаться с предметом', item.end]]
        .map(([label, value]) => itemParagraph(label, value)).join('') +
      '<div class="item-actions">' +
      '<button class="small" type="button" data-power-act="reroll-cost">Другая цена</button>' +
      '<button class="small" type="button" data-power-act="reroll-quest">Другое задание</button>' +
      '<button class="small" type="button" data-power-act="save">Сохранить</button>' +
      '<button class="small primary" type="button" data-power-act="attach">+ В сцену</button>' +
      '<button class="small" type="button" data-power-act="edit">Изменить</button>' +
      '<button class="small" type="button" data-power-act="player">Карточка игрока</button></div>';
  }

  $('rollCurio').onclick = () => {
    lastCurio = drawCurio();
    renderCurioOutput();
  };
  $('rollPower').onclick = () => {
    lastPower = drawPower($('powerKind').value);
    renderPowerOutput();
  };

  function saveLootToCollection(entry){
    const list = normalizedLootList(state.savedLoot, 200);
    if (list.length >= 200) return toast('Лимит — 200 сохранённых находок.');
    actionLabel = 'Сохранение находки';
    state.savedLoot = [clone(entry), ...list];
    renderSavedLoot();
    persist();
    toast('Находка сохранена: ' + entry.name);
  }

  function attachLootToScene(entry){
    const list = normalizedLootList(state.loot, 50);
    if (list.length >= 50) return toast('Лимит — 50 находок в одной сцене.');
    actionLabel = 'Прикрепление находки к сцене';
    state.loot = [...list, {...clone(entry), id: 'sl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5)}];
    renderSceneLoot();
    persist();
    toast('Прикреплено к сцене: ' + entry.name);
  }

  $('curioOutput').onclick = e => {
    const b = e.target.closest?.('[data-curio-act]');
    if (!b || !lastCurio) return;
    const act = b.dataset.curioAct;
    if (act === 'reroll-form') {
      const f = itemDie(20);
      lastCurio.form = curioForms[f - 1];
      lastCurio.trace[0] = 'Форма (к20) — ' + f + ' (переброс)';
      renderCurioOutput();
    } else if (act === 'reroll-prop') {
      const fresh = drawCurio();
      lastCurio.properties = fresh.properties;
      lastCurio.trace = [lastCurio.trace[0], ...fresh.trace.slice(1)];
      renderCurioOutput();
    } else if (act === 'save') saveLootToCollection(curioToLootEntry(lastCurio));
    else if (act === 'attach') attachLootToScene(curioToLootEntry(lastCurio));
    else if (act === 'edit') openLootEditDialog(curioToLootEntry(lastCurio), {mode: 'new-save'});
    else if (act === 'player') openPlayerCardDialog(curioToLootEntry(lastCurio));
  };

  $('powerOutput').onclick = e => {
    const b = e.target.closest?.('[data-power-act]');
    if (!b || !lastPower) return;
    const act = b.dataset.powerAct;
    const design = powerDesigns.find(d => d.name === lastPower.name);
    if (act === 'reroll-cost' && design) {
      const alt = design.costs.find(c => c !== lastPower.cost) || design.costs[0];
      lastPower.cost = alt;
      renderPowerOutput();
    } else if (act === 'reroll-quest' && design) {
      const alt = design.quests.find(q => q !== lastPower.quest) || design.quests[0];
      lastPower.quest = alt;
      renderPowerOutput();
    } else if (act === 'save') saveLootToCollection(powerToLootEntry(lastPower));
    else if (act === 'attach') attachLootToScene(powerToLootEntry(lastPower));
    else if (act === 'edit') openLootEditDialog(powerToLootEntry(lastPower), {mode: 'new-save'});
    else if (act === 'player') openPlayerCardDialog(powerToLootEntry(lastPower));
  };

  $('moonLootAttach').onclick = () => attachLootToScene(moonToLootEntry());
  $('moonLootPlayerCard').onclick = () => openPlayerCardDialog(moonToLootEntry());

  function renderSavedLoot(){
    const list = normalizedLootList(state.savedLoot, 200);
    $('savedLootCount').textContent = String(list.length);
    if (!list.length) {
      $('savedLootList').innerHTML = '<p class="hint">Пока нет сохранённых находок. Сгенерируйте диковину или предмет силы выше и нажмите «Сохранить».</p>';
    } else {
      $('savedLootList').innerHTML = list.map((item, i) =>
        '<article class="loot-card"><div class="row"><h3>' + esc(item.name) + '</h3><span class="tag">' + esc(item.kind) + '</span></div>' +
        (item.appearance ? '<p class="muted">' + esc(item.appearance) + '</p>' : '') +
        (item.power ? '<p>' + esc(item.power) + '</p>' : '') +
        (item.secret ? '<p class="hint" style="margin:0"><b>Тайна:</b> ' + esc(item.secret) + '</p>' : '') +
        '<div class="tools" style="margin-top:auto;padding-top:6px"><button class="small primary" type="button" data-sl-attach="' + i + '">+ В сцену</button><button class="small" type="button" data-sl-player="' + i + '">Игроку</button><button class="small" type="button" data-sl-edit="' + i + '">Изменить</button><button class="small" type="button" data-sl-del="' + i + '">Удалить</button></div></article>'
      ).join('');
    }
    renderNavBadges();
  }

  $('savedLootList').onclick = e => {
    const b = e.target.closest?.('button');
    if (!b) return;
    const d = b.dataset;
    const list = normalizedLootList(state.savedLoot, 200);
    if (d.slAttach !== undefined && list[+d.slAttach]) attachLootToScene(list[+d.slAttach]);
    else if (d.slPlayer !== undefined && list[+d.slPlayer]) openPlayerCardDialog(list[+d.slPlayer]);
    else if (d.slEdit !== undefined && list[+d.slEdit]) openLootEditDialog(list[+d.slEdit], {mode: 'saved', index: +d.slEdit});
    else if (d.slDel !== undefined && list[+d.slDel]) {
      actionLabel = 'Удаление сохранённой находки';
      list.splice(+d.slDel, 1);
      state.savedLoot = list;
      renderSavedLoot();
      persist();
    }
  };

  // Player Card Dialog
  function updatePlayerCardPreview(){
    if (!activePlayerLoot) return;
    $('playerCardPreview').textContent = playerHandoutText(activePlayerLoot, {
      name: $('pcShowName').checked,
      kind: $('pcShowKind').checked,
      appearance: $('pcShowAppearance').checked,
      power: $('pcShowPower').checked,
      secret: $('pcShowSecret').checked,
      notes: $('pcShowNotes').checked
    }) || 'Отметьте хотя бы один пункт выше.';
  }

  function openPlayerCardDialog(item){
    activePlayerLoot = clone(item);
    $('pcShowName').checked = true;
    $('pcShowKind').checked = true;
    $('pcShowAppearance').checked = true;
    $('pcShowPower').checked = true;
    $('pcShowSecret').checked = false;
    $('pcShowNotes').checked = false;
    updatePlayerCardPreview();
    $('playerCardDialog').showModal?.();
  }

  for (const id of ['pcShowName', 'pcShowKind', 'pcShowAppearance', 'pcShowPower', 'pcShowSecret', 'pcShowNotes']) {
    $(id).onchange = updatePlayerCardPreview;
  }
  $('closePlayerCard').onclick = () => $('playerCardDialog').close?.();
  $('copyPlayerCard').onclick = () => copyTextToClipboard($('playerCardPreview').textContent, 'Карточка для игрока скопирована.');
  $('printPlayerCard').onclick = () => {
    const text = $('playerCardPreview').textContent;
    $('printSheet').innerHTML = '<article class="print-monster" style="border:2px solid #292b27;padding:20px;border-radius:10px;max-width:560px"><h2>Раздатка игроку</h2><pre style="white-space:pre-wrap;font:15px/1.6 Georgia,serif;margin:12px 0 0">' + esc(text) + '</pre></article>';
    $('playerCardDialog').close?.();
    window.print();
  };

  // Loot Edit Dialog
  function openLootEditDialog(item, target){
    editingLootTarget = {item: clone(item), ...target};
    $('leName').value = item.name || '';
    $('leKind').value = item.kind || '';
    $('leAppearance').value = item.appearance || '';
    $('lePower').value = item.power || '';
    $('leSecret').value = item.secret || '';
    $('leNotes').value = item.notes || '';
    $('lootEditDialog').showModal?.();
  }
  $('closeLootEdit').onclick = () => $('lootEditDialog').close?.();
  $('lootEditForm').onsubmit = e => {
    e.preventDefault();
    if (!editingLootTarget) return;
    const updated = {
      ...editingLootTarget.item,
      name: $('leName').value.trim().slice(0, 140) || 'Находка',
      kind: $('leKind').value.trim().slice(0, 40) || 'Находка',
      appearance: $('leAppearance').value.trim().slice(0, 600),
      power: $('lePower').value.trim().slice(0, 1400),
      secret: $('leSecret').value.trim().slice(0, 1400),
      notes: $('leNotes').value.trim().slice(0, 1000)
    };
    const list = normalizedLootList(state.savedLoot, 200);
    actionLabel = 'Редактирование находки';
    if (editingLootTarget.mode === 'saved' && list[editingLootTarget.index]) {
      list[editingLootTarget.index] = updated;
      state.savedLoot = list;
    } else {
      state.savedLoot = [updated, ...list];
    }
    $('lootEditDialog').close?.();
    renderSavedLoot();
    persist();
    toast('Находка сохранена в коллекцию.');
  };

  // --- 8. Theme Switcher (Grimoire Light/Dark), Help Dialog, Nav Badges, Keyboard Shortcuts & Sync ---
  const THEME_KEY = KEY + '-theme';
  function applyTheme(theme){
    const t = theme === 'dark' ? 'dark' : 'light';
    try { document.documentElement?.setAttribute?.('data-theme', t); } catch {}
    try {
      const meta = document.querySelector?.('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'dark' ? '#101722' : '#f3efe5');
    } catch {}
    $('themeBtn').textContent = t === 'dark' ? '☀' : '☾';
    $('themeBtn').setAttribute?.('aria-pressed', String(t === 'dark'));
    $('themeBtn').title = t === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему';
    try { localStorage.setItem(THEME_KEY, t); } catch {}
  }
  let initialTheme = 'light';
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') initialTheme = stored;
  } catch {}
  applyTheme(initialTheme);
  $('themeBtn').onclick = () => {
    const current = (typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-theme')) || initialTheme;
    initialTheme = current === 'dark' ? 'light' : 'dark';
    applyTheme(initialTheme);
  };

  $('openHelp').onclick = () => $('helpDialog').showModal?.();
  $('closeHelp').onclick = () => $('helpDialog').close?.();

  function renderNavBadges(){
    const savedCount = (state.saved || []).length;
    const lootCount = normalizedLootList(state.savedLoot, 200).length;
    $('savedNavCount').textContent = savedCount ? String(savedCount) : '';
    $('itemsNavCount').textContent = lootCount ? String(lootCount) : '';
  }

  function renderV34All(){
    renderPartyScaleUI();
    renderBriefUI();
    renderTrapSelect();
    renderAttachedTraps();
    renderSceneLoot();
    renderSavedLoot();
    renderQuickPartySelect();
    renderSessionPlan();
    renderSotwwInsights();
    renderLiveWorkspace();
    renderActiveSaveBar();
    renderNavBadges();
  }

  const beforeV34All = renderAll;
  renderAll = function(){
    beforeV34All();
    renderV34All();
  };

  const beforeV34Clear = $('clearBattle').onclick;
  $('clearBattle').onclick = () => {
    const hadAny = state.enemies.length || normalizedTraps(state.traps).length || normalizedLootList(state.loot).length;
    beforeV34Clear?.();
    if (!state.enemies.length && hadAny) {
      state.sceneBrief = {goal: '', tactics: '', terrain: ''};
      state.traps = [];
      state.loot = [];
      activeSaveId = null;
      renderV34All();
      persist();
    }
  };

  // Global PC keyboard shortcuts & popover outside-click close
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      const inField = ['input', 'textarea', 'select'].includes(tag);
      if (e.key === '/' && !inField && workflowView === '2') {
        e.preventDefault?.();
        $('search').focus?.();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z' || e.key === 'я' || e.key === 'Я') && !inField) {
        e.preventDefault?.();
        historyMove(false);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y' || e.key === 'н' || e.key === 'Н') && !inField) {
        e.preventDefault?.();
        historyMove(true);
      }
    });
    document.addEventListener('click', e => {
      for (const pop of document.querySelectorAll?.('details.header-popover[open]') || []) {
        if (!pop.contains?.(e.target)) pop.open = false;
      }
    });
  }

  renderV34All();
})();
