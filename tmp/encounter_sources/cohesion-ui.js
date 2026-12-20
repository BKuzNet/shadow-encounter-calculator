editKeys.push('группа_подбора');
let preferredCohesionGroup='';try{preferredCohesionGroup=localStorage.getItem(KEY+'-cohesion')||'';}catch{}
function renderCohesionGroups(){const previous=$('cohesionGroup').value||preferredCohesionGroup,groups=new Map();for(const m of db)for(const g of cohesionMembership(m))if(!g.key.startsWith('same:'))groups.set(g.key,g.label);$('cohesionGroup').innerHTML='<option value="">Любая связанная группа</option>'+[...groups].sort((a,b)=>a[1].localeCompare(b[1],'ru')).map(([key,label])=>'<option value="'+esc(key)+'">'+esc(label)+'</option>').join('');$('cohesionGroup').value=groups.has(previous)?previous:'';}
$('cohesionGroup').onchange=()=>{preferredCohesionGroup=$('cohesionGroup').value;offers=[];renderOffers();$('genNote').textContent='';renderSelectionSummary();try{localStorage.setItem(KEY+'-cohesion',preferredCohesionGroup);}catch{}};
const beforeCohesionSummary=renderSelectionSummary;renderSelectionSummary=function(){beforeCohesionSummary();const key=$('cohesionGroup').value;if(key){const g=db.flatMap(cohesionMembership).find(g=>g.key===key);if(g)$('selectionSummary').textContent+=' · группа: '+g.label;}};
const beforeCohesionSetup=setupFilters;setupFilters=function(){beforeCohesionSetup();renderCohesionGroups();};
const beforeCohesionContext=contextKey;contextKey=function(){return beforeCohesionContext()+$('cohesionGroup').value+JSON.stringify(db.map(m=>[m.id,m.название,m.дескрипторы,m.группа_подбора,m.свойства,m.действия]));};
const beforeCohesionOffers=renderOffers;renderOffers=function(){beforeCohesionOffers();for(const [i,v] of offers.entries()){const c=v.cohesion||compositionCohesion(v.enemies),token='<h3>Вариант '+(i+1)+'</h3>';const box='<p class="cohesion-note"><b>'+esc(c.label)+'</b><br>'+esc(c.evidence)+'</p>';$('offers').innerHTML=$('offers').innerHTML.replace(token,token+box);}};
$('generate').onclick=()=>{
 const button=$('generate');button.disabled=true;
 try{const budget=budgets(state.party,state.profile).find(x=>x.key===$('target').value).value,limit=Math.min(40,Math.max(1,Math.round(Number($('maxCount').value)||12))),desired=Number($('variantCount').value)||3;
 state.scenario=$('scenario').value||'auto';state.target=$('target').value;state.exclusions=readExclusions();$('maxCount').value=limit;
 if(budget>10000)return toast('Для подбора доступен бюджет до 10 000.');
 const selectedGroup=$('cohesionGroup').value,pool=filtered().filter(m=>!selectedGroup||cohesionMembership(m).some(g=>g.key===selectedGroup));
 if(selectedGroup&&waveRows().filter(e=>e.locked).some(e=>!cohesionMembership(e.monster).some(g=>g.key===selectedGroup))){offers=[];renderOffers();$('genNote').textContent='Закреплённые противники не относятся к выбранной группе. Измените группу или закрепление. Текущий состав сохранён.';return;}
 const result=coherentVariants(pool,budget,limit,state.scenario,waveRows().filter(e=>e.locked),desired,state.exclusions);offers=result.variants;offersContext=contextKey();
 $('genNote').textContent=offers.length?'Найдено связанных составов: '+offers.length+'. '+(state.waveMode==='waves'?'Подбор относится к выбранной волне. ':'')+'Состав изменится после выбора.'+(offers.length<desired?' Других связанных вариантов с этими условиями не найдено.':''):result.message+' Текущий состав сохранён.';
 renderOffers();$('offerDetails').open=offers.length>0;persist();
 }finally{button.disabled=false;}
};
function comparisonMetricTable(a,b){const row=(name,x,y)=>'<tr><th scope="row">'+esc(name)+'</th><td>'+esc(x)+'</td><td>'+esc(y)+'</td></tr>',safe=(s,k)=>s?s[k]:'—';let body='';
 body+=row('Сложность / сумма волн',a?(a.unknown?'неполная: ≥':'')+num(a.cost):'—',b?(b.unknown?'неполная: ≥':'')+num(b.cost):'—');
 body+=row('Существ',safe(a,'count'),safe(b,'count'))+row('Разных карточек',safe(a,'kinds'),safe(b,'kinds'));
 body+=row('Суммарное здоровье по карточкам',a?.health??'требует проверки',b?.health??'требует проверки')+row('Диапазон защиты',a?.defense??'требует проверки',b?.defense??'требует проверки');
 body+=row('Заполнение выбранного бюджета',a?.utilization!=null?a.utilization+'%':'—',b?.utilization!=null?b.utilization+'%':'—');
 body+=row('Заклинателей по отметкам',safe(a,'casters'),safe(b,'casters'));
 for(const [key,label] of Object.entries(RISK_LABELS))if(a?.risks[key]||b?.risks[key])body+=row(label+' · существ',a?.risks[key]??'—',b?.risks[key]??'—');
 return '<div class="compare-table-wrap"><table class="compare-metrics"><thead><tr><th>Показатель</th><th>A</th><th>B</th></tr></thead><tbody>'+body+'</tbody></table></div>';
}
function comparisonDifferences(a,b){if(!a||!b)return '';const rows=new Map();for(const [side,s] of [['a',a],['b',b]])for(const e of s.enemies){const wave=s.waves.find(w=>w.id===e.waveId)?.name||'',key=e.monster.id+'|'+e.monster.сложность+'|'+(s.waveMode==='waves'?wave:'');if(!rows.has(key))rows.set(key,{name:e.monster.название+(s.waveMode==='waves'?' · '+wave:''),a:0,b:0});rows.get(key)[side]+=e.count;}
 const changes=[...rows.values()].filter(r=>r.a!==r.b);return '<details class="compare-differences" open><summary>Различия в составе · '+changes.length+'</summary>'+(changes.length?'<ul>'+changes.map(r=>'<li>'+esc(r.name)+': A — '+r.a+', B — '+r.b+'</li>').join('')+'</ul>':'<p>Количество и сложность карточек совпадают.</p>')+'</details>';
}
function detailedCompareColumn(s,label,side){if(!s)return '<div class="empty">Состав '+label+' не выбран.</div>';const stats=comparisonStats(s),cohesion=compositionCohesion(s.enemies),multi=s.waveMode==='waves';
 return '<h3>'+label+' · '+esc(s.name||'Без названия')+'</h3><p class="hint">'+esc(PROFILES[s.profile].name)+' · '+s.party.map(r=>rankNames[r.rank]+' × '+r.count).join(', ')+'</p>'+(multi?waveAnalysis(s).map(w=>'<p><b>'+esc(w.name)+'</b>: '+num(w.rating.total)+' оч. · '+esc(w.rating.label)+'</p>').join(''):'<p><b>'+esc(rate(s.enemies,s.party,s.profile).label)+'</b> · бюджет '+num(stats.budget)+' оч.</p>')+'<p class="cohesion-note">'+esc(multi?'Связность оценивается отдельно по волнам.':cohesion.label)+'</p><div class="compare-list">'+s.enemies.map((e,i)=>'<div><button class="namebutton" data-compare-card="'+side+':'+i+'">'+esc(e.monster.название)+'</button><span> × '+e.count+' · '+(e.monster.сложность===''?'сложность не задана':num(e.monster.сложность)+' оч. за существо')+'</span>'+monsterStatsHTML(e.monster,false)+'</div>').join('')+'</div>';
}
const beforeDetailedComparison=renderComparison;renderComparison=function(){
 beforeDetailedComparison();const [a,b]=state.comparison||[null,null],sa=a?comparisonStats(a):null,sb=b?comparisonStats(b):null;
 $('comparisonMetrics').innerHTML=comparisonMetricTable(sa,sb)+comparisonDifferences(a,b);
 $('comparison').innerHTML='<div>'+detailedCompareColumn(a,'A',0)+'</div><div>'+detailedCompareColumn(b,'B',1)+'</div>';
 const both=a&&b,sameGroup=both&&JSON.stringify([a.profile,a.party])===JSON.stringify([b.profile,b.party]);
 $('comparisonConclusion').textContent=!both?'Добавьте второй состав, чтобы увидеть различия.':sa.unknown||sb.unknown?'Есть карточки без сложности: числовое сравнение неполно.':sa.cost===sb.cost?'Сумма сложности одинакова. Сравните число существ и отметки способностей: равные очки не означают одинаковый характер сцены.':(sa.cost<sb.cost?'B':'A')+' содержит на '+num(Math.abs(sa.cost-sb.cost))+' оч. больше.'+(sameGroup?'':' Группы или таблицы различаются, поэтому оценки не сопоставимы напрямую.');
 if(both){const differences=[];if(sa.count!==sb.count)differences.push('В '+(sa.count>sb.count?'A':'B')+' на '+Math.abs(sa.count-sb.count)+' существ больше');if(sa.casters!==sb.casters)differences.push('В '+(sa.casters>sb.casters?'A':'B')+' больше заклинателей ('+sa.casters+' против '+sb.casters+' в A/B)');for(const [k,label] of Object.entries(RISK_LABELS))if(sa.risks[k]!==sb.risks[k])differences.push(label+': A — '+sa.risks[k]+', B — '+sb.risks[k]);if(differences.length)$('comparisonConclusion').textContent+=' '+differences.slice(0,3).join('; ')+'.';}
};
$('comparison').onclick=e=>{const b=e.target.closest('button');if(!b?.dataset.compareCard)return;const [side,index]=b.dataset.compareCard.split(':').map(Number),entry=state.comparison[side]?.enemies[index];if(entry)openCard(entry.monster);};
// A numeric replacement must also fit the remaining group. A manually assembled
// unusual alliance can be declared with the shared card field.
const beforeCohesionReplacements=renderReplacements;renderReplacements=function(){
 const current=state.enemies[replacementIndex];if(!current)return;
 replacementPool=replacementChoices(current,filtered(),state.exclusions).filter(m=>{const proposal=replaceEntry(planningSnapshot(state),replacementIndex,m,$('replaceMode').value==='one');return compositionCohesion(proposal.enemies.filter(e=>e.waveId===current.waveId)).ok;});
 beforeCohesionReplacements();$('replacementCount').textContent+=' Показаны только замены, сохраняющие общую группу или вид.';
};
renderCohesionGroups();renderAll();
