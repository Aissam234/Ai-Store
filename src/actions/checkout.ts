"use server";
import { Prisma } from "@/generated/prisma/client";
import { getCurrentUser } from "@/server/auth";
import { getDb } from "@/server/db";
import { consumeLimit } from "@/server/rate-limit";
import { checkoutSchema, idSchema } from "@/lib/validation";
import { calculateOrder } from "@/lib/order-pricing";
import { store } from "@/config/store";
import { revalidatePath } from "next/cache";

export type CheckoutResult = { error: string; loginRequired?: boolean } | { orderId: string; totalMinor: number; currency: string };
export async function createCheckoutDraft(input: unknown): Promise<CheckoutResult> {
  const parsed = checkoutSchema.pick({ ids: true, idempotencyKey: true }).strict().or(checkoutSchema).safeParse(input);
  if (!parsed.success) return { error: "Please review your cart and try again." };
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in to save an unpaid checkout draft. Your cart will stay saved.", loginRequired: true };
  const data = parsed.data;
  try {
    if (!await consumeLimit("checkout", user.id, 20, 60)) return { error: "Please wait a minute before trying again." };
    const db = getDb();
    const unique = { userId_idempotencyKey: { userId: user.id, idempotencyKey: data.idempotencyKey } };
    const result = await db.$transaction(async tx => {
      const previous = await tx.order.findUnique({ where: unique });
      if (previous && !previous.reseller) return previous;
      if (previous) throw new Error("Wrong order type");
      const products = await tx.product.findMany({ where: { id: { in: data.ids }, active: true }, select: { id: true, name: true, slug: true, priceMinor: true, active: true } });
      const { totalMinor, items } = calculateOrder(data.ids, products);
      return tx.order.create({ data: {
        userId: user.id, idempotencyKey: data.idempotencyKey, status: "DRAFT", currency: store.currency,
        customerName: user.name, customerEmail: user.email,
        company: ("company" in data && data.company) || null, totalMinor, items: { create: items },
      } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    revalidatePath("/account"); revalidatePath("/admin"); revalidatePath("/admin/orders");
    return { orderId: result.id, totalMinor: result.totalMinor, currency: result.currency };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
      const previous = await getDb().order.findUnique({ where: { userId_idempotencyKey: { userId: user.id, idempotencyKey: data.idempotencyKey } } });
      if (previous && !previous.reseller) return { orderId: previous.id, totalMinor: previous.totalMinor, currency: previous.currency };
    }
    return { error: "Could not save this draft. A product may have changed or become unavailable. Refresh your cart and try again. No payment was taken." };
  }
}

export async function resumeDraft(id: string) {
  const user = await getCurrentUser();
  if (!user || !idSchema.safeParse(id).success) return null;
  const draft = await getDb().order.findFirst({
    where: { id, userId: user.id, status: "DRAFT", reseller: false, paidAt: null },
    select: { items: { select: { product: { select: { id: true, active: true } } } } },
  });
  if (!draft) return null;
  const ids = draft.items.flatMap(({ product }) => product?.active ? [product.id] : []);
  return { ids, skipped: ids.length < draft.items.length };
}

export async function deleteDraft(id: string) {
  const user = await getCurrentUser();
  if (!user || !idSchema.safeParse(id).success) return false;
  const result = await getDb().order.deleteMany({ where: { id, userId: user.id, status: "DRAFT", reseller: false, paidAt: null } });
  revalidatePath("/account");
  revalidatePath("/admin/orders");
  return result.count === 1;
}
