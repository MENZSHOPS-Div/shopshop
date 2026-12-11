/**
 * ShopShop — สร้างหน้าสินค้าแบบ static สำหรับ SEO
 * อ่านข้อมูลจาก Apps Script → สร้าง _site/product/<slug>.html + sitemap.xml + robots.txt
 *
 * รันเอง:  API_URL="https://script.google.com/.../exec" SITE_URL="https://user.github.io/repo/" node scripts/build.js
 */
const fs = require('fs');
const path = require('path');

const API_URL = process.env.API_URL;
const SITE_URL = (process.env.SITE_URL || '').replace(/\/?$/, '/'); // ต้องลงท้ายด้วย /
const SITE_NAME = 'ShopShop';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, '_site');

if (!API_URL) { console.error('❌ ไม่พบ API_URL'); process.exit(1); }
if (SITE_URL === '/') console.warn('⚠️ ไม่ได้ตั้ง SITE_URL — canonical / og:image / sitemap จะไม่มีโดเมน');

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const baht = (n) => '฿' + Number(n || 0).toLocaleString('th-TH');
const abs = (p) => (/^https?:\/\//i.test(p) ? p : SITE_URL + String(p || '').replace(/^\.?\//, ''));
const pageUrl = (slug) => SITE_URL + 'product/' + encodeURIComponent(slug) + '.html'; // รองรับชื่อภาษาไทย
const rel = (p) => (!p ? '' : /^https?:\/\//i.test(p) ? p : '../' + p.replace(/^\.?\//, '')); // จาก /product/ กลับไปที่ img/
function normalizeUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (u.startsWith('//')) return 'https:' + u;
  return /^[a-z][a-z0-9+.\-]*:/i.test(u) ? u : 'https://' + u;
}
function metaDesc(p) {
  const t = (p.metaDescription || `${p.description} ${p.keyword}`).replace(/\s+/g, ' ').trim();
  return t.length > 155 ? t.slice(0, 152) + '...' : t;
}
function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f), d = path.join(dst, f);
    fs.statSync(s).isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

// ---------------------------------------------------------------- template
const HEAD_ASSETS = `
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = { theme: { extend: {
      colors: { accent:'#E36414', success:'#15803D', primary:'#003441', 'primary-c':'#0F4C5C', 'on-primary-c':'#DCF5FF',
        secondary:'#A04100', surface:'#FAF9F6', 'surface-low':'#F4F3F1', 'surface-c':'#EFEEEB', 'surface-high':'#E9E8E5',
        'on-surface':'#1A1C1A', 'on-variant':'#40484B', outline:'#C0C8CB' },
      fontFamily: { headline:['"Kanit"','sans-serif'], body:['"Noto Sans Thai"','sans-serif'] } } } };
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;600;700&family=Noto+Sans+Thai:wght@400;500;600&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet">
  <style>.material-symbols-outlined{display:inline-block;width:1em;height:1em;line-height:1!important;overflow:hidden;vertical-align:middle}</style>`;

