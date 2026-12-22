import {planMigration} from "../src/migration-plan.mjs";
const node=(tag,text="",cls="")=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const sar=v=>{const n=Math.abs(v);return (v<0?"−":"")+Math.floor(n/100).toLocaleString("en-US")+(n%100?"."+String(n%100).padStart(2,"0"):"")+" ر.س";};
const COUNT={expenses:"مصروف",incomes:"دخل",insts:"أقساط",debts:"ديون",goals:"أهداف",fixeds:"التزامات ثابتة"};
const ERRORS={encrypted:"الملف مشفر من النسخة القديمة، وما أقدر أقرأه هنا.",json:"الملف متضرر أو مو ملف مصاريف.",format:"هذا مو ملف من نسخة مصاريف القديمة."};
// The whole flow is a preview until the approve button; the old data is only ever read.
export function setupMigration({root,today,currentCount,approve}){
 let text=null,answers={},busy=false;
 function start(source){text=source;answers={};render();root.hidden=false;root.scrollIntoView({block:"start"});}
 function close(){text=null;answers={};root.replaceChildren();root.hidden=true;}
 function table(head,rows){const t=node("table","","migration-table"),h=node("tr");for(const x of head)h.append(node("th",x));t.append(h);for(const r of rows){const tr=node("tr");if(r.changed)tr.dataset.changed="true";r.cells.forEach((c,i)=>tr.append(node(i?"td":"th",c)));t.append(tr);}return t;}
 function details(title,items,open=false){const d=node("details");d.open=open;d.append(node("summary",title));const ul=node("ul");for(const x of items)ul.append(node("li",x));d.append(ul);return d;}
 function question(q,index){const box=node("div","","migration-question");box.dataset.question=q.id;const id="migrationAnswer"+index,label=node("label",q.text);label.htmlFor=id;box.append(label);
  if(q.type==="date"){const i=node("input");i.type="date";i.id=id;if(q.max)i.max=q.max;if(q.answer&&!q.options.some(o=>o.value===q.answer))i.value=q.answer;i.addEventListener("change",()=>{answers[q.id]=i.value;render(id);});box.append(i);for(const o of q.options){const b=node("button",o.label);b.type="button";b.setAttribute("aria-pressed",String(q.answer===o.value));b.addEventListener("click",()=>{answers[q.id]=o.value;render(id);});box.append(b);}}
  else{const s=node("select");s.id=id;s.append(new Option("اختر الجواب",""));for(const o of q.options)s.append(new Option(o.label,o.value));s.value=q.answer??"";s.addEventListener("change",()=>{answers[q.id]=s.value;render(id);});box.append(s);}return box;}
 function render(focus){const p=planMigration(text,{asOf:today(),answers});root.replaceChildren(node("h2","نقل بياناتي القديمة"));const cancel=node("button","إلغاء");cancel.type="button";cancel.id="cancelMigration";cancel.addEventListener("click",close);
  if(p.status==="UNREADABLE"){root.append(node("p",ERRORS[p.code]??ERRORS.format,"negative"),cancel);return;}
  const open=p.questions.filter(q=>q.answer===null).length;
  if(p.questions.length){root.append(node("h3",open?"باقي "+open+" من "+p.questions.length+" أسئلة":"جاوبت على كل الأسئلة"));const months=p.questions.filter(q=>q.answer===null&&q.options.some(o=>o.value==="paid"));if(months.length>1){const all=node("button","كل الأشهر الباقية مسددة ("+months.length+")");all.type="button";all.id="allPaid";all.addEventListener("click",()=>{for(const q of months)answers[q.id]="paid";render();});root.append(all);}p.questions.forEach((q,i)=>root.append(question(q,i)));}
  if(p.status==="FAILED")root.append(node("p","تعذر تجهيز النقل، وما تغيّر شي. أرسل لي هذا الرمز: "+p.code,"negative"));
  if(p.status==="READY"){const r=p.report;root.append(node("h3","المطابقة"),node("p",r.exact?"كل المجاميع مطابقة للنسخة القديمة.":"فيه فرق في المجاميع، وسببه مذكور تحت.",r.exact?"":"negative"),table(["البند","القديم","الجديد","الفرق"],r.rows.map(x=>({changed:x.diffMinor!==0,cells:[x.label,sar(x.oldMinor),sar(x.newMinor),x.diffMinor?sar(x.diffMinor):"مطابق"]}))));
   if(r.accounts.length)root.append(node("h3","أرصدة الحسابات"),table(["الحساب","الرصيد"],r.accounts.map(a=>({cells:[a.name,sar(a.balanceMinor)]}))));
   root.append(details("عدد السجلات",Object.entries(r.counts).filter(([,c])=>c.old||c.now).map(([k,c])=>COUNT[k]+": "+c.now+" من "+c.old)));
   const m=node("details");m.append(node("summary","المطابقة شهر بشهر"),table(["الشهر","المصروف","الدخل"],r.months.map(x=>({changed:x.oldOut!==x.newOut||x.oldIn!==x.newIn,cells:[x.month,sar(x.newOut)+(x.oldOut!==x.newOut?" (كان "+sar(x.oldOut)+")":""),sar(x.newIn)+(x.oldIn!==x.newIn?" (كان "+sar(x.oldIn)+")":"")]}))));root.append(m);
   if(p.notes.length)root.append(details("تعدّل أثناء النقل ("+p.notes.length+")",p.notes.map(x=>x.what+": "+x.done),true));if(p.left.length)root.append(details("ما راح ينتقل ("+p.left.length+")",p.left.map(x=>x.what+": "+x.why),true));
   const n=currentCount();root.append(node("p",(n?"في التطبيق الحين "+n+" عملية، والنقل يستبدلها. تقدر ترجع لها من «الرجوع للبيانات قبل آخر استيراد». ":"")+"بياناتك القديمة تبقى على الجهاز كما هي."));
   const go=node("button","اعتماد النقل");go.type="button";go.id="approveMigration";go.addEventListener("click",async()=>{if(busy)return;busy=true;go.disabled=true;try{await approve(p.session);}finally{busy=false;close();}});root.append(go);}
  root.append(cancel);if(focus)document.getElementById(focus)?.focus({preventScroll:true});}
 return Object.freeze({start,close});
}
