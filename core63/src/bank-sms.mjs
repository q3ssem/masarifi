import {minorFromDecimal,isDate} from "../../core62/src/money.mjs";
// Local, conservative SMS preview. Sender text is not authentication. Never logs or persists the raw SMS.
const MAX_TEXT=4096;
const normalize=s=>s.normalize("NFKC").replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace(/\u066b/g,".").replace(/\u066c/g,",").replace(/[\u200e\u200f\u061c]/g,"").replace(/\r\n?/g,"\n").trim();
const denied=(code)=>({status:"BLOCKED",code});
const review=(code,extra={})=>({status:"REVIEW_REQUIRED",code,...extra});
const labels={amount:/^(?:المبلغ|amount)\s*[:：]\s*(.+)$/i,merchant:/^(?:لدى|التاجر|المتجر|merchant|at)\s*[:：]\s*(.+)$/i,date:/^(?:التاريخ|date)\s*[:：]\s*(.+)$/i,reference:/^(?:مرجع العملية|رقم العملية|transaction reference|reference|transaction id)\s*[:：]\s*(.+)$/i,card:/^(?:البطاقة|card)\s*[:：]\s*(.+)$/i};
const one=(lines,pattern)=>{const all=lines.map(l=>l.match(pattern)?.[1]?.trim()).filter(Boolean);return all.length===1?all[0]:null;};
const sensitive=/(?:رمز\s*(?:التحقق|التفعيل|الدخول|الأمان|التوثيق)|كلمة\s*مرور|رمز\s*لمرة|\botp\b|verification\s*code|one[- ]time\s*(?:password|code)|passcode|\bcvv\b|\bpin\s*code\b)/iu;
const unsupported=/(?:عملية\s*(?:مرفوضة|ملغاة|فاشلة)|لم\s*تتم|رفض|معلق|معلّق|pending|declined|failed|reversed|cancelled|canceled|pre[- ]?authori[sz]ation)/iu;
const transfer=/(?:تحويل|حوالة|شحن\s*(?:المحفظة|الرصيد)|transfer|top[- ]?up|wallet\s*load)/iu;
const refund=/(?:استرداد|استرجاع|مرتجع|refund|chargeback)/iu;
const cash=/(?:سحب\s*نقدي|صراف\s*آلي|cash\s*withdrawal|\batm\b)/iu;
const installment=/(?:تابي|تمارا|\btabby\b|\btamara\b|قسط|installment|credit\s*card\s*payment|سداد\s*بطاقة)/iu;
const purchase=/^(?:شراء(?:\s*(?:عبر الإنترنت|نقاط البيع|إلكتروني|دولي))?|عملية شراء|purchase|pos purchase|online purchase)\s*$/iu;
const deposit=/^(?:إيداع|إيداع راتب|راتب|salary deposit|deposit|salary credited)\s*$/iu;
function parseAmount(value){if(!value)return null;const m=value.match(/^(?:(SAR|ر\s*\.\s*س\.?|ريال(?: سعودي)?)\s*([\d,.]+)|([\d,.]+)\s*(SAR|ر\s*\.\s*س\.?|ريال(?: سعودي)?))$/i);if(!m)return null;const n=m[2]??m[3];if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(n))return null;try{const v=minorFromDecimal(n.replace(/,/g,""));return v>0?v:null;}catch{return null;}}
export function parseBankSms(raw,{sender=""}={}){
 if(typeof raw!=="string"||raw.length===0||raw.length>MAX_TEXT||typeof sender!=="string"||sender.length>80)return denied("input-contract");
 if(sensitive.test(raw))return denied("sensitive-message");
 const s=normalize(raw);if(sensitive.test(s))return denied("sensitive-message");
 if(unsupported.test(s))return review("not-confirmed");
 if(transfer.test(s))return review("transfer-or-wallet");
 if(refund.test(s))return review("refund-requires-match");
 if(cash.test(s))return review("cash-withdrawal-requires-match");
 if(installment.test(s))return review("installment-or-card-payment");
 const lines=s.split("\n").map(x=>x.trim()).filter(Boolean);
 const kinds=lines.filter(x=>purchase.test(x)||deposit.test(x));if(kinds.length!==1)return review("unsupported-template");
 const direction=purchase.test(kinds[0])?"out":"in";
 const amountMinor=parseAmount(one(lines,labels.amount));if(amountMinor===null)return review("amount-or-currency");
 const date=one(lines,labels.date);if(!isDate(date))return review("date-missing-or-ambiguous");
 const merchant=one(lines,labels.merchant);if(direction==="out"&&(!merchant||merchant.length>80||/[\u0000-\u001f]/.test(merchant)))return review("merchant-missing-or-ambiguous");
 if(merchant&&(/\d{12,}/.test(merchant)||merchant.length>80))return review("merchant-sensitive-or-long");
 const reference=one(lines,labels.reference),card=one(lines,labels.card);
 const last4=card?.match(/^(?:\*{2,}|x{2,})?\s*(\d{4})$/i)?.[1]??null;
 const cleanSender=normalize(sender);if(!/^[\p{L}\p{N} ._-]{1,80}$/u.test(cleanSender))return review("sender-missing-or-unsupported");
 const validRef=reference&&/^[A-Za-z0-9_-]{4,64}$/.test(reference)?reference:null;
 return {status:"PREVIEW_ONLY",direction,amountMinor,currency:"SAR",date,merchant:merchant??null,sender:cleanSender,last4,reference:validRef,requiresReview:true,automaticWriteAllowed:false};
}
// Exact reference identity is scoped to a sender. Missing reference is not guessed from amount/date.
// Only user-approved previews may be converted to core62 record commands; no write occurs here.
export function prepareReviewedRecord(preview,{id,category,accountId=null,confirmed=false,existingIds=[]}={}){
 if(!preview||preview.status!=="PREVIEW_ONLY"||preview.requiresReview!==true||confirmed!==true)return denied("explicit-review-required");
 if(!/^[A-Za-z0-9:_-]{1,100}$/.test(id??"")||!Array.isArray(existingIds)||!isDate(preview.date)||!Number.isSafeInteger(preview.amountMinor)||preview.amountMinor<=0||preview.currency!=="SAR"||!["in","out"].includes(preview.direction)||!(accountId===null||typeof accountId==="string"&&/^[A-Za-z0-9:_-]{1,100}$/.test(accountId)))return denied("record-contract");
 if(existingIds.includes(id))return denied("duplicate-record-id");
 if(preview.direction==="out"&&!(typeof category==="string"&&category.trim()&&category.length<=80))return denied("category-required");
 const note=preview.merchant??"إيداع بنكي";
 if(typeof note!=="string"||note.length>80||!note.trim())return denied("note-contract");
 return {status:"REVIEWED_RECORD_PLAN",automaticWriteAllowed:false,fields:{type:"record",id,direction:preview.direction,amountMinor:preview.amountMinor,date:preview.date,category:preview.direction==="in"?null:category,note,accountId}};
}
export async function referenceIdentity(preview,cryptoProvider){
 if(preview?.status!=="PREVIEW_ONLY"||!preview.reference||!preview.sender)return review("no-stable-reference");
 if(!cryptoProvider?.subtle||typeof TextEncoder!=="function")return denied("crypto-unavailable");
 const bytes=new TextEncoder().encode(JSON.stringify(["sms-v1",preview.sender.toLowerCase(),preview.reference]));
 const digest=await cryptoProvider.subtle.digest("SHA-256",bytes);
 const id="sms:"+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 return {status:"REFERENCE_IDENTITY",id};
}
