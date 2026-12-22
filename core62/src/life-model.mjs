import {isDate,safeMinor} from "./money.mjs";
// Display-only estimate from the configured monthly budget, not bank cash or salary-cycle spending capacity.
export function dailyBudgetPreview(budget,month,today){
 const none={status:"UNAVAILABLE",dailyMinor:null,days:null};
 if(!isDate(today)||month!==today.slice(0,7)||budget?.status!=="ANALYSIS_ONLY")return none;
 const n=budget.overall?.remainingIncludingEstimatesMinor;if(!Number.isSafeInteger(n))return none;
 const [y,m,d]=today.split("-").map(Number),leap=y%4===0&&(y%100!==0||y%400===0),days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1]-d+1;
 return {status:n<0?"OVERSPENT":"READY",days,dailyMinor:Number(BigInt(Math.max(0,n))/BigInt(days)),...(n<0?{overMinor:-n}:{})};
}
export function upcomingObligations(rows,today,limit=3){if(!Array.isArray(rows)||!isDate(today)||!Number.isSafeInteger(limit)||limit<0)return [];return rows.filter(o=>o&&isDate(o.due)&&o.due>=today&&Number.isSafeInteger(o.remainingMinor)&&o.remainingMinor>0).slice().sort((a,b)=>a.due.localeCompare(b.due)||String(a.id).localeCompare(String(b.id))).slice(0,limit);}

export const LIFE_GROUPS=Object.freeze([
 ["home","المنزل والفواتير","home","teal",["housing","rent","bills","utilities","home"]],
 ["transport","السيارة والتنقل","car","blue",["transport","fuel","car"]],
 ["daily","المصروفات اليومية","food","orange",["food","coffee","groceries"]],
 ["commitments","الأقساط والالتزامات","calendar","violet",["debt","installment","association","fixed","bnpl","subscription","tabby","tamara"]],
 ["personal","الشخصية والعائلة","heart","green",["shopping","fun","health","family","education"]],
 ["other","أخرى","tag","slate",[]]
].map(g=>Object.freeze([...g.slice(0,4),Object.freeze(g[4])])));
const groupOf=category=>LIFE_GROUPS.find(g=>g[4].includes(category))?.[0]??"other";
// Disjoint, read-only category grouping, using the report's confirmed/planned/assumed values.
export function lifeGroups(report,budget){
 if(report?.status!=="REPORT_ONLY"||!Array.isArray(report.categories))return {status:"UNAVAILABLE",groups:[]};
 try{
  const groups=LIFE_GROUPS.map(([id,label,icon,tone])=>({id,label,icon,tone,confirmedMinor:0,plannedMinor:0,assumedMinor:0,definedLimitsMinor:null,categories:[]}));
  const map=new Map(groups.map(g=>[g.id,g])),seen=new Set(),limits=new Map();
  if(budget?.status==="ANALYSIS_ONLY")for(const b of budget.items??[]){if(typeof b.category!=="string"||limits.has(b.category)||!Number.isSafeInteger(b.limitMinor)||b.limitMinor<0)throw Error("budget-category");limits.set(b.category,b.limitMinor);}
  const add=(a,b)=>{if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<0)throw Error("category-amount");return safeMinor(BigInt(a)+BigInt(b));};
  const attach=(category,row)=>{const g=map.get(groupOf(category)),limitMinor=limits.get(category)??null;
   for(const k of ["confirmedMinor","plannedMinor","assumedMinor"])g[k]=add(g[k],row[k]);
   if(limitMinor!==null)g.definedLimitsMinor=add(g.definedLimitsMinor??0,limitMinor);
   g.categories.push({category,confirmedMinor:row.confirmedMinor,plannedMinor:row.plannedMinor,assumedMinor:row.assumedMinor,limitMinor});};
  for(const row of report.categories){if(typeof row.category!=="string"||seen.has(row.category))throw Error("category");seen.add(row.category);attach(row.category,row);}
  for(const category of limits.keys())if(!seen.has(category))attach(category,{confirmedMinor:0,plannedMinor:0,assumedMinor:0});
  if(!Number.isSafeInteger(report.cents?.confirmedOut)||groups.reduce((n,g)=>n+BigInt(g.confirmedMinor),0n)!==BigInt(report.cents.confirmedOut))throw Error("category-reconcile");
  return {status:"READY",groups};
 }catch{return {status:"UNAVAILABLE",groups:[]};}
}
// Calendar reads the reconciled projection, not a concatenation of raw schedule and obligation lists.
export function lifeCalendar(view,month){
 if(!isDate(month+"-01")||view?.projection?.status!=="PREVIEW_ONLY"||!Array.isArray(view.projection.rows))return {status:"UNAVAILABLE",days:[]};
 const [year,m]=month.split("-").map(Number),leap=year%4===0&&(year%100!==0||year%400===0),count=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
 const days=Array.from({length:count},(_,i)=>({date:month+"-"+String(i+1).padStart(2,"0"),entries:[]}));
 const names=new Map([...(view.obligations??[]),...(view.occurrences??[]),...(view.plannedRecords??[])].map(x=>[x.id,x.name??x.note]));
 const seen=new Set();try{for(const r of view.projection.rows){
  if(!["planned","assumed"].includes(r.status)||r.kind==="transfer"||!r.date?.startsWith(month+"-"))continue;
  if(!isDate(r.date)||typeof r.id!=="string"||seen.has(r.id)||!Number.isSafeInteger(r.amountMinor)||r.amountMinor===0)throw Error("calendar-row");
  seen.add(r.id);days[Number(r.date.slice(8))-1].entries.push({id:r.id,date:r.date,label:names.get(r.id)||r.note||r.category||"استحقاق مالي",direction:r.amountMinor<0?"out":"in",amountMinor:Math.abs(r.amountMinor),status:r.status});
 }for(const day of days)day.entries.sort((a,b)=>a.id.localeCompare(b.id));return {status:"READY",days};}catch{return {status:"UNAVAILABLE",days:[]};}
}
