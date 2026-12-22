import assert from "node:assert/strict";
import {dailySpend,forecastWithSpending,nextPayday,availableToday} from "../src/daily-spend.mjs";
import {dailyBudgetPreview} from "../src/life-model.mjs";
const row=(id,date,amount,o={})=>({id,date,amountMinor:-amount,status:"confirmed",kind:"expense",category:"food",...o});
const days=(n,from,amount)=>Array.from({length:n},(_,i)=>row("d"+i,new Date(Date.parse(from+"T00:00:00Z")+i*864e5).toISOString().slice(0,10),amount));
// New user: 14 days at 100 is 100 a day, not 100×14/30.
assert.deepEqual([dailySpend(days(14,"2026-12-09",10000),"2026-12-22").dailyMinor,dailySpend(days(14,"2026-12-09",10000),"2026-12-22").days],[10000,14]);
assert.equal(dailySpend(days(5,"2026-12-18",10000),"2026-12-22").status,"LEARNING");
assert.equal(dailySpend([],"2026-12-22").status,"NO_HISTORY");
// One rare 9,000 purchase stays out of the usual 60 a day.
const spike=dailySpend([...days(60,"2026-10-24",6000),row("big","2026-12-10",900000,{category:"shopping"})],"2026-12-22");
assert.equal(spike.dailyMinor,6000);assert.deepEqual(spike.unusual.map(u=>u.id),["big"]);
// Obligations, plans and estimates never count as everyday spending.
assert.equal(dailySpend([...days(14,"2026-12-09",10000),row("rent","2026-12-10",300000,{kind:"fixed"}),row("p","2026-12-12",50000,{status:"planned"})],"2026-12-22").dailyMinor,10000);
// Audit case: 12,700 planned-only closing with 100 a day for 30 days is 9,700.
assert.equal(forecastWithSpending({closingMinor:1270000},{status:"READY",dailyMinor:10000},"2026-12-22","2027-01-21").closingMinor,970000);
assert.equal(nextPayday("2026-12-22",27),"2026-12-27");assert.equal(nextPayday("2026-12-27",27),"2027-01-27");assert.equal(nextPayday("2027-01-31",31),"2027-02-28");assert.equal(nextPayday("2026-12-22",0),null);
const acc=[{balanceMinor:200000,archived:false},{balanceMinor:999999,archived:true}],due=[row("late","2026-12-01",20000,{status:"planned"}),row("in","2026-12-26",80000,{status:"planned"}),row("after","2026-12-27",70000,{status:"planned"})];
const can=availableToday(acc,due,"2026-12-22","2026-12-27");assert.deepEqual([can.dueMinor,can.leftMinor,can.days,can.dailyMinor,can.shortMinor],[100000,100000,5,20000,0]);
assert.equal(availableToday([{balanceMinor:50000,archived:false}],due,"2026-12-22","2026-12-27").shortMinor,50000);
const over=dailyBudgetPreview({status:"ANALYSIS_ONLY",overall:{remainingIncludingEstimatesMinor:-25000}},"2026-12","2026-12-22");assert.deepEqual([over.status,over.dailyMinor,over.overMinor],["OVERSPENT",0,25000]);
console.log("Daily spending: real-history average, rare purchase exclusion, forecast, payday and spendable-today passed.");
