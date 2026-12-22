import assert from "node:assert/strict";
import {planMigration} from "../src/migration-plan.mjs";
const asOf="2026-12-22",base={app:"masarifi",version:2,expenses:[{id:"e_1",amount:45.5,date:"2026-12-02",cat:"food",note:"",ts:5}],incomes:[],insts:[],debts:[],goals:[],fixeds:[],budget:0,cats:null,cbud:{},rates:{},prefs:{}};
const plan=(x,answers)=>planMigration(JSON.stringify({...base,...x}),{asOf,answers}),cents=(r,month)=>r.session.view({month,asOf,through:"2026-12-31"}).monthlyReport.cents;
assert.equal(planMigration("{bad",{asOf}).status,"UNREADABLE");assert.equal(plan({enc:1}).code,"encrypted");
// One doubtful month is a question, not a refusal of the whole file.
const rent={id:"f_rent",name:"إيجار",amount:3000,cat:"bills",start:"2026-10",end:"",trackFrom:"2026-10",paidMonths:[],paidOn:[{m:"2026-10",d:"2026-10-02",ts:0},{m:"2026-12",d:"2026-12-02",ts:0}]};
let r=plan({fixeds:[rent]});assert.deepEqual([r.status,r.questions.map(q=>q.id)],["NEEDS_ANSWERS",["fixed:f_rent:2026-11"]]);
r=plan({fixeds:[rent]},{"fixed:f_rent:2026-11":"paid"});assert.equal(Number(cents(r,"2026-11").assumedOut),300000);assert.ok(r.report.exact);
r=plan({fixeds:[rent]},{"fixed:f_rent:2026-11":"unpaid"});assert.equal(Number(cents(r,"2026-11").plannedOut),300000);
// Overpaid debt keeps every riyal paid; an undated debt asks for its date.
const debt={id:"d_1",who:"خالد",dir:"owe",amount:1000,due:"2026-12-30",plan:"due",monthly:0,note:"",pays:[{d:"2026-10-15",a:300,ts:0},{d:"2026-11-20",a:900,ts:0}],ts:9};
r=plan({debts:[debt]});assert.equal(r.status,"READY");assert.equal(Number(cents(r,"2026-11").confirmedOut),90000);assert.equal(r.notes.length,1);
assert.equal(plan({debts:[{...debt,due:"",pays:[]}]}).status,"NEEDS_ANSWERS");assert.equal(plan({debts:[{...debt,due:"",pays:[]}]},{"debt:d_1":"drop"}).left.length,1);
// Instalments paid ahead ask when; automatic ones count only up to today.
const inst={id:"i_a",name:"سيارة",amount:1200,months:12,start:"2026-08",day:5,mode:"manual",paid:8,paidBase:0,trackPayments:false,paidOn:[],bn:"",cat:"",ex:"",ts:0};
assert.equal(plan({insts:[inst]}).questions[0].max,asOf);assert.equal(plan({insts:[inst]},{"ahead:i_a":"2027-01-01"}).status,"NEEDS_ANSWERS");
r=plan({insts:[inst]},{"ahead:i_a":"2026-11-10"});assert.equal(r.report.rows.find(x=>x.label==="الأقساط المسددة").newMinor,960000);assert.equal(Number(cents(r,"2026-11").confirmedOut)+Number(cents(r,"2026-11").assumedOut),480000);
assert.equal(plan({insts:[{...inst,mode:"",paid:0}]}).report.rows.find(x=>x.label==="الأقساط المسددة").newMinor,600000);
// Salary: recorded months are not doubled, automatic months need confirmation, the rule continues afterwards.
const pay={id:"r_1",name:"راتب",src:"salary",amount:8000,day:27,start:"2026-09",stop:""},got={id:"n_1",amount:7900,date:"2026-10-25",src:"salary",note:"",ts:1};
r=plan({incomes:[got],prefs:{ri:[pay]}},{"income:r_1":"yes"});assert.deepEqual([9,10,11].map(m=>Number(cents(r,"2026-"+String(m).padStart(2,"0")).confirmedIn)),[800000,790000,800000]);assert.equal(Number(cents(r,"2026-12").plannedIn),800000);
r=plan({incomes:[got],prefs:{ri:[pay]}},{"income:r_1":"no"});assert.equal(Number(cents(r,"2026-11").confirmedIn),0);assert.ok(r.report.exact);
// Damaged, duplicate and unsupported items are listed or repaired; the rest still moves.
r=plan({expenses:[...base.expenses,{...base.expenses[0]},{id:"x",amount:-5,date:"2026-12-01"},{id:"e_9",amount:3.333,date:"2026-12-01",cat:"",note:null}],rates:{USD:3.75},prefs:{payday:30,sf:[{id:"s_1",n:"تأمين",a:1200,due:"2027-03-01",sv:0,cat:"car",k:"exp",h:"",y:1}],ut:[{k:"el",m:"2026-11",a:200}]}});
assert.equal(r.status,"READY");assert.equal(r.report.counts.expenses.now,3);assert.equal(r.left.length,3);assert.ok(r.session.snapshot().rules.some(x=>x.everyMonths===12));
console.log("Migration plan: questions per item, repairs reported, salary and instalment parity, unsupported data listed passed.");
