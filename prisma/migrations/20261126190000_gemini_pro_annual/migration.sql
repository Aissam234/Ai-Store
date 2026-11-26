BEGIN;

-- Add a separate unpublished offer. Reruns preserve all subsequent Admin edits.
INSERT INTO "Category" ("id", "slug", "name", "description", "symbol", "updatedAt")
VALUES ('category-ai-gemini', 'ai-automation', 'AI & automation', 'AI tools and API packages.', '✳', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO "Product" (
  "id", "slug", "name", "nameEn", "nameFr", "nameAr", "nameMa",
  "description", "descriptionEn", "descriptionFr", "descriptionAr", "descriptionMa", "fullDescription",
  "priceMinor", "durationMonths", "badge", "active", "availability",
  "imageData", "imageLightData", "imageDarkData", "hasImage", "hasLightImage", "hasDarkImage",
  "releasedAt", "symbol", "color", "features", "format", "categoryId", "updatedAt"
)
SELECT 'offer-gemini-pro-annual', 'gemini-pro-12-months', 'Gemini Pro',
  'Gemini Pro', 'Gemini Pro', 'جيميناي برو', 'جيميناي برو',
  v.en, v.en, v.fr, v.ar, v.ma, v.en,
  7900, 12, '', false, 'AVAILABLE',
  NULL, NULL, NULL, false, false, false,
  CURRENT_TIMESTAMP, '✳', 'rose', ARRAY[]::TEXT[], 'Digital service', c.id, CURRENT_TIMESTAMP
FROM (VALUES (
  'Enjoy Gemini Pro for 12 months and access advanced AI tools for productivity, research, content creation, coding, and everyday tasks. Receive a ready-to-use Gmail account with the subscription already activated, including a 1-month store warranty.',
  'Profitez de Gemini Pro pendant 12 mois et accédez à des outils d’intelligence artificielle avancés pour la productivité, la recherche, la création de contenu, la programmation et les tâches quotidiennes. Recevez un compte Gmail prêt à l’emploi avec l’abonnement déjà activé, accompagné d’une garantie de la boutique de 1 mois.',
  'استمتع بجيميناي برو لمدة 12 شهرًا واستفد من أدوات ذكاء اصطناعي متقدمة للإنتاجية والبحث وإنشاء المحتوى والبرمجة والمهام اليومية. تحصل على حساب Gmail جاهز للاستخدام مع اشتراك مفعّل مسبقًا، وضمان من المتجر لمدة شهر واحد.',
  'استافد من جيميناي برو لمدة 12 شهر، وخدم بأدوات متقدمة ديال الذكاء الاصطناعي للإنتاجية والبحث وصناعة المحتوى والبرمجة والمهام اليومية. غادي توصلك حساب Gmail واجد للاستعمال والاشتراك مفعّل فيه من قبل، مع ضمان ديال المتجر لمدة شهر واحد.'
)) AS v(en, fr, ar, ma)
JOIN "Category" c ON c.slug = 'ai-automation'
ON CONFLICT DO NOTHING;

COMMIT;
