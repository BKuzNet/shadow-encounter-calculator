// v3.6 UI: Scene Spark (Multi-Roll Encounter) & 1-Page GM Screen Table Print
(function(){
  let lastSpark = null;

  $('sparkClimate').innerHTML = SPARK_CLIMATES.map(c => '<option value="' + esc(c.key) + '">' + esc(c.label) + '</option>').join('');

  function currentRankKey(){
    if (state.party.some(r => r.rank === 'master')) return 'master';
    if (state.party.some(r => r.rank === 'expert')) return 'expert';
    return 'novice';
  }

  function renderSparkOutput(){
    const box = $('sparkOutput');
    if (!lastSpark) { box.innerHTML = ''; return; }
    const s = lastSpark;
    const d = s.hazardDamage;
    box.innerHTML =
      '<div class="spark-grid">' +
      '<div class="spark-item"><div class="row"><b>Атмосфера места (к20 · с. 28)</b><button class="small" type="button" data-spark-re="place">↻</button></div><p>' + esc(s.keywords.join(' · ')) + '</p></div>' +
      '<div class="spark-item"><div class="row"><b>Погода («Тайны», с. 23–24)</b><button class="small" type="button" data-spark-re="weather">↻</button></div><p>' + esc(s.weather.summary) + '</p></div>' +
      '<div class="spark-item"><div class="row"><b>Событие в пути (3к6 = ' + s.travel.sum + ' · с. 26)</b><button class="small" type="button" data-spark-re="travel">↻</button></div><p><b>' + esc(s.travel.outcome) + ':</b> ' + esc(s.travel.detail) + '</p></div>' +
      '<div class="spark-item"><div class="row"><b>Крючок / побочное задание (к20 · с. 27)</b><button class="small" type="button" data-spark-re="hook">↻</button></div><p>' + esc(s.hook) + '</p></div>' +
      '<div class="spark-item"><div class="row"><b>Реакция и занятие врагов (заготовка)</b><button class="small" type="button" data-spark-re="reaction">↻</button></div><p>' + esc(s.reaction) + '</p></div>' +
      '<div class="spark-item"><div class="row"><b>Поворот боя (с. 49)</b><button class="small" type="button" data-spark-re="twist">↻</button></div><p>' + esc(s.twist) + '</p></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:8px">Ориентир урона опасностей среды для ранга «' + esc(d.label) + '» (с. 49): одна цель ' + esc(d.single.join(' / ')) + '; несколько целей ' + esc(d.multi.join(' / ')) + ' (малый / средний / большой / смертельный).</p>' +
      '<div class="tools" style="margin-top:10px"><button class="small primary" type="button" data-spark-apply="brief">Перенести в план живой сцены</button><button class="small" type="button" data-spark-apply="notes">Добавить в заметки</button></div>';
  }

  $('rollSpark').onclick = () => {
    lastSpark = generateSceneSpark($('sparkClimate').value || 'subtropical', currentRankKey());
    renderSparkOutput();
  };

  $('sparkOutput').onclick = e => {
    if (!lastSpark) return;
    const reBtn = e.target?.closest?.('[data-spark-re]');
    if (reBtn) {
      const part = reBtn.dataset.sparkRe;
      if (part === 'place') {
        const fresh = generateSceneSpark($('sparkClimate').value, currentRankKey());
        lastSpark.keywords = fresh.keywords;
      } else if (part === 'weather') {
        lastSpark.weather = rollWeather($('sparkClimate').value);
      } else if (part === 'travel') {
        lastSpark.travel = rollTravelEvent();
      } else if (part === 'hook') {
        lastSpark.hook = SPARK_SIDE_QUESTS[itemDie(20) - 1];
      } else if (part === 'reaction') {
        lastSpark.reaction = SPARK_REACTIONS[itemDie(SPARK_REACTIONS.length) - 1];
      } else if (part === 'twist') {
        lastSpark.twist = SPARK_TWISTS[itemDie(SPARK_TWISTS.length) - 1];
      }
      renderSparkOutput();
      return;
    }
    const appBtn = e.target?.closest?.('[data-spark-apply]');
    if (!appBtn) return;
    const mode = appBtn.dataset.sparkApply;
    if (mode === 'brief') {
      actionLabel = 'Заполнение плана из Искры сцены';
      $('briefGoal').value = lastSpark.hook.slice(0, 300);
      $('briefGoal').oninput();
      $('briefTactics').value = (lastSpark.reaction + ' Поворот боя: ' + lastSpark.twist).slice(0, 500);
      $('briefTactics').oninput();
      $('briefTerrain').value = ('Атмосфера: ' + lastSpark.keywords.join(', ') + '. Погода: ' + lastSpark.weather.summary + '.').slice(0, 500);
      $('briefTerrain').oninput();
      $('sceneBriefDetails').open = true;
      toast('Искра сцены перенесена в план живой сцены.');
    } else if (mode === 'notes') {
      const text = [
        'Искра сцены · атмосфера: ' + lastSpark.keywords.join(', '),
        'Погода: ' + lastSpark.weather.summary,
        'Крючок: ' + lastSpark.hook,
        'Реакция врагов: ' + lastSpark.reaction,
        'Поворот боя: ' + lastSpark.twist
      ].join('\n');
      actionLabel = 'Добавление Искры сцены в заметки';
      $('notes').value = [state.notes, text].filter(Boolean).join('\n\n');
      $('notes').oninput();
      toast('Искра сцены добавлена в заметки.');
    }
  };

  $('printScreenTable').onclick = () => {
    const snap = planningSnapshot(state);
    if (!snap.enemies.length && !normalizedAllies(snap.allies).length) return toast('Сначала добавьте существ в сцену.');
    $('printSheet').innerHTML = printableScreenTable(snap);
    window.print();
  };

  // Fill hazard damage table in Help dialog
  $('hazardDamageHelp').innerHTML = '<table class="help-mini-table"><thead><tr><th>Ранг</th><th>1 цель (мал / ср / бол / смерт)</th><th>Несколько / длительный</th></tr></thead><tbody>' +
    Object.values(HAZARD_DAMAGE_TABLE).map(row => '<tr><td><b>' + esc(row.label) + '</b></td><td>' + esc(row.single.join(' / ')) + '</td><td>' + esc(row.multi.join(' / ')) + '</td></tr>').join('') +
    '</tbody></table>';
})();
