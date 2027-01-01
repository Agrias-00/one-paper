// Per-route unique SEO metadata, Open Graph, Twitter Card, and JSON-LD resolver.

export function escapeAttr(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolveMeta({ baseUrl, routePath, title, description, ogFile, jsonLd = null }) {
  const cleanBase = String(baseUrl || 'https://agrias-00.github.io/one-paper').replace(/\/$/, '');
  const cleanPath = routePath === '/' ? '/' : `/${routePath.replace(/^\/|\/$/g, '')}/`;
  const canonical = `${cleanBase}${cleanPath}`;
  const ogImage = `${cleanBase}/og/${ogFile}`;
  return { title, description, canonical, ogImage, jsonLd };
}

export function renderHeadTags(meta, depthPrefix = '') {
  const ld = meta.jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`
    : '';
  return [
    `<title>${escapeAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}">`,
    `<meta name="robots" content="index, follow">`,
    `<link rel="canonical" href="${escapeAttr(meta.canonical)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:locale" content="ko_KR">`,
    `<meta property="og:site_name" content="종이 한 장">`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}">`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}">`,
    `<meta property="og:url" content="${escapeAttr(meta.canonical)}">`,
    `<meta property="og:image" content="${escapeAttr(meta.ogImage)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}">`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}">`,
    `<meta name="twitter:image" content="${escapeAttr(meta.ogImage)}">`,
    `<link rel="stylesheet" href="${depthPrefix}src/first.css">`,
    ld,
  ].filter(Boolean).join('\n  ');
}
