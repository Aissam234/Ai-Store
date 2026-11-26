// Local browser acceptance: uses isolated users, products and real authenticated server actions.
import assert from "node:assert/strict";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { Prisma } from "../src/generated/prisma/client";
import { getDb } from "../src/server/db";
const require=createRequire(join(process.cwd(),"package.json"));
const {chromium}=require(join(process.env.USERPROFILE!,".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"));
const base="http://localhost:3325";
if(!["localhost","127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname))throw new Error("Local database only.");
async function main(){
const db=getDb();const tag="rs-browser-"+randomUUID();const ids:string[]=[];let categoryId="";let productId="";
const browser=await chromium.launch({channel:"chrome"});
const errors:string[]=[];
const originalSettings=await db.resellerSettings.findUnique({where:{id:"program"}});
let settingsTouched=false;
async function context(role:"ADMIN"|"CUSTOMER"){
 const user=await db.user.create({data:{name:tag,email:role.toLowerCase()+"-"+tag+"@example.invalid",role}});ids.push(user.id);
 const token=randomBytes(32).toString("hex");await db.session.create({data:{userId:user.id,tokenHash:createHash("sha256").update(token).digest("hex"),expiresAt:new Date(Date.now()+3600000)}});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:"reduce"});
 await ctx.addCookies([{name:"nexora_session",value:token,url:base}]);
 const page=await ctx.newPage();page.on("pageerror",(e:Error)=>errors.push(e.message));return {ctx,page,user};
}
async function poll(check:()=>Promise<boolean>){for(let i=0;i<100;i++){if(await check())return;await new Promise(r=>setTimeout(r,100));}throw new Error("Timed out waiting for database state");}
try{
 const c=await context("CUSTOMER");const a=await context("ADMIN");
 const category=await db.category.create({data:{name:tag,slug:tag,description:"Test",symbol:"X"}});categoryId=category.id;
 const product=await db.product.create({data:{name:tag,slug:tag,description:"Browser test product description.",fullDescription:"Browser test product description.",priceMinor:8327,categoryId,badge:"",releasedAt:new Date(),symbol:"X",color:"mint",features:[],format:"Digital",durationMonths:1}});productId=product.id;
 const guest=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});const g=await guest.newPage();
 const response=await g.goto(base+"/reseller");assert.match(response!.headers()["cache-control"]||"",/private|no-store/);
 assert.equal(await g.getByRole("heading",{name:"Reseller products",exact:true}).count(),0);
 await g.goto(base+"/admin/resellers");await g.waitForURL(/login/);
 await c.page.goto(base+"/reseller");
 for(const width of [320,390,768,1440]){await c.page.setViewportSize({width,height:900});assert.ok(await c.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));}
 const form=c.page.locator("#reseller-application form");
 await form.locator('[name="phone"]').fill("212600000000");await form.locator('[name="location"]').fill("Casablanca");
 await form.locator('[name="experience"]').fill("I manage a digital store.");await form.locator('[name="channels"]').fill("My business website");
 await form.locator('[name="volume"]').fill("20");
 await form.locator('[name="terms"]').check();await form.getByRole("button",{name:"Save and prepare WhatsApp",exact:true}).click();
 await poll(async()=>!!await db.resellerApplication.findFirst({where:{userId:c.user.id}}));
 await form.getByRole("link",{name:"Send Application via WhatsApp"}).waitFor();
 const link=await form.getByRole("link",{name:"Send Application via WhatsApp"}).getAttribute("href");assert.ok(new URL(link!).searchParams.get("text")!.includes("Casablanca"));
 const app=await db.resellerApplication.findFirstOrThrow({where:{userId:c.user.id}});
 assert.equal(app.status,"PENDING");
 await a.page.goto(base+"/admin/resellers?tab=applications&q="+encodeURIComponent(c.user.email));
 const review=a.page.locator('form').filter({has:a.page.locator('input[name="op"][value="review"]')});
 await review.locator('select[name="status"]').selectOption("APPROVED");await review.locator('[name="notes"]').fill("Private acceptance test note");await review.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerApplication.findUniqueOrThrow({where:{id:app.id}})).status==="APPROVED");
 await c.page.reload();assert.equal(await c.page.getByRole("heading",{name:"Reseller products",exact:true}).count(),0);
 const codeForm=a.page.locator("form").filter({has:a.page.locator('input[name="op"][value="code"]')});
 await codeForm.getByRole("button",{name:"Generate activation code"}).click();
 await codeForm.getByLabel("Activation code",{exact:true}).waitFor();
 const code=await codeForm.getByLabel("Activation code",{exact:true}).inputValue();
 // Exercise the real clipboard API, the local-HTTP fallback, and blocked-copy feedback.
 await a.ctx.grantPermissions(["clipboard-read","clipboard-write"]);
 const copyButton=codeForm.getByRole("button",{name:"Copy",exact:true});
 await copyButton.click();
 await codeForm.getByRole("status").filter({hasText:/^Copied$/}).waitFor();
 assert.equal(await a.page.evaluate(()=>navigator.clipboard.readText()),code);
 await a.page.evaluate(()=>{
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:undefined});
 });
 await copyButton.click();
 await codeForm.getByRole("status").filter({hasText:/^Copied$/}).waitFor();
 await a.page.evaluate(()=>{delete (navigator as unknown as {clipboard?:Clipboard}).clipboard;});
 assert.equal(await a.page.evaluate(()=>navigator.clipboard.readText()),code);
 await a.page.evaluate(`Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:()=>Promise.reject(new Error("Denied"))}});document.execCommand=()=>false;`);
 await copyButton.click();
 await codeForm.getByRole("status").filter({hasText:"Select the value and copy it manually."}).waitFor();
 assert.equal(await codeForm.getByLabel("Activation code",{exact:true}).evaluate((el:HTMLInputElement)=>el.selectionEnd!-el.selectionStart!),code.length);
 for(const theme of ["light","dark"]){
  await a.page.evaluate((value:string)=>{document.documentElement.dataset.storeTheme=value;},theme);
  for(const dir of ["ltr","rtl"]){
   await a.page.evaluate((value:string)=>{document.documentElement.dir=value;},dir);
   for(const width of [320,390,586,768,1024,1440]){
    await a.page.setViewportSize({width,height:900});
    assert.ok(await a.page.evaluate(()=>{
     const header=document.querySelector(".admin-header")!.getBoundingClientRect();
     return [...document.querySelectorAll(".admin-header a,.admin-header button")].every(el=>{
      const r=el.getBoundingClientRect();return !r.width || (r.bottom<=header.bottom+1 && r.left>=-1 && r.right<=innerWidth+1);
     });
    }),`Header bounds: ${theme} ${dir} ${width}`);
   }
  }
 }
 await a.page.evaluate(()=>{document.documentElement.dir="ltr";});
 await a.page.setViewportSize({width:1440,height:1000});

 await a.page.goto(base+"/admin/resellers?tab=products&q="+tag);
 const pricing=a.page.locator("form").filter({has:a.page.locator('input[name="op"][value="pricing"]')});
 await pricing.locator('[name="price"]').fill("61.29");await pricing.locator('[name="enabled"]').check();await pricing.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.product.findUniqueOrThrow({where:{id:productId}})).resellerEnabled);
 await c.page.getByLabel("Activation code",{exact:true}).fill(code);await c.page.getByRole("button",{name:"Activate reseller access"}).click();
 await c.page.getByRole("heading",{name:"Reseller products",exact:true}).waitFor();
 const card=c.page.locator(".product-card").filter({hasText:tag});
 assert.ok((await card.innerText()).includes("61.29"));assert.ok((await card.innerText()).includes("83.27"));
 await card.getByRole("button",{name:"Add to reseller checkout"}).click();
 await c.page.locator("#reseller-checkout").getByRole("button",{name:"Order on WhatsApp"}).click();
 await c.page.locator("dialog").getByRole("button",{name:/CIH Bank/}).click();
 let wa="";await c.page.route("https://wa.me/**",async (route:{request:()=>{url:()=>string};fulfill:(options:{status:number;body:string})=>Promise<void>})=>{wa=route.request().url();await route.fulfill({status:200,body:"WhatsApp handoff intercepted for local testing"});});
 await c.page.locator("dialog").getByRole("button",{name:"Continue on WhatsApp"}).click();
 await poll(async()=>!!wa); await c.page.waitForURL(/wa.me/);
 assert.ok(new URL(wa).searchParams.get("text")!.includes("61.29 MAD"));
 const order=await db.order.findFirstOrThrow({where:{userId:c.user.id,reseller:true}});assert.equal(order.totalMinor,6129);assert.equal(order.paidAt,null);
 await c.page.goto(base+"/reseller");
 await c.page.getByRole("button",{name:"Review these products again"}).click();
 assert.ok((await c.page.locator("#reseller-checkout").innerText()).includes(tag));
 for(const locale of ["en","fr","ar","ma"]){
  await c.ctx.addCookies([{name:"ai-store-locale",value:locale,url:base}]);
  await c.page.goto(base+"/reseller");
  assert.equal(await c.page.locator("html").getAttribute("dir"),["ar","ma"].includes(locale)?"rtl":"ltr");
  for(const theme of ["light","dark"]){
   await c.page.evaluate((theme:string)=>{localStorage.setItem("ai-store-theme",theme);document.documentElement.dataset.storeTheme=theme;},theme);
   for(const width of [320,375,390,430,768,1024,1440,1920]){
    await c.page.setViewportSize({width,height:900});
    assert.ok(await c.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),locale+" "+theme+" "+width+" overflow");
   }
  }
 }
 await c.ctx.addCookies([{name:"ai-store-locale",value:"en",url:base}]);
 await c.page.goto(base+"/reseller");await c.page.setViewportSize({width:390,height:844});
 await mkdir(join(process.cwd(),"coverage","reseller"),{recursive:true});
 for(const theme of ["dark","light"]){await c.page.evaluate((theme:string)=>{document.documentElement.dataset.storeTheme=theme;localStorage.setItem("ai-store-theme",theme);},theme);await c.page.screenshot({path:join(process.cwd(),"coverage","reseller",theme+".png"),fullPage:true});}
 for(const tab of ["overview","applications","members","codes","products","orders","settings"]){
  await a.page.goto(base+"/admin/resellers?tab="+tab);
  await a.page.locator(".reseller-section-header h2:visible").waitFor();
  for(const theme of ["light","dark"]){
   await a.page.evaluate((theme:string)=>{document.documentElement.dataset.storeTheme=theme;},theme);
   for(const width of [320,390,1440]){await a.page.setViewportSize({width,height:900});assert.ok(await a.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Admin overflow "+tab+" "+theme+" "+width);}
   if(tab==="codes"){await a.page.screenshot({path:join(process.cwd(),"coverage","reseller","admin-"+theme+".png"),fullPage:true});}
  }
 }

 await a.page.goto(base+"/admin/resellers?tab=orders&q="+encodeURIComponent(c.user.email));
 const paid=a.page.locator("form").filter({has:a.page.locator('input[name="op"][value="paid"]')});
 await paid.locator('[name="paid"]').check();await paid.locator('[name="confirm"]').check();
 await paid.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>!!(await db.order.findUniqueOrThrow({where:{id:order.id}})).paidAt);
 await a.page.goto(base+"/admin/resellers?tab=settings");
 const settings=a.page.locator("form").filter({has:a.page.locator('input[name="op"][value="settings"]')});
 settingsTouched=true;
 await settings.locator('[name="en.title"]').fill("Test reseller program");
 await settings.locator('[name="applicationsEnabled"]').uncheck();
 await settings.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>!!await db.resellerSettings.findUnique({where:{id:"program"}}));
 await g.goto(base+"/reseller");await g.getByRole("heading",{name:"Test reseller program",exact:true}).waitFor();
 await settings.locator('[name="enabled"]').uncheck();await settings.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerSettings.findUniqueOrThrow({where:{id:"program"}})).enabled===false);
 await c.page.reload();assert.equal(await c.page.getByRole("heading",{name:"Reseller products",exact:true}).count(),0);
 await settings.locator('[name="enabled"]').check();await settings.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerSettings.findUniqueOrThrow({where:{id:"program"}})).enabled===true);
 await a.page.goto(base+"/admin/resellers?tab=members&q="+encodeURIComponent(c.user.email));
 const member=a.page.locator("form").filter({has:a.page.locator('input[name="op"][value="member"]')});await member.locator('[name="status"]').selectOption("SUSPENDED");await member.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerMembership.findUniqueOrThrow({where:{userId:c.user.id}})).status==="SUSPENDED");
 await c.page.reload();assert.equal(await c.page.getByRole("heading",{name:"Reseller products",exact:true}).count(),0);
 await c.page.getByRole("heading",{name:"Reseller order history",exact:true}).waitFor();
 await member.locator('[name="status"]').selectOption("ACTIVE");await member.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerMembership.findUniqueOrThrow({where:{userId:c.user.id}})).status==="ACTIVE");
 await c.page.reload();await c.page.getByRole("heading",{name:"Reseller products",exact:true}).waitFor();
 await member.locator('[name="status"]').selectOption("REVOKED");await member.getByRole("button",{name:"Save changes",exact:true}).click();
 await poll(async()=>(await db.resellerMembership.findUniqueOrThrow({where:{userId:c.user.id}})).status==="REVOKED");
 await c.page.reload();assert.equal(await c.page.getByRole("heading",{name:"Reseller products",exact:true}).count(),0);
 assert.equal((await db.user.findUniqueOrThrow({where:{id:c.user.id}})).role,"CUSTOMER");
 await a.page.goto(base+"/admin/users");
 const userRow=a.page.locator("tr").filter({hasText:c.user.email});await userRow.getByRole("link",{name:/REVOKED/}).waitFor();

 await g.goto(base+"/products");assert.ok(!(await g.content()).includes('"resellerPriceMinor"'));
 assert.equal(errors.length,0,errors.join("\n"));
 console.log("PASS: guest access, real application/review/code/pricing/activation/WhatsApp flows, history, suspension, 64 theme-language-width checks, 7 admin tabs on mobile/desktop, no page errors.");
}finally{
 await browser.close();
 if(settingsTouched){if(originalSettings){const {id,...data}=originalSettings;await db.resellerSettings.upsert({where:{id},create:{...originalSettings,content:originalSettings.content??Prisma.JsonNull},update:{...data,content:data.content??Prisma.JsonNull}});}else await db.resellerSettings.deleteMany({where:{id:"program"}});}
 await db.order.deleteMany({where:{userId:{in:ids}}});
 await db.resellerCode.deleteMany({where:{userId:{in:ids}}});
 await db.resellerApplication.deleteMany({where:{userId:{in:ids}}});
 await db.resellerMembership.deleteMany({where:{userId:{in:ids}}});
 await db.resellerAudit.deleteMany({where:{actorId:{in:ids}}});
 await db.user.deleteMany({where:{id:{in:ids}}});
 if(productId)await db.product.delete({where:{id:productId}});
 if(categoryId)await db.category.delete({where:{id:categoryId}});
 await db.$disconnect();
}


}
main().catch(e=>{console.error(e);process.exitCode=1;});
