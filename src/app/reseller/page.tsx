import { Suspense } from "react";
import { getCurrentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { privateCatalog } from "@/server/reseller-catalog";
import { programSettings } from "@/server/reseller";
import { Applicant, ResellerShop, OrderHistory } from "@/components/reseller/customer";
import { PageIntro } from "@/components/ui";
import { T } from "@/components/locale-provider";
import { getLocale, pageMetadata } from "@/i18n/server";
import { PanelSkeleton } from "@/components/skeleton";
import "./reseller.css";
export async function generateMetadata(){return {...await pageMetadata("Reseller Area"),robots:{index:false,follow:false}};}
async function Content(){
 const user=await getCurrentUser();const settings=await programSettings();const locale=await getLocale();const content=settings.content[locale];
 const member=user?await getDb().resellerMembership.findUnique({where:{userId:user.id},select:{status:true,activatedAt:true}}):null;
 const rows=user?await getDb().order.findMany({where:{userId:user.id,reseller:true},include:{items:{select:{productName:true,unitPriceMinor:true,productId:true}}},orderBy:{createdAt:"desc"},take:50}):[];
 const orders=rows.map(o=>({id:o.id,createdAt:o.createdAt.toISOString(),paidAt:o.paidAt?.toISOString()||null,totalMinor:o.totalMinor,items:o.items}));
 const application=user?await getDb().resellerApplication.findFirst({where:{userId:user.id},select:{status:true,reference:true},orderBy:{createdAt:"desc"}}):null;
 const active=settings.enabled&&member?.status==="ACTIVE";
 return <><PageIntro eyebrow="AI STORE" title={content.title}>{content.description}</PageIntro>
 {user&&<section className="panel reseller-status"><h2><T text="Welcome, {name}." values={{name:user.name}}/></h2><p><T text="Membership"/>: <T text={member?.status||"Not activated"}/></p>{application&&<p><T text="Application"/>: <bdi>{application.reference}</bdi> · <T text={application.status}/></p>}<a href={"https://wa.me/"+settings.whatsapp} className="button secondary" target="_blank" rel="noopener noreferrer"><T text="WhatsApp support"/></a></section>}
 {member&&member.status!=="ACTIVE"&&<p className="panel" role="status"><T text="Your reseller access is disabled. Your customer account and order history remain available. Contact support for a review."/></p>}
 {!settings.enabled?<p className="panel"><T text="The reseller program is currently unavailable."/></p>:active&&user?<ResellerShop userId={user.id} catalog={await privateCatalog()} orders={orders}/>:member?null:<Applicant user={user} content={settings.content} applicationsEnabled={settings.applicationsEnabled}/>}
 {!active&&orders.length>0&&<OrderHistory orders={orders}/>}</>;
}
export default function ResellerPage(){return <div className="container page-space reseller-page"><Suspense fallback={<PanelSkeleton/>}><Content/></Suspense></div>;}
