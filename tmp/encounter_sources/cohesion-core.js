// Narrow families, never broad creature types or a shared book. Descriptions from
// PDF extraction can include adjacent entries, so they are not alliance evidence.
const COHESION_FAMILIES=[
 ['goblins','Гоблины',/(?:^|[,\s])гоблин(?:ы|,|$)|^гоблин[- —]|^орда гоблинов/i],
 ['hobgoblins','Хобгоблины',/^хобгоблин/i],['orcs','Орки',/^орк(?:[- —]|$)/i],
 ['bandits','Бандиты',/^бандит[- —]|^главарь бандитов$/i],
 ['raiders','Налётчики',/^нал[её]тчик[- —]|^именитый нал[её]тчик$/i],
 ['draugr','Драугры',/^драугр/i],['boneguards','Костяные стражи',/костян(?:ой|ых) страж|^капитан костяных стражей|^гигантский костяной страж/i],
 ['cthulians','Ктулиане',/ктулиан/i],['reens','Реены',/^реен[- —]|^раб реенов$/i],
 ['fomors','Фоморы',/^фомор/i],['mutants','Мутанты',/^мутант[- —]/i],
 ['nehe','Нехе',/^нехе(?:[- —]|$)/i],['oms','Омы',/^ом[- —]|^незрячий ом$|^сверхразум омов$|^слуга омов$/i],
 ['tadpoles','Головастики',/головастик/i],['troglodytes','Троглодиты',/^троглодит/i],
 ['fungens','Фунгены',/^фунген[- —]|^мать фунгенов$|^студенистый фунген/i],
 ['merrows','Мерроу',/^мерроу/i],['elves','Эльфы',/^эльф[, —]|^высокородный эльф$/i],
 ['nagas','Наги',/^наг[- —]|^выродившийся наг$|^тхонец/i],
 ['zombies','Зомби',/^(?:бледный )?зомби$/i],
 ['animated-skeletons','Оживлённые скелеты',/оживл[её]нный скелет/i],
 ['awakened-objects','Пробуждённые предметы',/пробужд[её]нн(?:ый|ых) предмет|^(?:пробужд[её]нный огонь|сбивающая с толку простыня|смертельная кровать|летающий меч|прожорливый сундук|семенящий арбалет|каменный кавалер|водяной змей)(?:\s*\(|$)/i],
 ['atomi','Атоми',/^(?:рой )?атоми$/i],
 ['sylphs','Сильфы',/(?:^|[,\s])сильф(?:[,\s]|$)/i]
];
const weaverCards=['m-e3e2850e5dbf','weavers-arachnid','weavers-snatcher','weavers-matron'];
function cohesionMembership(m){
 const manual=String(m.группа_подбора||'').trim();
 if(manual)return manual.split('|').map(x=>x.trim()).filter(Boolean).map(x=>({key:'manual:'+x.toLocaleLowerCase('ru'),label:x,evidence:'Группа задана ведущим в карточке.'}));
 if(weaverCards.includes(m.id))return [{key:'lone-weaver',label:'Аттеркоп — одиночная охота',evidence:'Аттеркоп обычно охотится один. Засаду можно устроить у силков, а похитителя тел встретить на охоте вне логова. «Ткачи паутины», с. 4–6.'}];
 const name=String(m.название||'').trim(),descriptors=String(m.дескрипторы||'');
 const matches=COHESION_FAMILIES.filter(([key,label,re])=>re.test(name)||key==='goblins'&&/(?:^|,\s*)гоблин(?:,|$)/i.test(descriptors)||key==='sylphs'&&/(?:^|,\s*)сильф(?:,|$)/i.test(descriptors));
 const groups=matches.map(([key,label])=>({key,label,evidence:'Общая конкретная группа в названии или дескрипторе: '+label+'. Это основание для подбора, а не утверждение о союзе всех её представителей.'}));
 // Explicit creation + controlled ally, using ability fields rather than noisy lore.
 const abilities=[m.свойства,m.действия,m.реакции].filter(Boolean).join('\n').replace(/Невосприимчивость[^\n]*(?:\n(?![^\n]{2,70}:)[^\n]*)*/gi,'');
 const clause=/(?:созда[её]т|поднимает|призывает)[^.!?]{0,100}зомби[^.!?]{0,100}(?:союзник|спутник|под\s+контролем)/i.exec(abilities);
 if(clause)groups.push({key:'zombies',label:'Зомби',evidence:'Карточка прямо описывает создание подконтрольного зомби: '+clause[0]+'.'});
 // Exact identity remains a safe fallback for unclassified or imported cards.
 groups.push({key:'same:'+m.id,label:'Один вид: '+name,evidence:'Используется одна и та же карточка существа.'});return groups;
}
function compositionCohesion(enemies){
 if(!enemies.length)return {ok:false,label:'Пустой состав',evidence:''};
 const groups=cohesionMembership(enemies[0].monster),shared=groups.filter(g=>enemies.every(e=>cohesionMembership(e.monster).some(v=>v.key===g.key)));
 return shared.length?{ok:true,...shared[0]}:{ok:false,label:'Общая связь не установлена',evidence:'Название, конкретный вид и ручные группы не подтверждают совместный подбор. Нужна причина, заданная ведущим.'};
}
function coherentVariants(pool,budget,limit,scenario,locked,desired,settings,random=Math.random){
 const available=pool.filter(m=>Number.isFinite(m.сложность)&&m.сложность>0&&m.сложность<=budget),groups=new Map();
 for(const m of [...locked.map(e=>e.monster),...available])for(const g of cohesionMembership(m)){if(!groups.has(g.key))groups.set(g.key,{...g,pool:[]});if(available.includes(m)&&!groups.get(g.key).pool.some(v=>v.id===m.id))groups.get(g.key).pool.push(m);}
 if(locked.length&&!compositionCohesion(locked).ok)return {variants:[],message:'У закреплённых противников не установлена общая связь. Оставьте одну связанную группу или задайте одинаковое поле «группа_подбора» в карточках.'};
 let candidates=[...groups.values()].filter(g=>locked.every(e=>cohesionMembership(e.monster).some(v=>v.key===g.key))&&(g.pool.length||locked.length));
 if(['boss','squad'].includes(scenario))candidates=candidates.filter(g=>new Set([...g.pool.map(m=>m.id),...locked.map(e=>e.monster.id)]).size>=2);
 // Inspect bounded, shuffled groups; variation happens only within a related pool.
 candidates=candidates.map(g=>({...g,order:random()})).sort((a,b)=>a.order-b.order).slice(0,36);
 const results=[],seen=new Set();let failure='';
 for(const g of candidates){
   const solitary=g.key==='lone-weaver';
   if(solitary&&(scenario!=='auto'||locked.reduce((n,e)=>n+e.count,0)>1))continue;
   const r=restrictedVariants(g.pool,budget,solitary?1:limit,scenario,locked,Math.min(desired,3),settings,random);
   failure=r.message||failure;
   for(const v of r.variants){
     const key=compositionKey(v.enemies);
     if(seen.has(key)||!compositionCohesion(v.enemies).ok)continue;
     seen.add(key);
     const remaining=budget-totalCost(v.enemies);
     const evidence=g.evidence+(solitary&&remaining>0?' Остаток бюджета — '+remaining+' оч.':'');
     results.push({...v,cohesion:{key:g.key,label:g.label,evidence}});
   }
 }
 results.sort((a,b)=>totalCost(b.enemies)-totalCost(a.enemies));
 const picked=[],usedGroups=new Set();for(const v of results){if(!usedGroups.has(v.cohesion.key)){picked.push(v);usedGroups.add(v.cohesion.key);}if(picked.length>=desired)break;}
 for(const v of results){if(picked.length>=desired)break;if(!picked.includes(v))picked.push(v);}
 return {variants:picked,message:picked.length?'':'Не найден связанный состав с выбранным бюджетом и условиями. '+failure};
}
function comparisonStats(s){const bs=budgets(s.party,s.profile),budget=bs.find(b=>b.key===(s.target||'medium'))||bs[1],unknown=s.enemies.some(e=>e.monster.сложность===''),count=s.enemies.reduce((n,e)=>n+e.count,0),numeric=(m,key)=>{const raw=String(m[key]??'').trim().replace(/\s*\([^()]*\)$/g,'').trim();return /^\d+(?:[.,]\d+)?$/.test(raw)?Number(raw.replace(',','.')):null;},health=s.enemies.every(e=>numeric(e.monster,'здоровье')!==null)?s.enemies.reduce((n,e)=>n+numeric(e.monster,'здоровье')*e.count,0):null,defenses=s.enemies.map(e=>numeric(e.monster,'защита')),defense=defenses.length&&defenses.every(v=>v!==null)?[Math.min(...defenses),Math.max(...defenses)].join('–'):null;return {cost:totalCost(s.enemies),unknown,count,health,defense,kinds:new Set(s.enemies.map(e=>e.monster.id)).size,casters:s.enemies.reduce((n,e)=>n+(isCaster(e.monster)?e.count:0),0),budget:budget.value,utilization:unknown||s.waves.length>1?null:Math.round(totalCost(s.enemies)/budget.value*100),risks:Object.fromEntries(Object.keys(RISK_LABELS).map(k=>[k,s.enemies.reduce((n,e)=>n+(riskTags(e.monster).some(t=>t.key===k)?e.count:0),0)]))};}
if(typeof module!=='undefined')Object.assign(module.exports,{cohesionMembership,compositionCohesion,coherentVariants,comparisonStats});
