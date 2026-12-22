import {openDeviceVault} from "../src/device-vault.mjs";
import {parseJournal} from "../src/journal.mjs";
// Saves every accepted operation on the device without a password. Serialized; the newest state always wins.
export function setupDeviceAutosave({getSession,replaceSession,refresh,onState}){
 let vault=null,generation=0,saved=null,savedRevision=-1,running=null,blocked=null,ready=false,persistAsked=false;
 const revision=s=>s.journalInfo().commands,isSaved=()=>ready&&!blocked&&saved===getSession()&&savedRevision===revision(getSession());
 const fail=code=>{blocked=code;onState("BLOCKED",code);return false;};
 function adopt(session,at){generation=at;saved=session;savedRevision=revision(session);}
 async function boot(){
  try{vault=await openDeviceVault(window.indexedDB,window.crypto);const r=await vault.load();
   if(r.status==="LOADED"){const s=parseJournal(r.text);replaceSession(s);adopt(s,r.generation);refresh();}
   else adopt(getSession(),0);ready=true;onState("SAVED");
  }catch(e){
   try{const r=await vault.loadPrevious();if(r.status==="LOADED"){const s=parseJournal(r.text);replaceSession(s);refresh();return fail("damaged-restored-previous");}}catch{/* fall through */}
   return fail(vault?"damaged":"unavailable");}
  return true;}
 function save(){if(blocked==="write")blocked=null;if(!ready||blocked)return Promise.resolve(false);if(running)return running;if(isSaved())return Promise.resolve(true);
  running=(async()=>{try{while(!isSaved()){const session=getSession(),at=revision(session);onState("SAVING");
    const r=await vault.save(generation,JSON.stringify(session.exportJournal()),{replace:saved!==session});
    if(r.status!=="SAVED")return fail("conflict");adopt(session,r.generation);savedRevision=at;}
   onState("SAVED");if(!persistAsked){persistAsked=true;try{void navigator.storage?.persist?.().catch(()=>{});}catch{/* optional */}}return true;
  }catch{return fail("write");}})().finally(()=>{running=null;});return running;}
 async function undoReplace(){const r=await vault.loadRescue();if(r.status!=="LOADED")return false;replaceSession(parseJournal(r.text));refresh();return save();}
 // Another tab or the installed app may have saved newer data while this page was hidden.
 async function resume(){if(!ready||running)return;try{const at=await vault.generation();if(at===generation&&!blocked)return;
   if(blocked==="conflict"||isSaved()){const r=await vault.load();if(r.status!=="LOADED")return;const s=parseJournal(r.text);if(blocked==="conflict"&&savedRevision!==revision(getSession()))return;replaceSession(s);adopt(s,r.generation);blocked=null;refresh();onState("SAVED");}
   }catch{/* keep the current session */}}
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void resume();});
 return Object.freeze({boot,save,isSaved,undoReplace,blocked:()=>blocked});
}
