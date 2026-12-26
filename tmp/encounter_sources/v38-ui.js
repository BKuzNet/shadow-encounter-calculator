// v3.8 UI: Full-Detail GM Screen Table, Landscape Print Option & Per-Monster Pocket Coins Calculator
(function(){
  state.pocketLoot = normalizedPocketLoot(state.pocketLoot);
  let lastPocketRoll = null;
  let pocketChecks = new Map(); // enemy index -> boolean (auto-initialized from likelyCarriesCoins)

  // --- 1. Extend snapshot / state / workspace / Markdown / Print for pocketLoot ---
  const beforeV38Snapshot = planningSnapshot;
  planningSnapshot = function(s){
    const snap = beforeV38Snapshot(s);
    const pl = normalizedPocketLoot(s?.pocketLoot);
    if (pl && pl.rows.length) snap.pocketLoot = pl;
    return snap;
  };

  const beforeV38PlanningState = planningState;
  planningState = function(s){
    const res = beforeV38PlanningState(s);
    res.pocketLoot = normalizedPocketLoot(s?.pocketLoot);
    return res;
  };

  const beforeV38ApplyWorkspace = applyWorkspace;
  applyWorkspace = function(x){
    beforeV38ApplyWorkspace(x);
    state.pocketLoot = normalizedPocketLoot(x?.scene?.pocketLoot);
    lastPocketRoll = state.pocketLoot ? clone(state.pocketLoot) : null;
    syncPocketUI();
  };

  const beforeV38Restore = restoreSnapshot;
  restoreSnapshot = function(s){
    state.pocketLoot = normalizedPocketLoot(s?.pocketLoot);
    lastPocketRoll = state.pocketLoot ? clone(state.pocketLoot) : null;
    pocketChecks = new Map();
    beforeV38Restore(s);
    syncPocketUI();
  };

  // Upgrade printableScreenTable globally to v3.8 zero-loss version
  printableScreenTable = function(s){
    const fullText = $('ppFullText') ? $('ppFullText').checked : false;
    return printableScreenTableV38(s, { compact: !fullText });
  };

  // Append attached pocket coins into printableScene and Markdown
  const beforeV38PrintScene = printableScene;
  printableScene = function(s){
    let html = beforeV38PrintScene(s);
    const pl = normalizedPocketLoot(s.pocketLoot);
    if (pl && pl.rows.length) {
      const block = '<section class="print-wave"><h2>Добыча с тел (монеты · «Странный зверинец», с. 16)</h2>' +
        '<p><b>Итого со сцены:</b> ' + esc(pl.totalText) + '</p>' +
        pl.rows.map(r => '<p><b>' + esc(r.name) + ' × ' + r.count + ':</b> ' + esc(r.coinsText) + (r.perEnemyCp.length > 1 ? ' [' + r.perEnemyCp.join(', ') + ' мм]' : '') + '</p>').join('') +
        '<p class="print-source">Оружие и припасы доступны свободно; снятие доспехов с погибшего — бросок удачи с 1 помехой (провал: повреждены, нужен ремонт).</p></section>';
      const footIdx = html.lastIndexOf('<p class="print-foot">');
      html = footIdx >= 0 ? html.slice(0, footIdx) + block + html.slice(footIdx) : html + block;
    }
    return html;
  };

  const beforeV38Markdown = sceneToMarkdown;
  sceneToMarkdown = function(s){
    let md = beforeV38Markdown(s);
    const pl = normalizedPocketLoot(s.pocketLoot);
    if (pl && pl.rows.length) {
      const lines = ['', '## Добыча с тел (монеты · «Зверинец», с. 16)', '- **Итого со сцены:** ' + pl.totalText];
      for (const r of pl.rows) {
        lines.push('- **' + r.name + ' × ' + r.count + ':** ' + r.coinsText + (r.perEnemyCp.length > 1 ? ' (' + r.perEnemyCp.join(', ') + ' мм)' : ''));
      }
      lines.push('- *Доспехи с погибших:* бросок удачи с 1 помехой (провал — повреждены, нужен ремонт).');
      md = md.trimEnd() + '\n' + lines.join('\n') + '\n';
    }
    return md;
  };

  // --- 2. Landscape Print Option inside Print Preview Dialog ---
  function applyPrintOrientation(isLandscape){
    let styleEl = document.getElementById?.('printOrientationStyle');
    if (isLandscape) {
      if (!styleEl && document.createElement && document.head) {
        styleEl = document.createElement('style');
        styleEl.id = 'printOrientationStyle';
        document.head.appendChild?.(styleEl);
      }
      if (styleEl) styleEl.textContent = '@page{size:A4 landscape;margin:9mm}';
      $('printPreviewDialog').classList?.add?.('landscape-mode');
    } else {
      if (styleEl) styleEl.textContent = '';
      $('printPreviewDialog').classList?.remove?.('landscape-mode');
    }
  }

  const origOpenPrintPreview = globalThis.openPrintPreview;
  if (typeof origOpenPrintPreview === 'function') {
    const wrappedOpenPrintPreview = function(mode = 'scene', monsterObj = null){
      if ($('ppLandscape')) {
        $('ppLandscape').checked = mode === 'screen';
        applyPrintOrientation(mode === 'screen');
      }
      origOpenPrintPreview(mode, monsterObj);
      if (mode === 'scene') {
        const html = printableScene(planningSnapshot(state));
        $('printPreviewCanvas').innerHTML = html;
        $('printSheet').innerHTML = html;
      }
    };
    globalThis.openPrintPreview = window.openPrintPreview = wrappedOpenPrintPreview;
    $('print').onclick = () => wrappedOpenPrintPreview('scene');
    $('quickPrint').onclick = () => wrappedOpenPrintPreview('scene');
    $('printScreenTable').onclick = () => wrappedOpenPrintPreview('screen');
    $('printCards').onclick = () => wrappedOpenPrintPreview('cards');
  }

  const origTabScene = $('ppTabScene').onclick;
  $('ppTabScene').onclick = () => {
    $('ppLandscape').checked = false;
    applyPrintOrientation(false);
    origTabScene?.();
    const html = printableScene(planningSnapshot(state));
    $('printPreviewCanvas').innerHTML = html;
    $('printSheet').innerHTML = html;
  };
  const origTabScreen = $('ppTabScreen').onclick;
  $('ppTabScreen').onclick = () => {
    $('ppLandscape').checked = true;
    applyPrintOrientation(true);
    origTabScreen?.();
  };
  const origTabCards = $('ppTabCards').onclick;
  $('ppTabCards').onclick = () => {
    $('ppLandscape').checked = false;
    applyPrintOrientation(false);
    origTabCards?.();
  };
  $('ppLandscape').onchange = () => applyPrintOrientation($('ppLandscape').checked);

  // Enhance standalone HTML download to respect landscape @page
  const origDownloadHtml = $('ppDownloadHtml').onclick;
  $('ppDownloadHtml').onclick = () => {
    const isLand = Boolean($('ppLandscape')?.checked);
    const title = state.name || 'Памятка сцены';
    const slug = String(title).trim().toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'shadow-print';
    let doc = buildStandalonePrintHtml(title, $('printPreviewCanvas').innerHTML);
    if (isLand) {
      doc = doc.replace('</style>', '@page{size:A4 landscape;margin:9mm}.screen-table-v38{width:100%;border-collapse:collapse;font-size:8.6pt;table-layout:fixed}.screen-table-v38 th,.screen-table-v38 td{border:1px solid #444;padding:4px 5px;vertical-align:top}.screen-table-v38 thead{background:#ececec}.st-line{margin:0 0 3px;padding-left:6px;text-indent:-6px}.st-crit{color:#7c1f14;font-weight:700}.st-badge{font-size:7.5pt;font-weight:700;padding:0 3px;border:1px solid #888;border-radius:3px;background:#f3f3f3}</style>');
    } else {
      doc = doc.replace('</style>', '.screen-table-v38{width:100%;border-collapse:collapse;font-size:8.6pt}.screen-table-v38 th,.screen-table-v38 td{border:1px solid #444;padding:4px 5px;vertical-align:top}.st-line{margin:0 0 3px;padding-left:6px;text-indent:-6px}.st-crit{color:#7c1f14;font-weight:700}</style>');
    }
    download(slug + '.html', doc, 'text/html;charset=utf-8');
    toast('Файл сохранён: ' + slug + '.html (открывается в браузере и Word).');
  };

  // --- 3. Per-Monster Pocket Coins UI on Step 3 ---
  function syncPocketChecklist(){
    const list = $('pocketLootChecklist');
    if (!state.enemies.length) {
      list.innerHTML = '<p class="hint" style="margin:0">Сначала добавьте противников в сцену.</p>';
      $('rollPocketCoins').disabled = true;
      return;
    }
    $('rollPocketCoins').disabled = false;
    const nextMap = new Map();
    state.enemies.forEach((e, i) => {
      const checked = pocketChecks.has(i) ? pocketChecks.get(i) : likelyCarriesCoins(e.monster);
      nextMap.set(i, checked);
    });
    pocketChecks = nextMap;
    list.innerHTML = state.enemies.map((e, i) => {
      const checked = pocketChecks.get(i);
      const isAwak = typeof isAwakenedObject === 'function' && isAwakenedObject(e.monster);
      const costStr = (e.monster.сложность === '' ? '?' : 'Сл ' + num(e.monster.сложность)) + (isAwak ? ' · к6* Жуткие' : '');
      return '<label class="pocket-check-item"><input type="checkbox" data-pocket-idx="' + i + '" ' + (checked ? 'checked' : '') + '><span>' + esc(enemyDisplayName(e)) + ' × ' + e.count + '</span><small>' + esc(costStr) + '</small></label>';
    }).join('');
  }

  function renderPocketOutput(){
    const shown = lastPocketRoll || state.pocketLoot;
    const attached = Boolean(state.pocketLoot && state.pocketLoot.rows.length);
    $('pocketLootBadge').textContent = attached ? '· в сцене: ' + state.pocketLoot.totalText : (shown ? '· бросок: ' + shown.totalText : '');
    $('attachPocketCoins').disabled = !shown || !shown.rows.length;
    $('clearPocketCoins').hidden = !attached;

    const out = $('pocketLootOutput');
    if (!shown || !shown.rows.length) {
      out.innerHTML = '<p class="hint" style="margin:6px 0 0">Отметьте врагов, которым свойственно носить деньги, и нажмите «Бросить монеты за сцену».</p>';
      return;
    }
    out.innerHTML =
      '<div class="pocket-result-box">' +
        '<div class="pocket-total-row"><span>Итого со сцены' + (attached ? ' <span class="tag">прикреплено к печати</span>' : '') + ':</span><strong>' + esc(shown.totalText) + '</strong></div>' +
        '<ul class="pocket-rows-list">' +
          shown.rows.map(r => {
            const perText = Array.isArray(r.rollLabels) && r.rollLabels.length
              ? 'По каждому: ' + r.rollLabels.join(', ')
              : (r.perEnemyCp.length
                ? 'По каждому: ' + r.perEnemyCp.map((cp, idx) => {
                    const unit = r.difficulty > 4 && shown.mode === 'extended' ? (cp / 10) + ' см' : cp + ' мм';
                    return unit + ' (к6=' + (r.rolls[idx] || '?') + ')';
                  }).join(', ')
                : '');
            return '<li><b>' + esc(r.name) + ' × ' + r.count + '</b><span><b>' + esc(r.coinsText) + '</b></span><div class="pocket-rolls-detail">' + esc(r.note) + (perText ? ' · ' + esc(perText) : '') + '</div></li>';
          }).join('') +
        '</ul>' +
        '<div class="pocket-armor-rule"><b>Оружие и доспехи («Зверинец», с. 16):</b> оружие и припасы берутся свободно; снятие доспехов с погибшего требует броска удачи с 1 помехой (при провале повреждены и требуют ремонта между приключениями).</div>' +
      '</div>';
  }

  function syncPocketUI(){
    syncPocketChecklist();
    renderPocketOutput();
  }

  $('pocketLootChecklist').onchange = e => {
    const idx = e.target?.dataset?.pocketIdx;
    if (idx === undefined) return;
    pocketChecks.set(Number(idx), Boolean(e.target.checked));
  };

  $('rollPocketCoins').onclick = () => {
    if (!state.enemies.length) return toast('Сначала добавьте противников в сцену.');
    const mode = $('pocketLootMode').value === 'extended' ? 'extended' : 'book';
    const res = rollScenePocketCoins(state.enemies, { mode, enabledMap: pocketChecks });
    if (!res.rows.length) return toast('Не отмечено ни одного врага, который носит деньги.');
    lastPocketRoll = res;
    renderPocketOutput();
    toast('Выброшены монеты с тел: ' + res.totalText);
  };

  $('attachPocketCoins').onclick = () => {
    const target = lastPocketRoll || state.pocketLoot;
    if (!target || !target.rows.length) return toast('Сначала бросьте монеты за сцену.');
    actionLabel = 'Прикрепление монет с тел к сцене';
    state.pocketLoot = normalizedPocketLoot(target);
    renderPocketOutput();
    persist();
    toast('Монеты с тел (' + state.pocketLoot.totalText + ') добавлены в сцену и печать.');
  };

  $('clearPocketCoins').onclick = () => {
    actionLabel = 'Удаление монет с тел из сцены';
    state.pocketLoot = null;
    lastPocketRoll = null;
    renderPocketOutput();
    persist();
    toast('Расчёт монет с тел убран из сцены.');
  };

  const beforeV38Result = renderResult;
  renderResult = function(){
    beforeV38Result();
    syncPocketUI();
  };

  const beforeV38Clear = $('clearBattle').onclick;
  $('clearBattle').onclick = () => {
    beforeV38Clear?.();
    if (!state.enemies.length) {
      state.pocketLoot = null;
      lastPocketRoll = null;
      pocketChecks = new Map();
      syncPocketUI();
      persist();
    }
  };

  syncPocketUI();
})();
