import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, statSync } from 'node:fs';
import config from '../lighthouserc.cjs';

const { collect, upload } = config.ci;
const started = Date.now();
const audit = spawnSync(process.execPath, [
  process.env.npm_execpath, 'exec', '--yes', '--package=@lhci/cli@0.17.0', '--',
  'lhci', 'autorun', '--failOnUploadFailure',
], { stdio: 'inherit' });
if (audit.error) throw audit.error;
// LHCI still exports reports when thresholds fail. Never summarize an old run.
const manifest = upload.outputDir + '/manifest.json';
if ((statSync(manifest, { throwIfNoEntry: false })?.mtimeMs ?? 0) < started) {
  throw new Error('Lighthouse did not export a new report. Check the audit output above.');
}
const reports = JSON.parse(readFileSync(manifest, 'utf8'))
  .map(entry => JSON.parse(readFileSync(entry.jsonPath, 'utf8')));

const summary = [
  '### Mobile Lighthouse medians (' + collect.numberOfRuns + ' runs per page)',
  '',
  '| Page | Score | FCP (ms) | LCP (ms) | TBT (ms) | CLS | Transfer (kB) |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
];
for (const url of collect.url) {
  const runs = reports.filter(r => r.requestedUrl === url);
  if (runs.length !== collect.numberOfRuns) throw new Error('Incomplete Lighthouse results for ' + url);
  for (const r of runs) {
    const doc = r.audits['network-requests']?.details?.items.find(i => i.resourceType === 'Document');
    if (r.runtimeError || doc?.statusCode !== 200 || r.finalDisplayedUrl !== url) {
      throw new Error('Expected a public HTTP 200 without a redirect for ' + url);
    }
  }
  const median = get => {
    const values = runs.map(get).sort((a, b) => a - b);
    if (!values.every(Number.isFinite)) throw new Error('Invalid Lighthouse metric for ' + url);
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  };
  const metric = name => median(r => r.audits[name].numericValue);
  const row = [url, Math.round(median(r => r.categories.performance.score) * 100),
    Math.round(metric('first-contentful-paint')), Math.round(metric('largest-contentful-paint')),
    Math.round(metric('total-blocking-time')), metric('cumulative-layout-shift').toFixed(3),
    Math.round(metric('total-byte-weight') / 1000)];
  summary.push('| ' + row.join(' | ') + ' |');
}
const markdown = summary.join('\n') + '\n';
console.log(markdown);
writeFileSync(upload.outputDir + '/summary.md', markdown);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
process.exitCode = audit.status ?? 1;
