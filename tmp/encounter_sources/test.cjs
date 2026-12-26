(async()=>{
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const core=require('./app-core.js');const {PROFILES,csvParse,csvWrite,budgets,totalCost,rate,generate}=core;
const root=path.resolve(__dirname,'../..'),out=path.join(root,'Актуальное','14 — Калькулятор боёв');
const csv=fs.readFileSync(path.join(out,'monsters.csv'),'utf8'),db=csvParse(csv);let checks=0;
function check(name,fn){fn();checks++;console.log('PASS '+name);}
check('CSV every field round-trips including multiline text',()=>assert.deepEqual(csvParse(csvWrite(db)),db));
check('All 332 Secrets creatures and explicit source pages',()=>{assert.equal(db.filter(m=>m.источник==='Тайны Странного волшебника').length,332);assert.ok(db.every(m=>m.страница_pdf&&m.источник&&m.полный_статблок));});
check('IDs unique',()=>assert.equal(new Set(db.map(m=>m.id)).size,db.length));
check('No malformed or empty core statistics outside templates',()=>assert.ok(db.every(m=>['защита','здоровье','размер','скорость'].every(k=>m[k]))));
for(const profile of Object.keys(PROFILES))for(const rank of ['novice','expert','master'])check(profile+' '+rank+' 3/4/5/6 characters',()=>{for(const n of [3,4,5,6])assert.deepEqual(budgets([{rank,count:n}],profile).map(x=>x.value),PROFILES[profile].ranks[rank].map(x=>x*n));});
check('Mixed party budgets',()=>assert.deepEqual(budgets([{rank:'novice',count:2},{rank:'master',count:1}],'secrets').map(x=>x.value),[6,12,18]));
const gob=db.find(m=>m.название==='Гоблин-рядовой'),party=[{rank:'novice',count:4}],enemy=n=>[{monster:gob,count:n,locked:false}];
check('Secrets encounter boundaries and no invented deadly threshold',()=>{for(const [n,key] of [[4,'easy'],[5,'medium'],[8,'medium'],[9,'hard'],[12,'hard'],[13,'above']])assert.equal(rate(enemy(n),party,'secrets').key,key);});
check('Unknown cost is not silently treated as a complete estimate',()=>assert.equal(rate([{monster:{...gob,сложность:''},count:1}],party,'secrets').key,'unknown'));
check('Zero cost is valid',()=>assert.equal(rate([{monster:{...gob,сложность:0},count:1}],party,'secrets').total,0));
check('Reject malformed CSV without modifying data',()=>{for(const text of ['id;название;сложность\na;x;-1','id;название;сложность\na;x;wat','id;название;сложность\na;x;2\na;y;1','id;название;сложность\na;"oops;2','id;название;сложность\na;x;1;extra'])assert.throws(()=>csvParse(text));});
check('Comma-separated CSV and decimal comma import',()=>assert.equal(csvParse('id,название,сложность\nx,Test,"0,5"')[0].сложность,.5));
check('CSV quotes, separators and embedded newlines',()=>{const v=[{id:'x',название:'A; "B"\nC',сложность:1}];assert.deepEqual(csvParse(csvWrite(v)),v);});
check('Generator respects cost and count for all table targets',()=>{for(let tries=0;tries<4;tries++)for(const p of Object.keys(PROFILES))for(const rank of ['novice','expert','master'])for(const b of budgets([{rank,count:5}],p)){let es=generate(db,b.value,12);assert.ok(totalCost(es)<=b.value);assert.ok(es.reduce((n,e)=>n+e.count,0)<=12);assert.ok(es.length);}});
check('Generator reaches independent optimum for constrained pools',()=>{for(let trial=0;trial<80;trial++){const costs=Array.from({length:5},()=>1+Math.floor(Math.random()*14)),B=1+Math.floor(Math.random()*60),N=1+Math.floor(Math.random()*10),pool=costs.map((c,i)=>({id:String(i),сложность:c}));let reachable=new Set([0]),all=new Set([0]);for(let n=1;n<=N;n++){let next=new Set();for(const s of reachable)for(const c of costs)if(s+c<=B){next.add(s+c);all.add(s+c);}reachable=next;}const expected=Math.max(...all);assert.equal(totalCost(generate(pool,B,N)),expected);}});
check('Generator handles fractional budgets and no candidates',()=>{assert.equal(totalCost(generate([{id:'x',сложность:.5}],1.5,3)),1.5);assert.deepEqual(generate([],8,12),[]);assert.deepEqual(generate([{id:'x',сложность:20}],8,12),[]);});
// A small DOM fixture checks initialization and the state-changing UI handlers.
const html=fs.readFileSync(path.join(out,'encounter-calculator.html'),'utf8'),nodes=new Map(),storage=new Map();
function el(id){if(!nodes.has(id))nodes.set(id,{id,value:id==='maxCount'?'12':'',textContent:id==='initial-csv'?JSON.stringify(csv):'',innerHTML:'',hidden:false,style:{},className:'',open:false,addEventListener(){},querySelectorAll(){return []},querySelector(){return {value:'3'}},click(){},showModal(){this.open=true;},close(){this.open=false;}});return nodes.get(id);}
let downloads=[],messages=[];const sandbox={console,setTimeout(){return 1},clearTimeout(){},document:{getElementById:el,createElement(){return {click(){},set download(n){downloads.push(n);}}}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},Blob:class{},URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},confirm:()=>true,prompt:()=> 'Тестовая группа',window:{print(){}},FormData:class{},module:undefined};
vm.createContext(sandbox);const builtScripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');vm.runInContext(builtScripts,sandbox);
function run(s){return vm.runInContext(s,sandbox);}
check('Interface initializes with complete embedded CSV',()=>{assert.ok(el('dbStatus').textContent.includes(String(db.length)));assert.ok(el('catalog').innerHTML.includes('data-add'));assert.equal(el('rating').textContent,'Состав пока пуст');});
check('Add, rate, save and reload battle',()=>{run('add(db.find(m=>m.название==="Гоблин-рядовой"));state.enemies[0].count=8;renderResult();');assert.equal(el('rating').textContent,'Средний');el('saveBattle').onclick();assert.equal(run('state.saved.length'),1);run('state.enemies=[];restoreSnapshot(state.saved[0].data)');assert.equal(run('totalCost(state.enemies)'),8);assert.ok(storage.get('shadow-encounters-v1').includes('Гоблин-рядовой'));});
check('Saved encounters keep monster snapshots independent',()=>{run('db.find(m=>m.название==="Гоблин-рядовой").сложность=99;');assert.equal(run('state.enemies[0].monster.сложность'),1);});
check('Backup validation accepts full snapshot and rejects corrupt counts',()=>{assert.equal(run('validateBackup({format:"shadow-encounters",version:1,state:clone(state),csv:csvWrite(db)}).newDB.length'),db.length);assert.throws(()=>run('validateBackup({format:"shadow-encounters",version:1,state:{...clone(state),party:[{rank:"novice",count:-1}]},csv:csvWrite(db)})'));});
check('Search, source and cost filters affect results',()=>{el('search').value='гоблин';run('renderCatalog()');assert.ok(/Найдено:/.test(el('found').textContent));assert.ok(run('filtered().every(m=>[m.название,m.дескрипторы,m.описание,m.полный_статблок,m.свойства,m.действия,m.реакции].join(" ").toLowerCase().includes("гоблин"))'));el('minCost').value='8';el('maxCost').value='16';assert.ok(run('filtered().every(m=>m.сложность>=8&&m.сложность<=16)'));});
check('Imported markup is escaped in the catalog',()=>{run('db=[{id:"test",название:"<img onerror=alert(1)>",сложность:1}];');el('search').value='';el('minCost').value='';el('maxCost').value='';run('renderCatalog()');assert.ok(el('catalog').innerHTML.includes('&lt;img'));assert.ok(!el('catalog').innerHTML.includes('<img'));});
check('Responsive layout and no external runtime dependencies',()=>{assert.ok(html.includes('@media(max-width:800px)'));assert.ok(!/<script[^>]+src=|<link[^>]+href=|https?:\/\//.test(html));assert.ok(!html.includes('__UI__'));});
const {riskTags,generateScenario}=core;
const fake=(id,cost,text='')=>({id,название:id,сложность:cost,здоровье:'10',действия:text});
const pool=[fake('a',1),fake('b',1),fake('c',2),fake('d',4),fake('e',8),fake('f',16)];
check('Boss composition has exactly one boss and a weaker retinue',()=>{for(const B of [4,6,8,12,16,24,32])for(let i=0;i<5;i++){const r=generateScenario(pool,B,12,'boss');assert.ok(r.ok);assert.ok(totalCost(r.enemies)<=B);const ordered=[...r.enemies].sort((a,b)=>b.monster.сложность-a.monster.сложность);assert.equal(ordered[0].count,1);assert.ok(ordered[0].monster.сложность>=B*.4&&ordered[0].monster.сложность<=B*.75);assert.ok(ordered.slice(1).every(e=>e.monster.сложность<ordered[0].monster.сложность));assert.ok(ordered.slice(1).reduce((s,e)=>s+e.count,0)>=2);}});
check('Squads have 2–3 kinds and at least 3 members',()=>{for(const B of [3,4,6,8,12,16,32])for(let i=0;i<5;i++){const r=generateScenario(pool,B,9,'squad');assert.ok(r.ok);const n=r.enemies.reduce((s,e)=>s+e.count,0);assert.ok(n>=3&&n<=9);assert.ok(r.enemies.length>=2&&r.enemies.length<=3);assert.ok(totalCost(r.enemies)<=B);assert.ok(r.enemies.every(e=>e.monster.сложность<=B/2));}});
check('Hordes have at least 4 weak members and one new kind',()=>{for(const B of [4,8,16,32]){const r=generateScenario(pool,B,20,'horde');assert.ok(r.ok);assert.equal(r.enemies.length,1);assert.ok(r.enemies[0].count>=4&&r.enemies[0].count<=20);assert.ok(r.enemies[0].monster.сложность<=B/4);assert.ok(totalCost(r.enemies)<=B);}});
check('Impossible scenario returns failure without mutating locked units',()=>{const locked=[{monster:pool[3],count:1,locked:true}],before=JSON.stringify(locked);assert.equal(generateScenario(pool,8,2,'boss',locked).ok,false);assert.equal(generateScenario(pool,8,10,'horde',locked).ok,false);assert.equal(generateScenario([pool[0]],8,10,'squad').ok,false);assert.equal(JSON.stringify(locked),before);});
check('Scenario limits remain exact even with no free slots',()=>{const locked=[{monster:pool[0],count:2,locked:true},{monster:pool[1],count:1,locked:true}];const r=generateScenario(pool,20,3,'squad',locked);assert.ok(r.ok);assert.equal(r.enemies.reduce((s,e)=>s+e.count,0),3);assert.ok(r.enemies.every(e=>e.locked));});
check('Locked boss and retinue are retained',()=>{const locked=[{monster:pool[3],count:1,locked:true}];const r=generateScenario(pool,8,8,'boss',locked);assert.ok(r.ok);assert.equal(r.enemies.find(e=>e.monster.id==='d').count,1);assert.ok(r.enemies.find(e=>e.monster.id==='d').locked);});
check('Only available monster kinds enter generated scenes',()=>{for(const scenario of ['auto','boss','squad','horde']){const r=generateScenario(pool,16,12,scenario);assert.ok(r.ok);assert.ok(r.enemies.every(e=>pool.some(m=>m.id===e.monster.id)));}});
check('Hazards distinguish immunities, inflicted effects and manual overrides',()=>{assert.deepEqual(riskTags({свойства:'Невосприимчивость: Оглушённый, Под контролем'}),[]);const m={действия:'Подчинение: цель становится Под контролем мага.\nУдар: цель становится Оглушённой.\nВзрыв: каждое существо получает 3к6 урона.\nДве атаки: существо делает две атаки.',свойства:'Дополнительные действия: получает одно действие больше.\nРегенерация: исцеляет 2к6 урона.'};assert.equal(riskTags(m).length,6);assert.deepEqual(riskTags({...m,метки_опасности:'нет'}),[]);assert.deepEqual(riskTags({...m,метки_опасности:'control, Оглушение'}).map(x=>x.key),['control','stun']);});
check('Risk filters use imported and custom CSV metadata',()=>{run('db=[{id:"r1",название:"First",сложность:1,метки_опасности:"control"},{id:"r2",название:"Second",сложность:1,метки_опасности:"нет"}]');el('riskFilter').value='control';assert.equal(run('filtered().length'),1);assert.equal(run('filtered()[0].id'),'r1');});
check('Legacy scenes migrate to planning-only saves without losing compositions',()=>{run('state.saved=[];state.enemies=[{monster:clone(csvParse(initialCSV)[0]),count:3,locked:false}];const old={...snapshot(),combat:{round:9,units:[{damage:7}]} };state.saved=[{id:"old",kind:"battle",title:"Старая сцена",data:old}];state=planningState({...state,combat:old.combat});');assert.equal(run('state.enemies[0].count'),3);assert.equal(run('Object.hasOwn(state,"combat")'),false);assert.equal(run('Object.hasOwn(state.saved[0].data,"combat")'),false);assert.ok(run('validSnapshot(state.saved[0].data)'));assert.equal(run('validateBackup({format:"shadow-encounters",version:1,state:clone(state),csv:initialCSV}).newState.saved[0].data.enemies[0].count'),3);});
check('Delivered app has no combat tracker or tracking code',()=>{assert.ok(!/combatPanel|startCombat|renderCombat|combatUnits|nextRound|data-damage|data-used|__CONDITIONS__/.test(html));assert.ok(html.includes('Сохранить сцену'));assert.ok(html.includes('Босс со свитой'));assert.ok(html.includes('Опасные способности состава'));});
check('Legacy scenes migrate into a default wave',()=>{const s=run('normalizeWaves({enemies:[{monster:{id:"x"},count:3,locked:false}]})');assert.equal(s.waves.length,1);assert.equal(s.enemies[0].waveId,s.waves[0].id);});
check('Invalid wave references and duplicate wave ids are rejected',()=>{run('db=csvParse(initialCSV);state=planningState({profile:"secrets",party:[{rank:"novice",count:4}],enemies:[],name:"",notes:"",saved:[]});');assert.ok(run('validSnapshot(state)'));assert.equal(run('validSnapshot({...snapshot(),activeWave:"missing"})'),false);assert.equal(run('validSnapshot({...snapshot(),waves:[...state.waves,...state.waves]})'),false);});
check('Identical monsters can belong independently to different waves',()=>{run('add(db.find(m=>m.название==="Гоблин-рядовой"));');el('addWave').onclick();run('add(db.find(m=>m.название==="Гоблин-рядовой"));');assert.equal(run('state.enemies.length'),2);assert.notEqual(run('state.enemies[0].waveId'),run('state.enemies[1].waveId'));assert.equal(run('waveAnalysis(state).reduce((n,w)=>n+w.rating.total,0)'),2);});
check('Distinct variants are offered without changing the current scene',()=>{for(const id of ['search','riskFilter','sourceFilter','typeFilter','minCost','maxCost'])el(id).value='';el('variantCount').value='3';el('scenario').value='auto';el('target').value='medium';el('maxCount').value='12';const before=run('JSON.stringify(state.enemies)');el('generate').onclick();assert.equal(run('JSON.stringify(state.enemies)'),before);assert.ok(run('offers.length>=1&&offers.length<=3'));assert.equal(run('new Set(offers.map(v=>compositionKey(v.enemies))).size'),run('offers.length'));});
check('Choosing a variant replaces only the selected wave',()=>{const earlier=run('JSON.stringify(state.enemies.filter(e=>e.waveId!==state.activeWave))');el('offers').onclick({target:{closest:()=>({dataset:{applyOffer:'0'}})}});assert.equal(run('JSON.stringify(state.enemies.filter(e=>e.waveId!==state.activeWave))'),earlier);assert.ok(run('waveRows().length>0'));});
check('Stale variants cannot overwrite an edited selection context',()=>{el('generate').onclick();const before=run('JSON.stringify(state.enemies)');el('target').value='hard';el('offers').onclick({target:{closest:()=>({dataset:{applyOffer:'0'}})}});assert.equal(run('JSON.stringify(state.enemies)'),before);assert.ok(el('toast').textContent.includes('Условия изменились'));el('target').value='medium';});
check('Comparison stores independent full snapshots and warns for differing groups',()=>{el('compareA').onclick();run('state.party=[{rank:"expert",count:5}]');el('compareB').onclick();assert.equal(run('state.comparison[0].party[0].rank'),'novice');assert.equal(run('state.comparison[1].party[0].rank'),'expert');assert.ok(el('compareNote').textContent.includes('различаются'));assert.equal(run('validateBackup({format:"shadow-encounters",version:1,state:clone(state),csv:initialCSV}).newState.comparison[0].waves.length'),2);});
check('Saved scenes preserve named waves and reinforcement conditions',()=>{run('state.waves[1].name="Подкрепление";state.waves[1].trigger="Прибудут на шум";save("battle");');assert.equal(run('state.saved[0].data.waves[1].trigger'),'Прибудут на шум');run('restoreSnapshot(state.saved[0].data)');assert.equal(run('state.waves[1].name'),'Подкрепление');});
check('Removing a wave preserves enemies by moving them to another wave',()=>{const before=run('state.enemies.reduce((n,e)=>n+e.count,0)');el('removeWave').onclick();assert.equal(run('state.waves.length'),1);assert.equal(run('state.enemies.reduce((n,e)=>n+e.count,0)'),before);assert.ok(run('validSnapshot(snapshot())'));});
check('Print sheet includes quantities stats sources and escaped text',()=>{run('state.name="<img src=x onerror=bad()>";state.notes="Заметки"');el('print').onclick();const p=el('printSheet').innerHTML;assert.ok(p.includes('&lt;img'));assert.ok(!p.includes('<img'));assert.ok(p.includes('Действия:'));assert.ok(p.includes('Сила '));assert.ok(p.includes('PDF '));assert.ok(p.includes('памятка'));assert.ok(html.includes('@page{size:A4'));assert.ok(html.includes('body>main'));});
check('Removed editorial feature is absent from interface and database',()=>{assert.ok(!/themeFilter|environmentFilter|editorial-tags|editorialTags|themeTags|environmentTags/.test(html));assert.ok(db.every(m=>!Object.hasOwn(m,'темы')&&!Object.hasOwn(m,'окружение')&&!Object.hasOwn(m,'разметка')));});
check('Earlier CSV and saved scenes discard obsolete fields but preserve monsters',()=>{const rows=csvParse('id;название;сложность;темы;окружение;разметка\nx;Test;1;Нежить;Лес;Предположение');assert.equal(rows[0].название,'Test');assert.equal(Object.hasOwn(rows[0],'окружение'),false);assert.ok(!csvWrite([{...rows[0],темы:'Нежить'}]).includes('темы'));assert.equal(run('Object.hasOwn(normalizeWaves({enemies:[{monster:{id:"old",название:"Old",сложность:1,темы:"Нежить",окружение:"Лес",разметка:"Предположение"},count:1}]}).enemies[0].monster,"окружение")'),false);});
function resetAdvanced(){for(const id of ['search','sourceFilter','typeFilter','riskFilter','minCost','maxCost'])el(id).value='';run('db=csvParse(initialCSV);state=planningState({profile:"secrets",party:[{rank:"novice",count:4}],enemies:[{monster:clone(db.find(m=>m.название==="Гоблин-рядовой")),count:2,locked:false}],name:"Пробная сцена",notes:"",saved:[]});renderAll();state.history=[];state.redo=[];historyBaseline=workspaceData();beforeAdvancedPersist();');}
check('Caster detection supports explicit yes/no overrides',()=>{assert.equal(run('isCaster({название:"Маг огня"})'),true);assert.equal(run('isCaster({название:"Маг огня",заклинатель:"нет"})'),false);assert.equal(run('isCaster({название:"Воин",заклинатель:"да"})'),true);});
check('Exclusion checks count individual casters rather than kinds',()=>{assert.ok(run('exclusionProblems([{monster:{название:"Маг",сложность:2},count:2}],{oneCaster:true}).length===1'));assert.ok(run('exclusionProblems([{monster:{название:"Воин",сложность:2,метки_опасности:"control,stun"},count:1}],{control:true,stun:true}).length===2'));});
check('Restricted proposals obey both effect exclusions and caster count',()=>{run('var advPool=[{id:"a",название:"Страж",сложность:1},{id:"b",название:"Маг",сложность:2},{id:"c",название:"Контролёр",сложность:4,метки_опасности:"control"},{id:"d",название:"Громила",сложность:2,метки_опасности:"stun"}];var advProposals=restrictedVariants(advPool,8,12,"auto",[],3,{control:true,stun:true,oneCaster:true});');assert.ok(run('advProposals.variants.length>0'));assert.ok(run('advProposals.variants.every(v=>!exclusionProblems(v.enemies,{control:true,stun:true,oneCaster:true}).length&&totalCost(v.enemies)<=8)'));});
check('Excluded locked enemies cause an explicit failure',()=>{assert.equal(run('restrictedVariants(advPool,8,12,"auto",[{monster:advPool[2],count:1,locked:true}],3,{control:true}).variants.length'),0);});
check('Caster-only pools may produce a valid under-budget single caster',()=>{assert.equal(run('restrictedVariants([{id:"m",название:"Маг",сложность:2}],8,12,"auto",[],3,{oneCaster:true}).variants[0].enemies.reduce((n,e)=>n+e.count,0)'),1);});
check('Manual difficulty preserves the shared CSV and resets to the source value',()=>{resetAdvanced();const original=run('db.find(m=>m.название==="Гоблин-рядовой").сложность');el('enemies').onchange({target:{dataset:{sceneCost:'0'},value:'3'}});assert.equal(run('state.enemies[0].monster.сложность'),3);assert.equal(run('state.enemies[0].originalDifficulty'),original);assert.equal(run('db.find(m=>m.название==="Гоблин-рядовой").сложность'),original);assert.ok(run('validSnapshot(snapshot())'));el('enemies').onclick({target:{closest:()=>({dataset:{resetCost:'0'}})}});assert.equal(run('state.enemies[0].monster.сложность'),original);assert.equal(run('state.enemies[0].manualDifficulty'),undefined);assert.throws(()=>run('setSceneDifficulty(state.enemies[0],-1)'));});
check('Replacement preserves unrelated entries counts and waves',()=>{resetAdvanced();run('state.enemies.push({monster:clone(db.find(m=>m.название==="Амфисбена")),count:1,locked:false,waveId:state.activeWave});var beforeReplace=JSON.stringify(state.enemies[1]);var replacementScene=replaceEntry(snapshot(),0,{id:"new",название:"Новый",сложность:1},false);var singleScene=replaceEntry(snapshot(),0,{id:"new",название:"Новый",сложность:1},true);');assert.equal(run('replacementScene.enemies[0].count'),2);assert.equal(run('JSON.stringify(replacementScene.enemies[1])'),run('beforeReplace'));assert.equal(run('singleScene.enemies[0].count'),1);assert.equal(run('singleScene.enemies[1].count'),1);assert.equal(run('singleScene.enemies[0].waveId'),run('singleScene.enemies[1].waveId'));});
check('Replacement alternatives stay within the declared range',()=>{assert.ok(run('replacementChoices({monster:{id:"orig",сложность:8}},[{id:"6",сложность:6},{id:"10",сложность:10},{id:"11",сложность:11}],{}).map(m=>m.id).sort().join(",")==="10,6"'));assert.equal(run('replacementChoices({monster:{id:"orig",сложность:""}},advPool,{}).length'),0);});
check('Scene checks flag unknown cost empty waves over-budget and exclusions',()=>{resetAdvanced();run('state.waves.push({id:"wave-empty",name:"Пустая",trigger:""});state.enemies[0]=setSceneDifficulty(state.enemies[0],10);');assert.ok(run('sceneProblems(snapshot()).some(x=>x.includes("превышают"))'));assert.ok(run('sceneProblems(snapshot()).some(x=>x.includes("Пустая волна"))'));run('state.enemies[0].monster.сложность="";');assert.ok(run('sceneProblems(snapshot()).some(x=>x.includes("не задана"))'));});
check('Save preflight pauses until the user chooses to save with warnings',()=>{const n=run('state.saved.length');run('save("battle")');assert.equal(run('state.saved.length'),n);assert.equal(el('saveCheckDialog').open,true);el('saveAnyway').onclick();assert.equal(run('state.saved.length'),n+1);assert.equal(el('saveCheckDialog').open,false);});
check('Adaptation offers new groups without mutating the original or locked counts',()=>{resetAdvanced();run('state.enemies[0].locked=true;state.enemies.push({monster:{id:"helper",название:"Помощник",сложность:1},count:2,locked:false,waveId:state.activeWave});var fitOriginal=JSON.stringify(snapshot());var fits=adaptedScenes(snapshot(),[{rank:"expert",count:4}]);');assert.ok(run('fits.length>=2'));assert.ok(run('fits.every(v=>v.scene.party[0].rank==="expert")'));assert.ok(run('fits.every(v=>v.scene.enemies.find(e=>e.locked).count===2)'));assert.equal(run('JSON.stringify(snapshot())'),run('fitOriginal'));});
check('Adaptation UI only applies the chosen proposal',()=>{resetAdvanced();el('fitCurrent').onclick();el('fit-novice').value='0';el('fit-expert').value='5';el('fit-master').value='0';el('calculateFit').onclick();assert.equal(run('state.party[0].rank'),'novice');assert.ok(run('fitOptions.length>0'));el('fitResults').onclick({target:{closest:()=>({dataset:{fitChoice:'0'}})}});assert.equal(run('state.party[0].rank'),'expert');assert.equal(run('state.party[0].count'),5);});
check('Folder graph validation rejects cycles duplicate ids and missing parents',()=>{assert.equal(run('validFolders([{id:"folder-a",name:"A",parentId:"folder-b"},{id:"folder-b",name:"B",parentId:"folder-a"}])'),false);assert.equal(run('validFolders([{id:"folder-a",name:"A",parentId:"missing"}])'),false);assert.equal(run('validFolders([{id:"folder-a",name:"A",parentId:null},{id:"folder-a",name:"B",parentId:null}])'),false);});
check('Nested folders and save destinations survive full backups',()=>{resetAdvanced();el('newFolder').onclick();const parent=run('state.folders[0].id');el('folderFilter').value=parent;el('newFolder').onclick();const child=run('state.folders[1].id');assert.equal(run('state.folders[1].parentId'),parent);el('saveFolder').value=child;run('save("battle")');assert.equal(run('state.saved[0].folderId'),child);assert.equal(run('validateBackup({format:"shadow-encounters",version:1,state:clone(state),csv:initialCSV}).newState.saved[0].folderId'),child);});
check('Deleting a folder moves its children and scenes up without deleting them',()=>{const parent=run('state.folders[0].id'),child=run('state.folders[1].id');el('folderFilter').value=parent;el('deleteFolder').onclick();assert.equal(run('state.folders.length'),1);assert.equal(run('state.folders[0].parentId'),null);assert.equal(run('state.saved.length'),1);el('folderFilter').value=child;el('deleteFolder').onclick();assert.equal(run('state.saved[0].folderId'),null);assert.equal(run('state.saved.length'),1);});
check('Duplicating for another group leaves the original saved scene unchanged',()=>{const id=run('state.saved[0].id');run('state.party=[{rank:"master",count:3}]');el('saved').onclick({target:{closest:()=>({dataset:{copyParty:id}})}});assert.equal(run('state.saved.length'),2);assert.equal(run('state.saved[0].data.party[0].rank'),'master');assert.equal(run('state.saved[1].data.party[0].rank'),'novice');});
check('Copying an over-budget scene also uses the save preflight',()=>{const n=run('state.saved.length'),id=run('state.saved[0].id');run('state.saved[0].data.enemies[0].monster.сложность=100;');el('saved').onclick({target:{closest:()=>({dataset:{copyParty:id}})}});assert.equal(run('state.saved.length'),n);assert.equal(el('saveCheckDialog').open,true);el('cancelSave').onclick();assert.equal(run('state.saved.length'),n);});
check('Undo and redo recover deleted saved scenes',()=>{const n=run('state.saved.length'),id=run('state.saved[0].id');el('saved').onclick({target:{closest:()=>({dataset:{deleteSave:id}})}});assert.equal(run('state.saved.length'),n-1);el('undoScene').onclick();assert.equal(run('state.saved.length'),n);el('redoScene').onclick();assert.equal(run('state.saved.length'),n-1);});
check('Undo restores scene edits and a new edit invalidates redo',()=>{resetAdvanced();el('enemies').onchange({target:{dataset:{enemyCount:'0'},value:'5'}});assert.equal(run('state.enemies[0].count'),5);el('undoScene').onclick();assert.equal(run('state.enemies[0].count'),2);assert.ok(run('state.redo.length>0'));el('enemies').onchange({target:{dataset:{sceneCost:'0'},value:'4'}});assert.equal(run('state.redo.length'),0);assert.equal(run('db.find(m=>m.название==="Гоблин-рядовой").сложность'),1);});
check('History remains bounded and survives backup validation',()=>{for(let i=0;i<25;i++)run('actionLabel="Изменение '+i+'";state.name="Название '+i+'";persist();');assert.ok(run('state.history.length<=20'));assert.ok(run('validateBackup({format:"shadow-encounters",version:1,state:clone(state),csv:initialCSV}).newState.history.length<=20'));assert.ok(storage.get('shadow-encounters-v1').includes('history'));});
check('Export of one scene contains only its used cards and planning settings',()=>{run('var exportText="";download=function(name,text){exportText=text};');el('exportScene').onclick();const x=JSON.parse(run('exportText'));assert.equal(x.format,'shadow-scene');assert.deepEqual(Object.keys(x).sort(),['format','scene','version']);assert.ok(x.scene.enemies.length>0);assert.ok(!Object.hasOwn(x,'csv'));assert.ok(!Object.hasOwn(x.scene,'saved'));});
const exchange=run('exportText'),dbCount=run('db.length');run('state.name="Before import"');await el('sceneFile').onchange({target:{files:[{size:exchange.length,text:async()=>exchange}],value:'selected'}});check('Single-scene import preserves shared database and restores scene',()=>{assert.equal(run('db.length'),dbCount);assert.equal(run('state.name'),JSON.parse(exchange).scene.name);});
const beforeInvalid=run('JSON.stringify(snapshot())');await el('sceneFile').onchange({target:{files:[{size:8,text:async()=>'{"bad":1}'}],value:'selected'}});check('Invalid scene import does not mutate the current composition',()=>assert.equal(run('JSON.stringify(snapshot())'),beforeInvalid));
check('UX block order follows group selection and composition without duplicate controls',()=>{assert.ok(html.indexOf('id="stepParameters"')<html.indexOf('id="stepOpponents"'));assert.ok(html.indexOf('id="stepOpponents"')<html.indexOf('id="stepScene"'));assert.ok(html.indexOf('id="generatorPanel"')<html.indexOf('id="bestiary"'));assert.ok(html.indexOf('id="bestiary"')<html.indexOf('id="encounter"'));assert.equal((html.match(/id="saveParty"/g)||[]).length,1);assert.equal((html.match(/id="saveFolder"/g)||[]).length,1);assert.ok(html.includes('.leftcol{grid-row:1'));});
check('Advanced UX controls are progressively disclosed',()=>{assert.ok(html.includes('<details id="catalogFilters">'));assert.ok(html.includes('<details id="exclusionDetails">'));assert.ok(html.includes('<details id="waveDetails"'));assert.ok(html.includes('<details id="sceneTransfer">'));assert.ok(html.includes('data-row-key'));assert.ok(html.includes('.catalog{max-height:none;overflow:visible}'));});
check('Persistent summary reflects quantity changes through the existing handlers',()=>{resetAdvanced();assert.ok(el('quickScene').textContent.includes('2'));el('enemies').onclick({target:{closest:()=>({dataset:{plus:'0'}})}});assert.equal(run('state.enemies[0].count'),3);assert.ok(el('quickScene').textContent.includes('3'));assert.ok(el('quickSummary').textContent.includes('3'));assert.ok(el('enemies').innerHTML.includes('Настройки противника'));});
check('Dock Save uses the same validated scene-save path',()=>{const n=run('state.saved.length');el('quickSave').onclick();assert.equal(run('state.saved.length'),n+1);assert.equal(run('state.saved[0].data.enemies[0].count'),3);});
check('File selectors are native keyboard buttons that invoke the correct inputs',()=>{let clicks=[];for(const [button,input] of [['openCsv','csvFile'],['openBackup','backupFile'],['openScene','sceneFile']]){el(input).click=()=>clicks.push(input);el(button).onclick();assert.ok(html.includes('type="button" id="'+button+'"'));}assert.equal(clicks.join(','),'csvFile,backupFile,sceneFile');});
check('Hidden filter state is visible beside filters and generation',()=>{el('riskFilter').value='control';el('minCost').value='4';run('renderCatalog()');assert.ok(el('filterCount').textContent.includes('2'));assert.ok(el('generatorFilterNote').textContent.includes('2'));el('showCatalogFilters').onclick();assert.equal(el('catalogFilters').open,true);el('resetFilters').onclick();assert.equal(el('filterCount').textContent,'');});
check('Applying a proposal collapses the alternatives without changing other handlers',()=>{resetAdvanced();el('variantCount').value='3';el('scenario').value='auto';el('maxCount').value='12';el('generate').onclick();assert.equal(el('offerDetails').open,true);assert.ok(run('offers.length>0'));el('offers').onclick({target:{closest:()=>({dataset:{applyOffer:'0'}})}});assert.equal(el('offerDetails').open,false);assert.ok(el('offerSummary').textContent.includes('применён'));assert.equal(el('generate').disabled,false);});
check('Adding a wave reveals its setup while keeping the selector available',()=>{el('waveDetails').open=false;el('addWave').onclick();assert.equal(el('waveDetails').open,true);assert.equal(el('activeWave').value,run('state.activeWave'));});
check('Comparison opens when a snapshot is added and reports filled slots',()=>{resetAdvanced();el('comparisonPanel').open=false;el('compareA').onclick();assert.equal(el('comparisonPanel').open,true);assert.ok(el('comparisonCount').textContent.includes('1 из 2'));});
check('Empty scenes avoid premature page warnings but Save still checks them',()=>{resetAdvanced();run('state.enemies=[];renderResult();');assert.equal(el('sceneChecks').hidden,true);assert.equal(el('quickPrint').disabled,true);el('quickSave').onclick();assert.equal(el('saveCheckDialog').open,true);assert.ok(el('saveWarnings').innerHTML.includes('не содержит противников'));el('cancelSave').onclick();});
function resetChoices(){run('choicePreferences={mode:"auto",sources:[],types:[]};');resetAdvanced();run('applyChoiceMode();renderScopePickers();renderCatalog();');}
check('Radio fields are native and the budget remains outside the hidden generator',()=>{assert.ok(html.includes('id="modeRadios"'));assert.ok(html.includes('id="scenarioRadios"'));assert.ok(html.includes('id="targetRadios"'));assert.ok(html.indexOf('id="targetRadios"')<html.indexOf('id="generatorPanel"'));assert.ok(html.includes('id="scenario" hidden'));assert.ok(html.includes('type="radio"'));});
check('Manual and automatic modes preserve the composition and undo history',()=>{resetChoices();const before=run('JSON.stringify(snapshot())'),n=run('state.history.length');el('modeRadios').onchange({target:{value:'manual',checked:true}});assert.equal(el('generatorPanel').hidden,true);assert.equal(el('manualCards').open,true);assert.equal(run('JSON.stringify(snapshot())'),before);assert.equal(run('state.history.length'),n);el('modeRadios').onchange({target:{value:'auto',checked:true}});assert.equal(el('generatorPanel').hidden,false);assert.equal(el('manualCards').open,false);assert.equal(run('JSON.stringify(snapshot())'),before);});
check('Scenario radios delegate to the established selection handler',()=>{el('scenarioRadios').onchange({target:{value:'boss',checked:true}});assert.equal(run('state.scenario'),'boss');assert.equal(el('scenario').value,'boss');assert.equal(run('state.enemies[0].count'),2);el('scenarioRadios').onchange({target:{value:'horde',checked:false}});assert.equal(run('state.scenario'),'boss');});
check('Difficulty radios update budgets and show all five Menagerie choices',()=>{el('targetRadios').onchange({target:{value:'hard',checked:true}});assert.equal(run('state.target'),'hard');assert.equal(el('target').value,'hard');assert.ok(el('enemies').innerHTML.includes('row-options'));assert.ok(el('enemies').innerHTML.includes('data-replace='));run('state.profile="menagerie";renderAll();');assert.ok(el('targetRadios').innerHTML.includes('Пустяковый'));assert.ok(el('targetRadios').innerHTML.includes('Смертельный'));assert.ok(el('targetRadios').innerHTML.includes('оч.'));assert.ok(!el('targetRadios').innerHTML.includes('на волну'));resetChoices();});
check('Radio synchronization checks exactly one value without rebuilding unchanged options',()=>{const radios=[{value:'a',checked:true,closest:()=>({classList:{toggle(){}}})},{value:'b',checked:true,closest:()=>({classList:{toggle(){}}})}];el('scenarioRadios').querySelectorAll=()=>radios;run('renderRadioChoices("scenarioRadios","demo",[{value:"a",label:"A"},{value:"b",label:"B"}],"b")');assert.equal(radios.filter(x=>x.checked).length,1);assert.equal(radios[1].checked,true);const initial=el('scenarioRadios').innerHTML;run('renderRadioChoices("scenarioRadios","demo",[{value:"a",label:"A"},{value:"b",label:"B"}],"a")');assert.equal(el('scenarioRadios').innerHTML,initial);assert.equal(radios[0].checked,true);el('scenarioRadios').querySelectorAll=()=>[];run('syncRadioChoices()');});
check('Scope matching uses OR within groups and AND between groups',()=>{assert.equal(run('matchMultipleScopes({источник:"B",дескрипторы:"фея, гоблин"},["A","B"],["нежить","гоблин"])'),true);assert.equal(run('matchMultipleScopes({источник:"C",дескрипторы:"гоблин"},["A","B"],["гоблин"])'),false);assert.equal(run('matchMultipleScopes({источник:"A",дескрипторы:"фея"},["A","B"],["нежить"])'),false);assert.equal(run('matchMultipleScopes({источник:"A",дескрипторы:"фея"},[],[])'),true);});
check('Source and descriptor checkboxes combine actual filtered results',()=>{resetChoices();run('db=[{id:"a",название:"A",сложность:1,источник:"Book A",дескрипторы:"нежить"},{id:"b",название:"B",сложность:1,источник:"Book B",дескрипторы:"нежить, фея"},{id:"c",название:"C",сложность:1,источник:"Book C",дескрипторы:"зверь"}];setupFilters();');el('sourceChoiceList').onchange({target:{dataset:{scopeKind:'sources'},value:'Book A',checked:true}});el('sourceChoiceList').onchange({target:{dataset:{scopeKind:'sources'},value:'Book B',checked:true}});assert.equal(run('filtered().length'),2);el('typeChoiceList').onchange({target:{dataset:{scopeKind:'types'},value:'фея',checked:true}});assert.equal(run('filtered().map(x=>x.id).join(",")'),'b');el('typeChoiceList').onchange({target:{dataset:{scopeKind:'types'},value:'нежить',checked:true}});assert.equal(run('filtered().length'),2);});
check('A chip removes only its own value and keeps the other chosen points',()=>{el('filterChips').onclick({target:{closest:()=>({dataset:{chipKind:'sources',chipValue:'Book A'}})}});assert.equal(run('choicePreferences.sources.join(",")'),'Book B');assert.equal(run('choicePreferences.types.length'),2);assert.equal(run('filtered().map(x=>x.id).join(",")'),'b');assert.ok(el('filterChips').innerHTML.includes('Book B'));});
check('Search inside a choice list changes options but not the monster selection',()=>{const before=run('filtered().map(x=>x.id).join(",")');el('sourceChoiceSearch').value='Book C';el('sourceChoiceSearch').oninput();assert.ok(el('sourceChoiceList').innerHTML.includes('Book C'));assert.ok(!el('sourceChoiceList').innerHTML.includes('Book A'));assert.equal(run('filtered().map(x=>x.id).join(",")'),before);});
check('Reset clears all scopes limits search and risk chips',()=>{el('search').value='A';el('riskFilter').value='stun';el('minCost').value='2';el('resetFilters').onclick();assert.equal(run('choicePreferences.sources.length+choicePreferences.types.length'),0);assert.equal(el('search').value,'');assert.equal(el('minCost').value,'');assert.equal(el('riskFilter').value,'');assert.equal(el('sourceChoiceSearch').value,'');assert.equal(el('filterChips').hidden,true);});
check('Database replacement prunes invalid selected scopes safely',()=>{run('choicePreferences.sources=["Book A","missing"];choicePreferences.types=["нежить","missing"];setupFilters();');assert.equal(run('choicePreferences.sources.join(",")'),'Book A');assert.equal(run('choicePreferences.types.join(",")'),'нежить');run('db=[{id:"z",название:"Other",сложность:1,источник:"Other",дескрипторы:"зверь"}];setupFilters();');assert.equal(run('choicePreferences.sources.length+choicePreferences.types.length'),0);assert.equal(run('filtered().length'),1);resetChoices();});
check('Changing multiple scopes invalidates existing automatic proposals',()=>{el('scenario').value='auto';el('variantCount').value='3';el('generate').onclick();assert.ok(run('offers.length>0'));const before=run('JSON.stringify(state.enemies)'),source=run('sourceValues()[0]');el('sourceChoiceList').onchange({target:{dataset:{scopeKind:'sources'},value:source,checked:true}});el('offers').onclick({target:{closest:()=>({dataset:{applyOffer:'0'}})}});assert.equal(run('JSON.stringify(state.enemies)'),before);assert.ok(el('toast').textContent.includes('Условия изменились'));});
check('Choice preferences persist separately without entering scene exchange files',()=>{run('setChoiceMode("manual")');assert.equal(JSON.parse(storage.get('shadow-encounters-v1-choices')).mode,'manual');el('exportScene').onclick();const x=JSON.parse(run('exportText'));assert.ok(!Object.hasOwn(x.scene,'choicePreferences'));assert.ok(!Object.hasOwn(x.scene,'sources'));assert.ok(!Object.hasOwn(x.scene,'mode'));assert.equal(run('validSnapshot(snapshot())'),true);});
check('Selection summary follows party budget scenario exclusions and current wave',()=>{resetChoices();run('state.party=[{rank:"novice",count:4}];state.profile="secrets";state.target="medium";state.scenario="boss";state.exclusions={stun:true,control:false,oneCaster:true};renderAll();');assert.ok(el('selectionSummary').textContent.includes('4 новичка'));assert.ok(el('selectionSummary').textContent.includes('бюджет 8 оч.'));assert.ok(el('selectionSummary').textContent.includes('Босс со свитой'));assert.ok(el('selectionSummary').textContent.includes('без оглушения'));assert.ok(el('selectionSummary').textContent.includes('не больше одного заклинателя'));el('targetRadios').onchange({target:{value:'hard',checked:true}});assert.ok(el('selectionSummary').textContent.includes('бюджет 12 оч.'));run('state.waves=[{id:"wave-main",name:"Основная группа",trigger:""},{id:"wave-extra",name:"Подкрепление",trigger:"По сигналу"}];state.activeWave="wave-extra";renderAll();');assert.ok(el('selectionSummary').textContent.includes('волна: Подкрепление'));});
check('Eight monster rows across two waves survive saved-scene loading and retain controls',()=>{resetChoices();run('state.party=[{rank:"master",count:50}];state.profile="menagerie";state.target="deadly";state.exclusions={control:false,stun:false,oneCaster:false};state.waves=[{id:"wave-main",name:"Основная группа",trigger:""},{id:"wave-extra",name:"Подкрепление",trigger:"По сигналу"}];state.activeWave="wave-main";state.enemies=db.filter(m=>m.сложность!=="").slice(0,8).map((monster,i)=>({monster:clone(monster),count:i+1,locked:i===0,waveId:i<4?"wave-main":"wave-extra"}));state.name="Проверка восьми видов";renderAll();');assert.equal((el('enemies').innerHTML.match(/data-replace=/g)||[]).length,8);const expected=run('JSON.stringify(planningSnapshot(state))');el('quickSave').onclick();assert.ok(run('state.saved.some(s=>s.data.name==="Проверка восьми видов")'));run('state.enemies=[];restoreSnapshot(state.saved.find(s=>s.data.name==="Проверка восьми видов").data);renderAll();');assert.equal(run('JSON.stringify(planningSnapshot(state))'),expected);assert.equal(run('state.enemies.reduce((n,e)=>n+e.count,0)'),36);assert.equal(run('state.waves.length'),2);assert.ok(el('quickSummary').textContent.includes('2 волн'));});
check('Single group is the default and hides wave controls and wave budget wording',()=>{resetChoices();assert.equal(run('state.waveMode'),'single');assert.equal(el('currentWaveField').hidden,true);assert.equal(el('waveDetails').hidden,true);assert.ok(!el('targetRadios').innerHTML.includes('на волну'));el('generate').onclick();assert.ok(el('offers').innerHTML.includes('Применить состав'));assert.ok(!el('genNote').textContent.includes('волны'));});
check('Wave mode survives scene snapshots and exports even with one wave',()=>{run('changeSceneMode("waves")');assert.equal(el('waveDetails').hidden,false);assert.equal(el('waveDetails').open,true);assert.equal(run('planningSnapshot(state).waveMode'),'waves');assert.ok(el('targetRadios').innerHTML.includes('на волну'));assert.equal(run('validSnapshot(planningSnapshot(state))'),true);});
check('Merging waves preserves quantities manual difficulty and locks and can be undone',()=>{run('state.waves.push({id:"wave-extra",name:"Подкрепление",trigger:"После сигнала"});state.activeWave="wave-extra";state.enemies.push({monster:clone(state.enemies[0].monster),count:3,locked:true,waveId:"wave-extra"});state.enemies[1]=setSceneDifficulty(state.enemies[1],7);renderAll();persist();');const prior=run('JSON.stringify(planningSnapshot(state))'),qty=run('state.enemies.reduce((n,e)=>n+e.count,0)');run('changeSceneMode("single")');assert.equal(run('state.waves.length'),1);assert.equal(run('state.waveMode'),'single');assert.equal(run('state.enemies.reduce((n,e)=>n+e.count,0)'),qty);assert.equal(run('state.enemies[1].manualDifficulty'),true);assert.equal(run('state.enemies[1].locked'),true);assert.equal(run('state.enemies.every(e=>e.waveId===state.waves[0].id)'),true);el('undoScene').onclick();assert.equal(run('JSON.stringify(planningSnapshot(state))'),prior);});
check('Canceling the merge leaves the scene untouched and legacy multiwave scenes keep their mode',()=>{const prior=run('JSON.stringify(planningSnapshot(state))');run('confirm=()=>false;changeSceneMode("single");confirm=()=>true;');assert.equal(run('JSON.stringify(planningSnapshot(state))'),prior);assert.equal(run('normalizeWaves({...state,waveMode:undefined}).waveMode'),'waves');assert.equal(run('validSnapshot({...planningSnapshot(state),waveMode:"single"})'),false);});
check('Zombies and bandits never share an automatic family even from the same book',()=>{resetChoices();run('let cohesionBandit=db.find(m=>m.название==="Бандит-солдат"),cohesionZombie=db.find(m=>m.название==="Зомби");');assert.equal(run('compositionCohesion([{monster:cohesionBandit,count:1},{monster:cohesionZombie,count:1}]).ok'),false);assert.equal(run('compositionCohesion([{monster:{id:"x",название:"X",дескрипторы:"Человек",источник:"Book"}},{monster:{id:"y",название:"Y",дескрипторы:"Человек",источник:"Book"}}]).ok'),false);});
check('Goblins share a narrow family but hobgoblins and unrelated fairies do not',()=>{assert.equal(run('compositionCohesion(db.filter(m=>["Гоблин-рядовой","Гоблин-главарь"].includes(m.название)).map(monster=>({monster,count:1}))).ok'),true);assert.equal(run('compositionCohesion(db.filter(m=>["Гоблин-рядовой","Хобгоблин-лазутчик"].includes(m.название)).map(monster=>({monster,count:1}))).ok'),false);});
check('Adjacent PDF description text cannot invent an alliance',()=>{assert.equal(run('cohesionMembership({id:"human",название:"Сломленный",дескрипторы:"Человек",описание:"Матери чумы держатся среди зомби и другой нежити."}).some(g=>g.key==="zombies")'),false);});
check('Explicit controlled creation and manual groups support declared allies',()=>{assert.equal(run('compositionCohesion([{monster:{id:"nec",название:"Некромант",действия:"Создаёт зомби, который становится его спутником под контролем."}},{monster:cohesionZombie}]).ok'),true);assert.equal(run('compositionCohesion([{monster:{...cohesionBandit,группа_подбора:"Слуги лича"}},{monster:{...cohesionZombie,группа_подбора:"слуги лича"}}]).ok'),true);});
check('Coherent generation preserves budgets scenarios and groups across several samples',()=>{for(let trial=0;trial<4;trial++)for(const scenario of ['auto','boss','squad','horde']){const variants=run('coherentVariants(db,8,12,'+JSON.stringify(scenario)+',[],3,{}).variants');assert.ok(variants.length>0,scenario);for(const v of variants){assert.ok(totalCost(v.enemies)<=8);assert.ok(v.enemies.reduce((n,e)=>n+e.count,0)<=12);assert.equal(run('compositionCohesion('+JSON.stringify(v.enemies)+').ok'),true);assert.ok(v.cohesion.evidence);}}});
check('Incompatible locked enemies stop generation rather than discarding them',()=>{assert.equal(run('coherentVariants(db,20,12,"auto",[{monster:cohesionBandit,count:1,locked:true},{monster:cohesionZombie,count:1,locked:true}],3,{}).variants.length'),0);});
check('Detailed comparison exposes equal costs different abilities and quantities',()=>{run('state.comparison=[planningSnapshot(state),planningSnapshot(state)];state.comparison[0].enemies=[{monster:{...clone(cohesionZombie),сложность:2,метки_опасности:"нет"},count:4,locked:false,waveId:state.waves[0].id}];state.comparison[1].enemies=[{monster:{...clone(cohesionBandit),сложность:4,заклинатель:"да",метки_опасности:"Оглушение"},count:2,locked:false,waveId:state.waves[0].id}];renderComparison();');assert.ok(el('comparisonMetrics').innerHTML.includes('Существ'));assert.ok(el('comparisonMetrics').innerHTML.includes('Оглушение'));assert.ok(el('comparisonMetrics').innerHTML.includes('Различия в составе'));assert.ok(el('comparisonConclusion').textContent.includes('одинакова'));assert.ok(el('comparison').innerHTML.includes('data-compare-card'));});
check('Comparison cards open the exact snapshot and unknown cost remains explicit',()=>{el('comparison').onclick({target:{closest:()=>({dataset:{compareCard:'1:0'}})}});assert.ok(el('cardName').textContent.includes('Бандит-солдат'));run('state.comparison[0].enemies[0].monster.сложность="";renderComparison();');assert.ok(el('comparisonConclusion').textContent.includes('неполно'));assert.ok(el('comparisonMetrics').innerHTML.includes('неполная'));});
check('Selecting bandits controls generated candidates and rejects a locked zombie',()=>{resetChoices();run('state.enemies=[];state.scenario="auto";renderAll();');el('cohesionGroup').value='bandits';el('cohesionGroup').onchange();assert.ok(el('selectionSummary').textContent.includes('группа: Бандиты'));el('generate').onclick();assert.ok(run('offers.length>0'));assert.equal(run('offers.every(v=>v.enemies.every(e=>cohesionMembership(e.monster).some(g=>g.key==="bandits")))'),true);run('state.enemies=[{monster:clone(cohesionZombie),count:1,locked:true,waveId:state.activeWave}];renderAll();');el('generate').onclick();assert.equal(run('offers.length'),0);assert.ok(el('genNote').textContent.includes('не относятся'));assert.equal(run('state.enemies[0].monster.id'),run('cohesionZombie.id'));assert.equal(run('comparisonStats({...planningSnapshot(state),enemies:[{monster:{id:"d",название:"D",сложность:1,защита:"12 (щит)",здоровье:"10"},count:3,locked:false,waveId:state.activeWave}]}).defense'),'12–12');});
check('Workflow shows one step at a time without changing composition or undo history',()=>{resetChoices();const original=run('JSON.stringify(snapshot())'),history=run('state.history.length');for(const view of ['1','2','3','saved']){run('showWorkflow('+JSON.stringify(view)+')');for(const [v,id] of [['1','stepParameters'],['2','stepOpponents'],['3','stepScene'],['saved','stepSaved']])assert.equal(el(id).hidden,view!==v);assert.equal(run('JSON.stringify(snapshot())'),original);assert.equal(run('state.history.length'),history);}});
check('Workflow footer offers a next action until saving becomes relevant',()=>{run('showWorkflow("1")');assert.equal(el('quickSave').hidden,true);assert.equal(el('flowNext').hidden,false);el('flowNext').onclick();assert.equal(run('workflowView'),'2');run('setChoiceMode("manual")');assert.equal(el('quickSave').hidden,true);assert.ok(el('quickSummary').textContent.includes('оч.'));el('flowNext').onclick();assert.equal(run('workflowView'),'3');assert.equal(el('quickSave').hidden,false);assert.equal(el('flowNext').hidden,true);});
check('Empty manual composition explains progression without enabling the next button',()=>{run('state.enemies=[];renderAll();setChoiceMode("manual");showWorkflow("2");');assert.equal(el('flowNext').disabled,true);assert.ok(el('quickSummary').textContent.includes('Добавьте'));run('add(db.find(m=>m.название==="Гоблин-рядовой"))');assert.equal(el('flowNext').disabled,false);assert.equal(run('workflowView'),'2');});
check('Applying an automatic offer moves to the final scene without losing other waves',()=>{resetChoices();el('cohesionGroup').value='';run('showWorkflow("2");');el('generate').onclick();assert.ok(run('offers.length>0'));el('offers').onclick({target:{closest:()=>({dataset:{applyOffer:'0'}})}});assert.equal(run('workflowView'),'3');assert.equal(el('encounter').hidden,false);assert.equal(el('stepOpponents').hidden,true);});
check('Comparison has its own view and cannot accidentally save a different snapshot',()=>{el('flowComparison').onclick();assert.equal(el('encounter').hidden,true);assert.equal(el('comparisonPanel').hidden,false);assert.equal(el('quickSave').hidden,true);assert.equal(el('quickPrint').hidden,true);assert.equal(el('flowNext').hidden,false);el('flowNext').onclick();assert.equal(el('encounter').hidden,false);assert.equal(el('quickSave').hidden,false);});
check('Loading even the same scene from saved view returns to the composition',()=>{const before=run('JSON.stringify(planningSnapshot(state))');run('showWorkflow("saved");restoreSnapshot(planningSnapshot(state));');assert.equal(run('workflowView'),'3');assert.equal(run('JSON.stringify(planningSnapshot(state))'),before);});
check('Workflow location stays outside scene exports and tab arrows work',()=>{let prevented=false;el('flowComposition').onkeydown({key:'ArrowRight',preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(run('workflowSceneTab'),'comparison');assert.equal(run('Object.hasOwn(planningSnapshot(state),"workflowView")'),false);assert.equal(storage.get('shadow-encounters-v1-workflow'),'3');});
check('Automatic step primary action generates offers without applying them or leaving the step',()=>{resetChoices();el('cohesionGroup').value='';run('offers=[];renderOffers();showWorkflow("2");');const before=run('JSON.stringify(state.enemies)');assert.ok(el('flowNext').textContent.includes('Подобрать'));el('flowNext').onclick();assert.ok(run('offers.length>0'));assert.equal(run('workflowView'),'2');assert.equal(run('JSON.stringify(state.enemies)'),before);assert.equal(el('flowNext').disabled,false);assert.ok(el('flowNext').textContent.includes('ещё'));});
check('Curios cover twenty forms and six complete tables',()=>{
  assert.ok(run('curioForms.length===20 && curioProperties.length===6 && curioProperties.every(t=>t.length===20 && t.every(s=>s.trim()))'));
});
check('Extra property rolls discard nested multiples and preserve page references',()=>{
  for(const count of [2,3]){
    const rolls=[20,6,17+count,6,20,1,2,4,10,2,4];
    const item=run('drawCurio((()=>{const rolls='+JSON.stringify(rolls)+';return ()=>rolls.shift()})())');
    assert.equal(item.properties.length,count);
    assert.equal(item.properties[0].page,51);
    assert.equal(item.properties[1].page,53);
    assert.match(item.trace.join(' '),/пропущен/);
  }
});
check('Power items honor the type and keep their quest and cost with their origin',()=>{
  for(const kind of ['Артефакт','Реликвия']){
    assert.ok(run('powerDesigns.filter(i=>i.kind==="'+kind+'").every((seed,index)=>{const rolls=[index+1,2,1],p=drawPower(seed.kind,()=>rolls.shift());return p.kind===seed.kind && p.name===seed.name && p.cost===seed.costs[1] && p.quest===seed.quests[0]})'));
  }
});
check('Both generator controls work independently of the scene and return to its current step',()=>{
  const before=run('JSON.stringify(state)');
  run('showWorkflow("2");showWorkflow("items")');
  assert.equal(el('stepItems').hidden,false);
  assert.equal(el('workflowDock').hidden,true);
  el('rollCurio').onclick();
  assert.match(el('curioOutput').innerHTML,/Броски кубиков/);
  el('powerKind').value='Реликвия';el('rollPower').onclick();
  assert.match(el('powerOutput').innerHTML,/Реликвия/);
  el('flowReturn').onclick();assert.equal(run('workflowView'),'2');
  assert.equal(run('JSON.stringify(state)'),before);
});
check('A lone weaver leaves spare budget and rejects a horde',()=>{
  const variants=mode=>run('coherentVariants(db.filter(m=>weaverCards.includes(m.id)),48,12,"'+mode+'",[],3,{}).variants');
  assert.ok(variants('auto').length);
  for(const v of variants('auto')){
    assert.equal(v.enemies.reduce((n,e)=>n+e.count,0),1);
    assert.match(v.cohesion.evidence,/Остаток бюджета/);
  }
  assert.equal(variants('horde').length,0);
});
check('Template preview adds the selected snapshot with its effects',()=>{
  run('openCard(db.find(m=>m.id===weaverCards[0]))');
  el('weaverTemplate').value='weavers-snatcher';el('weaverTemplate').onchange();
  assert.equal(run('selected.конец_раунда'),'');
  assert.match(el('cardBody').innerHTML,/Сплести кокон/);
  el('cardAdd').onclick();
  assert.ok(run('planningSnapshot(state).enemies.some(e=>e.monster.id==="weavers-snatcher" && e.monster.ловкость==="13 (+3)")'));
});
check('Moon references survive saving and reopening a scene without enemies',()=>{
  run('state.notes="";state.enemies=[];');
  el('moonPlace').value='0';el('moonPlace').onchange();el('moonPlaceAdd').onclick();
  el('moonLoot').value='2';el('moonLoot').onchange();el('moonLootAdd').onclick();
  const note=run('state.notes');el('moonLootAdd').onclick();assert.equal(run('state.notes'),note);
  run('const moonTestSnapshot=planningSnapshot(state); state.notes=""; restoreSnapshot(moonTestSnapshot);');
  assert.match(el('notes').value,/Святыня Сестры-Луны/);
  assert.match(el('notes').value,/Камень ясности/);
});
check('All six urban draws resolve real cards and patrol rolls run from five to fifteen soldiers',()=>{
  for(let die=1;die<=6;die++){
    assert.ok(run('rollCityEncounter(false,()=>'+die+').groups.every(g=>db.some(m=>m.id===g.id))'));
  }
  assert.equal(run('rollCityEncounter(true,()=>1).groups[0].count'),5);
  assert.equal(run('rollCityEncounter(true,()=>6).groups[0].count'),15);
});
check('Previewing a patrol leaves the scene intact and applying it adds the shown count once',()=>{
  run('state.enemies=[];showWorkflow("2")');
  el('cityKind').value='patrol';el('cityRoll').onclick();
  const n=run('cityOffer.groups[0].count');
  assert.equal(run('state.enemies.length'),0);
  assert.match(el('cityPreview').innerHTML,/Гоблин-солдат/);
  el('cityApply').onclick();el('cityApply').onclick();
  assert.equal(run('totalCost(state.enemies)'),2*n);
  assert.equal(run('state.enemies[0].waveId===state.activeWave'),true);
});
check('Traps catalog covers 47 Secrets traps, 4 magic zones, 3 Moon places, and 6 battlefield conditions',()=>{
  assert.equal(run('TRAPS_CATALOG.length'),60);
  assert.equal(run('TRAPS_CATALOG.filter(t=>["mechanical","magic","natural"].includes(t.category)).length'),47);
  assert.equal(run('TRAPS_CATALOG.filter(t=>t.category==="magic-zone").length'),4);
  assert.equal(run('TRAPS_CATALOG.filter(t=>t.category==="place").length'),3);
  assert.equal(run('TRAPS_CATALOG.filter(t=>t.category==="terrain").length'),6);
  assert.equal(run('TRAPS_CATALOG.every(t=>t.id&&t.name&&t.source&&t.bookPage&&t.pdfPage&&t.text)'),true);
});
check('Traps filter, attach to scene, survive snapshot restore, and appear in print and Markdown',()=>{
  run('state.traps=[];renderAll();');
  el('trapCategory').value='mechanical';el('trapCategory').onchange();
  el('trapSearch').value='Дробилка';el('trapSearch').oninput();
  assert.equal(el('trapSelect').value,'trap-grinder');
  el('trapAttach').onclick();
  assert.equal(run('state.traps.length'),1);
  assert.match(el('attachedTrapsList').innerHTML,/Дробилка/);
  assert.match(el('sceneTrapsSection').innerHTML,/20к6/);
  const snap=run('planningSnapshot(state)');
  run('state.traps=[];restoreSnapshot('+JSON.stringify(snap)+')');
  assert.equal(run('state.traps.length'),1);
  assert.match(run('printableScene(planningSnapshot(state))'),/Дробилка/);
  assert.match(run('sceneToMarkdown(planningSnapshot(state))'),/## Ловушки, опасности и условия[\s\S]*Дробилка/);
  el('trapCategory').value='all';el('trapSearch').value='';el('trapCategory').onchange();
});
check('Party scale adjusts effective target budget without corrupting core table math',()=>{
  run('state.party=[{rank:"novice",count:4}];state.profile="secrets";state.target="medium";state.partyScale=1;renderAll();');
  assert.equal(run('effectiveTargetBudget(state).base'),8);
  assert.equal(run('effectiveTargetBudget(state).scaled'),8);
  el('partyScale').value='1.5';el('partyScale').onchange();
  assert.equal(run('effectiveTargetBudget(state).base'),8);
  assert.equal(run('effectiveTargetBudget(state).scaled'),12);
  assert.equal(el('partyScaleNote').hidden,false);
  el('partyScale').value='1';el('partyScale').onchange();
});
check('SotWW insights warn on spike monster, solo boss, mob stack, and deadly traps for novices',()=>{
  run('state.party=[{rank:"novice",count:4}];state.profile="secrets";state.target="medium";state.partyScale=1;state.traps=[TRAPS_CATALOG.find(t=>t.id==="trap-grinder")];');
  run('const m=clone(db.find(x=>x.название==="Гоблин-рядовой"));m.сложность=1;state.enemies=[{monster:m,count:10,locked:false,waveId:state.activeWave}];renderAll();');
  assert.ok(run('sotwwBalanceInsights(state).some(i=>i.code==="mob-hint")'));
  assert.ok(run('sotwwBalanceInsights(state).some(i=>i.code==="deadly-trap")'));
  run('const solo={id:"boss-x",название:"Одинокий огр",сложность:8,защита:"14",здоровье:"60",действия:"Дубина"};state.enemies=[{monster:solo,count:1,locked:false,waveId:state.activeWave}];renderAll();');
  assert.ok(run('sotwwBalanceInsights(state).some(i=>i.code==="spike")'));
  assert.ok(run('sotwwBalanceInsights(state).some(i=>i.code==="solo-boss")'));
  assert.match(el('sotwwInsights').innerHTML,/ваншот|пробоя/i);
});
check('Live budget bar and live roster on Step 2 synchronize counts and points',()=>{
  run('state.enemies=[];state.traps=[];state.waveMode="single";renderAll();showWorkflow("2");');
  run('add(db.find(m=>m.название==="Гоблин-рядовой"))');
  assert.match(el('liveBudgetStats').textContent,/1 \/ 8 оч\./);
  assert.match(el('liveRosterList').innerHTML,/Гоблин-рядовой/);
  el('liveRosterList').onclick({target:{closest:()=>({dataset:{livePlus:'0'}})}});
  assert.equal(run('state.enemies[0].count'),2);
  assert.match(el('liveBudgetStats').textContent,/2 \/ 8 оч\./);
  el('liveRosterList').onclick({target:{closest:()=>({dataset:{liveMinus:'0'}})}});
  assert.equal(run('state.enemies[0].count'),1);
});
check('Scene brief fields and monster reskin survive snapshot, print, and Markdown without mutating CSV',()=>{
  const baseName=run('state.enemies[0].monster.название');
  el('briefGoal').value='Сорвать ритуал до 4-го раунда';el('briefGoal').oninput();
  el('briefTactics').value='Лучники держат высоту';el('briefTactics').oninput();
  el('briefTerrain').value='Узкий каменный мост';el('briefTerrain').oninput();
  el('enemies').onchange({target:{dataset:{customName:'0'},value:'Стражник контрабандистов'}});
  assert.equal(run('state.enemies[0].customName'),'Стражник контрабандистов');
  assert.equal(run('db.find(m=>m.id===state.enemies[0].monster.id).название'),baseName);
  const md=run('sceneToMarkdown(planningSnapshot(state))');
  assert.match(md,/Сорвать ритуал до 4-го раунда/);
  assert.match(md,/Стражник контрабандистов/);
  assert.match(run('printableScene(planningSnapshot(state))'),/Стражник контрабандистов/);
});
check('Items support partial reroll, persistent saved loot, scene attachment, and spoiler-free player cards',()=>{
  run('state.savedLoot=[];state.loot=[];showWorkflow("items");');
  el('rollPower').onclick();
  assert.match(el('powerOutput').innerHTML,/Другая цена/);
  el('powerOutput').onclick({target:{closest:()=>({dataset:{powerAct:'save'}})}});
  assert.equal(run('state.savedLoot.length'),1);
  assert.equal(run('Object.hasOwn(planningSnapshot(state),"savedLoot")'),false);
  el('powerOutput').onclick({target:{closest:()=>({dataset:{powerAct:'attach'}})}});
  assert.equal(run('state.loot.length'),1);
  assert.match(run('sceneToMarkdown(planningSnapshot(state))'),/## Находки и сокровища/);
  el('powerOutput').onclick({target:{closest:()=>({dataset:{powerAct:'player'}})}});
  assert.equal(el('pcShowSecret').checked,false);
  assert.ok(!el('playerCardPreview').textContent.includes('Цена и скрытые сведения'));
  el('pcShowSecret').checked=true;el('pcShowSecret').onchange();
  assert.ok(el('playerCardPreview').textContent.includes('Цена и скрытые сведения'));
});
check('Quick party selector, active save update, and session plan ordering work without duplicating saves',()=>{
  run('state.saved=[];state.folders=[];state.name="Сцена 1";renderAll();');
  run('state.saved.push({id:"p-1",kind:"party",title:"Отряд Севера",folderId:null,data:[{rank:"expert",count:5}]});renderSaved();');
  assert.equal(el('quickPartyWrap').hidden,false);
  el('quickPartySelect').value='p-1';el('quickPartySelect').onchange();
  assert.equal(run('state.party[0].rank'),'expert');
  assert.equal(run('state.party[0].count'),5);
  run('const s1=planningSnapshot(state);s1.name="Сцена А";const s2=planningSnapshot(state);s2.name="Сцена Б";state.saved.push({id:"b-1",kind:"battle",title:"Сцена А",folderId:null,data:s1},{id:"b-2",kind:"battle",title:"Сцена Б",folderId:null,data:s2});renderSaved();');
  assert.equal(el('sessionPlanPanel').hidden,false);
  assert.match(el('sessionPlanSummary').textContent,/Сцен: 2/);
  el('sessionPlanList').onclick({target:{closest:()=>({dataset:{spDown:'b-1'}})}});
  assert.equal(run('state.saved.filter(x=>x.kind==="battle")[0].id'),'b-2');
});
check('Empty generation offers recovery actions and help dialog opens cleanly',()=>{
  resetChoices();
  run('state.enemies=[];state.scenario="boss";renderAll();');
  el('search').value='несуществующиймонстр999';
  el('generate').onclick();
  assert.equal(run('offers.length'),0);
  assert.equal(el('genRecovery').hidden,false);
  assert.match(el('genRecovery').innerHTML,/Сбросить фильтры/);
  el('openHelp').onclick();
  assert.equal(el('helpDialog').open,true);
  el('closeHelp').onclick();
  assert.equal(el('helpDialog').open,false);
  el('resetFilters').onclick();
});
check('Grimoire light and dark theme toggle persists cleanly without entering scene exports',()=>{
  assert.equal(el('themeBtn').textContent,'☾');
  el('themeBtn').onclick();
  assert.equal(el('themeBtn').textContent,'☀');
  assert.equal(storage.get('shadow-encounters-v1-theme'),'dark');
  assert.equal(run('Object.hasOwn(planningSnapshot(state),"theme")'),false);
  el('themeBtn').onclick();
  assert.equal(el('themeBtn').textContent,'☾');
  assert.equal(storage.get('shadow-encounters-v1-theme'),'light');
});
check('Conditions dataset has 18 official rules and interactive annotator marks conditions and dice',()=>{
  assert.equal(run('CONDITIONS_DATA.length'),18);
  const html=run('annotateInteractiveText("Удар наносит 2к6 + 1 урона и делает цель Оглушенным и Отравленным.")');
  assert.match(html,/data-dice="2к6\+1"/);
  assert.match(html,/data-cond-id="condition/);
  const rolled=run('rollDiceFormula("2к6+3",()=>4)');
  assert.equal(rolled.total,11);
  assert.equal(rolled.rolls.length,2);
  assert.match(el('conditionsRefList').innerHTML,/Оглушенный/);
});
check('Biome and tactical role filters narrow bestiary and respect explicit overrides',()=>{
  const allCount=run('filtered().length');
  el('biomeFilter').value='water';el('biomeFilter').onchange();
  const waterCount=run('filtered().length');
  assert.ok(waterCount>0 && waterCount<allCount);
  el('roleFilter').value='caster';el('roleFilter').onchange();
  const waterCasters=run('filtered().length');
  assert.ok(waterCasters<=waterCount);
  assert.match(el('filterChips').innerHTML,/Биом:/);
  assert.match(el('filterChips').innerHTML,/Роль:/);
  el('resetFilters').onclick();
  assert.equal(el('biomeFilter').value,'');
  assert.equal(el('roleFilter').value,'');
  assert.equal(run('inferMonsterBiomes({название:"Тест",биом:"болото"})[0]'),'swamp');
  assert.equal(run('inferMonsterRoles({название:"Тест",роль:"стрелок"})[0]'),'ranged');
});
check('Allies and third party track sides, adjust net load, and export to print and Markdown',()=>{
  run('state.enemies=[];state.allies=[];add(db.find(m=>m.название==="Гоблин-рядовой"));state.enemies[0].count=6;renderAll();');
  const knight=run('db.find(m=>m.сложность===2)');
  el('allyQuickSelect').value=knight.id;el('allySideSelect').value='ally';el('addAllyBtn').onclick();
  assert.equal(run('state.allies.length'),1);
  assert.equal(run('allyBalanceSummary(state).allyCost'),2);
  assert.equal(run('allyBalanceSummary(state).netEnemyLoad'),4);
  el('allySideSelect').value='third';el('addAllyBtn').onclick();
  assert.equal(run('allyBalanceSummary(state).thirdCount'),1);
  assert.match(run('sceneToMarkdown(planningSnapshot(state))'),/## Союзники и третья сторона/);
  assert.match(run('printableScene(planningSnapshot(state))'),/Союзники и третья сторона/);
});
check('Quick scene modifiers scale stats cleanly and reset to exact base without mutating CSV',()=>{
  run('state.enemies=[];add(db.find(m=>m.название==="Гоблин-рядовой"));renderAll();');
  const baseCost=run('state.enemies[0].monster.сложность'), baseHp=run('state.enemies[0].monster.здоровье');
  el('enemies').onchange({target:{dataset:{modKey:'0'},value:'veteran'}});
  assert.equal(run('state.enemies[0].modKey'),'veteran');
  assert.ok(run('state.enemies[0].monster.сложность')>baseCost);
  assert.equal(run('db.find(m=>m.id===state.enemies[0].monster.id).сложность'),baseCost);
  el('enemies').onchange({target:{dataset:{modKey:'0'},value:'normal'}});
  assert.equal(run('state.enemies[0].monster.сложность'),baseCost);
  assert.equal(run('state.enemies[0].monster.здоровье'),baseHp);
});
check('One-click collapse to Mob converts large weak stack into Menagerie Mob template',()=>{
  run('state.enemies=[];add(db.find(m=>m.название==="Гоблин-рядовой"));state.enemies[0].count=8;renderAll();');
  const collapsed=run('collapseToMobEntry(state.enemies[0],db)');
  assert.ok(collapsed && /толп/i.test(collapsed.monster.название));
  assert.match(collapsed.customName,/Гоблин-рядовой/);
  el('sotwwInsights').onclick({target:{closest:sel=>sel==='[data-collapse-mob]'?{}:null}});
  assert.match(run('state.enemies[0].monster.название'),/толп/i);
});
check('Rank treasure generator uses Secrets p.50 table and 89-item catalog supports filtering and scene attach',()=>{
  assert.equal(run('TREASURE_CATALOG.length'),89);
  const tr=run('generateRankTreasure("novice","average",4,true,()=>1)');
  assert.equal(tr.totalGold,4);
  assert.match(tr.bookRange,/1–2 зм/);
  el('treasureRank').value='expert';el('treasureGenerosity').value='generous';el('treasureHeroes').value='4';
  el('rollTreasure').onclick();
  assert.match(el('treasureOutput').innerHTML,/Монеты:/);
  el('bookLootKind').value='consumable';el('bookLootKind').onchange();
  assert.ok(run('TREASURE_CATALOG.find(x=>x.id===$("bookLootSelect").value).kind==="consumable"'));
  const beforeLoot=run('state.loot.length');
  el('bookLootAttach').onclick();
  assert.equal(run('state.loot.length'),beforeLoot+1);
});
check('Shareable URL hash encodes and decodes complete scenes including traps, allies, and modifiers',()=>{
  run('state.name="Засада на мосту";state.traps=[TRAPS_CATALOG[0]];renderAll();');
  const hash=run('encodeSceneHash(planningSnapshot(state),db)');
  assert.ok(hash.startsWith('#scene='));
  const decoded=run('decodeSceneHash('+JSON.stringify(hash)+',db)');
  assert.equal(decoded.ok,true);
  assert.equal(decoded.scene.name,'Засада на мосту');
  assert.equal(decoded.scene.traps.length,1);
  assert.equal(decoded.scene.allies.length,run('state.allies.length'));
});
check('2x2 monster cards print layout includes combatants and optional conditions cheat sheet',()=>{
  const cardsHtml=run('printableMonsterCards(planningSnapshot(state),true)');
  assert.match(cardsHtml,/print-cut-card/);
  assert.match(cardsHtml,/print-conditions-page/);
  const noCond=run('printableMonsterCards(planningSnapshot(state),false)');
  assert.ok(!noCond.includes('print-conditions-page'));
});
check('Scene Spark tables cover 20 location keywords, 20 side quests, climate weather, and Secrets p.49 damage',()=>{
  assert.equal(run('SPARK_LOCATION_KEYWORDS.length'),20);
  assert.equal(run('SPARK_SIDE_QUESTS.length'),20);
  const wDry=run('rollWeather("dry",()=>15)');
  assert.equal(wDry.precip,'Без осадков');
  const wTrop=run('rollWeather("tropical",()=>15)');
  assert.equal(wTrop.precip,'Ливень или метель');
  const tr=run('rollTravelEvent(()=>1)');
  assert.equal(tr.sum,3);
  assert.equal(tr.outcome,'Большая неудача');
  assert.equal(run('HAZARD_DAMAGE_TABLE.expert.single[2]'),'6к6');
});
check('Scene Spark UI rolls, transfers into Scene Brief, and preserves notes',()=>{
  el('sparkClimate').value='subtropical';
  el('rollSpark').onclick();
  assert.match(el('sparkOutput').innerHTML,/Атмосфера места/);
  assert.match(el('sparkOutput').innerHTML,/Поворот боя/);
  el('sparkOutput').onclick({target:{closest:sel=>sel==='[data-spark-apply]'?{dataset:{sparkApply:'brief'}}:null}});
  assert.ok(el('briefGoal').value.length>10);
  assert.ok(el('briefTerrain').value.includes('Атмосфера:'));
});
check('1-page GM screen table print renders compact table with enemies, allies, traps, and brief',()=>{
  const screenHtml=run('printableScreenTable(planningSnapshot(state))');
  assert.match(screenHtml,/screen-table/);
  assert.match(screenHtml,/Атаки, урон, криты/);
  assert.match(screenHtml,/Засада на мосту/);
  assert.match(screenHtml,/Союзник/);
});
check('Old Gods supplements add 33 official consumables and trinkets across all 5 remaining books',()=>{
  const sources=run('[...new Set(TREASURE_CATALOG.map(x=>x.source))]');
  for(const name of ['Мать-Солнце','Бледная Госпожа','Бедствие','Ненависть','Нужда']){
    assert.ok(sources.some(s=>s.includes(name)),'Missing source: '+name);
  }
  assert.match(el('hazardDamageHelp').innerHTML,/12к6/);
});
check('Embedded guide renders 6 live cases, 18 FAQ items, 5 pitfalls, and navigates to target steps',()=>{
  assert.equal(run('GUIDE_CASES.length'),6);
  assert.equal(run('GUIDE_FAQ.length'),18);
  assert.equal(run('GUIDE_PITFALLS.length'),5);
  el('openHelp').onclick();
  assert.equal(el('helpDialog').open,true);
  assert.equal(el('guideTabCases').hidden,false);
  assert.match(el('guideCasesList').innerHTML,/До игры 10 минут/);
  el('guideCasesList').onclick({target:{closest:sel=>sel==='[data-guide-go]'?{dataset:{guideGo:'items'}}:null}});
  assert.equal(el('helpDialog').open,false);
  assert.equal(run('workflowView'),'items');
});
check('Embedded FAQ and conditions search filter accurately and open contextually',()=>{
  run('openGuideAt("faq","Толпа")');
  assert.equal(el('helpDialog').open,true);
  assert.equal(el('guideTabFaq').hidden,false);
  assert.match(el('guideFaqList').innerHTML,/Свернуть стек в Толпу/);
  assert.ok(el('guideFaqCount').textContent.includes('из 18'));
  run('openGuideAt("conditions","оглуш")');
  assert.equal(el('guideTabConditions').hidden,false);
  assert.match(el('conditionsRefList').innerHTML,/Оглушенный/);
  el('closeHelp').onclick();
});
check('CSV bleed cleanup removed stray next-card titles from actions and full statblock',()=>{
  const z=db.find(m=>m.название==='Зомби');
  assert.ok(z);
  assert.ok(!/Незримый/i.test(z.действия),'Stray next-card title leaked into actions');
  assert.ok(!/Незримый/i.test(z.полный_статблок),'Stray next-card title leaked into full statblock');
  assert.equal(z.описание,'');
  const mork=db.find(m=>m.название==='Моркус доркус');
  assert.ok(mork && mork.описание==='');
});
check('Statblock entry splitter separates distinct attacks and abilities onto individual lines',()=>{
  const z=db.find(m=>m.название==='Зомби');
  const zActs=run('splitStatblockEntries('+JSON.stringify(z.действия)+')');
  assert.equal(zActs.length,2);
  assert.match(zActs[0].title,/Ближняя атака/);
  assert.equal(zActs[1].title,'Укус');
  const hosp=db.find(m=>m.название==='Госпитальер');
  const hActs=run('splitStatblockEntries('+JSON.stringify(hosp.действия)+')');
  assert.equal(hActs.length,2);
  assert.match(hActs[1].title,/Исцелить раненого/);
  const agent=db.find(m=>m.название==='Агент акреона' && m.действия.includes('Пистолет'));
  const aActs=run('splitStatblockEntries('+JSON.stringify(agent.действия)+')');
  assert.equal(aActs.length,4);
  assert.match(aActs[1].title,/Дальняя атака/);
});
check('Editable print preview opens with line-broken attacks, supports switching modes and preserving user edits',()=>{
  run('state.enemies=[];add(db.find(m=>m.название==="Зомби"));renderAll();');
  el('print').onclick();
  assert.equal(el('printPreviewDialog').open,true);
  assert.match(el('printPreviewCanvas').innerHTML,/print-entry.*Ближняя атака/s);
  assert.match(el('printPreviewCanvas').innerHTML,/print-entry.*Укус/s);
  el('printPreviewCanvas').innerHTML+='<p>Своя пометка ведущего</p>';
  el('ppDoPrint').onclick();
  assert.equal(el('printPreviewDialog').open,false);
  assert.ok(el('printSheet').innerHTML.includes('Своя пометка ведущего'));
  el('printScreenTable').onclick();
  assert.equal(el('printPreviewDialog').open,true);
  assert.match(el('printPreviewCanvas').innerHTML,/screen-table/);
  el('ppTabCards').onclick();
  assert.match(el('printPreviewCanvas').innerHTML,/print-cut-card/);
  el('closePrintPreview').onclick();
});
check('Bestiary list includes expandable abilities accordion with monster traits and actions',()=>{
  for(const id of ['search','sourceFilter','typeFilter','riskFilter','biomeFilter','roleFilter','minCost','maxCost'])el(id).value='';
  el('search').value='Гигантская лягушка';
  run('visible=12;renderCatalog();');
  const frog=db.find(m=>m.название==='Гигантская лягушка');
  assert.ok(frog);
  assert.match(run('monsterAbilitiesBadgeText(db.find(m=>m.название==="Гигантская лягушка"))'),/2 действия/);
  assert.match(run('monsterStatblockSectionsHTML(db.find(m=>m.название==="Гигантская лягушка"),{interactive:true,compact:true})'),/Липкий язык/);
  assert.match(run('monsterStatblockSectionsHTML(db.find(m=>m.название==="Гигантская лягушка"),{interactive:true,compact:true})'),/Большой прыжок/);
});
check('Compendium tab filters, sorts, displays full statblock, and adds monsters directly to scene',()=>{
  run('showWorkflow("compendium");');
  assert.equal(run('workflowView'),'compendium');
  assert.equal(el('stepCompendium').hidden,false);
  assert.equal(el('compNavCount').textContent,String(db.length));
  el('compSearch').value='Гигантская лягушка';
  el('compSearch').dispatchEvent?.({type:'input'});
  const filteredComp=run('filterCompendiumList(db,{query:"Гигантская лягушка"})');
  assert.equal(filteredComp.length,1);
  run('openInCompendium('+JSON.stringify(filteredComp[0].id)+')');
  assert.match(el('compDetail').innerHTML,/Гигантская лягушка/);
  assert.match(el('compDetail').innerHTML,/Липкий язык/);
  assert.match(el('compDetail').innerHTML,/Большой прыжок/);
  const beforeEnemies=run('state.enemies.reduce((s,e)=>s+e.count,0)');
  el('compDetail').onclick({target:{closest:sel=>sel==='[data-comp-act]'?{dataset:{compAct:'add'}}:null}});
  assert.equal(run('state.enemies.reduce((s,e)=>s+e.count,0)'),beforeEnemies+1);
  const sortedHp=run('filterCompendiumList(db,{sort:"hp-desc"})');
  assert.ok(parseInt(sortedHp[0].здоровье,10)>=parseInt(sortedHp[1].здоровье,10));
});
check('v3.8 GM Screen Table preserves ALL attacks, exact damage dice, crits, reactions, and attribute mods without truncation',()=>{
  run('state.enemies=[];add(db.find(m=>m.название==="Зомби"));add(db.find(m=>m.название==="Агент акреона" && m.действия.includes("Пистолет")));renderAll();');
  const htmlTbl=run('printableScreenTableV38(planningSnapshot(state),{compact:true})');
  assert.match(htmlTbl,/2к6/);
  assert.match(htmlTbl,/Крит:/);
  assert.match(htmlTbl,/Укус/);
  assert.match(htmlTbl,/3к6/);
  assert.match(htmlTbl,/Пистолет/);
  assert.match(htmlTbl,/4к6/);
  assert.match(htmlTbl,/Выстрелить и рубануть/);
  assert.match(htmlTbl,/Чернейшее пламя/);
  assert.match(htmlTbl,/С\+2/);
  el('printScreenTable').onclick();
  assert.equal(el('ppLandscape').checked,true);
  el('closePrintPreview').onclick();
});
check('v3.8 Monster Pocket Coins uses exact Menagerie p.16 formula (Difficulty+1d6-3 cp), auto-detects humanoids, and exports to print and Markdown',()=>{
  const goblin=db.find(m=>m.название==='Гоблин-рядовой');
  const frog=db.find(m=>m.название==='Гигантская лягушка');
  assert.equal(run('likelyCarriesCoins('+JSON.stringify(goblin)+')'),true);
  assert.equal(run('likelyCarriesCoins('+JSON.stringify(frog)+')'),false);
  // Formula check: Diff 1 + roll 4 - 3 = 2 cp; Diff 1 + roll 1 - 3 = min 0 cp
  const resLow=run('rollScenePocketCoins([{monster:'+JSON.stringify(goblin)+',count:2}],{mode:"book",roll:()=>1})');
  assert.equal(resLow.totalCopper,0);
  const resMid=run('rollScenePocketCoins([{monster:'+JSON.stringify(goblin)+',count:3}],{mode:"book",roll:()=>5})');
  assert.equal(resMid.totalCopper,9); // 3 * (1 + 5 - 3) = 9 cp
  assert.equal(resMid.totalText,'9 мм');
  // High difficulty (>4): book mode = 0 with note; extended mode = (Diff + 1d6 - 3) sp
  const highHumanoid={id:'h1',название:'Разбойник-главарь',сложность:8,дескрипторы:'человек'};
  const bookHi=run('rollScenePocketCoins([{monster:'+JSON.stringify(highHumanoid)+',count:1}],{mode:"book",roll:()=>4})');
  assert.equal(bookHi.totalCopper,0);
  const extHi=run('rollScenePocketCoins([{monster:'+JSON.stringify(highHumanoid)+',count:1}],{mode:"extended",roll:()=>4})');
  assert.equal(extHi.totalCopper,90); // (8 + 4 - 3) * 10 = 90 cp = 9 sp
  // UI roll + attach + print & markdown output
  run('state.enemies=[];add(db.find(m=>m.название==="Гоблин-рядовой"));state.enemies[0].count=4;renderAll();');
  el('pocketLootMode').value='book';
  el('rollPocketCoins').onclick();
  el('attachPocketCoins').onclick();
  assert.ok(run('state.pocketLoot && state.pocketLoot.rows.length===1'));
  const printHtml=run('printableScene(planningSnapshot(state))');
  assert.match(printHtml,/Добыча с тел/);
  const mdText=run('sceneToMarkdown(planningSnapshot(state))');
  assert.match(mdText,/Добыча с тел/);
});
check('v3.9 Creepy Creations adds all 13 cards alongside Secrets originals and cleans skeleton bleed',()=>{
  const cc=db.filter(m=>m.источник==='Странные враги — Жуткие создания');
  assert.equal(cc.length,13);
  const secretsAwakened=db.filter(m=>m.источник==='Тайны Странного волшебника'&&/пробуждённый предмет/i.test(m.название));
  assert.equal(secretsAwakened.length,3);
  const crossbow=cc.find(m=>m.id==='cc-crossbow');
  assert.ok(crossbow && /Дальняя атака\*/.test(crossbow.действия));
  const skel=db.find(m=>m.id==='m-c78c7badacbf');
  assert.ok(skel && !/ОСТЕОМАНТИЯ/i.test(skel.невосприимчивость+skel.свойства+skel.полный_статблок));
});
check('v3.9 Awakened Object configurator applies Metallic/Wheeled/Fragile/Limbs/Smothering + Hard Mode accurately',()=>{
  const large=db.find(m=>m.id==='cc-large');
  assert.ok(large);
  const metalWheel=run('buildCustomizedAwakenedObject('+JSON.stringify(large)+',{forms:["metallic","wheeled","limbs"],hardMode:["plainSight","relentless","reassembly"]})');
  assert.equal(metalWheel.защита,'3'); // 8 - 5 = 3
  assert.equal(metalWheel.здоровье,'48'); // 40 * 1.2 = 48
  assert.match(metalWheel.скорость,/^5 \(Неуловимый/); // 5 - 2 + 2 = 5 + Неуловимый
  assert.match(metalWheel.свойства,/Тяжеловесный боец/);
  assert.match(metalWheel.свойства,/Неожиданная сборка/);
  assert.match(metalWheel.действия,/Хлещущие конечности/);
  assert.match(metalWheel.название,/Металлический.*Множество конечностей.*На колёсах.*Тяжёлый режим/);
  // Unusual objects only allow Hard Mode, not base forms
  const bed=db.find(m=>m.id==='cc-bed');
  const bedHard=run('buildCustomizedAwakenedObject('+JSON.stringify(bed)+',{forms:["metallic"],hardMode:["relentless"]})');
  assert.equal(bedHard.защита,bed.защита);
  assert.match(bedHard.свойства,/Неумолимый натиск/);
  // Modal live update & add to scene
  run('openCard(db.find(m=>m.id==="cc-medium"));');
  assert.equal(el('awakenedConfigurator').hidden,false);
  el('awakenedConfigurator').onchange({target:{dataset:{ccCardForm:'metallic'},checked:true}});
  assert.match(el('cardName').textContent,/Металлический/);
  assert.match(el('cardStats').innerHTML,/>5</); // 10 - 5
  assert.match(el('cardStats').innerHTML,/>12</); // 10 * 1.2
  run('state.enemies=[];');
  el('cardAdd').onclick();
  assert.equal(run('state.enemies.length'),1);
  assert.match(run('state.enemies[0].monster.название'),/Металлический/);
});
check('v3.9 Cohesion family groups all 13 Creepy Creations together with legacy awakened objects',()=>{
  const bed=db.find(m=>m.id==='cc-bed');
  const sword=db.find(m=>m.id==='cc-sword');
  const swarm=db.find(m=>m.id==='cc-swarm');
  const oldSmall=db.find(m=>m.id==='m-9db4f3b514fc');
  const res=run('compositionCohesion([{monster:'+JSON.stringify(bed)+',count:1},{monster:'+JSON.stringify(sword)+',count:1},{monster:'+JSON.stringify(swarm)+',count:1},{monster:'+JSON.stringify(oldSmall)+',count:2}])');
  assert.equal(res.ok,true);
  assert.equal(res.key,'awakened-objects');
});
check('v3.9 Awakened Object Treasure table (k6*, p.3) rerolls missing 3 and integrates with Pocket Coins & locations',()=>{
  const seq=[3,5,2,4,6];let ptr=0;
  const r1=run('(()=>{const seq=[3,5,2,4,6];let i=0;return rollAwakenedObjectTreasure(()=>seq[i++]);})()');
  assert.equal(r1.rerolledFrom3,true);
  assert.equal(r1.tableRoll,5);
  assert.equal(r1.diceCount,3);
  assert.equal(r1.copper,12); // 2 + 4 + 6 = 12 cp
  const chest=db.find(m=>m.id==='cc-chest');
  assert.equal(run('likelyCarriesCoins('+JSON.stringify(chest)+')'),true);
  const rolled=run('(()=>{const seq=[6,5,5,5,5,5,5];let i=0;return rollScenePocketCoins([{monster:'+JSON.stringify(chest)+',count:1}],{roll:()=>seq[i++]});})()');
  assert.equal(rolled.totalCopper,30);
  assert.match(rolled.rows[0].note,/Жуткие создания/);
  // Step 1 location picker adds hook to notes
  run('state.notes="";$("notes").value="";');
  el('ccPlaceAdd').onclick();
  assert.match(run('state.notes'),/Жуткие создания/);
});
check('v3.10 SVG emblems cover 100% of DB creatures across all 16 Grimoire archetypes',()=>{
  const keys=new Set();
  for(const m of db){
    const meta=run('creatureEmblemMeta('+JSON.stringify(m)+')');
    assert.ok(meta && meta.svg && meta.svg.includes('<svg'), 'Missing SVG emblem for '+m.название);
    keys.add(meta.key);
  }
  for(const expected of ['undead','construct','fiend','celestial','fae','beast','monster','humanoid','goblinoid','aquatic','plant','elemental','spirit','swarm','dragon','giant']){
    assert.ok(keys.has(expected), 'Expected emblem archetype not matched in DB: '+expected);
  }
  assert.equal(run('creatureEmblemMeta(db.find(m=>m.id==="cc-bed")).key'),'construct');
  assert.equal(run('creatureEmblemMeta(db.find(m=>m.название==="Зомби")).key'),'undead');
  assert.equal(run('creatureEmblemMeta(db.find(m=>m.название==="Гоблин-рядовой")).key'),'goblinoid');
});
check('v3.10 Portrait sanitizer allows safe local paths and raster data URLs while rejecting unsafe schemes',()=>{
  assert.equal(run('sanitizeImageSrc("images/cc-bed.webp")'),'images/cc-bed.webp');
  assert.equal(run('sanitizeImageSrc("./art/dragon_01.png")'),'./art/dragon_01.png');
  assert.ok(run('sanitizeImageSrc("data:image/png;base64,iVBORw0KGgo=")').startsWith('data:image/png;base64,'));
  assert.equal(run('sanitizeImageSrc("javascript:alert(1)")'),'');
  assert.equal(run('sanitizeImageSrc("data:image/svg+xml;base64,PHN2Zz4=")'),'');
  assert.equal(run('sanitizeImageSrc("data:text/html;base64,PGh0bWw+")'),'');
  assert.equal(run('sanitizeImageSrc("../secret.png")'),'');
  assert.equal(run('sanitizeImageSrc("images/a\\"onerror=alert(1).png")'),'');
});
check('v3.10–3.11 Grimoire 342 portraits linked to 353+ cards, portrait persistence, spoiler-free Player Showcase, and 2x2 print cards',()=>{
  const linked=db.filter(m=>m.изображение&&/^images\/m\d{3}\.webp$/.test(m.изображение));
  assert.ok(linked.length>=350,'Expected >=350 linked Grimoire portraits, got '+linked.length);
  const secretsLinked=db.filter(m=>m.источник==='Тайны Странного волшебника'&&/^images\/m\d{3}\.webp$/.test(m.изображение));
  assert.equal(secretsLinked.length,332);
  const ccLinked=db.filter(m=>/Жуткие создания/i.test(m.источник)&&/^images\/m\d{3}\.webp$/.test(m.изображение));
  assert.equal(ccLinked.length,13);
  const bed=db.find(m=>m.id==='cc-bed');
  assert.equal(bed.изображение,'images/m337.webp');
  run('state.enemies=[];add(db.find(m=>m.id==="cc-bed"));renderAll();');
  // Spoiler-free player showcase shows Grimoire portrait without leaking stats
  run('openPlayerVisualShowcase(db.find(m=>m.id==="cc-bed"));');
  assert.equal(el('playerVisualDialog').open,true);
  assert.equal(el('pvTitle').textContent,'Смертельная кровать');
  assert.match(el('pvArtBox').innerHTML,/images\/m337\.webp/);
  assert.ok(!/Удушающий матрас|Здоровье|Защита|Сложность/.test(el('pvArtBox').innerHTML+el('pvDesc').textContent));
  // Toggle name off -> mystery mode
  el('pvShowName').checked=false;
  el('pvShowName').onchange();
  assert.equal(el('pvTitle').textContent,'Неизвестное существо');
  el('closePlayerVisual').onclick();
  // 2x2 print cards render visual portrait
  const cardsHtml=run('printableMonsterCards(planningSnapshot(state),false)');
  assert.match(cardsHtml,/pcc-head-vis/);
  assert.match(cardsHtml,/images\/m337\.webp/);
  // Custom override + restore
  assert.equal(run('applyMonsterPortrait(db.find(m=>m.id==="cc-bed"),"images/custom.webp")'),true);
  assert.equal(run('state.enemies[0].monster.изображение'),'images/custom.webp');
  assert.equal(run('applyMonsterPortrait(db.find(m=>m.id==="cc-bed"),"images/m337.webp")'),true);
  // Verify standalone single-file full HTML exists with embedded base64 portraits
  const fullPath=path.join(out,'encounter-calculator-full.html');
  assert.ok(fs.existsSync(fullPath),'Missing encounter-calculator-full.html');
  const fullHead=fs.readFileSync(fullPath,'utf8');
  assert.ok(fullHead.includes('"images/m337.webp":"data:image/webp;base64,'),'Full standalone HTML missing embedded m337.webp');
});
console.log('VERIFIED '+checks+' checks; '+db.length+' creature cards');
})().catch(err=>{console.error(err);process.exitCode=1;});
