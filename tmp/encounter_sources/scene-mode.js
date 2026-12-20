function syncSceneMode(){
 const multi=state.waveMode==='waves';
 renderRadioChoices('sceneModeRadios','scene-mode',[{value:'single',label:'Одна группа'},{value:'waves',label:'Несколько волн'}],multi?'waves':'single');
 $('budgetLegend').textContent=multi?'Бюджет каждой волны':'Бюджет для вашей группы';
 $('currentWaveField').hidden=!multi;$('waveDetails').hidden=!multi;
 for(const label of $('enemies').querySelectorAll('.enemy-wave-field'))label.hidden=!multi;
 if(multi){const total=totalCost(state.enemies),n=state.enemies.reduce((n,e)=>n+e.count,0),budget=budgets(state.party,state.profile).find(b=>b.key===$('target').value);$('score').textContent='Всего существ: '+n+' · сумма всех волн: '+num(total)+' оч. · бюджет каждой: '+num(budget?.value||0);}
 for(const meter of $('encounter').querySelectorAll('.meter'))meter.hidden=multi;
}
function changeSceneMode(value){
 const multi=value==='waves';if((state.waveMode==='waves')===multi)return;
 if(!multi&&state.waves.length>1&&!confirm('Объединить всех противников в одну группу? Количество и карточки сохранятся. Названия волн и условия появления будут убраны; сложность пересчитается для общего состава. Действие можно отменить.')){syncSceneMode();return;}
 actionLabel=multi?'Несколько волн':'Одна группа';
 if(!multi){const id=state.waves[0].id;state.enemies=state.enemies.map(e=>({...e,waveId:id}));state.waves=[{id,name:'Основная группа',trigger:'Начало сцены'}];state.activeWave=id;}
 state.waveMode=multi?'waves':'single';offers=[];$('genNote').textContent='';renderAll();$('waveDetails').open=multi;persist();
}
const beforeModeResult=renderResult;renderResult=function(){beforeModeResult();syncSceneMode();};
const beforeModeAll=renderAll;renderAll=function(){beforeModeAll();syncSceneMode();};
const beforeModeContext=contextKey;contextKey=function(){return beforeModeContext()+state.waveMode;};
$('sceneModeRadios').onchange=e=>{if(e.target.checked!==false)changeSceneMode(e.target.value);};
renderAll();
