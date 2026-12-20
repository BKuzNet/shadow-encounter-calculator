function descriptorValues(m){return String(m.дескрипторы||'').toLocaleLowerCase('ru').split(/[,·•]/).map(x=>x.trim()).filter(Boolean);}
function matchMultipleScopes(m,sources=[],types=[]){return (!sources.length||sources.includes(m.источник||'Свой монстр'))&&(!types.length||descriptorValues(m).some(x=>types.includes(x)));}
function normalizeChoicePreferences(x,sources,types){return {mode:x?.mode==='manual'?'manual':'auto',sources:[...new Set(Array.isArray(x?.sources)?x.sources.filter(v=>typeof v==='string'&&sources.includes(v)):[])],types:[...new Set(Array.isArray(x?.types)?x.types.filter(v=>typeof v==='string'&&types.includes(v)):[])]};}
if(typeof module!=='undefined')Object.assign(module.exports,{descriptorValues,matchMultipleScopes,normalizeChoicePreferences});
