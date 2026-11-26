import { availablePaymentMethods } from "@/config/payments";
import { whatsappOrderUrl } from "@/lib/whatsapp";
import type { checkoutRequestSchema } from "@/lib/reseller";
import type { z } from "zod";
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { randomBytes, createHash } from "node:crypto";
import { getDb } from "./db";
import { defaultProgramText, settingsSchema, validResellerPrice, type ProgramContent } from "@/lib/reseller";
import { locales } from "@/i18n/config";
import { translate } from "@/i18n/messages";
import { store } from "@/config/store";
import { toProduct } from "./catalog";
export const hashCode=(code:string)=>createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
export function generateCode(){return "RS-"+randomBytes(16).toString("hex").toUpperCase().match(/.{8}/g)!.join("-");}
export async function serial<T>(operation:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
 for(let attempt=0;;attempt++){try{return await getDb().$transaction(operation,{isolationLevel:"Serializable"});}catch(e){if(attempt<3&&e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2034")continue;throw e;}}
}
export function defaultContent():ProgramContent{
 return Object.fromEntries(locales.map(l=>[l,Object.fromEntries(Object.entries(defaultProgramText).map(([k,v])=>[k,v.split("\n").map(line=>translate(l,line)).join("\n")]))])) as ProgramContent;
}
export async function programSettings(db:Prisma.TransactionClient=getDb()){
 const row=await db.resellerSettings.findUnique({where:{id:"program"}});
 if(!row)return {enabled:true,applicationsEnabled:true,content:defaultContent(),whatsapp:store.whatsappNumber,expiryDays:7};
 const parsed=settingsSchema.shape.content.safeParse(row.content);
 return {...row,content:parsed.success?parsed.data:defaultContent(),whatsapp:row.whatsapp||store.whatsappNumber};
}
export async function activeMembership(db:Prisma.TransactionClient,userId:string){
 const [settings,member]=await Promise.all([programSettings(db),db.resellerMembership.findUnique({where:{userId}})]);
 if(!settings.enabled||member?.status!=="ACTIVE")throw new Error("Reseller access is not active.");
 return {settings,member};
}
export async function redeemCodeForUser(userId:string,code:string){
 return serial(async tx=>{
  const settings=await programSettings(tx);if(!settings.enabled)throw new Error("Reseller access is not active.");
  const row=await tx.resellerCode.findUnique({where:{hash:hashCode(code)},include:{application:true}});
  const member=await tx.resellerMembership.findUnique({where:{userId}});
  if(!row||row.userId!==userId||row.application.userId!==userId||row.application.status!=="APPROVED"||row.redeemedAt||row.revokedAt||(row.expiresAt&&row.expiresAt<=new Date())||member?.status==="SUSPENDED"||member?.status==="REVOKED")throw new Error("This activation code is invalid or unavailable.");
  const changed=await tx.resellerCode.updateMany({where:{id:row.id,redeemedAt:null,revokedAt:null},data:{redeemedAt:new Date(),redeemedBy:userId}});
  if(changed.count!==1)throw new Error("This activation code is invalid or unavailable.");
  await tx.resellerMembership.upsert({where:{userId},create:{userId},update:{}});
  await tx.resellerAudit.create({data:{actorId:userId,action:"code.redeemed",targetId:row.id}});
 });
}


export async function checkoutForUser(user:{id:string;name:string;email:string},data:z.infer<typeof checkoutRequestSchema>){
 const payment=availablePaymentMethods().find(p=>p.id===data.payment);if(!payment)throw new Error("payment");
 return serial(async tx=>{
   const {settings}=await activeMembership(tx,user.id);
   const rows=await tx.product.findMany({where:{id:{in:data.ids},active:true,resellerEnabled:true},include:{category:true},omit:{imageData:true,imageDarkData:true,imageLightData:true}});
   if(rows.length!==data.ids.length||rows.some(p=>!validResellerPrice(p.priceMinor,p.resellerPriceMinor,true)))throw new Error("unavailable");
   if(data.expected.length!==rows.length||rows.some(p=>data.expected.find(e=>e.id===p.id)?.price!==p.resellerPriceMinor))return null;
   const totalMinor=rows.reduce((sum,p)=>sum+p.resellerPriceMinor!,0);if(!Number.isSafeInteger(totalMinor)||totalMinor>2000000000)throw new Error("total");
   let order=await tx.order.findUnique({where:{userId_idempotencyKey:{userId:user.id,idempotencyKey:data.key}},include:{items:true}});
   if(order){
    if(!order.reseller||order.paidAt||order.paymentMethod!==payment.id||order.items.length!==rows.length||rows.some(p=>!order!.items.some(i=>i.productId===p.id&&i.unitPriceMinor===p.resellerPriceMinor)))throw new Error("changed");
   }else{
    order=await tx.order.create({data:{userId:user.id,reseller:true,paymentMethod:payment.id,totalMinor,customerName:user.name,customerEmail:user.email,idempotencyKey:data.key,items:{create:rows.map(p=>({productId:p.id,productName:p.name,productSlug:p.slug,unitPriceMinor:p.resellerPriceMinor!,quantity:1}))}},include:{items:true}});
   }
   const products=rows.map(p=>({...toProduct(p),price:p.resellerPriceMinor!/100}));
   const url=new URL(whatsappOrderUrl(products,data.locale,payment.name));url.pathname="/"+settings.whatsapp;
   url.searchParams.set("text",translate(data.locale,"Reseller order")+" "+order.id+"\n\n"+url.searchParams.get("text"));
   return {orderId:order.id,url:url.toString()};
  });
}
