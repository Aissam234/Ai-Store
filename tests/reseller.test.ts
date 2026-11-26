import { test } from "node:test";
import assert from "node:assert/strict";
import { applicationSchema, checkoutRequestSchema, validResellerPrice, settingsSchema } from "../src/lib/reseller";
import { randomUUID } from "node:crypto";
test("reseller prices are explicit, positive and never exceed retail",()=>{
 for(const price of [null,0,-1,101,NaN,Infinity,1.2])assert.equal(validResellerPrice(100,price,true),false);
 assert.equal(validResellerPrice(100,70,true),true);assert.equal(validResellerPrice(100,null,false),true);
});
test("reseller applications validate consent, contact, lengths and honeypot",()=>{
 const base={name:"A customer",email:"test@example.com",phone:"+212600000000",location:"Morocco",experience:"New seller",channels:"My website",volume:"10",message:"",terms:"on",website:""};
 assert.equal(applicationSchema.safeParse(base).success,true);
 for(const override of [{terms:""},{phone:"javascript:alert(1)"},{website:"spam"},{channels:"x".repeat(1001)},{email:"invalid"}])assert.equal(applicationSchema.safeParse({...base,...override}).success,false);
});
test("reseller checkout rejects injected roles, free prices and duplicate IDs",()=>{
 const base={ids:["p1"],expected:[{id:"p1",price:70}],payment:"cih",key:randomUUID(),locale:"en"};
 assert.equal(checkoutRequestSchema.safeParse(base).success,true);
 for(const override of [{role:"ADMIN"},{ids:["p1","p1"]},{expected:[{id:"p1",price:0}]},{locale:"xx"},{key:"not-a-uuid"}])assert.equal(checkoutRequestSchema.safeParse({...base,...override}).success,false);
});
test("reseller contact settings reject unsafe destinations",()=>{
 for(const whatsapp of ["https://attacker.test","javascript:alert(1)","123","000000000"])assert.equal(settingsSchema.shape.whatsapp.safeParse(whatsapp).success,false);
 assert.equal(settingsSchema.shape.whatsapp.safeParse("212600000000").success,true);
});
