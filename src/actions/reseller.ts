"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getCurrentUser, requireAdmin } from "@/server/auth";
import { consumeLimit } from "@/server/rate-limit";
import { checkoutForUser, generateCode, hashCode, programSettings, redeemCodeForUser, serial } from "@/server/reseller";
import { applicationSchema, checkoutRequestSchema, resellerPricingSchema, settingsSchema, validResellerPrice } from "@/lib/reseller";
import { idSchema } from "@/lib/validation";
import { availablePaymentMethods } from "@/config/payments";
import { resolveLocale } from "@/i18n/config";
import { translate } from "@/i18n/messages";
export type ResellerResult={error?:string;success?:string;reference?:string;url?:string;code?:string;orderId?:string;changed?:boolean};
function refresh(){for(const p of ["/reseller","/admin/resellers","/admin/products","/admin/users","/account"])revalidatePath(p);}
function failure():ResellerResult{return {error:"Could not save this change. Please try again."};}
export async function applyReseller(_prev:ResellerResult,form:FormData):Promise<ResellerResult>{
 const user=await getCurrentUser();if(!user)return {error:"Please sign in to continue."};
 const parsed=applicationSchema.safeParse(Object.fromEntries(form));if(!parsed.success)return {error:"Check the required fields and accept the terms."};
 try{
  if(!await consumeLimit("reseller-application",user.id,3,3600))return {error:"Too many attempts. Please try again later."};
  const result=await serial(async tx=>{
   const settings=await programSettings(tx);if(!settings.enabled||!settings.applicationsEnabled)return null;
   const existing=await tx.resellerApplication.findFirst({where:{userId:user.id,status:{in:["PENDING","APPROVED"]}},orderBy:{createdAt:"desc"}});
   if(existing)return {row:existing,settings};
   const {terms,website,...data}=parsed.data;void terms;void website;
   const row=await tx.resellerApplication.create({data:{...data,userId:user.id,reference:"RS-"+randomUUID(),termsVersion:hashCode(JSON.stringify(settings.content))}});
   return {row,settings};
  });
  if(!result)return {error:"New applications are currently closed."};
  const {row,settings}=result;const locale=resolveLocale(form.get("locale"));const t=(s:string)=>translate(locale,s);
  const lines=[t("Reseller application"),row.reference,...[["Full name",row.name],["Email address",row.email],["WhatsApp number",row.phone],["Country or city",row.location],["Previous experience",row.experience],["Resale channels",row.channels],["Monthly order volume",row.volume],["Additional information",row.message]].map(([k,v])=>t(k)+": "+v)];
  refresh();return {success:settings.content[locale].success,reference:row.reference,url:"https://wa.me/"+settings.whatsapp+"?text="+encodeURIComponent(lines.join("\n"))};
 }catch{return failure();}
}
export async function redeemReseller(_prev:ResellerResult,form:FormData):Promise<ResellerResult>{
 const user=await getCurrentUser();if(!user)return {error:"Please sign in to continue."};
 try{
  if(!await consumeLimit("reseller-code",user.id,5,900))return {error:"Too many attempts. Please try again later."};
  const code=String(form.get("code")||"").trim().toUpperCase();
  if(!/^RS-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(code))return {error:"This activation code is invalid or unavailable."};
  await redeemCodeForUser(user.id,code);refresh();return {success:"Reseller access activated."};
 }catch{return {error:"This activation code is invalid or unavailable."};}
}
export async function resellerCheckout(input:unknown):Promise<ResellerResult>{
 const user=await getCurrentUser();if(!user)return {error:"Please sign in to continue."};
 const parsed=checkoutRequestSchema.safeParse(input);if(!parsed.success)return {error:"Review your selection and try again."};
 const data=parsed.data;const payment=availablePaymentMethods().find(p=>p.id===data.payment);if(!payment)return {error:"Select a payment method to continue"};
 try{
  if(!await consumeLimit("reseller-checkout",user.id,20,60))return {error:"Too many attempts. Please try again later."};
  const result=await checkoutForUser(user,data);
  if(!result)return {error:"Prices changed. Refresh and review your selection before continuing.",changed:true};
  refresh();return {...result,success:"Draft saved. Review and send your message on WhatsApp."};
 }catch{return {error:"Reseller access or selected products are unavailable. Refresh and review your selection."};}
}
export async function adminResellerAction(_prev:ResellerResult,form:FormData):Promise<ResellerResult>{
 const admin=await requireAdmin();const op=String(form.get("op")||"");const id=String(form.get("id")||"");
 if(op!=="settings"&&!idSchema.safeParse(id).success)return {error:"Invalid record."};
 try{
  let code:string|undefined;
  await serial(async tx=>{
   if(op==="review"){
    const status=z.enum(["PENDING","APPROVED","REJECTED"]).parse(form.get("status"));
    const notes=z.string().max(10000).parse(form.get("notes")||"");
    await tx.resellerApplication.update({where:{id},data:{status,notes}});
    if(status!=="APPROVED")await tx.resellerCode.updateMany({where:{applicationId:id,redeemedAt:null,revokedAt:null},data:{revokedAt:new Date()}});
   }else if(op==="code"){
    const app=await tx.resellerApplication.findUnique({where:{id}});if(app?.status!=="APPROVED")throw new Error("approval");
    const days=z.coerce.number().int().min(0).max(365).parse(form.get("days"));
    code=generateCode();
    await tx.resellerCode.updateMany({where:{userId:app.userId,redeemedAt:null,revokedAt:null},data:{revokedAt:new Date()}});
    await tx.resellerCode.create({data:{hash:hashCode(code),userId:app.userId,applicationId:id,expiresAt:days?new Date(Date.now()+days*86400000):null}});
   }else if(op==="revoke-code"){
    await tx.resellerCode.updateMany({where:{id,redeemedAt:null,revokedAt:null},data:{revokedAt:new Date()}});
   }else if(op==="member"){
    const status=z.enum(["ACTIVE","SUSPENDED","REVOKED"]).parse(form.get("status"));const notes=z.string().max(10000).parse(form.get("notes")||"");
    await tx.resellerMembership.update({where:{userId:id},data:{status,notes}});
    if(status!=="ACTIVE")await tx.resellerCode.updateMany({where:{userId:id,redeemedAt:null,revokedAt:null},data:{revokedAt:new Date()}});
   }else if(op==="pricing"){
    const p=resellerPricingSchema.parse({id,enabled:form.get("enabled")==="on",price:form.get("price")||""});
    const product=await tx.product.findUniqueOrThrow({where:{id},select:{priceMinor:true}});
    if(!validResellerPrice(product.priceMinor,p.price,p.enabled))throw new Error("price");
    await tx.product.update({where:{id},data:{resellerEnabled:p.enabled,resellerPriceMinor:p.price}});
   }else if(op==="paid"){
    if(form.get("confirm")!=="on")throw new Error("confirm");
    await tx.order.update({where:{id,reseller:true},data:{paidAt:form.get("paid")==="on"?new Date():null}});
   }else if(op==="settings"){
    const content=Object.fromEntries(["en","fr","ar","ma"].map(l=>[l,Object.fromEntries(["title","description","benefits","instructions","terms","success"].map(k=>[k,form.get(l+"."+k)]))]));
    const data=settingsSchema.parse({enabled:form.get("enabled")==="on",applicationsEnabled:form.get("applicationsEnabled")==="on",expiryDays:form.get("expiryDays"),whatsapp:form.get("whatsapp"),content});
    await tx.resellerSettings.upsert({where:{id:"program"},create:{id:"program",...data},update:data});
   }else throw new Error("operation");
   await tx.resellerAudit.create({data:{actorId:admin.id,action:op,targetId:id||"program"}});
  });
  refresh();return {success:"Changes saved.",code};
 }catch{return {error:"Could not save. Check the fields, pricing and current record status."};}
}
