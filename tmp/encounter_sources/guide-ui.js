// Embedded Interactive Guide UI (Tabs: Live Cases, Searchable FAQ, Rules & Pitfalls, Searchable 18 Conditions + Contextual Jump Links)
(function(){
  let activeGuideTab = 'cases';

  function renderCases(){
    $('guideCasesList').innerHTML = GUIDE_CASES.map(c =>
      '<article class="guide-case-card"><div class="row"><h3>' + esc(c.title) + '</h3><span class="tag">' + esc(c.tag) + '</span></div>' +
      '<p class="hint" style="margin:4px 0 8px">' + esc(c.goal) + '</p>' +
      '<ol class="guide-steps">' + c.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
      '<div class="tools" style="margin-top:8px"><button class="small primary" type="button" data-guide-go="' + esc(c.actionStep) + '">' + esc(c.actionLabel) + ' →</button></div></article>'
    ).join('');
  }

  function renderFaq(){
    const q = ($('guideFaqSearch').value || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
    const cat = $('guideFaqCat').value || 'all';
    const matches = GUIDE_FAQ.filter(item => {
      if (cat !== 'all' && item.cat !== cat) return false;
      if (!q) return true;
      return (item.q + ' ' + item.a + ' ' + item.cat).toLocaleLowerCase('ru').replace(/ё/g, 'е').includes(q);
    });
    $('guideFaqCount').textContent = 'Показано вопросов: ' + matches.length + ' из ' + GUIDE_FAQ.length;
    if (!matches.length) {
      $('guideFaqList').innerHTML = '<p class="hint">Ничего не найдено. Очистите строку поиска или выберите «Все темы».</p>';
      return;
    }
    const grouped = new Map();
    for (const item of matches) {
      if (!grouped.has(item.cat)) grouped.set(item.cat, []);
      grouped.get(item.cat).push(item);
    }
    let html = '';
    for (const [groupName, items] of grouped.entries()) {
      html += '<h4 class="guide-cat-title">' + esc(groupName) + '</h4>';
      for (const it of items) {
        html += '<details class="guide-faq-item" ' + (q ? 'open' : '') + '><summary>' + esc(it.q) + '</summary><p>' + esc(it.a) + '</p></details>';
      }
    }
    $('guideFaqList').innerHTML = html;
  }

  function renderConditionsTab(){
    const q = ($('guideCondSearch').value || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
    const matches = CONDITIONS_DATA.filter(c => !q || (c.name + ' ' + c.shortText + ' ' + (c.chips || []).join(' ')).toLocaleLowerCase('ru').replace(/ё/g, 'е').includes(q));
    $('conditionsRefList').innerHTML = matches.map(c =>
      '<div class="cond-ref-item"><strong>' + esc(c.name) + ' <small class="muted">с. ' + esc(c.page) + '</small></strong><div class="cond-ref-chips">' + (c.chips || []).map(ch => '<span class="tag">' + esc(ch) + '</span>').join('') + '</div><p>' + esc(c.shortText) + '</p></div>'
    ).join('') || '<p class="hint">Состояние не найдено.</p>';
  }

  function renderPitfalls(){
    $('guidePitfallsList').innerHTML = GUIDE_PITFALLS.map(p =>
      '<div class="insight-card tip"><strong>' + esc(p.title) + '</strong><span>' + esc(p.text) + '</span></div>'
    ).join('');
  }

  function switchGuideTab(tab){
    activeGuideTab = ['cases', 'faq', 'rules', 'conditions'].includes(tab) ? tab : 'cases';
    for (const [k, panelId, btnId] of [
      ['cases', 'guideTabCases', 'guideBtnCases'],
      ['faq', 'guideTabFaq', 'guideBtnFaq'],
      ['rules', 'guideTabRules', 'guideBtnRules'],
      ['conditions', 'guideTabConditions', 'guideBtnConditions']
    ]) {
      $(panelId).hidden = activeGuideTab !== k;
      $(btnId).setAttribute?.('aria-pressed', String(activeGuideTab === k));
      $(btnId).className = activeGuideTab === k ? 'guide-tab active' : 'guide-tab';
    }
  }

  function openGuideAt(tab = 'cases', faqQuery = ''){
    switchGuideTab(tab);
    if (tab === 'faq') {
      $('guideFaqCat').value = 'all';
      $('guideFaqSearch').value = faqQuery || '';
      renderFaq();
    } else if (tab === 'conditions') {
      $('guideCondSearch').value = faqQuery || '';
      renderConditionsTab();
    }
    $('helpDialog').showModal?.();
  }

  // Populate FAQ categories
  const faqCats = [...new Set(GUIDE_FAQ.map(x => x.cat))];
  $('guideFaqCat').innerHTML = '<option value="all">Все темы (' + GUIDE_FAQ.length + ')</option>' + faqCats.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');

  $('guideTabs').onclick = e => {
    const b = e.target?.closest?.('[data-guide-tab]');
    if (b) switchGuideTab(b.dataset.guideTab);
  };
  $('guideFaqSearch').oninput = renderFaq;
  $('guideFaqCat').onchange = renderFaq;
  $('guideCondSearch').oninput = renderConditionsTab;

  $('guideCasesList').onclick = e => {
    const b = e.target?.closest?.('[data-guide-go]');
    if (!b) return;
    $('helpDialog').close?.();
    showWorkflow(b.dataset.guideGo);
  };

  $('openHelp').onclick = () => openGuideAt('cases', '');

  // Contextual help triggers across the UI (e.g., data-help-tab="faq" data-help-q="ловушки")
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', e => {
      const trigger = e.target?.closest?.('[data-help-tab]');
      if (!trigger) return;
      e.preventDefault?.();
      openGuideAt(trigger.dataset.helpTab, trigger.dataset.helpQ || '');
    });
  }

  // Expose helper for tests and contextual links
  globalThis.openGuideAt = openGuideAt;
  if (typeof window !== 'undefined') window.openGuideAt = openGuideAt;

  renderCases();
  renderFaq();
  renderPitfalls();
  renderConditionsTab();
  switchGuideTab('cases');
})();
