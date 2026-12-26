// v3.10 UI: Monster Visuals (SVG Emblems + Local/Uploaded Portraits + Spoiler-Free Player Showcase)
(function(){
  let showcaseMonster = null;
  let pickerMonster = null;
  let pickerDraftSrc = '';

  // Allow editing portrait path directly in Monster Editor as well
  if (typeof editKeys !== 'undefined' && Array.isArray(editKeys) && !editKeys.includes('изображение')) {
    editKeys.push('изображение');
  }

  // --- 1. Persist Portrait to DB + Active Scene + Allies ---
  function applyMonsterPortrait(monster, rawSrc) {
    if (!monster) return false;
    const cleaned = rawSrc ? sanitizeImageSrc(rawSrc) : '';
    if (rawSrc && !cleaned) {
      toast('Неверный путь или формат изображения. Используйте файл PNG/JPG/WebP или путь вида images/имя.webp.');
      return false;
    }

    const targetId = monster.ccBaseId || monster.id;
    const dbRow = db.find(x => x.id === targetId) || db.find(x => x.id === monster.id);
    if (dbRow) {
      if (cleaned) dbRow.изображение = cleaned;
      else delete dbRow.изображение;
      state.dbCSV = csvWrite(db);
      state.dbLabel = dbLabel = 'Изменённая база';
    }

    // Update current object & any matching instances in scene enemies / allies
    if (cleaned) monster.изображение = cleaned;
    else delete monster.изображение;

    for (const e of (state.enemies || [])) {
      if (e.monster && (e.monster.id === monster.id || e.monster.id === targetId || e.monster.ccBaseId === targetId)) {
        if (cleaned) e.monster.изображение = cleaned;
        else delete e.monster.изображение;
      }
    }
    for (const a of (state.allies || [])) {
      if (a.monster && (a.monster.id === monster.id || a.monster.id === targetId || a.monster.ccBaseId === targetId)) {
        if (cleaned) a.monster.изображение = cleaned;
        else delete a.monster.изображение;
      }
    }

    persist();
    renderCatalog();
    renderResult();
    if ($('card').open && selected && (selected.id === monster.id || selected.id === targetId || selected.ccBaseId === targetId)) {
      if (cleaned) selected.изображение = cleaned;
      else delete selected.изображение;
      renderCardVisual(selected);
    }
    if ($('playerVisualDialog').open && showcaseMonster && (showcaseMonster.id === monster.id || showcaseMonster.id === targetId)) {
      if (cleaned) showcaseMonster.изображение = cleaned;
      else delete showcaseMonster.изображение;
      renderPlayerShowcase();
    }
    if (typeof renderCompendium === 'function') {
      try { renderCompendium(); } catch {}
    }
    toast(cleaned ? 'Портрет сохранён для «' + monster.название + '».' : 'Портрет удалён (вернулась эмблема типа).');
    return true;
  }
  globalThis.applyMonsterPortrait = window.applyMonsterPortrait = applyMonsterPortrait;

  // --- 2. Spoiler-Free Player Showcase Modal (#playerVisualDialog) ---
  function renderPlayerShowcase() {
    const m = showcaseMonster;
    if (!m) return;
    const showName = $('pvShowName').checked;
    const showDesc = $('pvShowDesc').checked;
    const hasImg = Boolean(sanitizeImageSrc(m.изображение));

    $('pvTitle').textContent = showName ? m.название : 'Неизвестное существо';
    $('pvTitle').hidden = false;
    $('pvSubtitle').textContent = showName && m.дескрипторы ? m.дескрипторы : '';
    $('pvSubtitle').hidden = !showName || !m.дескрипторы;

    $('pvArtBox').innerHTML = monsterVisualHTML(m, { size: 'xl', showLabel: !hasImg });
    $('pvDesc').textContent = m.описание || 'Художественное описание не указано в карточке.';
    $('pvDesc').hidden = !showDesc;
    $('pvNoArtHint').hidden = hasImg;
  }

  function openPlayerVisualShowcase(m) {
    if (!m) return;
    showcaseMonster = m;
    $('pvShowName').checked = true;
    $('pvShowDesc').checked = false;
    renderPlayerShowcase();
    if (!$('playerVisualDialog').open) $('playerVisualDialog').showModal?.();
  }
  globalThis.openPlayerVisualShowcase = window.openPlayerVisualShowcase = openPlayerVisualShowcase;

  $('pvShowName').onchange = renderPlayerShowcase;
  $('pvShowDesc').onchange = renderPlayerShowcase;
  $('closePlayerVisual').onclick = () => $('playerVisualDialog').close?.();
  $('pvEditArt').onclick = () => {
    if (showcaseMonster) openPortraitPicker(showcaseMonster);
  };
  $('pvFullscreen').onclick = () => {
    const dlg = $('playerVisualDialog');
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      dlg.requestFullscreen?.().catch?.(() => toast('Полноэкранный режим недоступен в этом окне.'));
    }
  };

  // --- 3. Portrait Picker & Auto-Resizing Upload Dialog (#portraitPickerDialog) ---
  function renderPickerPreview() {
    if (!pickerMonster) return;
    const fake = { ...pickerMonster, изображение: pickerDraftSrc };
    $('ppArtPreview').innerHTML = monsterVisualHTML(fake, { size: 'lg', showLabel: true });
    const src = sanitizeImageSrc(pickerDraftSrc);
    $('ppArtStatus').textContent = src
      ? (src.startsWith('data:') ? 'Встроенный портрет (~' + Math.round(src.length * 0.75 / 1024) + ' КБ)' : 'Локальный путь: ' + src)
      : (pickerDraftSrc ? 'Путь не распознан. Пример: images/' + pickerMonster.id + '.webp' : 'Портрет не задан — используется эмблема типа.');
  }

  function openPortraitPicker(m) {
    if (!m) return;
    pickerMonster = m;
    pickerDraftSrc = m.изображение || '';
    $('ppArtTitle').textContent = 'Портрет: ' + m.название;
    $('ppArtPath').value = pickerDraftSrc.startsWith('data:') ? '' : pickerDraftSrc;
    $('ppArtSuggest').textContent = 'Подставить images/' + (m.ccBaseId || m.id) + '.webp';
    renderPickerPreview();
    if (!$('portraitPickerDialog').open) $('portraitPickerDialog').showModal?.();
  }
  globalThis.openPortraitPicker = window.openPortraitPicker = openPortraitPicker;

  $('closePortraitPicker').onclick = () => $('portraitPickerDialog').close?.();
  $('ppArtPath').oninput = () => {
    pickerDraftSrc = $('ppArtPath').value.trim();
    renderPickerPreview();
  };
  $('ppArtSuggest').onclick = () => {
    if (!pickerMonster) return;
    const suggested = 'images/' + (pickerMonster.ccBaseId || pickerMonster.id) + '.webp';
    $('ppArtPath').value = suggested;
    pickerDraftSrc = suggested;
    renderPickerPreview();
  };
  $('ppArtUploadBtn').onclick = () => $('ppArtFile').click?.();
  $('ppArtFile').onchange = e => {
    const file = e.target?.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast('Файл больше 15 МБ. Выберите изображение поменьше.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      // Try resizing on canvas in real browsers to keep localStorage lean (~25-45 KB)
      if (typeof Image !== 'undefined' && document.createElement) {
        const img = new Image();
        img.onload = () => {
          try {
            const maxSide = 560;
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            let out = canvas.toDataURL('image/webp', 0.82);
            if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.82);
            pickerDraftSrc = out;
            $('ppArtPath').value = '';
            renderPickerPreview();
          } catch {
            pickerDraftSrc = dataUrl;
            $('ppArtPath').value = '';
            renderPickerPreview();
          }
        };
        img.onerror = () => toast('Не удалось прочитать изображение.');
        img.src = dataUrl;
      } else {
        pickerDraftSrc = dataUrl;
        $('ppArtPath').value = '';
        renderPickerPreview();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  $('ppArtSave').onclick = () => {
    if (!pickerMonster) return;
    if (applyMonsterPortrait(pickerMonster, pickerDraftSrc)) {
      $('portraitPickerDialog').close?.();
    }
  };
  $('ppArtClear').onclick = () => {
    if (!pickerMonster) return;
    pickerDraftSrc = '';
    $('ppArtPath').value = '';
    applyMonsterPortrait(pickerMonster, '');
    renderPickerPreview();
  };

  // --- 4. Card Modal Visual Header & Buttons (#card) ---
  function renderCardVisual(m) {
    const slot = $('cardVisualSlot');
    if (!slot) return;
    slot.innerHTML = monsterVisualHTML(m, { size: 'md', clickable: true });
  }

  const beforeV310OpenCard = openCard;
  openCard = function(m) {
    beforeV310OpenCard(m);
    renderCardVisual(m);
  };

  $('cardVisualSlot').onclick = () => {
    if (selected) openPlayerVisualShowcase(selected);
  };
  $('cardShowPlayers').onclick = () => {
    if (selected) openPlayerVisualShowcase(selected);
  };
  $('cardSetPortrait').onclick = () => {
    if (selected) openPortraitPicker(selected);
  };

  // --- 5. Upgrade Bestiary List (#catalog) with Mini Emblem / Portrait Badge ---
  const beforeV310RenderCatalog = renderCatalog;
  renderCatalog = function() {
    beforeV310RenderCatalog();
    // Inject compact type emblem / portrait next to creature name cleanly via DOM string patch
    const cat = $('catalog');
    if (!cat || !cat.innerHTML || cat.innerHTML.includes('mvis-xs')) return;
    const list = filtered().slice(0, visible);
    const byId = new Map(list.map(m => [m.id, m]));
    cat.innerHTML = cat.innerHTML.replace(
      /(<button class="namebutton" data-open="([^"]+)">)/g,
      (match, full, id) => {
        const m = byId.get(id);
        if (!m) return full;
        return '<div class="cat-name-with-vis">' + monsterVisualHTML(m, { size: 'xs' }) + full;
      }
    ).replace(
      /(<button class="namebutton" data-open="[^"]+">[^<]*<\/button>)/g,
      '$1</div>'
    );
  };

  // --- 6. Enhance Compendium Detail & List + 2x2 Print Cards ---
  // Hook printableMonsterCards to include portrait/emblem cleanly on each cut-out card
  const beforeV310Cards = printableMonsterCards;
  printableMonsterCards = function(s, withConditions = true) {
    let html = beforeV310Cards(s, withConditions);
    const allEntries = [
      ...(s.enemies || []),
      ...normalizedAllies(s.allies)
    ];
    let idx = 0;
    html = html.replace(/<div class="pcc-head">/g, () => {
      const entry = allEntries[idx++];
      if (!entry || !entry.monster) return '<div class="pcc-head">';
      return '<div class="pcc-head pcc-head-vis">' + monsterVisualHTML(entry.monster, { size: 'print' });
    });
    return html;
  };

  // Initial pass for bestiary
  renderCatalog();
})();
