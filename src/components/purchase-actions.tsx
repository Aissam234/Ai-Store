"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { T, useLocale } from "@/components/locale-provider";
import { localizeProduct } from "@/i18n/config";
import type { Product } from "@/types/catalog";
import { Icon } from "./icon";
import { useCart } from "./cart-provider";
import { PaymentOrderButton } from "./payment-order-button";

// Only animate a successful local addition. Hydration, restored drafts and other tabs stay quiet.
function flyToCart(button: HTMLButtonElement) {
  const bag = document.querySelector<HTMLElement>(".site-header .cart-link");
  if (!bag || !button.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = button.getBoundingClientRect();
  const to = bag.getBoundingClientRect();
  if (!to.width || to.bottom < 0 || to.top > innerHeight || !from.width) return;

  const token = document.createElement("span");
  token.className = "cart-flight";
  token.setAttribute("aria-hidden", "true");
  const artwork = button.closest(".product-detail")?.querySelector(".image-ready, .product-symbol svg");
  const image = artwork ?? button.querySelector("svg");
  if (image) token.append(image.cloneNode(true));
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - x;
  const dy = to.top + to.height / 2 - y;
  token.style.left = x + "px";
  token.style.top = y + "px";
  document.body.append(token);
  const flight = token.animate([
    { transform: "scale(.4)", opacity: 0 },
    { transform: `translate(${dx*.04}px,${dy*.21}px) scale(1.12) rotate(-9deg)`, opacity: 1, offset: .26 },
    { transform: `translate(${dx*.65}px,${dy*.87}px) scale(.8) rotate(7deg)`, opacity: 1, offset: .78 },
    { transform: `translate(${dx}px,${dy}px) scale(.18)`, opacity: 0 }
  ], { duration: 720, easing: "cubic-bezier(.23,.58,.38,.98)" });
  const pulse = bag.animate([
    { scale: 1 }, { scale: 1.16, offset: .4 }, { scale: 1 }
  ], { duration: 370, delay: 600, easing: "ease-out" });
  flight.onfinish = () => token.remove();
  return () => {
    flight.cancel();
    pulse.cancel();
    token.remove();
  };
}

export function PurchaseActions({ product: sourceProduct }: { product: Product }) {
  const { locale, t } = useLocale();
  const product = localizeProduct(sourceProduct, locale);
  const cart = useCart();
  const added = cart.ids.includes(product.id);
  const pending = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const button = pending.current;
    pending.current = null;
    if (button && added) return flyToCart(button);
  }, [added, product.id]);

  return <>
    <div className="purchase-actions">
      <PaymentOrderButton products={[sourceProduct]}/>
      <button className="button secondary" disabled={!cart.ready || added} onClick={event => {
        pending.current = event.currentTarget;
        cart.add(product.id);
      }}>
        {added ? <><Icon name="check"/> <T text="Added to cart"/></> : t("Add to cart")}
      </button>
    </div>
    <p className="small" aria-live="polite">
      {(cart.notice && t(cart.notice)) || (added
        ? <Link href="/cart"><T text="View your cart"/> <Icon name="right"/></Link>
        : t("We confirm availability and purchase details personally on WhatsApp."))}
    </p>
  </>;
}
