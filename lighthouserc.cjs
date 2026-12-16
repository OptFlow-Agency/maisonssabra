const base = new URL(process.env.PERF_URL || 'https://maisonssabra.vercel.app');
const runs = Number(process.env.PERF_RUNS || 3);
if (!Number.isInteger(runs) || runs < 1 || runs > 9) throw new Error('PERF_RUNS must be 1–9');
const paths = ['/', '/boutique', '/produit/azerwal'];
const maximum = (maxNumericValue) => ['error', { maxNumericValue, aggregationMethod: 'median' }];

module.exports = {
  ci: {
    collect: {
      url: paths.map(path => new URL(path, base).href),
      numberOfRuns: runs,
      settings: { onlyCategories: ['performance'] },
    },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '.*',
          assertions: {
            'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
            'first-contentful-paint': maximum(1800),
            'largest-contentful-paint': maximum(2500),
            'total-blocking-time': maximum(200),
            'cumulative-layout-shift': maximum(0.1),
          },
        },
        { matchingUrlPattern: '^https?://[^/]+/$', assertions: { 'total-byte-weight': maximum(700000) } },
      ],
    },
    upload: { target: 'filesystem', outputDir: 'perf-reports' },
  },
};
