import "server-only";
import { getCurrentUser } from "./auth";
import { getDb } from "./db";
import { activeMembership } from "./reseller";
import { toProduct } from "./catalog";
export async function privateCatalog(){
 const user=await getCurrentUser();if(!user)return [];
 try{await activeMembership(getDb(),user.id);}catch{return [];}
 const rows=await getDb().product.findMany({where:{active:true,resellerEnabled:true,resellerPriceMinor:{gt:0}},include:{category:true},omit:{imageData:true,imageDarkData:true,imageLightData:true},orderBy:{name:"asc"}});
 return rows.filter(p=>p.resellerPriceMinor!<=p.priceMinor).map(p=>({...toProduct(p),price:p.resellerPriceMinor!/100,oldPrice:p.priceMinor/100}));
}
