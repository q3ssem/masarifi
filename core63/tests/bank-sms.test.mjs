import assert from "node:assert/strict";
import {parseBankSms,prepareReviewedRecord,referenceIdentity} from "../src/bank-sms.mjs";
import {createJournalSession} from "../../core62/src/journal.mjs";
const examples=[
  [
    "Arabic halalah",
    "شراء\nالمبلغ: ٤٥٫٢٥ ريال\nلدى: متجر تجريبي\nالتاريخ: 2026-11-29\nمرجع العملية: ABC123\nالبطاقة: **1234",
    "PREVIEW_ONLY",
    4525
  ],
  [
    "English grouped",
    "Purchase\nAmount: SAR 1,234.50\nMerchant: TEST STORE\nDate: 2026-11-29\nReference: TEST5678",
    "PREVIEW_ONLY",
    123450
  ],
  [
    "salary",
    "إيداع راتب\nالمبلغ: 3610 SAR\nالتاريخ: 2026-11-29",
    "PREVIEW_ONLY",
    361000
  ],
  [
    "OTP",
    "رمز التحقق: 123456",
    "BLOCKED",
    null
  ],
  [
    "transfer",
    "تحويل\nالمبلغ: 50 SAR",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "refund",
    "Refund\nAmount: SAR 50",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "cash",
    "ATM\nAmount: SAR 100",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "installment",
    "شراء\nالمبلغ: 100 SAR\nلدى: تمارا\nالتاريخ: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "declined",
    "Purchase declined\nAmount: SAR 50",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "nonSAR",
    "Purchase\nAmount: USD 5\nMerchant: A\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "malformed grouping",
    "Purchase\nAmount: SAR 1,23.00\nMerchant: A\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "missing date",
    "Purchase\nAmount: SAR 5\nMerchant: A",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "ambiguous amount",
    "Purchase\nAmount: SAR 5\nAmount: SAR 6\nMerchant: A\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "balance excluded",
    "Purchase\nAmount: SAR 5\nBalance: SAR 9000\nMerchant: A\nDate: 2026-11-29",
    "PREVIEW_ONLY",
    500
  ],
  [
    "impossible date",
    "Purchase\nAmount: SAR 5\nMerchant: A\nDate: 2026-02-30",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "zero",
    "Purchase\nAmount: SAR 0\nMerchant: A\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "overflow",
    "Purchase\nAmount: SAR 9999999999999999999\nMerchant: A\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "unknown",
    "عملية خصم غير معروفة",
    "REVIEW_REQUIRED",
    null
  ],
  [
    "sensitive merchant",
    "Purchase\nAmount: SAR 5\nMerchant: 1234567890123456\nDate: 2026-11-29",
    "REVIEW_REQUIRED",
    null
  ]
];
for(const [name,msg,status,amount] of examples){const p=parseBankSms(msg,{sender:"TESTBANK"});assert.equal(p.status,status,name);if(amount!==null)assert.equal(p.amountMinor,amount,name);assert.ok(!Object.hasOwn(p,"raw"));}
const p=parseBankSms(examples[0][1],{sender:"TESTBANK"});const key=await referenceIdentity(p,crypto);assert.equal(key.status,"REFERENCE_IDENTITY");assert.equal((await referenceIdentity(p,crypto)).id,key.id);assert.notEqual((await referenceIdentity({...p,sender:"OTHERBANK"},crypto)).id,key.id);assert.equal((await referenceIdentity({...p,reference:null},crypto)).status,"REVIEW_REQUIRED");
assert.equal(prepareReviewedRecord(p,{id:key.id,category:"food"}).status,"BLOCKED");assert.equal(prepareReviewedRecord(p,{id:key.id,category:"food",confirmed:true,existingIds:[key.id]}).status,"BLOCKED");
const plan=prepareReviewedRecord(p,{id:key.id,category:"food",confirmed:true});assert.equal(plan.status,"REVIEWED_RECORD_PLAN");const j=createJournalSession();assert.equal(j.apply("domain",plan.fields).status,"APPLIED_SHADOW");assert.equal(j.apply("domain",plan.fields).status,"BLOCKED");assert.equal(j.snapshot().domain.movements[0].amountMinor,4525);console.log("SMS preview fixtures and actual journal integration passed");
