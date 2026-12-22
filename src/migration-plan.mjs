import {previewLegacy,importIntoEmpty} from "./legacy-import.mjs";
import {isDefaultPreference} from "./financial-preferences.mjs";
import {accountBalances,obligationStatus} from "./domain.mjs";
import {expandSchedules} from "./schedule.mjs";
import {isDate} from "./money.mjs";
// Turns an old 61.x backup into something the strict importer accepts, one item at a time.
// Every repair is reported, every doubtful item becomes a question, and whatever cannot move is listed. Nothing is written here.
const LISTS=["expenses","incomes","insts","debts","goals","fixeds"],LABEL={expenses:"مصروف",incomes:"دخل",insts:"قسط",debts:"دين",goals:"هدف",fixeds:"التزام ثابت"};
const DAY=864e5,at=d=>Date.parse(d+"T00:00:00Z"),idOK=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{3,60}$/.test(x);
const month=d=>d.slice(0,7),addMonth=(m,n)=>{const i=Number(m.slice(0,4))*12+Number(m.slice(5,7))-1+n;return String(Math.floor(i/12)).padStart(4,"0")+"-"+String(i%12+1).padStart(2,"0");};
const dueIn=(m,day)=>{let d=Math.min(31,Math.max(1,day));while(!isDate(m+"-"+String(d).padStart(2,"0")))d--;return m+"-"+String(d).padStart(2,"0");};
const minor=v=>Math.round(Number(v)*100),clean=v=>Number((minor(v)/100).toFixed(2)),good=v=>typeof v==="number"&&Number.isFinite(v)&&v>0;
const sar=v=>{const n=Math.abs(v);return (v<0?"−":"")+Math.floor(n/100).toLocaleString("en-US")+(n%100?"."+String(n%100).padStart(2,"0"):"")+" ر.س";};
const blank=v=>v===null||v===undefined||v===""||v===0||v===false||typeof v==="object"&&Object.keys(v).length===0;
const PREF={pb:"ميزانيات المشاريع",sx:"قرارات الاشتراكات",kk:"تأملات كاكيبو",em:"تحويلات المظاريف",rc:"المطابقة البنكية",cr:"قواعد تصنيف الكشف",hw:"ساعات العمل للمقارنة",hs:"ترتيب الرئيسية",ao:"تنبيهات موقوفة",mc:"مراجعات الشهر",ru:"تقريب الفكة",ef:"صندوق الطوارئ",rm:"إعدادات رمضان",ut:"قراءات الكهرباء والماء",q617:"القرارات المالية",ro:"ترحيل الشهر"};
export function planMigration(text,{asOf,answers={}}={}){
 let raw;try{raw=JSON.parse(text);}catch{return {status:"UNREADABLE",code:"json"};}
 if(!raw||raw.app!=="masarifi"||raw.enc===1||!isDate(asOf))return {status:"UNREADABLE",code:raw?.enc===1?"encrypted":"format"};
 const notes=[],left=[],questions=[],extra=[];const note=(what,done)=>notes.push({what,done}),leave=(what,why)=>left.push({what,why});
 const ask=(id,text,options,type="choice",max=null)=>{const v=answers[id],ok=type==="date"?options.some(o=>o.value===v)||isDate(v)&&(!max||v<=max):options.some(o=>o.value===v);questions.push({id,text,type,max,options,answer:ok?v:null});return ok?v:null;};
 const src=JSON.parse(JSON.stringify(raw)),out={app:"masarifi",version:2,budget:0,cats:null,cbud:{},rates:{},prefs:{}};for(const k of LISTS)out[k]=Array.isArray(src[k])?src[k]:[];
 const prefs=src.prefs&&typeof src.prefs==="object"&&!Array.isArray(src.prefs)?src.prefs:{};
 const used=new Set(),name=(k,x)=>LABEL[k]+" «"+String(x?.name||x?.who||x?.note||x?.date||"بدون اسم").slice(0,40)+"»";let serial=0,rounded=0;
 const money=(o,k)=>{if(typeof o[k]==="string"&&o[k].trim()!=="")o[k]=Number(o[k]);if(good(o[k])){const c=clean(o[k]);if(c!==o[k]){if(Math.abs(c-o[k])>1e-9)rounded++;o[k]=c;}}return good(o[k]);};
 const keepId=(x)=>{if(!idOK(x.id)||used.has(x.id)){let id;do{id="moved_"+(++serial);}while(used.has(id));x.id=id;}used.add(x.id);};
 const only=(x,keys)=>{for(const k of Object.keys(x))if(!keys.includes(k))delete x[k];};
 const stamp=o=>{if(!Number.isSafeInteger(o.ts)||o.ts<=0)delete o.ts;};
 const rawOf=new Map();
 // 1. Everyday records
 for(const k of ["expenses","incomes"])out[k]=out[k].filter(e=>{if(!e||typeof e!=="object"||!isDate(e.date)||!money(e,"amount")){leave(name(k,e),"المبلغ أو التاريخ غير صالح");return false;}
  const before=JSON.parse(JSON.stringify(e));keepId(e);rawOf.set(e.id,k);stamp(e);if(typeof e.note!=="string")e.note="";if(e.note.length>160){e.note=e.note.slice(0,160);note(name(k,e),"انقصّت الملاحظة إلى 160 حرف");}
  if(k==="expenses"){if(typeof e.cat!=="string"||!e.cat.trim())e.cat="other";if(typeof e.tag==="string")e.tag=e.tag.trim().slice(0,20);
   if(blank(e.cur)||e.cur==="SAR"||!/^[A-Z]{3}$/.test(e.cur)||!money(e,"orig")){if(!blank(e.cur)&&e.cur!=="SAR")note(name(k,e),"انتقل بالريال بدون المبلغ الأجنبي");delete e.cur;delete e.orig;}
   if(!["tabby","tamara"].includes(e.bnpl))delete e.bnpl;if(!["happy","calm","bored","stress","rush","occ"].includes(e.mood))delete e.mood;if(!["y","m","n","s"].includes(e.w))delete e.w;only(e,["id","amount","date","note","ts","cat","tag","cur","orig","bnpl","mood","w"]);}
  else{if(typeof e.src!=="string"||!e.src.trim())e.src="extra";e.src=e.src.slice(0,20);only(e,["id","amount","date","note","ts","src"]);}
  e.__from=before.id;return true;});
 const renamed=new Map();for(const k of ["expenses","incomes"])for(const e of out[k]){if(e.__from!==e.id)renamed.set(e.__from,e.id);delete e.__from;}
 // 2. Debts
 out.debts=out.debts.filter(d=>{if(!d||typeof d!=="object"||!money(d,"amount")){leave(name("debts",d),"مبلغ الدين غير صالح");return false;}
  keepId(d);d.dir=d.dir==="owed"?"owed":"owe";d.who=(typeof d.who==="string"&&d.who.trim()?d.who.trim():"بدون اسم")+(typeof d.note==="string"&&d.note.trim()?" · "+d.note.trim():"");d.who=d.who.slice(0,160);
  d.pays=(Array.isArray(d.pays)?d.pays:[]).filter(p=>{if(!p||!isDate(p.d)||p.d>asOf||!money(p,"a")){leave("دفعة من "+name("debts",d),"المبلغ أو التاريخ غير صالح، أو تاريخها في المستقبل");return false;}stamp(p);only(p,["a","d","ts"]);return true;});
  const paid=d.pays.reduce((s,p)=>s+minor(p.a),0);if(paid>minor(d.amount)){note(name("debts",d),"المسدد "+sar(paid)+" أكثر من أصل الدين "+sar(minor(d.amount))+"، فصار الأصل بقدر المسدد");d.amount=paid/100;}
  if(d.plan==="monthly"&&!(d.dir==="owe"&&money(d,"monthly"))){d.plan="due";}if(d.plan!=="monthly"){d.plan="due";delete d.monthly;}
  if(!isDate(d.due)){if(paid===minor(d.amount))d.due=d.pays.map(p=>p.d).sort().at(-1)??asOf;else{const a=ask("debt:"+d.id,name("debts",d)+" باقي منه "+sar(minor(d.amount)-paid)+" وما له موعد. متى موعده؟",[{value:"drop",label:"لا تنقله"}],"date");if(a==="drop"){leave(name("debts",d),"اخترت ما ينتقل");return false;}if(a===null)return false;d.due=a;}}
  only(d,["id","who","dir","amount","due","plan","monthly","pays"]);return true;});
 // 3. Instalments: rebuilt from the old payment rules when the strict shape does not fit
 out.insts=out.insts.filter(x=>{const label=name("insts",x);if(!x||typeof x!=="object"||!money(x,"amount")||!isDate(x.start+"-01")||!Number.isInteger(x.months)||x.months<1||x.months>120||!Number.isInteger(x.day)||x.day<1||x.day>31){leave(label,x?.months>120?"أكثر من 120 قسط":"بيانات القسط ناقصة");return false;}
  keepId(x);x.name=typeof x.name==="string"&&x.name.trim()?x.name.slice(0,160):"قسط";stamp(x);
  const due=k=>dueIn(addMonth(x.start,k),x.day),dated=new Map();for(const p of Array.isArray(x.paidOn)?x.paidOn:[])if(p&&Number.isInteger(p.k)&&p.k>=0&&p.k<x.months&&isDate(p.d)&&p.d<=asOf&&!dated.has(p.k)){stamp(p);only(p,["k","d","ts"]);dated.set(p.k,p);}
  const count=v=>Math.max(0,Math.min(x.months,Math.floor(Number(v)||0))),paid=new Map();
  if(x.trackPayments===true){for(let k=0;k<count(x.paidBase);k++)paid.set(k,null);for(const [k,p] of dated)if(!paid.has(k))paid.set(k,p);}
  else if(x.mode==="manual")for(let k=0;k<count(x.paid);k++)paid.set(k,dated.get(k)??null);
  else for(let k=0;k<x.months&&due(k)<=asOf;k++)paid.set(k,dated.get(k)??null);
  let base=0;while(paid.has(base)&&paid.get(base)===null&&due(base)<=asOf)base++;
  const ahead=[...paid].filter(([k,p])=>p===null&&due(k)>asOf).length;let aheadOn=asOf;if(ahead){aheadOn=ask("ahead:"+x.id,label+": "+ahead+" قسط مسدد قبل موعده ("+sar(ahead*minor(x.amount))+"). متى دفعتها؟",[],"date",asOf);if(aheadOn===null)return false;}
  x.paidOn=[...paid].filter(([k])=>k>=base).sort((a,b)=>a[0]-b[0]).map(([k,p])=>p??{k,d:due(k)<=asOf?due(k):aheadOn});x.paidBase=base;x.trackPayments=true;x.mode="manual";delete x.paid;
  if(!blank(x.bn)||!blank(x.ex)){const ex=renamed.get(x.ex)??x.ex,first=out.expenses.find(e=>e.id===ex);if(["tabby","tamara"].includes(x.bn)&&first&&first.bnpl===x.bn&&first.cat===x.cat&&first.date<x.start+"-01"&&first.date<=asOf)x.ex=ex;else{note(label,"انتقل كقسط عادي لأن دفعته الأولى مو مربوطة");delete x.bn;delete x.ex;delete x.cat;}}else{delete x.bn;delete x.ex;delete x.cat;}
  only(x,["id","name","amount","months","start","day","mode","paidBase","trackPayments","paidOn","bn","cat","ex","ts"]);return true;});
 // 4. Goals
 out.goals=out.goals.filter(g=>{const label=name("goals",g);if(!g||typeof g!=="object"||!money(g,"target")){leave(label,"مبلغ الهدف غير صالح");return false;}keepId(g);g.name=typeof g.name==="string"&&g.name.trim()?g.name:"هدف";if(!money(g,"saved"))g.saved=0;
  if(!isDate(g.deadline+"-01")){const a=ask("goal:"+g.id,label+" ما له موعد. متى تبي توصله؟",[{value:"drop",label:"لا تنقله"}],"date");if(a==="drop"){leave(label,"اخترت ما ينتقل");return false;}if(a===null)return false;g.deadline=month(a);}only(g,["id","name","target","saved","deadline"]);return true;});
 // 5. Fixed costs and associations: a tracked past month with no payment is a question
 const PAID=[{value:"paid",label:"مسدد"},{value:"unpaid",label:"ما انسدد"}];
 function past(kind,x,label,first,last,amount){const have=new Set([...x.paidMonths,...x.paidOn.map(p=>p.m)]);let ok=true;for(let m=x.trackFrom&&x.trackFrom>first?x.trackFrom:first;x.trackFrom&&m<month(asOf)&&m<=last;m=addMonth(m,1))if(!have.has(m)){const a=ask(kind+":"+x.id+":"+m,label+" ("+sar(minor(amount))+") لشهر "+m+": انسدد؟",PAID);if(a==="paid")x.paidMonths.push(m);else if(a===null)ok=false;}return ok;}
 out.fixeds=out.fixeds.filter(f=>{const label=name("fixeds",f);if(!f||typeof f!=="object"||!money(f,"amount")||!isDate(f.start+"-01")){leave(label,"المبلغ أو شهر البداية غير صالح");return false;}
  keepId(f);f.name=typeof f.name==="string"&&f.name.trim()?f.name.slice(0,160):"التزام";if(typeof f.cat!=="string"||!f.cat.trim())f.cat="bills";if(!isDate(f.end+"-01"))f.end="";if(f.end&&f.end<f.start){leave(label,"انتهى قبل ما يبدأ");return false;}if(!isDate(f.trackFrom+"-01"))delete f.trackFrom;else if(f.trackFrom<f.start)f.trackFrom=f.start;
  const inside=m=>isDate(m+"-01")&&m>=f.start&&(!f.end||m<=f.end),seen=new Set();f.paidOn=(Array.isArray(f.paidOn)?f.paidOn:[]).filter(p=>{if(!p||!inside(p.m)||!isDate(p.d)||p.d>asOf||seen.has(p.m))return false;seen.add(p.m);stamp(p);only(p,["m","d","ts"]);return true;});
  f.paidMonths=[...new Set(Array.isArray(f.paidMonths)?f.paidMonths:[])].filter(m=>inside(m)&&m<=month(asOf));only(f,["id","name","amount","cat","start","end","trackFrom","paidMonths","paidOn"]);past("fixed",f,label,f.start,f.end||"9999-12",f.amount);return true;});
 // 6. Preferences
 const keep={};if(prefs.payday!==undefined){const d=Math.floor(Number(prefs.payday)||0);keep.payday=Math.min(28,Math.max(0,d));if(d>28)note("يوم الراتب "+d,"صار 28 لأنه أقصى يوم مدعوم");}
 if(prefs.sg!==undefined){const s=clean(prefs.sg);keep.sg=Number.isFinite(s)?Math.min(90,Math.max(0,s)):0;}
 if(!blank(prefs.jm)&&Array.isArray(prefs.jm))keep.jm=prefs.jm.filter(j=>{const label="جمعية «"+String(j?.name??"").slice(0,40)+"»";if(!j||!money(j,"amount")||!isDate(j.start+"-01")||!Number.isInteger(j.n)){leave(label,"بيانات الجمعية ناقصة");return false;}if(used.has(j.id)||!/^[A-Za-z0-9_-]{3,40}$/.test(j.id??""))j.id="moved_"+(++serial);used.add(j.id);
  j.name=String(j.name||"جمعية").slice(0,40);if(!isDate(j.stop+"-01"))j.stop="";if(!isDate(j.trackFrom+"-01"))delete j.trackFrom;else if(j.trackFrom<j.start)j.trackFrom=j.start;if(!isDate(j.gotOn)){delete j.gotOn;delete j.gotTs;}stamp({ts:0});if(!Number.isSafeInteger(j.gotTs)||j.gotTs<=0)delete j.gotTs;
  const last=addMonth(j.start,j.n-1),inside=m=>isDate(m+"-01")&&m>=j.start&&m<=last&&(!j.stop||m<j.stop);j.paidOn=(Array.isArray(j.paidOn)?j.paidOn:[]).filter((p,i,l)=>p&&inside(p.m)&&isDate(p.d)&&p.d<=asOf&&month(p.d)===p.m&&l.findIndex(q=>q?.m===p.m)===i);for(const p of j.paidOn){stamp(p);only(p,["m","d","ts"]);}
  j.paidMonths=[...new Set(Array.isArray(j.paidMonths)?j.paidMonths:[])].filter(m=>inside(m)&&m<=month(asOf)&&!j.paidOn.some(p=>p.m===m));const now=month(asOf);if(dueIn(now,j.day)>asOf&&(j.paidMonths.includes(now)||inside(now)&&(!j.trackFrom||now<j.trackFrom)&&j.paidMonths.length)){if(j.paidMonths.includes(now)){j.paidMonths=j.paidMonths.filter(m=>m!==now);j.paidOn.push({m:now,d:asOf});}}
  if(!j.trackFrom&&inside(now)&&dueIn(now,j.day)>asOf)j.trackFrom=now;past("jm",j,label,j.start,j.stop?addMonth(j.stop,-1):last,j.amount);return true;});
 // Recurring income: the past becomes real entries only if confirmed; the rule itself continues from the next due date.
 const ri=[],taken=new Set(),near=(e,r,d)=>e.src===r.src&&!taken.has(e.id)&&Math.abs(e.amount-r.amount)<=Math.max(1,r.amount*.1)&&Math.abs(at(e.date)-at(d))<=10*DAY;
 for(const r of Array.isArray(prefs.ri)?prefs.ri:[]){const label="دخل ثابت «"+String(r?.name||r?.src||"").slice(0,40)+"»";if(!r||!money(r,"amount")||!isDate(r.start+"-01")||!Number.isInteger(r.day)||r.day<1||r.day>31){leave(label,"بيانات الدخل ناقصة");continue;}
  keepId(r);r.name=String(r.name||"راتب").slice(0,40);r.src=String(r.src||"extra").slice(0,20);r.stop=isDate(r.stop)?r.stop:"";const missing=[];let m=r.start,d=dueIn(m,r.day),steps=0;
  for(;d<=asOf&&steps<600;steps++){if(r.stop&&d>r.stop)break;const hit=out.incomes.filter(e=>near(e,r,d)).sort((a,b)=>Math.abs(at(a.date)-at(d))-Math.abs(at(b.date)-at(d)))[0];if(hit)taken.add(hit.id);else missing.push(d);m=addMonth(m,1);d=dueIn(m,r.day);}
  if(missing.length){const total=missing.length*minor(r.amount),a=ask("income:"+r.id,label+" ("+sar(minor(r.amount))+") كان ينحسب تلقائي في "+missing.length+" شهر ما سجلته فيها بنفسك ("+month(missing[0])+(missing.length>1?" إلى "+month(missing.at(-1)):"")+"). وصلك؟",[{value:"yes",label:"نعم، سجّله "+sar(total)},{value:"no",label:"لا، تجاهله"}]);
   if(a==="yes"){for(const x of missing){const e={id:"moved_"+(++serial),amount:r.amount,date:x,src:r.src,note:r.name};used.add(e.id);out.incomes.push(e);}note(label,"انضاف "+missing.length+" دخل مؤكد من الأشهر اللي كانت تلقائية");}else if(a==="no")leave(label+" في "+missing.length+" شهر سابق","قلت إنه ما وصلك");}
  while(!(r.stop&&d>r.stop)){const hit=out.incomes.find(e=>near(e,r,d));if(!hit)break;taken.add(hit.id);if(hit.date>asOf){out.incomes.splice(out.incomes.indexOf(hit),1);note("دخل مستقبلي بتاريخ "+hit.date,"ما تكرر لأن "+label+" يغطيه");break;}m=addMonth(m,1);d=dueIn(m,r.day);}
  if(r.stop&&d>r.stop){note(label,"انتهى، فانتقل دخله السابق بدون قاعدة جديدة");continue;}only(r,["id","name","src","amount","day","start","stop"]);r.start=m;ri.push(r);}
 if(ri.length)keep.ri=ri;
 // 7. Annual costs become yearly obligations
 for(const s of Array.isArray(prefs.sf)?prefs.sf:[]){const label="مصروف سنوي «"+String(s?.n??"").slice(0,40)+"»";if(!s||!isDate(s.due)||!money(s,"a")){leave(label,"بدون مبلغ أو موعد");continue;}if(!idOK(s.id)||used.has(s.id))s.id="moved_"+(++serial);used.add(s.id);const every=[1,2,3,5,10].includes(s.y)?s.y:1,cat=typeof s.cat==="string"&&s.cat.trim()?s.cat:"other",nm=String(s.n||"سنوي").slice(0,160);
  extra.push(every===1?{type:"rule",fields:{id:s.id,kind:"fixed",direction:"out",amountMinor:minor(s.a),start:s.due,day:Number(s.due.slice(8)),everyMonths:12,count:null,end:null,name:nm,category:cat}}:{type:"domain",fields:{type:"obligation",id:s.id,family:"fixed",direction:"out",amountMinor:minor(s.a),due:s.due,name:nm,category:cat}});
  if(every>1)note(label,"انتقل موعده القادم فقط، لأنه كل "+every+" سنوات");if(good(s.sv))leave("المجنّب لـ"+label+" "+sar(minor(s.sv)),"ما له مكان في النسخة الجديدة");}
 // 8. Accounts, investments, wishes and wealth stay in the strict mapping; the rest is listed
 for(const k of ["iv","wl","nw"])if(!blank(prefs[k]))keep[k]=prefs[k];let wallet=blank(prefs.wallet59)?null:prefs.wallet59;if(wallet&&renamed.size&&Array.isArray(wallet.links))for(const l of wallet.links){const p=String(l?.key).split("|");if(renamed.has(p[0]))l.key=[renamed.get(p[0]),...p.slice(1)].join("|");}
 for(const [k,v] of Object.entries(prefs))if(!["wallet59","ri","jm","iv","payday","sg","wl","nw","sf"].includes(k)&&!blank(v)&&!isDefaultPreference(k,v))leave(PREF[k]??"إعداد "+k,"ما له مكان في النسخة الجديدة");
 if(!blank(src.rates))leave("أسعار العملات","العمليات نفسها انتقلت بالريال");if(!blank(src.audit59))leave("سجل التعديلات القديم","للقراءة من الملف القديم فقط");
 for(const k of Object.keys(src))if(!["app","version","exportedAt",...LISTS,"budget","cats","cbud","rates","prefs","audit59"].includes(k)&&!blank(src[k])&&typeof src[k]==="object")leave("بند «"+k+"»","غير معروف للنسخة الجديدة");
 if(good(src.budget))out.budget=clean(src.budget);for(const [k,v] of Object.entries(src.cbud??{}))if(/^[A-Za-z0-9_-]{1,40}$/.test(k)&&good(v))out.cbud[k]=clean(v);
 if(Array.isArray(src.cats)){const ids=new Set();out.cats=src.cats.slice(0,30).filter(c=>{const ok=c&&/^[A-Za-z0-9_-]{1,40}$/.test(c.id??"")&&!ids.has(c.id)&&typeof c.name==="string"&&c.name.trim();if(ok)ids.add(c.id);return ok;}).map(c=>({id:c.id,name:c.name.trim().slice(0,24),icon:/^[a-z0-9-]{1,30}$/.test(c.icon??"")?c.icon:"tag",v:/^--k-[a-z0-9-]{1,25}$/.test(c.v??"")?c.v:"--k-other"}));if(!out.cats.length)out.cats=null;}
 if(rounded)note(rounded+" مبلغ فيه أكثر من خانتين عشريتين","تقرّب لأقرب هللة");
 out.prefs=keep;if(wallet)out.prefs.wallet59=wallet;
 if(questions.some(q=>q.answer===null))return {status:"NEEDS_ANSWERS",questions,notes,left};
 // 9. Strict import. Anything it still refuses is taken out, reported, and tried again.
 let preview=null,session=null;const failed=[];
 for(let round=0;round<12;round++){preview=previewLegacy(JSON.stringify(out),{asOf,allowUnpaid:true});
  if(preview.issues.length){const drop=new Map();for(const i of preview.issues){const m=/^(prefs\.)?([a-z]+)\[(\d+)\]$/.exec(i.path);if(m){const list=m[1]?out.prefs[m[2]]:out[m[2]],x=list[Number(m[3])];leave(m[1]?(m[2]==="jm"?"جمعية «":"دخل ثابت «")+x.name+"»":name(m[2],x),"تعذر نقله ("+i.code+")");drop.set(list,[...(drop.get(list)??[]),Number(m[3])]);}
    else if(i.path==="prefs.wallet59"){delete out.prefs.wallet59;const flat=flatAccounts(wallet,asOf);if(flat){failed.push(...flat);note("الحسابات","انتقلت بأرصدتها الحالية بدون سجل الربط والتحويلات");}else leave("الحسابات والتحويلات","تعذر نقلها ("+i.code+")");}
    else if(i.path==="prefs.iv"){delete out.prefs.iv;leave("الاستثمارات","تعذر نقلها ("+i.code+")");}
    else if(i.path==="prefs.wl/nw"){if(out.prefs.wl&&out.prefs.nw){delete out.prefs.wl;leave("رغبات الشراء","تعذر نقلها ("+i.code+")");}else{leave(out.prefs.nw?"صافي الثروة":"رغبات الشراء","تعذر نقلها ("+i.code+")");delete out.prefs.wl;delete out.prefs.nw;}}
    else return {status:"FAILED",code:i.path+" · "+i.code,questions,notes,left};}
   for(const [list,ix] of drop)for(const i of ix.sort((a,b)=>b-a))list.splice(i,1);continue;}
  try{session=importIntoEmpty({...preview,commands:dutiesFirst([...preview.commands,...unpaidPast(preview.commands,asOf),...failed,...extra])});}catch(e){if(String(e.message)==="wallet-parity"&&out.prefs.wallet59){delete out.prefs.wallet59;leave("الحسابات والتحويلات","أرصدتها ما تطابقت");continue;}return {status:"FAILED",code:String(e.message),questions,notes,left};}break;}
 if(!session)return {status:"FAILED",code:"rounds",questions,notes,left};
 const report=compare(raw,out,session,asOf);return {status:"READY",questions,notes,left,report,session};
}
// Settling a due copies the whole ledger, so dues replay before thousands of everyday records. Purchase-linked plans still follow their purchase.
function dutiesFirst(commands){const linked=new Set(commands.filter(c=>c.type==="rule"&&(c.fields.purchaseProvider||c.fields.kind==="income")).map(c=>c.fields.id)),first=[],rest=[],early=c=>{const f=c.fields;if(c.type==="rule")return !linked.has(f.id);if(c.type==="materialize")return !linked.has(f.scheduleId);if(c.type==="association"||c.type==="debt-plan")return true;if(c.type!=="domain")return false;if(f.type==="obligation")return true;return f.type==="settle"&&f.accountId===null&&!linked.has(f.obligationId.split(":")[1]);};for(const c of commands)(early(c)?first:rest).push(c);return [...first,...rest];}
// Unpaid past dues stay visible as overdue even after the rule itself is edited or stopped.
function unpaidPast(commands,asOf){const done=new Set(commands.filter(c=>c.type==="materialize").map(c=>c.fields.scheduleId+"|"+c.fields.due)),rows=[];for(const c of commands)if(c.type==="rule"&&["fixed","association"].includes(c.fields.kind)&&c.fields.start<=asOf)for(const o of expandSchedules([c.fields],{from:c.fields.start,to:asOf}))if(month(o.due)<month(asOf)&&!done.has(o.scheduleId+"|"+o.due))rows.push({type:"materialize",fields:{scheduleId:o.scheduleId,due:o.due}});return rows;}
function flatAccounts(w,asOf){try{if(!Array.isArray(w.accounts)||!w.accounts.length)return null;const bal=new Map(w.accounts.map(a=>[a.id,minor(a.balance)])),anchor=new Map(w.accounts.map(a=>[a.id,a.anchor]));for(const l of w.links??[]){const p=String(l.key).split("|");if(bal.has(l.account)&&l.date>=anchor.get(l.account)&&l.date<=asOf)bal.set(l.account,bal.get(l.account)+minor(p[2]));}
 for(const t of w.transfers??[])if(!t.void&&t.date<=asOf)for(const [id,sign] of [[t.from,-1],[t.to,1]])if(bal.has(id)&&t.date>=anchor.get(id))bal.set(id,bal.get(id)+sign*minor(t.amount));if([...bal.values()].some(v=>!Number.isSafeInteger(v)))return null;
 return w.accounts.flatMap(a=>[{type:"domain",fields:{type:"account",id:a.id,name:String(a.name).slice(0,60),openingMinor:bal.get(a.id),openingDate:asOf,...(["bank","cash","digital"].includes(a.type)?{accountType:a.type}:{})}},...(a.archived?[{type:"domain",fields:{type:"archive",id:a.id}}]:[])]);}catch{return null;}}
