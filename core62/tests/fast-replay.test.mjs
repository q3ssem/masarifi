import assert from "node:assert/strict";
import {createJournalSession,parseJournal} from "../src/journal.mjs";
// Step-by-step entry and one-pass replay must end in the same state, down to the audit trail.
const s=createJournalSession(),run=(t,f)=>assert.equal(s.apply(t,f).status,"APPLIED_SHADOW",t+JSON.stringify(f));
const rec=(id,o={})=>({type:"record",id,direction:"out",amountMinor:1000,date:"2026-12-10",category:"food",note:"",accountId:null,...o});
run("domain",{type:"account",id:"bank",name:"بنك",openingMinor:50000,openingDate:"2026-12-01"});run("domain",{type:"account",id:"cash",name:"كاش",openingMinor:0,openingDate:"2026-12-01"});
for(let i=0;i<30;i++)run("domain",rec("r"+i,{accountId:i%2?"bank":null}));
run("domain",{...rec("r1",{amountMinor:2000,accountId:"bank"}),type:"edit"});run("domain",{type:"void",id:"r2"});run("domain",{type:"transfer",id:"t1",from:"bank",to:"cash",amountMinor:500,date:"2026-12-11",note:""});
run("rule",{id:"rent",kind:"fixed",direction:"out",amountMinor:30000,start:"2026-11-01",day:1,everyMonths:1,count:null,end:null,name:"إيجار",category:"bills"});
run("pay-occurrence",{scheduleId:"rent",due:"2026-12-01",id:"p1",amountMinor:30000,date:"2026-12-02",accountId:null,note:""});
run("domain",{type:"obligation",id:"d1",family:"debt",direction:"out",amountMinor:9000,due:"2026-12-30",name:"دين"});run("domain",{type:"settle",id:"s1",obligationId:"d1",amountMinor:4000,date:"2026-12-12",accountId:"bank",note:""});
run("budget-default",{category:null,limitMinor:100000});
const j=s.exportJournal(),copy=parseJournal(JSON.stringify(j));assert.deepEqual(copy.snapshot(),s.snapshot());
const o={month:"2026-12",asOf:"2026-12-22",through:"2026-12-31"};assert.deepEqual(JSON.stringify(copy.view(o)),JSON.stringify(s.view(o)));
// After a replay, normal entry is isolated again: a refused operation changes nothing.
const before=copy.snapshot();assert.equal(copy.apply("domain",{type:"settle",id:"s2",obligationId:"d1",amountMinor:999999,date:"2026-12-12",accountId:null,note:""}).status,"BLOCKED");assert.deepEqual(copy.snapshot(),before);
const bad=structuredClone(j);bad.commands.push({type:"domain",fields:{type:"settle",id:"s3",obligationId:"d1",amountMinor:999999,date:"2026-12-12",accountId:null,note:""}});assert.throws(()=>parseJournal(JSON.stringify(bad)));
assert.equal(copy.apply("domain",rec("after")).status,"APPLIED_SHADOW");
console.log("Fast replay: identical state and view, rejected journals, isolation after replay passed.");
