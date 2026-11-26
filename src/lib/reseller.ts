import { z } from "zod";
import { idSchema, emailSchema, priceSchema } from "./validation";
import { locales } from "@/i18n/config";
export const applicationSchema = z.object({
 name:z.string().trim().min(2).max(100), email:emailSchema,
 phone:z.string().trim().regex(/^\+?[0-9]{8,15}$/),
 location:z.string().trim().min(2).max(120), experience:z.string().trim().min(2).max(2000),
 channels:z.string().trim().min(2).max(1000), volume:z.string().trim().min(1).max(100),
 message:z.string().trim().max(2000), terms:z.literal("on"), website:z.literal(""),
});
export const resellerPricingSchema = z.object({
 id:idSchema, enabled:z.boolean(), price:z.union([z.literal(""),priceSchema]).transform(v=>typeof v==="number"?v:null)
});
export function validResellerPrice(regular:number,price:number|null,enabled:boolean) {
 return !enabled && price===null || price!==null && Number.isSafeInteger(price) && price>0 && price<=regular;
}
export const checkoutRequestSchema=z.object({
 ids:z.array(idSchema).min(1).max(50).refine(ids=>new Set(ids).size===ids.length),
 expected:z.array(z.object({id:idSchema,price:z.number().int().positive()}).strict()).min(1).max(50),
 payment:z.string().max(40), key:z.uuid(),locale:z.enum(locales)
}).strict();
export const contentFields=["title","description","benefits","instructions","terms","success"] as const;
export const contentSchema=z.object(Object.fromEntries(contentFields.map(k=>[k,z.string().trim().min(2).max(k==="terms"?10000:3000)])) as Record<typeof contentFields[number],z.ZodString>);
export const settingsSchema=z.object({
 enabled:z.boolean(),applicationsEnabled:z.boolean(),whatsapp:z.string().regex(/^(?:[1-9][0-9]{7,14})?$/),
 expiryDays:z.coerce.number().int().min(0).max(365),
 content:z.object({en:contentSchema,fr:contentSchema,ar:contentSchema,ma:contentSchema})
});
export type ProgramContent=z.infer<typeof settingsSchema>["content"];
export const defaultProgramText={
 title:"Reseller Area",
 description:"Build your resale business with personal support and private pricing on selected digital products.",
 benefits:"Private prices on selected products\nOne account across your devices\nPersonal support on WhatsApp",
 instructions:"Apply, wait for approval, then redeem your personal activation code. Approval alone does not activate access.",
 terms:"Orders are manual and subject to availability. Saving an order does not collect payment or reserve stock. Confirm payment and delivery with AI STORE. You set your own resale prices. Do not share activation codes or misrepresent product terms.",
 success:"Application received. We will review it before issuing an activation code."
};
export type ResellerOrderSummary={id:string;totalMinor:number;paidAt:string|null;createdAt:string;items:{productName:string;unitPriceMinor:number;productId:string|null}[]};