// Old figures are summed from the untouched file, new ones from the finished session.
function compare(raw,out,session,asOf){const n=session.snapshot(),d=n.domain,rows=[],months=new Map(),list=k=>(Array.isArray(raw[k])?raw[k]:[]).filter(x=>x&&typeof x==="object"),amount=v=>Number.isFinite(Number(v))?minor(v):0;
 const cell=m=>{if(!months.has(m))months.set(m,{month:m,oldOut:0,newOut:0,oldIn:0,newIn:0});return months.get(m);};
 for(const e of list("expenses"))if(isDate(e.date))cell(month(e.date)).oldOut+=amount(e.amount);for(const e of list("incomes"))if(isDate(e.date))cell(month(e.date)).oldIn+=amount(e.amount);
 for(const m of [...d.movements.filter(m=>m.kind==="record"&&!m.voided),...n.plannedRecords])cell(month(m.date))[m.direction==="out"?"newOut":"newIn"]+=m.amountMinor;
 const sum=k=>[...months.values()].reduce((s,m)=>s+m[k],0),row=(label,old,now)=>rows.push({label,oldMinor:old,newMinor:now,diffMinor:now-old});
 row("المصروفات المسجلة",sum("oldOut"),sum("newOut"));row("الدخل المسجل",sum("oldIn"),sum("newIn"));
 const status=new Map(obligationStatus(d).map(o=>[o.id,o]));for(const [dir,label] of [["owe","ديون عليك (الباقي)"],["owed","ديون لك (الباقي)"]]){const old=list("debts").filter(x=>(x.dir==="owed"?"owed":"owe")===dir),oldLeft=old.reduce((s,x)=>s+Math.max(0,amount(x.amount)-(Array.isArray(x.pays)?x.pays:[]).reduce((t,p)=>t+amount(p?.a),0)),0),now=out.debts.filter(x=>x.dir===dir).reduce((s,x)=>s+(status.get(x.id)?.remainingMinor??0),0);if(old.length)row(label,oldLeft,now);}
 const settled=id=>d.movements.filter(m=>m.kind==="settlement"&&!m.voided&&m.obligationId.startsWith("sch:"+id+":")).reduce((s,m)=>s+m.amountMinor,0);
 const instPaid=x=>{const mo=Math.floor(Number(x.months)||0),cap=v=>Math.max(0,Math.min(mo,Math.floor(Number(v)||0)));const dated=new Set((Array.isArray(x.paidOn)?x.paidOn:[]).filter(p=>p&&isDate(p.d)).map(p=>p.k));if(x.trackPayments===true){const b=cap(x.paidBase);return b+[...dated].filter(k=>k>=b&&k<mo).length;}if(x.mode==="manual")return cap(x.paid);let k=0;while(k<mo&&isDate(x.start+"-01")&&dueIn(addMonth(x.start,k),x.day)<=asOf)k++;return k;};
 if(list("insts").length)row("الأقساط المسددة",list("insts").reduce((s,x)=>s+instPaid(x)*amount(x.amount),0),out.insts.reduce((s,x)=>s+settled(x.id),0));
 if(list("goals").length)row("المدخر في الأهداف",list("goals").reduce((s,g)=>s+amount(g.saved),0),out.goals.reduce((s,g)=>s+minor(g.saved||0),0));
 const accounts=accountBalances(d).filter(a=>!a.archived).map(a=>({name:d.accounts.find(x=>x.id===a.id).name,balanceMinor:a.balanceMinor}));
 return {rows,accounts,months:[...months.values()].sort((a,b)=>b.month.localeCompare(a.month)),counts:Object.fromEntries(LISTS.map(k=>[k,{old:list(k).length,now:out[k].length}])),exact:rows.every(r=>r.diffMinor===0)};}
