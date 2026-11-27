BEGIN;

-- A separate offer; reruns preserve subsequent Admin edits and uploaded images.
INSERT INTO "Category" ("id", "slug", "name", "description", "symbol", "updatedAt")
VALUES ('category-ai-plus', 'ai-automation', 'AI & automation', 'AI tools and API packages.', '✳', CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO "Product" (
  "id", "slug", "name", "nameEn", "nameFr", "nameAr", "nameMa",
  "description", "descriptionEn", "descriptionFr", "descriptionAr", "descriptionMa", "fullDescription",
  "priceMinor", "durationMonths", "activation", "badge", "active", "availability",
  "imageData", "imageLightData", "imageDarkData", "hasImage", "hasLightImage", "hasDarkImage",
  "releasedAt", "symbol", "color", "features", "format", "categoryId", "updatedAt"
)
SELECT 'offer-google-ai-plus-annual', 'google-ai-plus-12-months', 'Google AI Plus',
  'Google AI Plus', 'Google AI Plus', 'جوجل إيه آي بلس', 'گوگل إيه آي بلس',
  v.en, v.en, v.fr, v.ar, v.ma, v.en,
  5900, 12, 'Invitation to your personal Gmail', '', true, 'AVAILABLE',
  NULL, NULL, NULL, false, false, false,
  CURRENT_TIMESTAMP, '✳', 'rose', ARRAY[]::TEXT[], 'Digital service', c.id, CURRENT_TIMESTAMP
FROM (VALUES (
  'Enjoy Google AI Plus for 12 months with access to advanced AI tools for productivity, creativity, and everyday tasks. The subscription is activated through an invitation sent directly to your personal Gmail account.',
  'Profitez de Google AI Plus pendant 12 mois avec un accès à des outils d’intelligence artificielle avancés pour la productivité, la créativité et les tâches quotidiennes. L’abonnement est activé par une invitation envoyée directement à votre compte Gmail personnel.',
  'استمتع بجوجل إيه آي بلس لمدة 12 شهرًا مع إمكانية الوصول إلى أدوات ذكاء اصطناعي متقدمة للإنتاجية والإبداع والمهام اليومية. يُفعّل الاشتراك عبر دعوة تُرسل مباشرة إلى حساب Gmail الشخصي الخاص بك.',
  'استافد من گوگل إيه آي بلس لمدة 12 شهر، مع أدوات متقدمة ديال الذكاء الاصطناعي للإنتاجية والإبداع والمهام اليومية. الاشتراك كيتفعّل بدعوة كتوصلك مباشرة للحساب الشخصي ديالك فـ Gmail.'
)) AS v(en, fr, ar, ma)
JOIN "Category" c ON c.slug = 'ai-automation'
ON CONFLICT DO NOTHING;

COMMIT;
