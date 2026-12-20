const moonLoot = [
  ['Свеча удачи','Волшебная свеча · редкая · 10 з.м.',23,'Держите зажжённую свечу в руке: она даёт 1 преимущество броскам удачи. Зажигание требует действия «Использовать предмет». Свеча даёт слабый свет и рассчитана суммарно на час горения. Потушить можно намеренно, за использование расходуется минимум минута.'],
  ['Атам','Безделушка · необычная · 5 з.м.',24,'Превосходный кинжал без свойства «Лёгкое». В руке даёт 1 преимущество броскам характеристик при сотворении заклинаний. Для знаков, кругов и диаграмм при заклинании или обряде можно обойтись без расхода ингредиентов на их начертание.'],
  ['Камень ясности','Безделушка · экзотическая · 50 з.м.',24,'Надетая диадема даёт Истинное зрение и затруднение Воли. Когда затруднение заканчивается, зрение пропадает. Чтобы вернуть его, снимите и вновь наденьте диадему.'],
  ['Оружие из лунного серебра','Безделушка · необычная · цена превосходного оружия + 5 з.м.',24,'Считается посеребрённым. При попадании по существу с Уязвимостью к серебру добавьте 1к6 урона. Владелец получает Острое зрение, пока держит оружие.']
];
const moonPlaces = [
  ['Святыня Сестры-Луны','Освящённое место',10,'В самой святыне и в пределах 10 ярдов яркий свет становится тусклым. Покровительство Сестры-Луны даёт здесь 1 преимущество броскам Воли. Исцеление урона исцеляет ещё 1к6 урона, восстановление Здоровья возвращает ещё 1к6 Здоровья. Существа с Уязвимостью к серебру также Уязвимы и Ослаблены, пока находятся в области.'],
  ['Бдительное Око','Явление богини',7,'О появлении богини возвещает тень на Луне: она спускается по лунному лучу. Мудрец может подготовить встречу с ней в человеческом облике или показать признаки её гнева. Подробности явления — на с. 7.'],
  ['Серебрение глаз','Явление · проклятие',7,'Мудрец может назначить бросок удачи после долгого пребывания в свете полной Луны. Успех даёт невосприимчивость на 1к6 месяцев. При провале существо Проклято, Растеряно и получает Уязвимость к серебру. Действия по к6, проверки на рассвете и последствия третьего провала см. на с. 7.']
];
function bindMoonPicker(entries,selectId,previewId,buttonId){
  const select=$(selectId),preview=$(previewId);
  select.innerHTML=entries.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('');
  function entry(){return entries[Number(select.value)]||entries[0];}
  select.onchange=()=>{
    const [,type,page,body]=entry();
    preview.textContent=type+' · «Сестра-Луна», с. '+page+'. '+body;
  };
  select.onchange();
  $(buttonId).onclick=()=>{
    const [name]=entry(), note=name+'\n'+preview.textContent;
    if(state.notes.includes(note))return toast('Уже в заметках сцены.');
    $('notes').value=[state.notes,note].filter(Boolean).join('\n\n');
    $('notes').oninput();
    toast('Добавлено в заметки сцены.');
  };
}
bindMoonPicker(moonLoot,'moonLoot','moonLootPreview','moonLootAdd');
bindMoonPicker(moonPlaces,'moonPlace','moonPlacePreview','moonPlaceAdd');
const openSupplementCard=openCard;
openCard=function(monster){
  openSupplementCard(monster);
  const picker=$('weaverChoice');
  picker.hidden=!weaverCards.includes(monster.id);
  if(picker.hidden)return;
  const options=weaverCards.map(id=>db.find(row=>row.id===id)).filter(Boolean);
  $('weaverTemplate').innerHTML=options.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.название)+' · '+esc(m.сложность)+'</option>').join('');
  $('weaverTemplate').value=monster.id;
  $('weaverDelta').textContent=monster.id===weaverCards[0]?'Базовая форма. Для одиночной засады подойдут силки у логова. «Ткачи паутины», с. 4–5.':monster.примечание;
};
$('weaverTemplate').onchange=()=>{
  const m=db.find(row=>row.id===$('weaverTemplate').value);
  if(m)openCard(m);
};
