import { ServicesPreview } from "@/components/services-preview";
import { SurfaceCard } from "@/components/surface-motion";
import { Suspense } from "react";
import { ProductGridSkeleton, CategorySkeleton } from "@/components/skeleton";
import { T } from "@/components/locale-provider";
import { BrandShowcase } from "@/components/brand-showcase";
import { Icon, SymbolIcon } from "@/components/icon";
import Link from "next/link";
import { getCategories, getProducts } from "@/server/catalog";
import { faqs } from "@/data/faqs";
import { store } from "@/config/store";
import { ProductCard, FaqList } from "@/components/ui";
export default function Home() {
 const contact = `https://wa.me/${store.whatsappNumber}`;
 return <>
  <BrandShowcase/>
  <section className="container section" id="collection"><div className="section-heading"><div><span className="eyebrow"><T text="EXPLORE / THE COLLECTION"/></span><h2><T text="All products"/></h2><p><T text="Find the tools that fit the way you work and create."/></p></div><Link className="text-link" href="/products"><T text="Search products"/> <Icon name="search"/></Link></div><Suspense fallback={<ProductGridSkeleton/>}><HomeProducts/></Suspense></section>
  <ServicesPreview/>
  <section className="container section category-section"><div className="section-heading"><div><span className="eyebrow"><T text="MADE FOR YOUR WORLD"/></span><h2><T text="Find your focus."/></h2></div><Link className="text-link" href="/categories"><T text="Explore categories"/> <Icon name="arrow"/></Link></div><Suspense fallback={<CategorySkeleton/>}><HomeCategories/></Suspense></section>
  <section className="container section" id="why-us"><div className="manifesto"><SurfaceCard className="why-story"><span className="eyebrow"><T text="WHY"/> {store.name}?</span><h2><T text="Digital products."/><br/><span className="why-emphasis"><T text="Human connection."/></span></h2><p><T text="Choosing the right tool shouldn’t be complicated. Get clear information and personal help, from your first question to your purchase."/></p><a className="text-link" href={contact} target="_blank" rel="noopener noreferrer"><T text="Let’s find your fit"/> <Icon name="arrow"/></a></SurfaceCard><div className="benefit-list">{[["◇","Clear pricing","See prices in MAD and original prices when a discount is available."],["↗","Personal WhatsApp support","Ask about compatibility, contents and terms before you decide."],["✓","A simple next step","Send your selection. Confirm availability and delivery with us personally."]].map(([icon,title,body]) => <div key={title}><span><SymbolIcon symbol={icon}/></span><div><h3>{<T text={title}/>}</h3><p>{<T text={body}/>}</p></div></div>)}</div></div></section>
  <Suspense fallback={<section className="container section"><ProductGridSkeleton count={3} three/></section>}><Offers/></Suspense>
  <section className="container section process-section"><div className="section-heading"><div><span className="eyebrow"><T text="ORDER / WHATSAPP"/></span><h2><T text="How to order"/></h2></div></div><div className="three-column">{[["01","Find your fit","Explore the collection, compare details and choose a product."],["02","Start a conversation","Tap Order on WhatsApp. Your product and price are included."],["03","Confirm with us","We agree on availability, purchase terms and delivery before you pay."]].map(([number,title,body]) => <div className="process" key={number}><span>{number}</span><h3>{<T text={title}/>}</h3><p>{<T text={body}/>}</p></div>)}</div></section>
  <section className="container section faq-preview"><div><span className="eyebrow"><T text="Support"/></span><h2><T text="Frequently asked questions"/></h2><Link className="text-link" href="/faq"><T text="All questions"/> <Icon name="arrow"/></Link></div><FaqList items={faqs.slice(0,4)}/></section>

 </>;
}

async function HomeProducts() { const products = await getProducts(); const contact = `https://wa.me/${store.whatsappNumber}`; return <>{products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className="empty-state"><h3><T text="A new collection is on its way."/></h3><p><T text="Talk to us about the digital product you’re looking for."/></p><a className="button primary" href={contact}><T text="Ask on WhatsApp"/> <Icon name="arrow"/></a></div>}</>; }
async function HomeCategories() { const categories = (await getCategories()).filter(category => category.productCount > 0); return <div className="category-grid">{categories.map((category) => <SurfaceCard key={category.id} href={`/products?category=${encodeURIComponent(category.name)}`} className="category-card"><span className="category-symbol"><SymbolIcon symbol={category.symbol}/></span><h3>{<T text={category.name}/>}<span><Icon name="arrow"/></span></h3><p>{<T text={category.description}/>}</p></SurfaceCard>)}</div>; }
async function Offers() { const products = await getProducts(); const offers = products.filter(p => p.oldPrice !== undefined && p.oldPrice > p.price).slice(0,3); return <>{offers.length > 0 && <section className="container section offers-section" id="offers"><div className="section-heading"><div><span className="eyebrow"><T text="MORE VALUE / SAME AMBITION"/></span><h2><T text="A good time to upgrade."/></h2><p><T text="Current offers from the collection. No countdowns. Just clear prices."/></p></div><Link className="text-link" href="/products?offers=1"><T text="View offers"/> <Icon name="arrow"/></Link></div><div className="product-grid three">{offers.map(product => <ProductCard key={product.id} product={product}/>)}</div></section>}</>; }
