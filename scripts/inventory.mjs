// Fixed editorial order, published names and source paths.
export const groups = [
  ['developer', 'Developer Tools', 5], ['design', 'Design & Media', 3],
  ['data', 'Data & Ops', 3], ['finance', 'Finance & Business', 2],
  ['productivity', 'Productivity', 3], ['landing', 'Landing & Portfolio', 2]
].map(([id,label,count]) => ({ id, label, count }));

export const plans = ['Basic', 'Standard', 'Premium'];
const usual = 'desktop dark mobile';
export const edition = [
  ['prism', 'color-system', 'Prism · Color System Studio', 1, 71, 40, 'desktop-light desktop-dark previews'],
  ['cronloom', 'cronloom', 'CronLoom · Cron Studio', 0, 65, 35, usual],
  ['tidemark', 'data-cleaner', 'Tidemark · Local Data Cleaner', 2, 52, 40, 'report-preview'],
  ['diffvault', 'diffvault', 'DiffVault · Structured Data Diff', 0, 65, 35, usual],
  ['cairn', 'expense-ledger', 'Cairn · Expense Ledger', 3, 71, 40, 'desktop-light desktop-dark budgets'],
  ['cadence', 'habit-tracker', 'Cadence · Habit Tracker', 4, 63, 40, 'desktop-light insights focus'],
  ['invoice', 'invoice-studio', 'Invoice & Quote Studio', 3, 58, 40, 'desktop quote-dark mobile'],
  ['trellis', 'kanban-lite', 'Trellis · Kanban Lite', 4, 71, 40, 'desktop-light burndown desktop-dark'],
  ['logprism', 'logprism', 'LogPrism · Log Incident Dashboard', 2, 60, 35, usual],
  ['markdown', 'markdown-deck', 'Markdown Deck Studio', 1, 61, 40, 'slide-light slide-dark doc-mode'],
  ['marklens', 'marklens', 'MarkLens · HTML Page Audit', 2, 65, 35, usual],
  ['drift', 'pomodoro-mixer', 'Drift · Pomodoro Mixer', 4, 75, 40, 'desktop-light desktop-dark stats'],
  ['cardmint', 'qr-card-studio', 'Cardmint · QR Card Studio', 1, 77, 40, 'desktop-mono poster-neon desktop-neon'],
  ['ratecraft', 'ratecraft', 'RateCraft · Rate-Limit Playground', 0, 60, 35, 'desktop compare dark'],
  ['glyph', 'regex-workbench', 'Glyph · Regex Workbench', 0, 75, 40, 'desktop-light replace-preview desktop-dark'],
  ['folio', 'resume-studio', 'Folio · Resume Studio', 5, 70, 40, 'desktop-editor theme-nord theme-mono'],
  ['rillway', 'saas-landing', 'Rillway · SaaS Landing', 5, 30, 40, 'desktop-light mobile-dark'],
  ['schemaforge', 'schemaforge', 'SchemaForge · JSON to Types', 0, 61, 35, usual]
].map(([id, dir, name, group, tests, middle, images], i) => ({
  id, index: String(i + 1).padStart(2, '0'), folder: 'fiverr-demo-' + dir, name,
  category: groups[group].label, tests,
  prices: middle === 35 ? [15,35,75] : [15,40,90],
  images: images.split(' ').map(file => (id === 'tidemark' ? 'examples/' : 'screenshots/') + file + '.png')
}));

export function runtime(id) {
  if (id === 'tidemark') return {'index.html': 'examples/report.html'};
  if (id === 'markdown') return {'index.html': 'samples/demo.html', 'report.html': 'samples/report.html'};
  const files = ['index.html', 'styles.css', 'app.js'];
  if (id === 'cardmint') {
    for (const file of ['sanitize','qr','templates','vcard','csv']) files.push('lib/' + file + '.js');
  } else files.push('logic.js');
  if (id === 'logprism') files.push('sample-data.js');
  if (id === 'rillway') files.push('assets/valley.svg');
  return Object.fromEntries(files.map(file => [file, file]));
}
