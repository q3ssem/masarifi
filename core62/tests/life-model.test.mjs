import assert from "node:assert/strict";import {dailyBudgetPreview,upcomingObligations,lifeGroups,lifeCalendar} from "../src/life-model.mjs";
const b=n=>({status:"ANALYSIS_ONLY",overall:{remainingIncludingEstimatesMinor:n}});
assert.deepEqual(dailyBudgetPreview(b(10001),"2026-12","2026-12-22"),{status:"READY",days:10,dailyMinor:1000});
assert.equal(dailyBudgetPreview(b(-100),"2026-12","2026-12-31").dailyMinor,0);
assert.equal(dailyBudgetPreview(b(100),"2024-02","2024-02-29").days,1);
assert.equal(dailyBudgetPreview(b(100),"2026-11","2026-12-01").status,"UNAVAILABLE");
assert.equal(dailyBudgetPreview({}, "2026-12","2026-12-01").dailyMinor,null);
assert.equal(dailyBudgetPreview(b(1.2),"2026-12","2026-12-01").status,"UNAVAILABLE");
const rows=[{id:"b",due:"2026-12-10",remainingMinor:100},{id:"a",due:"2026-12-09",remainingMinor:200},{id:"c",due:"2026-12-08",remainingMinor:0},{id:"d",due:"2026-12-01",remainingMinor:500}];
assert.deepEqual(upcomingObligations(rows,"2026-12-04").map(x=>x.id),["a","b"]);assert.equal(rows[0].id,"b");console.log("Life Design read-only budget and upcoming obligation tests passed");

const report={status:"REPORT_ONLY",cents:{confirmedOut:1500},categories:[{category:"food",confirmedMinor:1000,plannedMinor:20,assumedMinor:10},{category:"custom-x",confirmedMinor:500,plannedMinor:0,assumedMinor:0}]};
const g=lifeGroups(report,{status:"ANALYSIS_ONLY",items:[{category:"food",limitMinor:2000},{category:"transport",limitMinor:4000}]});assert.equal(g.status,"READY");assert.equal(g.groups.length,6);assert.equal(g.groups.find(x=>x.id==="daily").confirmedMinor,1000);assert.equal(g.groups.find(x=>x.id==="other").confirmedMinor,500);assert.equal(g.groups.find(x=>x.id==="transport").definedLimitsMinor,4000);assert.equal(lifeGroups({...report,cents:{confirmedOut:1499}},{}).status,"UNAVAILABLE");assert.equal(lifeGroups({...report,categories:[...report.categories,report.categories[0]]},{}).status,"UNAVAILABLE");
const v={projection:{status:"PREVIEW_ONLY",rows:[{id:"sch:x:2026-12-10",date:"2026-12-10",amountMinor:-500,status:"planned",kind:"bnpl"},{id:"paid",date:"2026-12-10",amountMinor:-100,status:"confirmed",kind:"expense"},{id:"est",date:"2026-12-10",amountMinor:-10,status:"assumed",kind:"debt"},{id:"salary",date:"2026-12-25",amountMinor:1000,status:"planned",kind:"income"}]},obligations:[{id:"sch:x:2026-12-10",name:"قسط"}],occurrences:[{id:"sch:x:2026-12-10",name:"قسط"}]};
const calendar=lifeCalendar(v,"2026-12");assert.equal(calendar.days.length,31);assert.equal(calendar.days[9].entries.length,2);assert.equal(calendar.days[9].entries.find(x=>x.id.startsWith("sch:")).amountMinor,500);assert.equal(calendar.days[24].entries[0].direction,"in");assert.equal(lifeCalendar({projection:{status:"BLOCKED"}},"2026-12").status,"UNAVAILABLE");assert.equal(lifeCalendar({projection:{status:"PREVIEW_ONLY",rows:[]}},"2024-02").days.length,29);assert.equal(lifeCalendar({...v,projection:{...v.projection,rows:[...v.projection.rows,v.projection.rows[0]]}},"2026-12").status,"UNAVAILABLE");
console.log("Life category conservation and projected calendar tests passed");
