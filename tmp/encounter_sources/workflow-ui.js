let workflowView=state.enemies.length?'3':'1',workflowSceneTab='composition',workflowPreviousView=workflowView;
try{const saved=localStorage.getItem(KEY+'-workflow');if(['1','2','3','compendium','saved','items'].includes(saved))workflowView=saved;}catch{}
function syncWorkflow(){
 const view=workflowView,n=state.enemies.reduce((sum,e)=>sum+e.count,0),multi=state.waveMode==='waves',compare=workflowSceneTab==='comparison',filled=(state.comparison||[]).filter(Boolean).length;
 for(const [v,id] of [['1','stepParameters'],['2','stepOpponents'],['3','stepScene'],['compendium','stepCompendium'],['saved','stepSaved'],['items','stepItems']])$(id).hidden=view!==v;
 for(const [v,id] of [['1','flowStep1'],['2','flowStep2'],['3','flowStep3'],['compendium','flowCompendium'],['saved','flowSaved'],['items','flowItems']]){const node=$(id);node.className=(['compendium','saved','items'].includes(v)?'saved-nav ':'')+(view===v?'flow-active':'');node.setAttribute?.('aria-current',view===v?'step':'false');}
 const headings={compendium:['Справочник Мудреца','Компендиум чудовищ','Изучайте полные статблоки, способности и описания всех 469 существ без переключения в книгу.'],items:['Инструменты Мудреца','Диковины и предметы силы','Выберите генератор для подготовки находки или целого приключения.'],1:['Шаг 1 из 3','Задайте параметры сцены','Назовите сцену, задайте героев и выберите желаемую сложность.'],2:['Шаг 2 из 3','Выберите противников','Получите связанный состав автоматически или добавьте существ вручную.'],3:['Шаг 3 из 3','Проверьте и сохраните сцену','Измените состав при необходимости, затем сохраните сцену или распечатайте памятку.'],saved:['Ваши сохранения','Сохранённые группы и сцены','Загрузите сцену, создайте копию или распределите сохранения по папкам.']};
 const [eyebrow,title,description]=headings[view];$('workflowEyebrow').textContent=eyebrow;$('workflowTitle').textContent=title;$('workflowDescription').textContent=description;
 $('flowReturn').hidden=!['compendium','items','saved'].includes(view);$('workflowContext').hidden=view==='1'||['compendium','items','saved'].includes(view);
 const target=budgets(state.party,state.profile).find(b=>b.key===$('target').value),party=state.party.map(r=>rankNames[r.rank]+' × '+r.count).join(' + ');
 $('workflowSummary').textContent=(state.name?state.name+' · ':'')+party+' · '+(target?target.label.toLocaleLowerCase('ru')+' · '+num(target.value)+' оч.':'')+(multi?' на волну':'');
 $('flowAddWave').hidden=!multi;$('flowAddWave').disabled=state.waves.length>=12;
 $('encounter').hidden=view!=='3'||compare;$('comparisonPanel').hidden=view!=='3'||!compare;if(view==='3'&&compare)$('comparisonPanel').open=true;
 $('flowComposition').setAttribute?.('aria-selected',String(!compare));$('flowComparison').setAttribute?.('aria-selected',String(compare));$('flowComposition').className=compare?'':'flow-active';$('flowComparison').className=compare?'flow-active':'';$('flowComparisonCount').textContent=filled?'· '+filled+'/2':'';
 $('flowBack').hidden=view==='1'||['compendium','items','saved'].includes(view);$('flowBack').textContent=view==='2'?'← К параметрам':'← К противникам';
 const automatic=view==='2'&&choicePreferences.mode==='auto';$('flowNext').hidden=['compendium','items','saved'].includes(view)||view==='3'&&!compare;$('flowNext').disabled=view==='2'&&!automatic&&!n||automatic&&$('generate').disabled===true;$('flowNext').textContent=view==='1'?'Далее: противники →':automatic?(offers.length?'Предложить ещё варианты':'Подобрать противников'):view==='2'?'Проверить состав · '+n+' →':'Вернуться к составу';
 $('quickSave').hidden=view!=='3'||compare;$('quickPrint').hidden=view!=='3'||compare;$('quickScene').hidden=view==='1'||['compendium','items','saved'].includes(view);$('quickScene').textContent='В составе: '+n;
 $('workflowDock').hidden=['compendium','items','saved'].includes(view);$('quickSummary').textContent=view==='1'?'Герои и бюджет → противники → готовая сцена':n?(state.enemies.some(e=>e.monster.сложность==='')?'Есть неизвестная сложность':num(totalCost(state.enemies))+' оч.')+(multi?' · '+state.waves.length+(state.waves.length===1?' волна':state.waves.length<=4?' волны':' волн'):''):'Добавьте противников';
 $('sceneCompositionHeading').textContent=state.name?'Состав: '+state.name:'Состав сцены';
}
function showWorkflow(view,tab){
 view=String(view);if(!['1','2','3','compendium','saved','items'].includes(view))return;
 if(!['compendium','items','saved'].includes(workflowView))workflowPreviousView=workflowView;workflowView=view;if(tab)workflowSceneTab=tab;
 if(view==='2'&&offers.length&&offersContext!==contextKey()){offers=[];renderOffers();$('genNote').textContent='Параметры изменились. Подберите варианты заново.';}
 try{localStorage.setItem(KEY+'-workflow',view);}catch{}
 syncWorkflow();$('workflowTitle').setAttribute?.('tabindex','-1');$('workflowTitle').focus?.({preventScroll:true});$('workflowTitle').scrollIntoView?.({behavior:'auto',block:'start'});
}
$('workflowNav').onclick=e=>{const button=e.target.closest('button');if(button?.dataset.flowView)showWorkflow(button.dataset.flowView);};
$('flowEditParameters').onclick=()=>showWorkflow('1');$('flowReturn').onclick=()=>showWorkflow(workflowPreviousView);
$('flowBack').onclick=()=>showWorkflow(workflowView==='3'?'2':'1');$('flowNext').onclick=()=>{if(workflowView==='2'&&choicePreferences.mode==='auto')return $('generate').onclick();showWorkflow(workflowView==='1'?'2':'3','composition');};
$('flowComposition').onclick=()=>showWorkflow('3','composition');$('flowComparison').onclick=()=>showWorkflow('3','comparison');$('flowAddWave').onclick=()=>$('addWave').onclick();
for(const id of ['flowComposition','flowComparison'])$(id).onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'composition':e.key==='End'?'comparison':workflowSceneTab==='comparison'?'composition':'comparison';showWorkflow('3',next);$(next==='comparison'?'flowComparison':'flowComposition').focus?.({preventScroll:true});};
$('quickScene').onclick=e=>{e.preventDefault?.();showWorkflow('3','composition');};
for(const link of $('workflowApp').querySelectorAll('a[href^="#"]')){const prior=link.onclick;link.onclick=e=>{prior?.(e);e.preventDefault();const target=link.getAttribute('href');if(target==='#groupPanel')showWorkflow('1');else if(target==='#bestiary'||target==='#buildModePanel'){showWorkflow('2');if(target==='#bestiary')$('bestiary').scrollIntoView?.({behavior:'smooth',block:'start'});}else if(target==='#encounter')showWorkflow('3','composition');else if(target==='#comparisonPanel')showWorkflow('3','comparison');else if(target==='#savedPanel')showWorkflow('saved');};}
const beforeWorkflowOffers=$('offers').onclick;$('offers').onclick=e=>{const before=JSON.stringify(state.enemies);beforeWorkflowOffers(e);if(JSON.stringify(state.enemies)!==before)showWorkflow('3','composition');else syncWorkflow();};
const beforeWorkflowSaved=$('saved').onclick;$('saved').onclick=e=>{const d=e.target.closest('button')?.dataset,id=d?.load,record=id?state.saved.find(s=>s.id===id):null,before=JSON.stringify([state.party,state.enemies,state.name]);beforeWorkflowSaved(e);if(record&&JSON.stringify([state.party,state.enemies,state.name])!==before)showWorkflow(record.kind==='party'?'1':'3','composition');else syncWorkflow();};
const beforeWorkflowFit=$('fitResults').onclick;$('fitResults').onclick=e=>{const before=JSON.stringify([state.party,state.enemies]);beforeWorkflowFit?.(e);if(JSON.stringify([state.party,state.enemies])!==before)showWorkflow('3','composition');};
const beforeWorkflowRestore=restoreSnapshot;restoreSnapshot=function(s){beforeWorkflowRestore(s);showWorkflow('3','composition');};
const beforeWorkflowGenerate=$('generate').onclick;$('generate').onclick=e=>{beforeWorkflowGenerate(e);syncWorkflow();if(offers.length)$('offerDetails').scrollIntoView?.({behavior:'smooth',block:'start'});};
const beforeWorkflowMode=setChoiceMode;setChoiceMode=function(mode){beforeWorkflowMode(mode);syncWorkflow();};
const beforeWorkflowResult=renderResult;renderResult=function(){beforeWorkflowResult();syncWorkflow();};
const beforeWorkflowAll=renderAll;renderAll=function(){beforeWorkflowAll();syncWorkflow();};
const beforeWorkflowSummary=uxRefreshSummary;uxRefreshSummary=function(){beforeWorkflowSummary();syncWorkflow();};
syncWorkflow();
