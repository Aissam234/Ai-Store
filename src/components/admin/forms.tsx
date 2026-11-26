"use client";
import Image from "next/image";
import { imageInputHint, imageSelectionError, prepareProductImages } from "./prepare-product-images";
import { saveProductWithFeedback } from "@/lib/product-save-feedback";
import { ThemeImageUpload } from "./theme-image-upload";
import { startTransition, useActionState, useEffect, useState } from "react";
import { saveProduct, saveCategory, deleteRecord, toggleProduct } from "@/actions/admin";
import type { ActionState } from "@/lib/validation";

import type { ProductTranslations } from "@/i18n/config";
import { locales, localeLabels, htmlLanguage, direction } from "@/i18n/config";
export type ProductFormValue = ProductTranslations & {
  durationMonths?: number | null; apiCreditUsd?: number | null; activation?: string | null;
  resellerPrice?: string; resellerEnabled?: boolean;
  oldPrice?: string; imageUrl?: string; imageDarkUrl?: string; imageLightUrl?: string;
  id: string; name: string; slug: string; categoryId: string; description: string;
  fullDescription: string; price: string; badge: string; featured: boolean; active: boolean;
  released: string; symbol: string; color: string; features: string; format: string;
  availability: "AVAILABLE" | "LIMITED" | "ASK_AVAILABILITY";
};
export type CategoryFormValue = { id: string; name: string; slug: string; description: string; symbol: string };
function Feedback({ state }: { state: ActionState }) { return state.error ? <p className="form-error" role="alert">{state.error}</p> : null; }
export function ProductForm({ product, categories }: { product?: ProductFormValue; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState((previous: ActionState, form: FormData) => saveProductWithFeedback(async (prior, data) => {
    const error = await prepareProductImages(data);
    if (error) return { error };
    return saveProduct(product?.id || null, prior, data);
  }, previous, form), {});
  const [preview, setPreview] = useState(product?.imageUrl || "");
  useEffect(() => () => { if (preview.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  return <form action={action} className="form product-editor-form" onSubmit={event => { event.preventDefault(); if (pending) return; const form = new FormData(event.currentTarget); startTransition(() => action(form)); }}>
    <div className="editor-section-heading"><span>01 / MEDIA</span><h2>Product pictures</h2><p>Upload or replace the picture shown in your storefront. Changes go live when you save.</p></div>
    <label>Default / fallback image <span className="muted">(optional · {imageInputHint})</span><input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0]; event.target.setCustomValidity(imageSelectionError(file)); if (!event.target.reportValidity()) return; if (preview.startsWith("blob:")) URL.revokeObjectURL(preview); setPreview(file ? URL.createObjectURL(file) : product?.imageUrl || ""); }}/></label>
    {preview ? <div className="upload-preview"><Image unoptimized width={360} height={240} src={preview} alt="Selected product image"/></div> : <div className="upload-empty"><span>No picture selected</span><p>Your product will use its fallback artwork until you upload a picture.</p></div>}
    {product?.imageUrl && <label className="checkbox-row"><input type="checkbox" name="removeImage"/> Remove current image (a new upload takes priority)</label>}
    <p className="small">Optional theme images switch automatically with the store theme. If a theme image is missing, the default image above is used.</p>
    <div className="form-row"><ThemeImageUpload theme="Dark" src={product?.imageDarkUrl}/><ThemeImageUpload theme="Light" src={product?.imageLightUrl}/></div>
    <div className="editor-section-heading"><span>02 / PRODUCT</span><h2>Name, pricing & visibility</h2><p>Set the details customers see on your product card.</p></div>
    <div className="form-row"><label>Product name<input name="name" defaultValue={product?.name} required minLength={2} maxLength={120}/></label><label>URL slug<input name="slug" defaultValue={product?.slug} placeholder="Generated from name" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100}/></label></div>
    <div className="form-row"><label>Category<select name="categoryId" defaultValue={product?.categoryId || categories[0]?.id} required>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label>Price in MAD<input name="price" inputMode="decimal" defaultValue={product?.price} required placeholder="490.00" pattern="(0|[1-9][0-9]{0,5})(\.[0-9]{1,2})?"/></label></div>
    <div className="form-row"><label>Reseller price in MAD (optional)<input name="resellerPrice" inputMode="decimal" defaultValue={product?.resellerPrice} pattern="(0|[1-9][0-9]{0,5})(\.[0-9]{1,2})?"/></label><label className="checkbox-row"><input name="resellerEnabled" type="checkbox" defaultChecked={product?.resellerEnabled}/> Available for resellers</label></div>
    <div className="form-row"><label>Duration (months, optional)<input name="durationMonths" type="number" min="1" max="1200" step="1" defaultValue={product?.durationMonths ?? ""}/><span className="muted">12 months = 1 year; 36 months = 3 years</span></label><label>API package value (USD, optional)<input name="apiCreditUsd" type="number" min="1" max="1000000" step="1" defaultValue={product?.apiCreditUsd ?? ""}/></label></div>
    <label>Activation (optional)<input name="activation" maxLength={120} defaultValue={product?.activation ?? ""} placeholder="Via invitation"/></label>
    <label>Short description<textarea name="description" defaultValue={product?.description} required minLength={10} maxLength={500} rows={3}/></label>
    <section className="product-translations"><div className="editor-section-heading"><h2>Product translations</h2><p>Optional. Missing translations use English, then the original product fields above.</p></div>{locales.map(locale => { const suffix = {en:"En",fr:"Fr",ar:"Ar",ma:"Ma"}[locale] as "En" | "Fr" | "Ar" | "Ma"; return <fieldset key={locale} className="translation-group"><legend>{localeLabels[locale]}</legend><label>Product name<input lang={htmlLanguage(locale)} dir={direction(locale)} name={`name${suffix}`} defaultValue={product?.[`name${suffix}`] || ""} maxLength={120}/></label><label>Short description<textarea lang={htmlLanguage(locale)} dir={direction(locale)} name={`description${suffix}`} defaultValue={product?.[`description${suffix}`] || ""} maxLength={500} rows={3}/></label></fieldset>; })}</section>
    <div className="form-row"><label>Old price in MAD (optional)<input name="oldPrice" inputMode="decimal" defaultValue={product?.oldPrice} placeholder="Before discount" pattern="(0|[1-9][0-9]{0,5})(\.[0-9]{1,2})?"/></label><label>Badge (optional)<input name="badge" defaultValue={product?.badge} list="product-badges" maxLength={40}/><datalist id="product-badges"><option value="Best Seller"/><option value="Promo"/><option value="New"/></datalist></label></div>
    <div className="form-row"><label>Availability<select name="availability" defaultValue={product?.availability || "AVAILABLE"}><option value="AVAILABLE">Available now</option><option value="LIMITED">Limited availability</option><option value="ASK_AVAILABILITY">Confirm availability</option></select></label></div>
    <div className="checkbox-row"><label><input type="checkbox" name="active" defaultChecked={product?.active ?? true}/> Active — visible in the storefront</label></div>
    <details className="product-options" open><summary>03 / Full description, features & presentation</summary><p className="editor-help">These details appear on the product page. You can edit every field below.</p>
    <label>Full description<textarea name="fullDescription" defaultValue={product?.fullDescription} minLength={10} maxLength={10000} rows={6}/></label>
    <label>Features <span className="muted">(one per line, up to 20)</span><textarea name="features" defaultValue={product?.features || ""} maxLength={5000} rows={5}/></label>
    <div className="form-row"><label>File formats<input name="format" defaultValue={product?.format || "Digital product"} required maxLength={80}/></label></div>
    <div className="form-row"><label>Visual symbol<input name="symbol" defaultValue={product?.symbol || "✳"} required maxLength={12}/></label><label>Color<select name="color" defaultValue={product?.color || "mint"}>{["mint", "violet", "peach", "blue"].map(color => <option key={color}>{color}</option>)}</select></label></div>
    <label>Release date<input name="released" type="date" defaultValue={product?.released || new Date().toISOString().slice(0, 10)} required/></label>
    <div className="checkbox-row"><label><input type="checkbox" name="featured" defaultChecked={product?.featured}/> Featured product</label></div></details>
    <Feedback state={state}/><div className="editor-save-row"><p>Save to update the live storefront.</p><button className="button primary" disabled={pending || !categories.length}>{pending ? "Saving…" : product ? "Save changes →" : "Create product →"}</button></div>
  </form>;
}
export function CategoryForm({ category }: { category?: CategoryFormValue }) {
  const [state, action, pending] = useActionState(saveCategory.bind(null, category?.id || null), {});
  return <form action={action} className="form"><label>Category name<input name="name" defaultValue={category?.name} required minLength={2} maxLength={80}/></label><label>URL slug<input name="slug" defaultValue={category?.slug} required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*"/></label><label>Description<textarea name="description" defaultValue={category?.description} required minLength={5} maxLength={500} rows={4}/></label><label>Visual symbol<input name="symbol" defaultValue={category?.symbol || "✳"} required maxLength={12}/></label><Feedback state={state}/><button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save category →"}</button></form>;
}
export function DeleteForm({ kind, id }: { kind: "product" | "category"; id: string }) {
  const [state, action, pending] = useActionState(deleteRecord.bind(null, kind, id), {});
  return <details className="delete-panel"><summary>Delete this {kind}</summary><form action={action} className="form"><p className="small">{kind === "product" ? "This permanently removes the product from the catalog. Existing order snapshots are preserved. To temporarily hide it, turn off storefront visibility instead." : "A category can only be deleted after its products have been reassigned or removed."}</p><div className="checkbox-row"><label><input name="confirm" type="checkbox" required/> I want to permanently delete this {kind}.</label></div><Feedback state={state}/><button className="button danger" disabled={pending}>{pending ? "Deleting…" : `Delete ${kind}`}</button></form></details>;
}

export function ProductToggle({ id, active }: { id: string; active: boolean }) {
  const [state, action, pending] = useActionState(toggleProduct.bind(null, id, !active), {});
  return <form action={action}><button className="text-button" disabled={pending}>{pending ? "Updating…" : active ? "Disable" : "Enable"}</button><Feedback state={state}/><span className="sr-only" role="status">{state.success}</span></form>;
}
