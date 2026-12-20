const cityEncounters = [
  ['Банда паури', [['m-749848e7a048',1,4]]],
  ['Перебранка двух орд', [['m-6da946ef42c7',0,2]]],
  ['Чудаки со свежими грибами', [['m-8ee1cccbb5a4',2,0]]],
  ['Городской патруль', [['city-soldier',2,3]]],
  ['Моги ищут неприятностей', [['m-9b5ecae23c36',1,3]]],
  ['Поручение Короля гоблинов', [['m-547acc32dc56',0,1],['m-a3da86697f63',0,4]]]
];
let cityOffer=null;
function rollCityEncounter(patrol, roll=itemDie){
  const index=patrol?3:roll(6)-1;
  const [name,groups]=cityEncounters[index];
  return {name, index, patrol, groups:groups.map(([id,dice,bonus])=>{
    let count=bonus;
    for(let n=0;n<dice;n++)count+=roll(6);
    return {id,count};
  })};
}
function previewCity(){
  if(!cityOffer)return;
  const entries=cityOffer.groups.map(g=>({monster:db.find(m=>m.id===g.id),count:g.count}));
  const ready=entries.every(e=>e.monster&&Number.isFinite(e.monster.сложность));
  $('cityApply').hidden=false;
  $('cityApply').disabled=!ready;
  const lines=[(cityOffer.patrol?'Патруль · 2к6 + 3':'Городская встреча · к6 = '+(cityOffer.index+1)),'<strong>'+esc(cityOffer.name)+'</strong>'];
  for(const e of entries)lines.push(e.monster?esc(e.monster.название)+' × '+e.count:'В текущей базе отсутствует карточка.');
  if(ready){
    const cost=totalCost(entries), budget=budgets(state.party,state.profile).find(b=>b.key===state.target);
    lines.push('Сложность встречи — '+num(cost)+' оч.'+(budget?' · выбранный бюджет — '+num(budget.value)+' оч.':''));
  }else lines.push('Для расчёта и добавления нужна карточка с указанной сложностью.');
  $('cityPreview').innerHTML=lines.join('<br>');
}
$('cityRoll').onclick=()=>{
  cityOffer=rollCityEncounter($('cityKind').value==='patrol');
  previewCity();
};
$('cityKind').onchange=()=>{cityOffer=null;$('cityPreview').textContent='';$('cityApply').hidden=true;};
const syncBeforeCity=syncWorkflow;
syncWorkflow=function(){
  syncBeforeCity();
  if(workflowView==='2'&&cityOffer)previewCity();
};
$('cityApply').onclick=()=>{
  if(!cityOffer)return;
  previewCity();
  if($('cityApply').disabled)return;
  const next=clone(state.enemies);
  for(const {id,count} of cityOffer.groups){
    const row=next.find(e=>e.waveId===state.activeWave&&e.monster.id===id&&!e.manualDifficulty);
    if(row)row.count+=count;
    else next.push({waveId:state.activeWave,monster:clone(db.find(m=>m.id===id)),count,locked:false});
  }
  if(next.length>200||next.some(e=>e.count>999))return toast('Состав превысит лимит. Уменьшите количество существ.');
  actionLabel='Добавление городской встречи';
  state.enemies=next;
  cityOffer=null;
  $('cityPreview').textContent='Встреча добавлена в состав.';
  $('cityApply').hidden=true;
  renderResult();persist();showWorkflow('3','composition');
};
