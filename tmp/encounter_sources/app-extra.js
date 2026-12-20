// Optional additions retain the v1 storage key and accept earlier saved scenes.
if(!Object.hasOwn(SCENARIOS,state.scenario))state.scenario='auto';
editKeys.push('метки_опасности');
function tagHTML(m){return riskTags(m).map(t=>'<span class="risk" title="'+esc(t.evidence)+'">'+esc(t.label)+'</span>').join('');}
const originalFiltered=filtered;
filtered=function(){const key=$('riskFilter').value;return originalFiltered().filter(m=>!key||riskTags(m).some(t=>t.key===key));};
const originalCatalog=renderCatalog;
renderCatalog=function(){originalCatalog();let markup=$('catalog').innerHTML;const list=filtered().slice(0,visible);for(const m of list){const token='<div class="origin">'+esc(m.источник||'Свой монстр')+'</div></div><button class="icon small" data-add="'+esc(m.id)+'"';markup=markup.replace(token,'<div class="origin">'+esc(m.источник||'Свой монстр')+'</div><div class="risks">'+tagHTML(m)+'</div></div><button class="icon small" data-add="'+esc(m.id)+'"');}$('catalog').innerHTML=markup;};
const originalOpenCard=openCard;
openCard=function(m){originalOpenCard(m);const tags=riskTags(m);if(tags.length)$('cardBody').innerHTML='<section class="riskbox"><h3>На что обратить внимание</h3>'+tags.map(t=>'<p><b>'+esc(t.label)+'</b><br><span class="hint">'+esc(t.evidence)+'</span></p>').join('')+'<p class="hint">Автоматические отметки — подсказки по тексту карточки. Проверьте условия способности; отметки не меняют формулу сложности.</p></section>'+$('cardBody').innerHTML;};
const originalResult=renderResult;
renderResult=function(){originalResult();const grouped=new Map();for(const e of state.enemies)for(const t of riskTags(e.monster)){if(!grouped.has(t.key))grouped.set(t.key,{label:t.label,names:[]});const names=grouped.get(t.key).names;if(!names.includes(e.monster.название))names.push(e.monster.название);}
 $('sceneRisks').innerHTML=grouped.size?'<h3>Опасные способности состава</h3>'+[...grouped.values()].map(t=>'<p><span class="risk">'+esc(t.label)+'</span> '+esc(t.names.join(', '))+'</p>').join('')+'<p class="hint">Подсказки определены по тексту, без прибавок к бюджету. Откройте карточку для проверки условий.</p>':'';};
const originalAll=renderAll;
renderAll=function(){originalAll();$('scenario').value=state.scenario||'auto';};
$('scenario').innerHTML=Object.entries(SCENARIOS).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
$('riskFilter').innerHTML='<option value="">Любые способности</option>'+Object.entries(RISK_LABELS).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
$('scenario').onchange=()=>{state.scenario=$('scenario').value;persist();};
$('riskFilter').onchange=()=>{visible=12;renderCatalog();};
const oldResetFilters=$('resetFilters').onclick;$('resetFilters').onclick=()=>{$('riskFilter').value='';oldResetFilters();};
$('generate').onclick=()=>{const b=budgets(state.party,state.profile).find(x=>x.key===$('target').value);const limit=Math.min(40,Math.max(1,Math.round(Number($('maxCount').value)||12)));$('maxCount').value=limit;state.scenario=$('scenario').value||'auto';
 if(b.value>10000)return toast('Для автоподбора доступен бюджет до 10 000.');
 const result=generateScenario(filtered(),b.value,limit,state.scenario,state.enemies.filter(e=>e.locked));
 if(!result.ok){$('genNote').textContent=result.message+' Текущая сцена сохранена.';return;}
 state.enemies=clone(result.enemies);const sum=totalCost(state.enemies);$('genNote').textContent=result.message+' Подобрано '+num(sum)+' из '+num(b.value)+' очков.'+(sum<b.value?' Остаток: '+num(b.value-sum)+'.':'')+' Оценка: '+rate(state.enemies,state.party,state.profile).label+'.';renderResult();persist();};
renderAll();persist();
