// Run explicitly against local Docker only:
// node --env-file=.env.local --conditions=react-server --import tsx tests/reseller.integration.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/server/db";
import { redeemCodeForUser, generateCode, hashCode, checkoutForUser } from "../src/server/reseller";
import { consumeLimit } from "../src/server/rate-limit";
const host=new URL(process.env.DATABASE_URL!).hostname;
if(!["localhost","127.0.0.1"].includes(host))throw new Error("Local database required.");
const db=getDb();const tag="reseller-test-"+randomUUID();const userIds:string[]=[];let categoryId="";let productId="";
async function main(){
 const user=await db.user.create({data:{name:"Reseller test",email:tag+"@example.invalid"}});userIds.push(user.id);
 const other=await db.user.create({data:{name:"Other test",email:"other-"+tag+"@example.invalid"}});userIds.push(other.id);
 const app=await db.resellerApplication.create({data:{reference:"RS-"+randomUUID(),userId:user.id,name:user.name,email:user.email,phone:"212600000000",location:"Test",experience:"Test",channels:"Test",volume:"1",message:"",termsVersion:hashCode("test")}});
 const createCode=async(extra={})=>{const plain=generateCode();const code=await db.resellerCode.create({data:{hash:hashCode(plain),userId:user.id,applicationId:app.id,...extra}});return {plain,code};};
 const initial=await createCode();
 assert.notEqual(initial.code.hash,initial.plain);assert.equal(initial.code.hash.length,64);
 await assert.rejects(redeemCodeForUser(user.id,initial.plain)); // approval required
 await db.resellerApplication.update({where:{id:app.id},data:{status:"APPROVED"}});
 assert.equal(await db.resellerMembership.findUnique({where:{userId:user.id}}),null);
 await assert.rejects(redeemCodeForUser(other.id,initial.plain));
 for(const extra of [{expiresAt:new Date(Date.now()-1000)},{revokedAt:new Date()},{redeemedAt:new Date(),redeemedBy:user.id}]){const c=await createCode(extra);await assert.rejects(redeemCodeForUser(user.id,c.plain));}
 const concurrent=await Promise.allSettled([redeemCodeForUser(user.id,initial.plain),redeemCodeForUser(user.id,initial.plain)]);
 assert.equal(concurrent.filter(r=>r.status==="fulfilled").length,1);
 assert.equal((await db.resellerMembership.findUniqueOrThrow({where:{userId:user.id}})).status,"ACTIVE");
 assert.equal((await db.user.findUniqueOrThrow({where:{id:user.id}})).role,"CUSTOMER");
 assert.equal((await db.resellerCode.findUniqueOrThrow({where:{id:initial.code.id}})).redeemedBy,user.id);
 await assert.rejects(redeemCodeForUser(user.id,initial.plain));
 const cat=await db.category.create({data:{name:tag,slug:tag,description:"Test category",symbol:"X"}});categoryId=cat.id;
 const p=await db.product.create({data:{name:"Reseller test product",slug:tag,description:"Test only",fullDescription:"Test only",priceMinor:10000,resellerPriceMinor:7000,resellerEnabled:true,categoryId,badge:"",releasedAt:new Date(),symbol:"X",color:"mint",features:[],format:"Digital",durationMonths:12}});productId=p.id;
 const data={ids:[p.id],expected:[{id:p.id,price:7000}],payment:"cih",key:randomUUID(),locale:"en" as const};
 await assert.rejects(checkoutForUser(other,data));
 assert.equal(await checkoutForUser(user,{...data,expected:[{id:p.id,price:1}]}),null);
 const results=await Promise.all([checkoutForUser(user,data),checkoutForUser(user,data)]);
 assert.equal(results[0]!.orderId,results[1]!.orderId);
 const order=await db.order.findUniqueOrThrow({where:{id:results[0]!.orderId},include:{items:true}});
 assert.equal(order.totalMinor,7000);assert.equal(order.items[0].unitPriceMinor,7000);assert.equal(order.reseller,true);assert.equal(order.paidAt,null);
 assert.ok(new URL(results[0]!.url).searchParams.get("text")!.includes("70.00 MAD"));
 assert.ok(new URL(results[0]!.url).searchParams.get("text")!.match(/12 months|1 year/));
 await db.product.update({where:{id:p.id},data:{resellerPriceMinor:8000}});
 assert.equal(await checkoutForUser(user,{...data,key:randomUUID()}),null);
 await db.resellerMembership.update({where:{userId:user.id},data:{status:"SUSPENDED"}});
 await assert.rejects(checkoutForUser(user,data));
 const suspendedCode=await createCode();await assert.rejects(redeemCodeForUser(user.id,suspendedCode.plain));
 await db.resellerMembership.update({where:{userId:user.id},data:{status:"ACTIVE"}});
 await db.product.update({where:{id:p.id},data:{resellerEnabled:false}});
 await assert.rejects(checkoutForUser(user,data));
 const limits=await Promise.all(Array.from({length:8},()=>consumeLimit(tag,user.id,5,900)));assert.equal(limits.filter(Boolean).length,5);
 console.log("PASS: approval, account binding, hash-only codes, expiry/revocation/replay, atomic redemption, customer role, private checkout, price tampering/change, idempotency, suspension, disabled products, rate limiting.");
}
main().finally(async()=>{
 await db.order.deleteMany({where:{userId:{in:userIds}}});
 await db.resellerCode.deleteMany({where:{userId:{in:userIds}}});
 await db.resellerApplication.deleteMany({where:{userId:{in:userIds}}});
 await db.resellerMembership.deleteMany({where:{userId:{in:userIds}}});
 await db.resellerAudit.deleteMany({where:{actorId:{in:userIds}}});
 await db.user.deleteMany({where:{id:{in:userIds}}});
 if(productId)await db.product.delete({where:{id:productId}});
 if(categoryId)await db.category.delete({where:{id:categoryId}});
 await db.$disconnect();
}).catch(e=>{console.error(e);process.exitCode=1;});
