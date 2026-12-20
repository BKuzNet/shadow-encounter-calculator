'use strict';
const PROFILES={
 secrets:{name:'Тайны',ranks:{novice:[1,2,3],expert:[2,4,6],master:[4,8,12]},keys:['easy','medium','hard'],labels:['Лёгкий','Средний','Трудный'],source:'Тайны Странного волшебника, с. 98–99 (PDF 99–100)'},
 menagerie:{name:'Зверинец',ranks:{novice:[.5,1,2,4,8],expert:[1,2,4,8,16],master:[2,4,8,16,24]},keys:['trivial','easy','medium','hard','deadly'],labels:['Пустяковый','Лёгкий','Средний','Трудный','Смертельный'],source:'Странный зверинец — том I, с. 17 (PDF 18)'}
};
function csvParse(text){
 text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0];const delimiter=(first.match(/;/g)||[]).length>=(first.match(/,/g)||[]).length?';':',';
 let rows=[],row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted){quoted=false;}else if(!cell){quoted=true;}else throw Error('Кавычка внутри поля без экранирования.');}
 else if(c===delimiter&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('В CSV не закрыты кавычки.');row.push(cell);if(row.some(x=>x!==''))rows.push(row);
 if(rows.length<2)throw Error('В CSV нет карточек.');const heads=rows.shift().map(x=>x.trim());if(new Set(heads).size!==heads.length)throw Error('Повторяются названия столбцов.');
 for(const key of ['id','название','сложность'])if(!heads.includes(key))throw Error('Нет обязательного столбца «'+key+'».');
 const ids=new Set();return rows.map((r,i)=>{if(r.length!==heads.length)throw Error('Запись '+(i+2)+': число полей отличается от заголовка.');let m=Object.fromEntries(heads.map((h,k)=>[h,r[k]]));for(const key of ['темы','окружение','разметка'])delete m[key];
 if(!m.id.trim()||!m.название.trim())throw Error('Запись '+(i+2)+': пустое id или название.');if(ids.has(m.id))throw Error('Повторяется id: '+m.id);ids.add(m.id);
 let n=m.сложность.trim().replace(',','.');if(n!==''&&(!Number.isFinite(Number(n))||Number(n)<0||Number(n)>100000))throw Error('Запись '+(i+2)+': неверная сложность.');m.сложность=n===''?'':Number(n);return m;});
}
function csvWrite(rows){const heads=[...new Set(rows.flatMap(x=>Object.keys(x)))].filter(k=>!['темы','окружение','разметка'].includes(k));const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';return '\uFEFF'+[heads.map(q).join(';'),...rows.map(r=>heads.map(h=>q(r[h])).join(';'))].join('\r\n');}
function budgets(party,profile){const p=PROFILES[profile];return p.keys.map((key,i)=>({key,label:p.labels[i],value:party.reduce((s,r)=>s+Number(r.count)*p.ranks[r.rank][i],0)}));}
function totalCost(enemies){return enemies.reduce((s,e)=>s+(e.monster.сложность===''?0:Number(e.monster.сложность))*e.count,0);}
function rate(enemies,party,profile){const bs=budgets(party,profile),total=totalCost(enemies);if(!enemies.length)return {label:'Добавьте противников',key:'empty',total,bs};if(enemies.some(e=>e.monster.сложность===''))return {label:'Нужна сложность существа',key:'unknown',total,bs};
 if(total===0)return {label:'Нулевой бюджет',key:'trivial',total,bs};
 const b=bs.find(x=>total<=x.value);return {label:b?b.label:'Выше '+(profile==='secrets'?'трудного':'смертельного')+' бюджета',key:b?b.key:'above',total,bs};}
function generate(candidates,budget,maxCount,random=Math.random){
 // All budgets and costs are exact to 0.5. Nonstandard CSV values remain usable manually.
 const pool=candidates.filter(m=>typeof m.сложность==='number'&&m.сложность>0&&m.сложность<=budget&&Number.isInteger(m.сложность*2));
 if(!pool.length)return [];
 const B=Math.min(20000,Math.floor(budget*2)),N=Math.max(1,Math.min(40,maxCount));
 let shuffled=pool.map(m=>({m,r:random()})).sort((a,b)=>a.r-b.r).map(x=>x.m);
 // A randomized representative of each cost keeps the search small and varied.
 let byCost=new Map();for(const m of shuffled)if(!byCost.has(m.сложность))byCost.set(m.сложность,m);shuffled=[...byCost.values()];
 const dp=new Array(B+1).fill(null);dp[0]={n:0,prev:null,m:null};
 for(let s=1;s<=B;s++)for(const m of shuffled){let c=m.сложность*2;if(c>s||!dp[s-c]||dp[s-c].n>=N)continue;let prev=dp[s-c];if(!dp[s]||prev.n+1<dp[s].n||(prev.n+1===dp[s].n&&random()<.3))dp[s]={n:prev.n+1,prev,m};}
 let best=B;while(best>0&&!dp[best])best--;if(!best)return [];const result=new Map();for(let node=dp[best];node&&node.m;node=node.prev){const m=node.m;const old=result.get(m.id);if(old)old.count++;else result.set(m.id,{monster:m,count:1,locked:false});}return [...result.values()];
}
const SCENARIOS={auto:'Любой состав',boss:'Босс со свитой',squad:'Отряд',horde:'Толпа слабых'};
const RISK_LABELS={control:'Контроль персонажа',stun:'Оглушение',area:'Массовый урон',actions:'Дополнительные действия',attacks:'Несколько атак',regen:'Регенерация'};
function riskTags(m){
 const manual=String(m.метки_опасности||'').trim();
 if(manual.toLowerCase()==='нет')return [];
 if(manual)return manual.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean).map(x=>({key:Object.keys(RISK_LABELS).find(k=>k===x||RISK_LABELS[k].toLowerCase()===x.toLowerCase())||x,label:RISK_LABELS[x]||x,evidence:'Отмечено вручную в CSV / редакторе.'}));
 let text=[m.свойства,m.действия,m.реакции,m.конец_раунда].filter(Boolean).join('\n');
 // Immunity and ancestry lists are not inflicted effects.
 text=text.replace(/Невосприимчивость\s*:[\s\S]*?(?=\n[^:\n]{2,90}:|\nДЕЙСТВИЯ|$)/gi,'');
 const rules={control:/(?:становится|становятся|цель|враг|существо)[^.!?:]{0,110}Под\s+контролем|(?:Подчинение|Порабощение|Одержимость)\s*:/i,stun:/(?:становится|становятся|цель|враг|существо)[^.!?:]{0,110}Оглуш[её]|Оглушающ/i,area:/(?:каждое|все|каждый)[^.!?]{0,130}(?:получает|получают|теряет|теряют)[^.!?]{0,70}(?:урон|Здоров)|(?:до|выбирает)\s+(?:тр[её]х|четыр[её]х|пяти|\d+)\s+(?:существ|целе)/i,actions:/(?:два|две|три|четыре|одно|одну|\d+)[^.!?]{0,45}(?:действи|реакци)[^.!?]{0,35}(?:больше|за раунд)|дополнительн[^.!?]{0,40}(?:действи|реакци)|(?:Ярость|Буйство)\s*:/i,attacks:/(?:Две|Три|Четыре|Множественные)\s+атаки\s*:|(?:дважды|трижды)\s+атакует|(?:делает|совершает)[^.!?]{0,45}(?:две|три|четыре)\s+атак/i,regen:/Регенерация\s*:|Восстановление\s*:[^.!?]{0,80}исцеля/i};
 return Object.entries(rules).flatMap(([key,re])=>{const match=re.exec(text);if(!match)return [];const start=Math.max(0,text.lastIndexOf('\n',match.index)+1),end=Math.min(text.length,match.index+match[0].length+100);return [{key,label:RISK_LABELS[key],evidence:text.slice(start,end).replace(/\n/g,' ').trim()+'…'}];});
}
function eligiblePool(candidates,budget){return candidates.filter(m=>Number.isFinite(m.сложность)&&m.сложность>0&&m.сложность<=budget&&Number.isInteger(m.сложность*2));}
function generateScenario(candidates,budget,maxCount,scenario='auto',locked=[],random=Math.random){
 const limit=Math.max(1,Math.min(40,Math.floor(maxCount))),used=totalCost(locked),slots=limit-locked.reduce((n,e)=>n+e.count,0),remaining=budget-used;
 const fail=message=>({ok:false,message,enemies:[]});
 if(!Object.hasOwn(SCENARIOS,scenario))return fail('Неизвестный сценарий.');
 if(locked.some(e=>e.monster.сложность==='')||remaining<0||slots<0)return fail('Закреплённые враги превышают бюджет или лимит либо не имеют сложности.');
 const pool=eligiblePool(candidates,remaining).filter(m=>!locked.some(e=>e.monster.id===m.id));
 const join=es=>{const map=new Map();for(const e of [...locked,...es]){const prev=map.get(e.monster.id);if(prev)prev.count+=e.count;else map.set(e.monster.id,{...e});}return [...map.values()];};
 const finish=(es,message)=>({ok:true,enemies:join(es),message});
 if(scenario==='auto'){const es=slots?generate(pool,remaining,slots,random):[];return es.length||remaining===0?finish(es,'Любой состав: заполнение бюджета с минимумом противников.'):fail('По фильтрам и лимиту не удалось подобрать противников.');}
 if(scenario==='horde'){
  const cap=budget/4;
  if(locked.some(e=>e.monster.сложность>cap))return fail('Для толпы сложность каждого врага должна быть не выше четверти общего бюджета.');
  let choices=pool.filter(m=>m.сложность<=cap).map(m=>({m,n:Math.min(slots,Math.floor((remaining+1e-9)/m.сложность)),r:random()})).filter(x=>x.n>0&&x.n+limit-slots>=4);
  choices.sort((a,b)=>(b.n*b.m.сложность-a.n*a.m.сложность)||b.n-a.n||a.r-b.r);
  if(!choices.length){if(remaining===0&&locked.reduce((s,e)=>s+e.count,0)>=4)return finish([],'Толпа слабых: не менее четырёх противников.');return fail('Для толпы нужны минимум 4 слабых противника. Измените фильтры или лимит.');}
  const {m,n}=choices[0];return finish([{monster:m,count:n,locked:false}],'Толпа слабых: один добавленный вид, каждый враг не дороже ¼ бюджета.');
 }
 if(scenario==='squad'){
  if(locked.some(e=>e.monster.сложность>budget/2))return fail('Для отряда сложность одного врага должна быть не выше половины бюджета.');
  let best=null;
  // 2–3 kinds; at least 3 individuals. All pairs are tried, then a bounded random sample of triples.
  const choices=pool.map(m=>({m,r:random()})).sort((a,b)=>a.r-b.r).map(x=>x.m).filter(m=>m.сложность<=budget/2);
  const byCost=new Map();for(const m of choices){const k=m.сложность;const group=byCost.get(k)||[];if(group.length<3)group.push(m);byCost.set(k,group);}
  const reps=[...byCost.values()].flat();
  function attempt(seed){const initial=seed.map(m=>({monster:m,count:1,locked:false}));const n=initial.length+limit-slots,cost=used+totalCost(initial);if(n>limit||cost>budget)return;
   const kinds=new Set([...locked,...initial].map(e=>e.monster.id));if(kinds.size<2||kinds.size>3)return;
   const fills=limit>n?generate(seed,budget-cost,limit-n,random):[];let merged=join([...initial,...fills]);const count=merged.reduce((s,e)=>s+e.count,0);if(count<3)return;const score=totalCost(merged);if(!best||score>best.score||(score===best.score&&random()<.2))best={score,merged};}
  if(locked.length>=2)attempt([]);
  for(let i=0;i<reps.length;i++){attempt([reps[i]]);for(let j=i+1;j<reps.length;j++)attempt([reps[i],reps[j]]);}
  if(!best)return fail('Для отряда нужны минимум 3 существа двух видов, каждый не дороже ½ бюджета. Измените фильтры или лимит.');
  return {ok:true,enemies:best.merged,message:'Отряд: 2–3 вида, минимум 3 противника без единственного дорогого босса.'};
 }
 if(scenario==='boss'){
  if(limit<3)return fail('Для босса со свитой нужен лимит минимум 3 существа.');
  let bosses=eligiblePool([...new Map([...candidates,...locked.map(e=>e.monster)].map(m=>[m.id,m])).values()],budget).filter(m=>m.сложность>=budget*.4&&m.сложность<=budget*.75).map(m=>({m,r:random()})).sort((a,b)=>a.r-b.r).map(x=>x.m);
  let best=null;
  for(const boss of bosses){const fixedBoss=locked.find(e=>e.monster.id===boss.id);if(fixedBoss&&fixedBoss.count!==1)continue;
   const addedBoss=fixedBoss?[]:[{monster:boss,count:1,locked:false}];const fixed=join(addedBoss);if(fixed.some(e=>e.monster.id!==boss.id&&e.monster.сложность>=boss.сложность))continue;
   const rest=budget-totalCost(fixed),nFree=limit-fixed.reduce((s,e)=>s+e.count,0);if(nFree<0||rest<0)continue;
   const minions=eligiblePool(candidates,rest).filter(m=>m.id!==boss.id&&m.сложность<boss.сложность&&!fixed.some(e=>e.monster.id===m.id));
   for(const minion of minions){const need=Math.max(0,2-fixed.filter(e=>e.monster.id!==boss.id).reduce((s,e)=>s+e.count,0)),count=Math.min(nFree,Math.floor((rest+1e-9)/minion.сложность));if(count<need)continue;
    const es=[...fixed,...(count?[{monster:minion,count,locked:false}]:[])],score=totalCost(es);if(!best||score>best.score||(score===best.score&&random()<.15))best={score,es};}
   if(fixed.filter(e=>e.monster.id!==boss.id).reduce((s,e)=>s+e.count,0)>=2&&(!best||totalCost(fixed)>best.score))best={score:totalCost(fixed),es:fixed};
  }
  return best?{ok:true,enemies:best.es,message:'Босс со свитой: один враг за 40–75% бюджета и минимум 2 более слабых помощника.'}:fail('Не найден босс за 40–75% бюджета со свитой минимум из 2 более слабых существ. Измените фильтры или лимит.');
 }
 return fail('Состав не найден.');
}
if(typeof module!=='undefined')module.exports={PROFILES,csvParse,csvWrite,budgets,totalCost,rate,generate,SCENARIOS,RISK_LABELS,riskTags,generateScenario};
