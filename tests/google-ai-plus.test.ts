import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localizeProduct, locales, direction } from "../src/i18n/config";
import { offerDetails } from "../src/lib/offer-details";
import { whatsappOrderUrl } from "../src/lib/whatsapp";

test("Google AI Plus keeps its independent annual price, localized Gmail invitation and empty images", () => {
  const sql = readFileSync("prisma/migrations/20261127090000_google_ai_plus/migration.sql", "utf8");
  const descriptions = Array.from(sql.matchAll(/'((?:[^']|'')*)'/g), m => m[1].replaceAll("''", "'")).filter(s => s.length > 150);
  assert.equal(descriptions.length, 4);
  const [descriptionEn, descriptionFr, descriptionAr, descriptionMa] = descriptions;
  const product = { name: "Google AI Plus", nameEn: "Google AI Plus", nameFr: "Google AI Plus", nameAr: "جوجل إيه آي بلس", nameMa: "گوگل إيه آي بلس", price: 59, durationMonths: 12, activation: "Invitation to your personal Gmail", description: descriptionEn, descriptionEn, descriptionFr, descriptionAr, descriptionMa, fullDescription: descriptionEn };
  assert.match(sql, /5900, 12, 'Invitation to your personal Gmail', '', true, 'AVAILABLE'/);
  assert.match(sql, /NULL, NULL, NULL, false, false, false/);
  assert.match(sql, /'offer-google-ai-plus-annual', 'google-ai-plus-12-months'/);
  assert.match(sql, /ON CONFLICT DO NOTHING/);
  assert.doesNotMatch(sql, /UPDATE |DELETE FROM |ALTER TABLE |offer-google-ai-pro/);
  for (const locale of locales) {
    const localized = localizeProduct(product, locale);
    assert.equal(localized.description, descriptions[locales.indexOf(locale)]);
    assert.equal(localized.fullDescription, localized.description);
    assert.ok(localized.description.length <= 500);
    assert.match(localized.description, /12/);
    assert.match(localized.description, /Gmail/);
    assert.match(localized.description, /invitation|دعوة/);
    const details = offerDetails(product, locale);
    assert.equal(details.length, 2);
    assert.match(details[1].value, /Gmail/);
    if (locale !== "en") assert.notEqual(details[1].value, product.activation);
    assert.equal(direction(locale), locale === "ar" || locale === "ma" ? "rtl" : "ltr");
    const message = new URL(whatsappOrderUrl([product], locale, "CIH Bank")).searchParams.get("text")!;
    assert.ok(message.includes(localized.name));
    assert.ok(message.includes("59.00 MAD"));
    assert.ok(message.includes("CIH Bank"));
  }
});
