// v3.7 UI: Line-broken Statblocks, Editable Print Preview, Bestiary Abilities Accordion & Full Compendium
(function(){
  // --- 1. Upgrade printableScene & printableMonsterCards with per-attack line breaks ---
  printableScene = function(s){
    return printableSceneStructured(s, {
      fullText: $('ppFullText') ? $('ppFullText').checked : true,
      withConditions: $('printWithConditions') ? $('printWithConditions').checked : true
    });
  };

  const beforeV37Cards = printableMonsterCards;
  printableMonsterCards = function(s, withConditions = true){
    const allEntries = [
      ...(s.enemies || []).map(e => ({...e, roleBadge: s.waveMode === 'waves' ? (s.waves.find(w => w.id === e.waveId)?.name || 'Противник') : 'Противник'})),
      ...normalizedAllies(s.allies).map(a => ({...a, roleBadge: a.side === 'ally' ? 'Союзник героев' : 'Третья сторона'}))
    ];
    const fullTextMode = $('ppFullText') ? $('ppFullText').checked : true;
    const cardsHtml = allEntries.map(e => {
      const m = e.monster;
      const title = enemyDisplayName(e);
      const modLabel = e.modKey && e.modKey !== 'normal' ? ' · ' + (e.modKey === 'weak' ? 'Ослабленный' : 'Ветеран') : '';
      return '<article class="print-cut-card">' +
        '<div class="pcc-head"><div><small>' + esc(e.roleBadge) + esc(modLabel) + '</small><h3>' + esc(title) + ' × ' + e.count + '</h3></div><span class="pcc-cr">' + (m.сложность === '' ? '?' : num(m.сложность)) + '</span></div>' +
        '<div class="pcc-stats"><b>Защ</b> ' + esc(m.защита || '-') + ' · <b>Зд</b> ' + esc(m.здоровье || '-') + ' · <b>Скор</b> ' + esc(m.скорость || '-') + ' · <b>Разм</b> ' + esc(m.размер || '-') + '</div>' +
        '<div class="pcc-stats">С ' + esc(m.сила || '-') + ' · Л ' + esc(m.ловкость || '-') + ' · И ' + esc(m.интеллект || '-') + ' · В ' + esc(m.воля || '-') + '</div>' +
        (m.свойства ? '<div class="print-block"><div class="print-block-label">Свойства</div>' + formatStatblockHTML(m.свойства, { maxChars: fullTextMode ? 0 : 200, entryClass: 'print-entry' }) + '</div>' : '') +
        (m.действия ? '<div class="print-block"><div class="print-block-label">Действия</div>' + formatStatblockHTML(m.действия, { maxChars: fullTextMode ? 0 : 320, entryClass: 'print-entry' }) + '</div>' : '') +
        (m.реакции ? '<div class="print-block"><div class="print-block-label">Реакции</div>' + formatStatblockHTML(m.реакции, { maxChars: fullTextMode ? 0 : 160, entryClass: 'print-entry' }) + '</div>' : '') +
        (m.конец_раунда ? '<div class="print-block"><div class="print-block-label">Конец раунда</div>' + formatStatblockHTML(m.конец_раунда, { maxChars: fullTextMode ? 0 : 140, entryClass: 'print-entry' }) + '</div>' : '') +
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
  };

  // --- 2. Upgrade Monster Card Modal with Structured Line-Broken Statblock ---
  const beforeV37OpenCard = openCard;
  openCard = function(m){
    beforeV37OpenCard(m);
    $('cardBody').innerHTML = monsterStatblockSectionsHTML(m, { interactive: true, compact: false });
  };

  // --- 3. Editable Print Preview Dialog ---
  let printPreviewMode = 'scene'; // 'scene' | 'screen' | 'cards' | 'monster'
  let printPreviewMonster = null;

  function renderPrintPreviewContent(){
    const isSingle = printPreviewMode === 'monster' && printPreviewMonster;
    $('ppTabScene').className = printPreviewMode === 'scene' ? 'small active' : 'small';
    $('ppTabScreen').className = printPreviewMode === 'screen' ? 'small active' : 'small';
    $('ppTabCards').className = printPreviewMode === 'cards' ? 'small active' : 'small';
    $('ppModeTabs').hidden = Boolean(isSingle);
    $('ppOptsBar').hidden = Boolean(isSingle);

    let html = '';
    if (isSingle) {
      html = printableSingleMonster(printPreviewMonster);
    } else {
      const snap = planningSnapshot(state);
      const withCond = $('ppWithConditions').checked;
      $('printWithConditions').checked = withCond;
      if (printPreviewMode === 'screen') html = printableScreenTable(snap);
      else if (printPreviewMode === 'cards') html = printableMonsterCards(snap, withCond);
      else html = printableSceneStructured(snap, { fullText: $('ppFullText').checked, withConditions: withCond });
    }
    $('printPreviewCanvas').innerHTML = html;
    $('printSheet').innerHTML = html;
  }

  function openPrintPreview(mode = 'scene', monsterObj = null){
    if (mode !== 'monster') {
      const hasAny = state.enemies.length || normalizedAllies(state.allies).length || normalizedTraps(state.traps).length || normalizedLootList(state.loot).length;
      if (!hasAny) return toast('Сначала добавьте противников, ловушки или находки.');
      if ((mode === 'screen' || mode === 'cards') && !state.enemies.length && !normalizedAllies(state.allies).length) {
        return toast('Для таблицы или карточек сначала добавьте существ в сцену.');
      }
    }
    printPreviewMode = mode;
    printPreviewMonster = monsterObj || null;
    $('ppWithConditions').checked = Boolean($('printWithConditions')?.checked);
    renderPrintPreviewContent();
    if (!$('printPreviewDialog').open) $('printPreviewDialog').showModal?.();
  }

  globalThis.openPrintPreview = window.openPrintPreview = openPrintPreview;

  $('print').onclick = () => openPrintPreview('scene');
  $('quickPrint').onclick = () => openPrintPreview('scene');
  $('printScreenTable').onclick = () => openPrintPreview('screen');
  $('printCards').onclick = () => openPrintPreview('cards');

  $('ppTabScene').onclick = () => { printPreviewMode = 'scene'; renderPrintPreviewContent(); };
  $('ppTabScreen').onclick = () => { printPreviewMode = 'screen'; renderPrintPreviewContent(); };
  $('ppTabCards').onclick = () => { printPreviewMode = 'cards'; renderPrintPreviewContent(); };
  $('ppFullText').onchange = renderPrintPreviewContent;
  $('ppWithConditions').onchange = renderPrintPreviewContent;
  $('ppReset').onclick = () => { renderPrintPreviewContent(); toast('Исходный вид памятки восстановлен.'); };
  $('closePrintPreview').onclick = () => $('printPreviewDialog').close?.();

  $('ppDownloadHtml').onclick = () => {
    const title = printPreviewMode === 'monster' && printPreviewMonster
      ? printPreviewMonster.название
      : (state.name || 'Памятка сцены');
    const slug = String(title).trim().toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'shadow-print';
    const doc = buildStandalonePrintHtml(title, $('printPreviewCanvas').innerHTML);
    download(slug + '.html', doc, 'text/html;charset=utf-8');
    toast('Файл сохранён: ' + slug + '.html (открывается в браузере и Word).');
  };

  $('ppDoPrint').onclick = () => {
    $('printSheet').innerHTML = $('printPreviewCanvas').innerHTML;
    $('printPreviewDialog').close?.();
    window.print();
  };

  // --- 4. Bestiary List (Step 2) Expandable Abilities Accordion ---
  function fillCatalogAccordion(detailsEl, monsterId){
    const body = detailsEl.querySelector?.('.catalog-abilities-body');
    if (!body || body.dataset?.loaded === '1') return;
    const m = db.find(x => x.id === monsterId);
    if (!m) return;
    body.innerHTML = monsterStatblockSectionsHTML(m, { interactive: true, compact: true }) +
      '<div class="catalog-abilities-actions">' +
      '<button class="small" type="button" data-open="' + esc(m.id) + '">Полная карточка</button>' +
      '<button class="small" type="button" data-open-comp="' + esc(m.id) + '">Открыть в Компендиуме →</button>' +
      '</div>';
    if (body.dataset) body.dataset.loaded = '1';
  }

  const beforeV37Catalog = renderCatalog;
  renderCatalog = function(){
    beforeV37Catalog();
    const list = filtered().slice(0, visible);
    const articles = $('catalog').querySelectorAll?.('article.creature');
    if (!articles || !articles.length) return;
    articles.forEach((art, i) => {
      const m = list[i];
      if (!m || art.querySelector('.catalog-abilities')) return;
      const badge = monsterAbilitiesBadgeText(m);
      const det = document.createElement('details');
      det.className = 'catalog-abilities';
      det.dataset.catAbil = m.id;
      det.innerHTML = '<summary><span>Способности и действия</span><span class="catalog-abilities-badge">' + esc(badge) + '</span></summary><div class="catalog-abilities-body"></div>';
      det.addEventListener?.('toggle', () => { if (det.open) fillCatalogAccordion(det, m.id); });
      art.appendChild?.(det);
    });
  };

  const beforeV37CatalogClick = $('catalog').onclick;
  $('catalog').onclick = e => {
    // Interactive dice / conditions inside expanded accordion
    const condBtn = e.target?.closest?.('[data-cond-id]');
    if (condBtn) {
      e.preventDefault?.();
      const c = CONDITIONS_DATA.find(x => x.id === condBtn.dataset.condId);
      if (c) {
        $('termTitle').textContent = c.name;
        $('termMeta').textContent = (c.source || 'Тень Странного Волшебника') + (c.page ? ' · с. ' + c.page : '');
        $('termChips').innerHTML = (c.chips || []).map(ch => '<span class="risk-pill high">' + esc(ch) + '</span>').join('');
        $('termBody').textContent = c.text || c.shortText;
        $('termDialog').showModal?.();
      }
      return;
    }
    const diceBtn = e.target?.closest?.('[data-dice]');
    if (diceBtn) {
      e.preventDefault?.();
      const res = rollDiceFormula(diceBtn.dataset.dice);
      if (res) {
        const detail = res.rolls.length > 1 || res.bonus
          ? ' (' + res.rolls.join(' + ') + (res.bonus ? (res.bonus > 0 ? ' + ' + res.bonus : ' − ' + Math.abs(res.bonus)) : '') + ')'
          : '';
        $('rollBarText').innerHTML = 'Бросок <b>' + esc(res.expr) + '</b> = <strong>' + res.total + '</strong>' + esc(detail);
        $('rollBar').hidden = false;
      }
      return;
    }
    const compBtn = e.target?.closest?.('[data-open-comp]');
    if (compBtn) {
      e.preventDefault?.();
      openInCompendium(compBtn.dataset.openComp);
      return;
    }
    const sum = e.target?.closest?.('.catalog-abilities > summary');
    if (sum) {
      const det = sum.parentElement;
      if (det?.dataset?.catAbil) fillCatalogAccordion(det, det.dataset.catAbil);
      return;
    }
    beforeV37CatalogClick?.(e);
  };

  // --- 5. Full Compendium Tab (Bestiary Reader) ---
  let compSelectedId = null;
  let compLimit = 60;
  let compTier = 'all';

  function setupCompendiumFilters(){
    const prevSrc = $('compSource').value;
    const prevType = $('compType').value;
    const sources = [...new Set(db.map(m => m.источник || 'Свой монстр'))].sort((a, b) => a.localeCompare(b, 'ru'));
    $('compSource').innerHTML = '<option value="">Все книги (' + sources.length + ')</option>' + sources.map(s => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('');
    const types = [...new Set(db.flatMap(m => (m.дескрипторы || '').split(/[,·•]/).map(s => s.trim().toLocaleLowerCase('ru')).filter(Boolean)))].sort((a, b) => a.localeCompare(b, 'ru'));
    $('compType').innerHTML = '<option value="">Все дескрипторы</option>' + types.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');
    $('compBiome').innerHTML = '<option value="">Любой биом</option>' + BIOME_OPTIONS.map(b => '<option value="' + esc(b.key) + '">' + esc(b.label) + '</option>').join('');
    $('compRole').innerHTML = '<option value="">Любая роль</option>' + ROLE_OPTIONS.map(r => '<option value="' + esc(r.key) + '">' + esc(r.label) + '</option>').join('');
    $('compRisk').innerHTML = '<option value="">Любые способности</option>' + Object.entries(RISK_LABELS).map(([k, lbl]) => '<option value="' + esc(k) + '">' + esc(lbl) + '</option>').join('');
    if (sources.includes(prevSrc)) $('compSource').value = prevSrc;
    if (types.includes(prevType)) $('compType').value = prevType;
    $('compNavCount').textContent = String(db.length);
  }

  function currentCompList(){
    return filterCompendiumList(db, {
      query: $('compSearch').value,
      source: $('compSource').value,
      type: $('compType').value,
      biome: $('compBiome').value,
      role: $('compRole').value,
      risk: $('compRisk').value,
      minCost: $('compMinCost').value,
      maxCost: $('compMaxCost').value,
      sort: $('compSort').value
    });
  }

  function renderCompendiumDetail(m){
    const box = $('compDetail');
    if (!m) {
      box.innerHTML = '<div class="empty">Выберите существо слева, чтобы открыть полный статблок.</div>';
      return;
    }
    const inSceneCount = state.enemies.filter(e => e.monster.id === m.id).reduce((s, e) => s + e.count, 0);
    const biomes = inferMonsterBiomes(m).map(k => BIOME_OPTIONS.find(b => b.key === k)?.label).filter(Boolean);
    const roles = inferMonsterRoles(m).map(k => ROLE_OPTIONS.find(r => r.key === k)?.label).filter(Boolean);
    const risks = riskTags(m);
    const srcText = (m.источник || 'Свой монстр') +
      (m.страница_книги ? ' · с. ' + m.страница_книги : '') +
      (m.страница_pdf ? ' · PDF ' + m.страница_pdf + (m.до_страницы_pdf && m.до_страницы_pdf !== m.страница_pdf ? '–' + m.до_страницы_pdf : '') : '');

    const statsHtml = ['защита', 'здоровье', 'сила', 'ловкость', 'интеллект', 'воля', 'размер', 'скорость']
      .map(k => '<div class="stat"><span>' + esc(k) + '</span><b>' + esc(m[k] || '-') + '</b></div>').join('');

    const visHtml = typeof monsterVisualHTML === 'function' ? monsterVisualHTML(m, { size: 'md', clickable: true }) : '';
    box.innerHTML =
      '<div class="comp-detail-head comp-head-with-vis">' +
        visHtml +
        '<div style="min-width:0;flex:1">' +
          '<span class="tag">' + esc(m.дескрипторы || 'Существо') + ' · сложность ' + (m.сложность === '' ? 'не указана' : num(m.сложность)) + '</span>' +
          '<h2>' + esc(m.название) + '</h2>' +
          '<p class="hint" style="margin:0">' + esc(srcText) + '</p>' +
          '<div class="comp-detail-badges">' +
            roles.map(r => '<span class="tag">' + esc(r) + '</span>').join('') +
            biomes.map(b => '<span class="tag">' + esc(b) + '</span>').join('') +
            risks.map(r => '<span class="mini-risk">' + esc(r.label) + '</span>').join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="comp-detail-actions">' +
        '<button class="small primary" type="button" data-comp-act="add">' + (inSceneCount ? '+ Ещё в сцену (уже ×' + inSceneCount + ')' : '+ Добавить в сцену') + '</button>' +
        '<button class="small" type="button" data-comp-act="show-players">Показать игрокам</button>' +
        '<button class="small" type="button" data-comp-act="set-portrait">Портрет</button>' +
        (typeof isAwakenedObject === 'function' && isAwakenedObject(m) ? '<button class="small" type="button" data-comp-act="awakened-cfg">Настроить облик / Тяжёлый режим</button>' : '') +
        '<button class="small" type="button" data-comp-act="ally">+ Союзник</button>' +
        '<button class="small" type="button" data-comp-act="third">+ 3-я сторона</button>' +
        '<button class="small" type="button" data-comp-act="print">Печать карточки</button>' +
        '<button class="small" type="button" data-comp-act="copy">Копировать текст</button>' +
        '<button class="small" type="button" data-comp-act="edit">Редактировать</button>' +
      '</div>' +
      '<div class="comp-stats-grid">' + statsHtml + '</div>' +
      '<div id="compDetailBody">' + monsterStatblockSectionsHTML(m, { interactive: true, compact: false }) + '</div>';
  }

  function renderCompendium(){
    const list = currentCompList();
    $('compCount').textContent = 'Найдено: ' + list.length + ' из ' + db.length;
    if (!compSelectedId || !list.some(m => m.id === compSelectedId)) {
      compSelectedId = list[0]?.id || null;
    }
    const waveCounts = new Map();
    for (const e of state.enemies) waveCounts.set(e.monster.id, (waveCounts.get(e.monster.id) || 0) + e.count);

    $('compList').innerHTML = list.slice(0, compLimit).map(m => {
      const active = m.id === compSelectedId;
      const qty = waveCounts.get(m.id) || 0;
      const sub = [m.дескрипторы, m.защита ? 'Защ ' + m.защита : '', m.здоровье ? 'Зд ' + m.здоровье : ''].filter(Boolean).join(' · ');
      const miniVis = typeof monsterVisualHTML === 'function' ? monsterVisualHTML(m, { size: 'xs' }) : '';
      return '<div class="comp-row' + (active ? ' active' : '') + '" data-comp-select="' + esc(m.id) + '" role="option" aria-selected="' + active + '" tabindex="0">' +
        '<span class="comp-row-cr" title="Сложность">' + (m.сложность === '' ? '?' : num(m.сложность)) + '</span>' +
        '<div style="min-width:0"><div class="cat-name-with-vis">' + miniVis + '<div class="comp-row-name">' + esc(m.название) + (qty ? ' <span class="tag">×' + qty + '</span>' : '') + '</div></div><div class="comp-row-sub">' + esc(sub) + '</div></div>' +
        '<button class="small icon" type="button" data-comp-quick-add="' + esc(m.id) + '" aria-label="Добавить ' + esc(m.название) + ' в сцену" title="Добавить в сцену">+</button>' +
      '</div>';
    }).join('') || '<div class="empty">По этим фильтрам существа не найдены.</div>';

    $('compMore').hidden = list.length <= compLimit;
    $('compMore').textContent = 'Показать ещё (' + Math.min(list.length - compLimit, 60) + ' из оставшихся ' + (list.length - compLimit) + ')';
    renderCompendiumDetail(db.find(m => m.id === compSelectedId) || list[0] || null);
  }

  function openInCompendium(monsterId){
    if (monsterId) {
      // Clear filters if target monster is hidden by them
      const list = currentCompList();
      if (!list.some(m => m.id === monsterId)) {
        resetCompendiumFilters(false);
      }
      compSelectedId = monsterId;
    }
    showWorkflow('compendium');
    renderCompendium();
  }
  globalThis.openInCompendium = window.openInCompendium = openInCompendium;
  globalThis.renderCompendium = window.renderCompendium = renderCompendium;

  function resetCompendiumFilters(rerender = true){
    for (const id of ['compSearch', 'compSource', 'compType', 'compBiome', 'compRole', 'compRisk', 'compMinCost', 'compMaxCost']) $(id).value = '';
    $('compSort').value = 'name';
    compTier = 'all';
    compLimit = 60;
    syncTierChips();
    if (rerender) renderCompendium();
  }

  function syncTierChips(){
    $('compTierChips').querySelectorAll?.('button').forEach(b => {
      b.className = b.dataset.compTier === compTier ? 'small active' : 'small';
    });
  }

  $('compTierChips').onclick = e => {
    const b = e.target?.closest?.('[data-comp-tier]');
    if (!b) return;
    compTier = b.dataset.compTier;
    if (compTier === 'all') { $('compMinCost').value = ''; $('compMaxCost').value = ''; }
    else if (compTier === 'novice') { $('compMinCost').value = '0'; $('compMaxCost').value = '2'; }
    else if (compTier === 'expert') { $('compMinCost').value = '3'; $('compMaxCost').value = '8'; }
    else if (compTier === 'master') { $('compMinCost').value = '16'; $('compMaxCost').value = ''; }
    compLimit = 60;
    syncTierChips();
    renderCompendium();
  };

  for (const id of ['compSearch', 'compSource', 'compType', 'compBiome', 'compRole', 'compRisk', 'compMinCost', 'compMaxCost', 'compSort']) {
    const ev = (id === 'compSearch' || id === 'compMinCost' || id === 'compMaxCost') ? 'input' : 'change';
    $(id).addEventListener?.(ev, () => {
      if (id === 'compMinCost' || id === 'compMaxCost') { compTier = 'custom'; syncTierChips(); }
      compLimit = 60;
      renderCompendium();
    });
  }

  $('compReset').onclick = () => resetCompendiumFilters(true);
  $('compCustom').onclick = () => openEditor();
  $('compMore').onclick = () => { compLimit += 60; renderCompendium(); };

  $('compList').onclick = e => {
    const quick = e.target?.closest?.('[data-comp-quick-add]');
    if (quick) {
      e.stopPropagation?.();
      const m = db.find(x => x.id === quick.dataset.compQuickAdd);
      if (m) {
        add(m);
        renderCompendium();
      }
      return;
    }
    const row = e.target?.closest?.('[data-comp-select]');
    if (!row) return;
    compSelectedId = row.dataset.compSelect;
    renderCompendium();
  };

  $('compList').onkeydown = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    const list = currentCompList();
    if (!list.length) return;
    const idx = list.findIndex(m => m.id === compSelectedId);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      compSelectedId = list[Math.min(list.length - 1, idx + 1)].id;
      renderCompendium();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      compSelectedId = list[Math.max(0, idx - 1)].id;
      renderCompendium();
    }
  };

  $('compDetail').onclick = e => {
    const condBtn = e.target?.closest?.('[data-cond-id]');
    if (condBtn) {
      e.preventDefault?.();
      const c = CONDITIONS_DATA.find(x => x.id === condBtn.dataset.condId);
      if (c) {
        $('termTitle').textContent = c.name;
        $('termMeta').textContent = (c.source || 'Тень Странного Волшебника') + (c.page ? ' · с. ' + c.page : '');
        $('termChips').innerHTML = (c.chips || []).map(ch => '<span class="risk-pill high">' + esc(ch) + '</span>').join('');
        $('termBody').textContent = c.text || c.shortText;
        $('termDialog').showModal?.();
      }
      return;
    }
    const diceBtn = e.target?.closest?.('[data-dice]');
    if (diceBtn) {
      e.preventDefault?.();
      const res = rollDiceFormula(diceBtn.dataset.dice);
      if (res) {
        const detail = res.rolls.length > 1 || res.bonus
          ? ' (' + res.rolls.join(' + ') + (res.bonus ? (res.bonus > 0 ? ' + ' + res.bonus : ' − ' + Math.abs(res.bonus)) : '') + ')'
          : '';
        $('rollBarText').innerHTML = 'Бросок <b>' + esc(res.expr) + '</b> = <strong>' + res.total + '</strong>' + esc(detail);
        $('rollBar').hidden = false;
      }
      return;
    }
    const showcaseEl = e.target?.closest?.('[data-open-showcase]');
    if (showcaseEl) {
      const cur = db.find(x => x.id === compSelectedId);
      if (cur && typeof openPlayerVisualShowcase === 'function') openPlayerVisualShowcase(cur);
      return;
    }
    const act = e.target?.closest?.('[data-comp-act]');
    if (!act) return;
    const m = db.find(x => x.id === compSelectedId);
    if (!m) return;
    const kind = act.dataset.compAct;
    if (kind === 'add') {
      add(m);
      renderCompendium();
    } else if (kind === 'show-players') {
      if (typeof openPlayerVisualShowcase === 'function') openPlayerVisualShowcase(m);
    } else if (kind === 'set-portrait') {
      if (typeof openPortraitPicker === 'function') openPortraitPicker(m);
    } else if (kind === 'ally' || kind === 'third') {
      selected = m;
      if (kind === 'ally') $('cardAddAlly').onclick();
      else $('cardAddThird').onclick();
    } else if (kind === 'print') {
      openPrintPreview('monster', m);
    } else if (kind === 'copy') {
      const txt = monsterToCleanText(m);
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => toast('Статблок скопирован: ' + m.название), () => toast('Скопировать не удалось.'));
        } else {
          toast('Статблок подготовлен: ' + m.название);
        }
      } catch { toast('Скопировать не удалось.'); }
    } else if (kind === 'awakened-cfg') {
      openCard(m);
    } else if (kind === 'edit') {
      openEditor(m);
    }
  };

  // Sync Compendium whenever DB or state changes
  const beforeV37Setup = setupFilters;
  setupFilters = function(){
    beforeV37Setup();
    setupCompendiumFilters();
    renderCompendium();
  };

  const beforeV37All = renderAll;
  renderAll = function(){
    beforeV37All();
    setupCompendiumFilters();
    renderCompendium();
  };

  setupCompendiumFilters();
  renderCompendium();
  renderCatalog();
})();
