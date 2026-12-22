// Reads (never writes or deletes) what the retired 61.x app stored on this device, as its own backup format.
const LISTS=["expenses","incomes","insts","debts","goals","fixeds"];
export function oldDataBackup(storage,now=new Date()){
 let raw;try{raw=storage.getItem("masarifi.v2");}catch{return {status:"UNAVAILABLE"};}
 if(!raw)return {status:"NONE"};
 let v;try{v=JSON.parse(raw);}catch{return {status:"RAW",text:raw,records:null};}
 if(!v||typeof v!=="object"||Array.isArray(v))return {status:"RAW",text:raw,records:null};
 const lists=Object.fromEntries(LISTS.map(k=>[k,Array.isArray(v[k])?v[k]:[]])),records=LISTS.reduce((n,k)=>n+lists[k].length,0);
 if(!records&&!Object.keys(v.prefs??{}).length)return {status:"NONE"};
 return {status:"FOUND",records,text:JSON.stringify({app:"masarifi",version:2,exportedAt:now.toISOString(),...v,...lists})};
}
