import { SurfaceCard } from "@/components/surface-motion";
import { Suspense } from "react";
import { CategorySkeleton } from "@/components/skeleton";
import { pageMetadata } from "@/i18n/server";
import { T } from "@/components/locale-provider";
import { Icon, SymbolIcon } from "@/components/icon";
import { getCategories } from "@/server/catalog";
import { PageIntro } from "@/components/ui";
export async function generateMetadata() { return pageMetadata("Categories"); }
export default function CategoriesPage() { return <div className="container page-space"><PageIntro eyebrow="FIND YOUR FOCUS" title="Browse by category"><T text="Choose a category to see its available products."/></PageIntro><Suspense fallback={<CategorySkeleton page/>}><CategoryCollection/></Suspense></div>; }


async function CategoryCollection() { const categories = (await getCategories()).filter(category => category.productCount > 0); return <div className="category-grid category-page">{categories.map(c => <SurfaceCard key={c.id} href={`/products?category=${encodeURIComponent(c.name)}`} className="category-card"><span className="category-symbol"><SymbolIcon symbol={c.symbol}/></span><small>{c.productCount} <T text="DIGITAL PRODUCTS"/></small><h2>{<T text={c.name}/>} <span><Icon name="arrow"/></span></h2><p>{<T text={c.description}/>}</p><span className="text-link"><T text="Explore collection"/> <Icon name="right"/></span></SurfaceCard>)}</div>; }
