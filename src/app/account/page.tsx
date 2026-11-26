import { GoogleButton } from "@/components/google-button";
import { PanelSkeleton } from "@/components/skeleton";
import { pageMetadata } from "@/i18n/server";
import { T } from "@/components/locale-provider";
import { Icon } from "@/components/icon";
import Link from "next/link";
import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { DraftActions } from "@/components/draft-controls";
import { SignOutButton } from "@/components/sign-out-button";
import "./account-profile.css";
import { formatPrice } from "@/config/store";
export async function generateMetadata() { return pageMetadata("Your account"); }
async function AccountContent() {
  const user = await requireUser();
  const google = process.env.GOOGLE_CLIENT_ID && await getDb().user.findUnique({ where: { id: user.id }, select: { googleSub: true } });
  const orders = await getDb().order.findMany({ where: { userId: user.id, status: "DRAFT", reseller: false }, orderBy: { createdAt: "desc" }, take: 50, include: { items: true } });
  return <><PageIntro eyebrow="YOUR ACCOUNT" title="Welcome, {name}." values={{name:user.name}}><T text="Your profile and your latest 50 unpaid checkout drafts."/></PageIntro><section className="panel account-profile" aria-labelledby="profile-name">
    <div className="profile-identity">
      <span className="profile-avatar" aria-hidden="true"><Icon name="account"/></span>
      <div className="profile-details">
        <h2 id="profile-name"><bdi>{user.name}</bdi></h2>
        <p><bdi>{user.email}</bdi></p>
        <span className="badge"><T text={user.role}/></span>
      </div>
    </div>
    <div className="profile-actions">
      {user.role === "ADMIN" && <Link className="button secondary" href="/admin"><T text="Open administration"/> <Icon name="arrow"/></Link>}
      <Link className="button secondary" href="/reseller"><T text="Reseller Area"/></Link><SignOutButton/>
    </div>
  </section>{google && !google.googleSub && process.env.GOOGLE_CLIENT_ID && <GoogleButton clientId={process.env.GOOGLE_CLIENT_ID} mode="link"/>}<section className="section"><div className="section-heading"><h2><T text="Your checkout drafts"/></h2><Link className="text-link" href="/cart"><T text="View your cart"/> <Icon name="right"/></Link></div>{orders.length ? <div className="admin-stack">{orders.map(order => <article className="panel" key={order.id}><div className="section-heading"><div><span className="eyebrow">{order.createdAt.toISOString().slice(0, 10)}</span><h3 className="break-word"><T text="Draft"/> {order.id}</h3></div><span className="badge"><T text="Unpaid ·"/> {<T text={order.status}/>}</span></div><ul className="feature-list">{order.items.map(item => <li key={item.id}><bdi>{item.productName}</bdi><span>{formatPrice(item.unitPriceMinor / 100)}</span></li>)}</ul><p><strong>{formatPrice(order.totalMinor / 100)}</strong> <T text="· No payment collected. This draft does not grant access to downloads."/></p><DraftActions id={order.id}/></article>)}</div> : <div className="empty-state"><h2><T text="Nothing here just yet."/></h2><p><T text="Your saved checkout drafts will appear here."/></p><Link href="/products" className="button primary"><T text="Explore products"/> <Icon name="arrow"/></Link></div>}</section></>;
}
export default function AccountPage() { return <div className="container page-space"><Suspense fallback={<PanelSkeleton/>}><AccountContent/></Suspense></div>; }
