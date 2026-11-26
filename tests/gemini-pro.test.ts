import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localizeProduct, locales, direction } from "../src/i18n/config";
import { whatsappOrderUrl } from "../src/lib/whatsapp";

test("Gemini Pro is a separate inactive 79 MAD annual offer with localized delivery and warranty", () => {
  const sql = readFileSync("prisma/migrations/20261126190000_gemini_pro_annual/migration.sql", "utf8");
  const descriptions = Array.from(sql.matchAll(/'((?:[^']|'')*)'/g), m => m[1].replaceAll("''", "'")).filter(s => s.length > 150);
  assert.equal(descriptions.length, 4);
  const [descriptionEn, descriptionFr, descriptionAr, descriptionMa] = descriptions;
  const product = { name: "Gemini Pro", nameEn: "Gemini Pro", nameFr: "Gemini Pro", nameAr: "جيميناي برو", nameMa: "جيميناي برو", price: 79, durationMonths: 12, description: descriptionEn, descriptionEn, descriptionFr, descriptionAr, descriptionMa, fullDescription: descriptionEn };
  assert.match(sql, /7900, 12, '', false, 'AVAILABLE'/);
  assert.match(sql, /NULL, NULL, NULL, false, false, false/);
  assert.match(sql, /'offer-gemini-pro-annual', 'gemini-pro-12-months'/);
  assert.match(sql, /ON CONFLICT DO NOTHING/);
  assert.doesNotMatch(sql, /UPDATE |DELETE FROM |ALTER TABLE |offer-google-ai-pro/);
  for (const locale of locales) {
    const localized = localizeProduct(product, locale);
    assert.equal(localized.description, descriptions[locales.indexOf(locale)]);
    assert.equal(localized.fullDescription, localized.description);
    assert.ok(localized.description.length <= 500);
    assert.match(localized.description, /12/);
    assert.match(localized.description, /Gmail/);
    assert.match(localized.description, /warranty|garantie|ضمان/);
    assert.equal(direction(locale), locale === "ar" || locale === "ma" ? "rtl" : "ltr");
    const message = new URL(whatsappOrderUrl([product], locale, "CIH Bank")).searchParams.get("text")!;
    assert.ok(message.includes(localized.name));
    assert.ok(message.includes("79.00 MAD"));
    assert.ok(message.includes("CIH Bank"));
  }
});
