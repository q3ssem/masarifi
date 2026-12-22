import {isDate,safeMinor} from "./money.mjs";
const DAY=864e5,at=d=>Date.parse(d+"T00:00:00Z"),shift=(d,n)=>new Date(at(d)+n*DAY).toISOString().slice(0,10);
export const daysBetween=(a,b)=>Math.round((at(b)-at(a))/DAY);
// Everyday spending only: obligations are forecast from their own schedule.
// Averages over the days that really have history (7 to 60), and lists rare large purchases apart.
export function dailySpend(rows,asOf,{windowDays=60}={}){
 if(!Array.isArray(rows)||!isDate(asOf)||!Number.isInteger(windowDays)||windowDays<7)throw Error("daily-spend-contract");
 const everyday=rows.filter(r=>r.status==="confirmed"&&r.kind==="expense"&&r.amountMinor<0&&r.date<=asOf);
 if(!everyday.length)return {status:"NO_HISTORY",dailyMinor:null,days:0,unusual:[]};
 const first=everyday.reduce((m,r)=>r.date<m?r.date:m,asOf),from=shift(asOf,1-windowDays),span=Math.min(windowDays,daysBetween(first,asOf)+1);
 if(span<7)return {status:"LEARNING",dailyMinor:null,days:span,unusual:[]};
 const recent=everyday.filter(r=>r.date>=from),sizes=recent.map(r=>-r.amountMinor).sort((a,b)=>a-b),median=sizes.length?sizes[sizes.length>>1]:0;
 const total=sizes.reduce((s,v)=>s+BigInt(v),0n);
 const unusual=sizes.length>=8?recent.filter(r=>-r.amountMinor>median*8&&BigInt(-r.amountMinor)*5n>total):[];
 const rest=total-unusual.reduce((s,r)=>s+BigInt(-r.amountMinor),0n);
 return {status:"READY",dailyMinor:safeMinor(rest/BigInt(span)),days:span,unusual:unusual.map(r=>({id:r.id,date:r.date,amountMinor:-r.amountMinor}))};
}
// Closing balance after planned items and usual spending from the day after asOf.
export function forecastWithSpending(forecast,spend,asOf,through){
 if(!Number.isSafeInteger(forecast?.closingMinor)||spend?.status!=="READY"||!isDate(asOf)||!isDate(through)||through<asOf)return {status:"UNAVAILABLE",closingMinor:null,spendingMinor:null};
 const spending=BigInt(spend.dailyMinor)*BigInt(daysBetween(asOf,through));
 return {status:"READY",closingMinor:safeMinor(BigInt(forecast.closingMinor)-spending),spendingMinor:safeMinor(spending)};
}
export function nextPayday(today,payday){if(!isDate(today)||!Number.isInteger(payday)||payday<1||payday>31)return null;let [y,m]=today.split("-").map(Number);
 for(let i=0;i<2;i++){const last=new Date(Date.UTC(y,m,0)).getUTCDate(),d=String(y).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(Math.min(payday,last)).padStart(2,"0");if(d>today)return d;if(++m>12){m=1;y++;}}return null;}
// Spendable today = active balances minus everything due before the salary (overdue included), over the days left.
export function availableToday(accounts,plannedRows,today,until){
 const active=(accounts??[]).filter(a=>!a.archived);if(!active.length||!isDate(today)||!isDate(until)||until<=today)return {status:"UNAVAILABLE"};
 const balance=active.reduce((s,a)=>s+BigInt(a.balanceMinor),0n),due=plannedRows.filter(r=>["planned"].includes(r.status)&&r.kind!=="transfer"&&r.amountMinor<0&&r.date<until).reduce((s,r)=>s-BigInt(r.amountMinor),0n);
 const left=balance-due,days=daysBetween(today,until);return {status:"READY",balanceMinor:safeMinor(balance),dueMinor:safeMinor(due),leftMinor:safeMinor(left),days,dailyMinor:left>0n?safeMinor(left/BigInt(days)):0,shortMinor:left<0n?safeMinor(-left):0};
}