function productPage(p, related) {
  const url = pageUrl(p.slug);
  const desc = metaDesc(p);
  const title = `${p.name} ราคา ${baht(p.price)} | ${SITE_NAME}`;
  const mainImg = p.mainImage || p.image1;
  const thumbs = [p.image1, p.image2, p.image3].filter(Boolean);
  const buy = normalizeUrl(p.link);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.description,
    image: [mainImg, ...thumbs].filter(Boolean).map(abs),
    sku: p.id,
    category: p.category,
    offers: { '@type': 'Offer', priceCurrency: 'THB', price: p.price, availability: 'https://schema.org/InStock', url: buy || url }
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'หน้าแรก', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: p.category || 'สินค้า', item: SITE_URL + '#products' },
      { '@type': 'ListItem', position: 3, name: p.name, item: url }
    ]
  };
  const kw = p.keyword ? ` <strong class="font-semibold text-accent">${esc(p.keyword)}</strong>` : '';

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  ${p.keyword ? `<meta name="keywords" content="${esc(p.keyword)}">` : ''}
  <link rel="canonical" href="${esc(url)}">
  <meta property="og:type" content="product">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${esc(p.name)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${esc(url)}">
  ${mainImg ? `<meta property="og:image" content="${esc(abs(mainImg))}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c')}</script>
  ${HEAD_ASSETS}
</head>
<body class="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col">
  <header class="sticky top-0 z-30 bg-white border-b border-outline/40">
    <div class="max-w-6xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-4">
      <a href="../index.html" class="flex items-center gap-2">
        <img src="../img/logo.png" alt="${SITE_NAME}" class="w-10 h-10 object-contain shrink-0">
        <span class="flex flex-col">
          <span class="font-headline text-lg text-primary leading-none">${SITE_NAME}</span>
          <span class="text-xs text-on-variant">ชอบช็อป</span>
        </span>
      </a>
      <a href="../index.html#products" class="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-surface-c hover:bg-surface-high text-sm font-semibold">
        <span class="material-symbols-outlined">arrow_back</span> สินค้าทั้งหมด
      </a>
    </div>
  </header>

  <main class="flex-1 max-w-6xl w-full mx-auto px-4 md:px-6 py-6 md:py-10">
    <nav aria-label="breadcrumb" class="text-sm text-on-variant mb-6 flex flex-wrap gap-1">
      <a href="../index.html" class="hover:text-primary">หน้าแรก</a><span>/</span>
      <a href="../index.html#products" class="hover:text-primary">${esc(p.category || 'สินค้า')}</a><span>/</span>
      <span class="text-on-surface">${esc(p.name)}</span>
    </nav>

    <article class="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-start">
      <div class="flex flex-col gap-4">
        <div class="aspect-[4/3] rounded-2xl overflow-hidden bg-surface-low">
          <img id="main-image" src="${esc(rel(mainImg))}" alt="${esc(p.name)}" class="w-full h-full object-cover" onerror="this.style.visibility='hidden'">
        </div>
        ${thumbs.length ? `<div class="grid grid-cols-3 gap-2" id="thumbs">
          ${thumbs.map((t, i) => `<button type="button" data-src="${esc(rel(t))}" aria-label="ดูภาพที่ ${i + 1}" class="thumb aspect-[4/3] rounded-xl overflow-hidden opacity-70 hover:opacity-100 transition">
            <img src="${esc(rel(t))}" alt="${esc(p.name)} ภาพที่ ${i + 1}" loading="lazy" class="w-full h-full object-cover" onerror="this.style.visibility='hidden'"></button>`).join('\n          ')}
        </div>` : ''}
      </div>

      <div class="flex flex-col gap-5">
        ${p.category ? `<span class="self-start text-xs font-semibold px-3 py-1 rounded-full bg-primary-c text-on-primary-c">${esc(p.category)}</span>` : ''}
        <h1 class="font-headline text-2xl md:text-4xl font-semibold leading-tight">${esc(p.name)}</h1>
        <div class="flex items-baseline gap-2">
          <span class="font-headline text-3xl md:text-4xl text-secondary">${baht(p.price)}</span>
          <span class="text-xs font-medium text-success">ราคาแนะนำบน Shopee</span>
        </div>
        <div class="p-4 rounded-xl bg-surface-low text-on-variant leading-relaxed">${esc(p.description)}${kw}</div>
        ${buy
          ? `<a href="${esc(buy)}" target="_blank" rel="nofollow sponsored noopener noreferrer" class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-secondary text-white hover:bg-accent font-semibold transition">
          <span class="material-symbols-outlined">shopping_cart</span> สั่งซื้อสินค้า</a>`
          : `<span class="inline-flex items-center justify-center px-6 py-3 rounded-full bg-surface-c text-on-variant font-semibold">ยังไม่มีลิงก์สั่งซื้อ</span>`}
      </div>
    </article>

    ${related.length ? `<section class="mt-14">
      <h2 class="font-headline text-xl md:text-2xl font-semibold text-primary mb-4">สินค้าอื่นในหมวด ${esc(p.category)}</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        ${related.map((r) => `<a href="${esc(encodeURIComponent(r.slug))}.html" class="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition flex flex-col">
          <div class="aspect-[4/3] bg-surface-low"><img src="${esc(rel(r.mainImage))}" alt="${esc(r.name)}" loading="lazy" class="w-full h-full object-cover" onerror="this.style.visibility='hidden'"></div>
          <div class="p-4 flex flex-col gap-1"><h3 class="font-headline font-medium">${esc(r.name)}</h3><span class="font-headline text-secondary">${baht(r.price)}</span></div>
        </a>`).join('\n        ')}
      </div>
    </section>` : ''}
  </main>

  <footer class="bg-primary text-white py-8 mt-10">
    <div class="max-w-6xl mx-auto px-6 text-sm text-on-primary-c">${SITE_NAME} — เว็บไซต์แนะนำสินค้าคุณภาพและราคาคุ้มค่า</div>
  </footer>

  <script>
    // คลิกรูปเล็ก → แสดงบนรูปใหญ่
    const mainImage = document.getElementById('main-image');
    document.querySelectorAll('.thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        mainImage.style.visibility = '';
        mainImage.src = btn.dataset.src;
        document.querySelectorAll('.thumb').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('ring-2', on); b.classList.toggle('ring-primary', on);
          b.classList.toggle('opacity-100', on); b.classList.toggle('opacity-70', !on);
        });
      });
    });
  </script>
</body>
</html>`;
}

// ---------------------------------------------------------------- build
(async () => {
  const res = await fetch(API_URL);
  const json = await res.json();
  if (json.status !== 'success') throw new Error(json.message || 'API error');
  const products = json.data.filter((p) => p.slug && p.name);

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'product'), { recursive: true });

  // หน้าแรก (ใส่ API_URL จาก secret ให้อัตโนมัติ)
  let index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  index = index.replace(/const API_URL = '[^']*';/, `const API_URL = '${API_URL}';`);
  fs.writeFileSync(path.join(OUT, 'index.html'), index);
  copyDir(path.join(ROOT, 'img'), path.join(OUT, 'img'));

  // หน้าสินค้า
  for (const p of products) {
    const related = products.filter((r) => r.category === p.category && r.slug !== p.slug).slice(0, 3);
    fs.writeFileSync(path.join(OUT, 'product', p.slug + '.html'), productPage(p, related));
  }

  // sitemap.xml + robots.txt
  const today = new Date().toISOString().slice(0, 10);
  const urls = [SITE_URL, ...products.map((p) => pageUrl(p.slug))];
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${today}</lastmod></url>`).join('\n') + `\n</urlset>\n`);
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

  console.log(`✅ สร้างหน้าสินค้า ${products.length} หน้า`);
})().catch((err) => { console.error('❌', err); process.exit(1); });
