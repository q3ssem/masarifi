import {isDate} from "./money.mjs";
// Display-only estimate from the configured monthly budget, not bank cash or salary-cycle spending capacity.
export function dailyBudgetPreview(budget,month,today){
 const none={status:"UNAVAILABLE",dailyMinor:null,days:null};
 if(!isDate(today)||month!==today.slice(0,7)||budget?.status!=="ANALYSIS_ONLY")return none;
 const n=budget.overall?.remainingIncludingEstimatesMinor;if(!Number.isSafeInteger(n))return none;
 const [y,m,d]=today.split("-").map(Number),leap=y%4===0&&(y%100!==0||y%400===0),days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1]-d+1;
 return {status:"READY",days,dailyMinor:Number(BigInt(Math.max(0,n))/BigInt(days))};
}
export function upcomingObligations(rows,today,limit=3){if(!Array.isArray(rows)||!isDate(today)||!Number.isSafeInteger(limit)||limit<0)return [];return rows.filter(o=>o&&isDate(o.due)&&o.due>=today&&Number.isSafeInteger(o.remainingMinor)&&o.remainingMinor>0).slice().sort((a,b)=>a.due.localeCompare(b.due)||String(a.id).localeCompare(String(b.id))).slice(0,limit);}
