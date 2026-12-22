// Always-on device storage. A non-extractable AES-GCM key lives in IndexedDB beside the ciphertext:
// it keeps financial text out of the raw database, but does not protect an unlocked phone.
const DB="masarifi62-device-v1",STORE="vault",AAD=new TextEncoder().encode("Masarifi62|device|v1|AES-256-GCM");
const isHead=h=>!!h&&Number.isSafeInteger(h.generation)&&h.generation>0&&isBox(h.box);
const isBox=b=>!!b&&b.iv instanceof Uint8Array&&b.iv.length===12&&b.data instanceof ArrayBuffer&&b.data.byteLength>=16;
export function openDeviceVault(idb,crypto){return new Promise((resolve,reject)=>{
 let request;try{request=idb.open(DB,1);}catch(e){reject(e);return;}
 request.onerror=()=>reject(request.error||Error("device-open"));request.onblocked=()=>reject(Error("device-open-blocked"));
 request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
 request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();
  // One transaction: read the named records, then let `work` decide what to write.
  const tx=(mode,names,work)=>new Promise((res,rej)=>{let t;try{t=mode==="readwrite"?db.transaction(STORE,mode,{durability:"strict"}):db.transaction(STORE,mode);}catch(e){rej(e);return;}
   let result,err;const os=t.objectStore(STORE),got={};let left=names.length;t.oncomplete=()=>res(result);t.onabort=()=>rej(err||t.error||Error("device-abort"));
   for(const n of names){const r=os.get(n);r.onsuccess=()=>{got[n]=r.result??null;if(--left===0)try{result=work(got,os);}catch(e){err=e;t.abort();}};}});
  let key=null;
  async function ensureKey(){if(key)return key;const fresh=await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
   key=await tx("readwrite",["key","head"],(g,os)=>{if(g.key)return g.key;if(g.head)throw Error("device-key-missing");os.put(fresh,"key");return fresh;});return key;}
  const open=async box=>new TextDecoder("utf-8",{fatal:true}).decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:box.iv,additionalData:AAD},await ensureKey(),box.data));
  resolve(Object.freeze({
   generation:()=>tx("readonly",["head"],g=>g.head?.generation??0),
   async load(){const head=await tx("readonly",["head"],g=>g.head);if(!head)return {status:"EMPTY",generation:0};if(!isHead(head))throw Error("device-head");return {status:"LOADED",generation:head.generation,text:await open(head.box)};},
   async loadPrevious(){const head=await tx("readonly",["head"],g=>g.head);if(!isBox(head?.previous))return {status:"EMPTY"};return {status:"LOADED",generation:head.generation,text:await open(head.previous)};},
   async loadRescue(){const r=await tx("readonly",["rescue"],g=>g.rescue);return isBox(r?.box)?{status:"LOADED",text:await open(r.box)}:{status:"EMPTY"};},
   // replace:true keeps the displaced journal as a one-step undo for imports and restores.
   async save(expected,text,{replace=false}={}){const k=await ensureKey(),iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:AAD},k,new TextEncoder().encode(text));
    return tx("readwrite",["head"],(g,os)=>{const at=g.head?.generation??0;if(at!==expected)return {status:"CONFLICT",generation:at};
     const next={generation:at+1,box:{iv,data},previous:g.head?.box??null};if(replace&&g.head)os.put({box:g.head.box},"rescue");os.put(next,"head");return {status:"SAVED",generation:next.generation};});},
   close:()=>db.close()}));};});}
