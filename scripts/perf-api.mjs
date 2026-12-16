// Read-only checks. No authentication, promo submissions or orders.
const origin = new URL(process.env.PERF_CRM_URL || 'https://made-design-crm.vercel.app');
const tenant = encodeURIComponent(process.env.PERF_TENANT || 'maisonsabra');
const paths = [
  'products', 'products?collection=bladi', 'settings', 'collections',
  'content?placement=home', 'content?placement=global', 'stories?kind=craftsmanship',
  'testimonials', 'reviews?product=azerwal', 'offers',
];
const rows = [];
for (const path of paths) {
  for (const pass of ['first', 'repeat']) {
    const start = performance.now();
    try {
      const response = await fetch(new URL('/api/store/' + tenant + '/' + path, origin), {
        signal: AbortSignal.timeout(10000), redirect: 'error',
      });
      const body = await response.text();
      const ms = Math.round(performance.now() - start);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = JSON.parse(body);
      if (path === 'products' && !data?.length) throw new Error('Empty catalog');
      const cache = response.headers.get('x-vercel-cache') || 'unknown';
      const limit = pass === 'repeat' && cache === 'HIT' ? 300 : 1500;
      rows.push({ path, pass, cache, ms, limit, bytes: Buffer.byteLength(body), result: ms <= limit ? 'pass' : 'slow' });
    } catch (error) {
      rows.push({ path, pass, result: error.name === 'SyntaxError' ? 'Invalid JSON' : error.message });
    }
  }
}
console.log('Storefront API at ' + origin.origin);
console.table(rows);
if (rows.some(row => row.result !== 'pass')) process.exitCode = 1;
