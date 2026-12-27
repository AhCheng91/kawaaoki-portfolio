(() => {
  'use strict';

  const brand = {
    name: 'Jace Reid', studio: 'Kawaaoki', year: 2026,
    title: 'Kawaaoki Portfolio Showcase', url: 'https://kawaaoki.cv'
  };
  const categories = ['All', 'Productivity', 'Data & CSV', 'Design & Dev', 'Finance & Growth'];
  const tiers = [
    {
      name: 'Starter', price: 15, tagline: 'For a small change with a clear brief.',
      deliverables: ['One selected output', 'Your supplied content or colors', 'A working sample for review', 'Checked files and opening notes'],
      scope: 'One targeted edit', handoff: 'File check & notes', delivery: '2 days', revisions: 1, bestFor: 'One quick job'
    },
    {
      name: 'Standard', price: 40, tagline: 'For a tool that feels like your brand.',
      deliverables: ['A coordinated set of files', 'Brand styling or tailored rules', 'Defaults set for your workflow', 'A preview with your sample content', 'Output checks and a usage guide'],
      scope: 'Branded setup', handoff: 'Preview & guide', delivery: '3 days', revisions: 2, bestFor: 'Regular use'
    },
    {
      name: 'Custom', price: 90, tagline: 'For a workflow your team can reuse.',
      deliverables: ['A tailored layout or workflow', 'One agreed extension to the sample', 'Your content and starting settings', 'Editable files for future changes', 'Final checks and a hand-off guide'],
      scope: 'Agreed extension', handoff: 'QA & editable files', delivery: '5 days', revisions: 3, bestFor: 'A team workflow'
    }
  ];
  const process = [
    ['Brief', 'Choose a build. Send a short description of who will use it and a sample of your content.'],
    ['Scope & direction', 'We agree on the changes, files, price and delivery date before work starts.'],
    ['Build & review', 'I adapt the product and share a working preview. You try it and send one list of edits per round.'],
    ['Hand-off & launch', 'I check the final files, pack them with opening notes and walk you through the agreed setup.']
  ];
  const faqs = [
    ['How quickly can you deliver?', 'Allow 2 days for Starter, 3 for Standard and 5 for Custom. The clock starts once we agree on scope and I have your content. I’ll confirm the date before you order.'],
    ['What does $15 cover?', 'Starter covers one focused job on an existing build. That could be applying your logo to an invoice or making a single QR card. Open a project to see the specific files or changes for each tier.'],
    ['Can you add a custom feature?', 'Yes. Send a short example of what you want to do. We’ll agree on one extension for Custom, such as a new report or export layout. Larger features and online services need a separate estimate.'],
    ['What does zero dependencies mean?', 'You can open every preview in a modern browser with no packages to install. The tools that generate the Tidemark report and Markdown deck use Python 3 and Node.js 22 respectively, with their built-in libraries.'],
    ['Do I get the source files?', 'You can keep and use your delivered files. Editable app packages include the source so you can make changes yourself. A finished export, such as a cleaned CSV or a card, covers the output. We’ll list the files and usage rights in your brief.'],
    ['How do revisions and deployment work?', 'Starter includes one round of edits, Standard two and Custom three. Each round is one list of changes within the agreed scope. Web builds can run locally or on static hosting. Let me know before ordering if you want help publishing.']
  ].map(([question, answer]) => ({ question, answer }));

  const projects = [
    {
      id: 'prism', folder: 'fiverr-demo-color-system', name: 'Prism', subtitle: 'Color System Studio',
      category: 'Design & Dev', tests: 71, specialty: 'WCAG 2.2',
      tagline: 'Turn one brand color into a seven-role palette with WCAG contrast checks and light and dark UI previews.',
      description: [
        'Start with a hex value and adjust hue, chroma and contrast across eleven shades per role.',
        'Compare a revenue card in two themes, check the text against its background and export the same colors to CSS or JSON.'
      ],
      highlights: ['77 swatches built in OKLCH', 'AA and AAA text contrast grades', 'Three color vision simulations', 'Eight recent palettes saved locally'],
      tierNotes: ['Primary and neutral shades', 'Seven roles and two UI previews', 'Editable studio with your presets'],
      captions: ['Indigo palette and contrast checker', 'Light studio with the main color scales', 'Revenue cards in light and dark themes', 'Color scales in the dark studio']
    },
    {
      id: 'tidemark', folder: 'fiverr-demo-data-cleaner', name: 'Tidemark', subtitle: 'Local Data Cleaner',
      category: 'Data & CSV', tests: 52, specialty: 'Python',
      tagline: 'Clean CSV, TSV, JSON and JSONL files offline and share a portable HTML quality report.',
      description: [
        'A local Python tool standardizes headers, dates and amounts while preserving identifiers in flat files.',
        'The preview is its finished sample report. See how 72 customer rows became 64 and which records still need review.'
      ],
      highlights: ['Exact, key and fuzzy matching', 'Configurable rules for missing values', 'Date, contact and outlier flags', 'CSV, JSON and Markdown outputs'],
      tierNotes: ['Basic cleanup and CSV', 'Custom rules and HTML report', 'Reusable local Python workflow'],
      captions: ['Customer data cleanup overview', 'Quality scores and flagged sample records'],
      liveLabel: 'Sample quality report'
    },
    {
      id: 'cairn', folder: 'fiverr-demo-expense-ledger', name: 'Cairn', subtitle: 'Expense Ledger',
      category: 'Finance & Growth', tests: 71, specialty: 'Multi-currency',
      tagline: 'Track income, spending, net balance and budgets in six currencies on one offline dashboard.',
      description: [
        'Set a display currency and edit the exchange rates while keeping each transaction in its original currency.',
        'Compare monthly totals and follow a budget warning back to the purchases behind it.'
      ],
      highlights: ['Six months of comparison charts', 'Overall and category limits', 'Warnings at 80% of budget', 'CSV import preview and JSON backup'],
      tierNotes: ['Name, accent and currency', 'Categories and budget defaults', 'CSV mapping and a new report'],
      captions: ['Monthly dashboard with sample transactions', 'Income and spending in the light workspace', 'Category budgets and alerts']
    },
    {
      id: 'cadence', folder: 'fiverr-demo-habit-tracker', name: 'Cadence', subtitle: 'Habit Tracker',
      category: 'Productivity', tests: 63, specialty: 'Heatmaps',
      tagline: 'Build routines with streaks, a yearly heatmap and a focus timer, saved privately on your device.',
      description: [
        'Check off today’s habits or correct a past entry and watch weekly completion rates update.',
        'Compare current and longest streaks, then start a silent focus session alongside your daily list.'
      ],
      highlights: ['90-day and annual heatmaps', 'Seven-day progress bars', 'Adjustable focus and break lengths', 'CSV and JSON transfers'],
      tierNotes: ['Six starter habits and accent', 'Brand palette and timer presets', 'Custom layout and extra report'],
      captions: ['Daily habits and activity calendar', 'Streaks and weekly completion rates', 'Expanded focus timer', 'Light dashboard and daily check-ins']
    },
    {
      id: 'invoice', folder: 'fiverr-demo-invoice-studio', name: 'Invoice & Quote Studio', subtitle: 'Client billing',
      category: 'Finance & Growth', tests: 58, specialty: 'A4 print',
      tagline: 'Turn a quote into an invoice with live discounts and tax, then print a clean A4 PDF.',
      description: [
        'Enter your services once and keep every line item when a client approves the estimate.',
        'The editor applies discounts before tax, adds shipping last and shows the totals on a white A4 sheet in either theme.'
      ],
      highlights: ['Five currency formats', 'Fixed or percentage discounts', 'Named local drafts and document numbers', 'Line-item CSV and full JSON export'],
      tierNotes: ['Logo and billing defaults', 'Print styling and extra fields', 'Multi-page terms and CSV mapping'],
      captions: ['Invoice editor and A4 proof', 'Quote preview in the dark workspace', 'Mobile billing workspace']
    },
    {
      id: 'trellis', folder: 'fiverr-demo-kanban-lite', name: 'Trellis', subtitle: 'Kanban Lite',
      category: 'Productivity', tests: 71, specialty: 'Sprint planning',
      tagline: 'Plan a small sprint with drag-and-drop lanes, work-in-progress limits and a live burndown chart.',
      description: [
        'Move cards with a mouse or keyboard and see a warning when a lane crosses its limit.',
        'Set sprint capacity in points and compare actual progress with the ideal line as work moves to Done.'
      ],
      highlights: ['One to four week sprints', 'WIP warnings by lane', 'Label, priority and assignee filters', 'CSV exchange and JSON backups'],
      tierNotes: ['Named four-lane board', 'Configured lanes, limits and labels', 'Tailored cards and CSV setup'],
      captions: ['Website redesign board and sprint summary', 'Remaining points against the ideal line', 'Light board with sample tasks', 'Board layout on a phone']
    },
    {
      id: 'markdown', folder: 'fiverr-demo-markdown-deck', name: 'Markdown Deck Studio', subtitle: 'Presentations & reports',
      category: 'Design & Dev', tests: 61, specialty: 'Node.js',
      tagline: 'Turn Markdown into a self-contained slide deck or report with themes and syntax highlighting.',
      description: [
        'A Node.js tool converts your Markdown file into a single HTML presentation or a continuous reading view.',
        'The live demo opens the finished slide deck. Navigate with the keyboard or touch, or open the companion report for a sticky outline.'
      ],
      highlights: ['Four built-in themes', 'Speaker notes drawer', 'Highlighted code in seven languages', 'Print styles for both layouts'],
      tierNotes: ['Six slides or a short section', 'Up to 12 slides with notes', 'Branded deck and report layouts'],
      captions: ['Presentation cover in a dark theme', 'Slide view in the light theme', 'Continuous report with outline'],
      liveLabel: 'Sample presentation'
    },
    {
      id: 'drift', folder: 'fiverr-demo-pomodoro-mixer', name: 'Drift', subtitle: 'Pomodoro Mixer',
      category: 'Productivity', tests: 75, specialty: 'Web Audio',
      tagline: 'Pair a Pomodoro timer with seven ambient sound channels and a seven-day focus history.',
      description: [
        'Layer ambient sounds generated in your browser, set the master volume and save your favorite mixes.',
        'Choose focus and break lengths, then compare completed sessions with a daily goal in the weekly chart.'
      ],
      highlights: ['Three supplied sound mixes', 'Six custom mix slots', 'Short and long break settings', 'Goal streaks and CSV session logs'],
      tierNotes: ['Branded focus timer', 'Four channels and three presets', 'Full mixer, goals and history'],
      captions: ['Night landscape, timer and sound mixer', 'Focus history and goal streaks', 'Daytime timer and channel controls']
    },
    {
      id: 'cardmint', folder: 'fiverr-demo-qr-card-studio', name: 'Cardmint', subtitle: 'QR Card Studio',
      category: 'Design & Dev', tests: 77, specialty: 'SVG',
      tagline: 'Design print-ready QR cards and posters, then export crisp SVG, PNG and contact files.',
      description: [
        'Set the scan action to a website, email, phone number or compact vCard and see the code change as you type.',
        'Switch from a landscape business card to a portrait poster and use the same vector artwork for both download formats.'
      ],
      highlights: ['Four editable design templates', 'Crop marks and a safe area in Print & Cut', 'Double-resolution PNG export', 'Full contact details in a VCF file'],
      tierNotes: ['One QR business card', 'Matching card and poster', 'Team set for up to five people'],
      captions: ['Neon Grid card and live QR preview', 'Mono Ink business card', 'Neon Grid portrait poster', 'Mobile card studio']
    },
    {
      id: 'glyph', folder: 'fiverr-demo-regex-workbench', name: 'Glyph', subtitle: 'Regex Workbench',
      category: 'Data & CSV', tests: 75, specialty: 'Regex',
      tagline: 'Find, inspect and replace patterns across messy text in bulk, safely in your browser.',
      description: [
        'Pick a regular expression template or type your own and inspect the capture groups behind each highlighted match.',
        'Preview replacements against the original text before applying them, copying the result or saving a text file.'
      ],
      highlights: ['Live matches and named groups', 'Keyboard navigation between hits', 'Line cleanup and undo', 'Saved patterns and run history'],
      tierNotes: ['One tested replacement rule', 'Offline tool with three patterns', 'Branding and a new line operation'],
      captions: ['Support inbox with highlighted matches', 'Replacement preview and capture groups', 'Pattern editor in the light theme']
    },
    {
      id: 'folio', folder: 'fiverr-demo-resume-studio', name: 'Folio', subtitle: 'Resume Studio',
      category: 'Design & Dev', tests: 70, specialty: 'A4 print',
      tagline: 'Edit a private resume with a live A4 preview, switch themes and print a polished PDF.',
      description: [
        'Reorder sections, add your own headings and see exactly where a new page starts as you edit.',
        'Choose Slate, Nord or Mono, then fine-tune spacing and type size independently of the editor theme.'
      ],
      highlights: ['Three layouts and seven accents', 'Local saving with undo and redo', 'Plain text and Markdown exports', 'JSON backups with the layout included'],
      tierNotes: ['Editor and accent preset', 'One populated CV and PDF', 'Branded editor and adapted layout'],
      captions: ['Resume editor and A4 workspace', 'Desktop editor with live paper preview', 'Nord layout with a tinted sidebar', 'Mobile resume editing']
    },
    {
      id: 'rillway', folder: 'fiverr-demo-saas-landing', name: 'Rillway', subtitle: 'SaaS Landing',
      category: 'Design & Dev', tests: 30, specialty: 'Landing page',
      tagline: 'Showcase an AI SaaS product with a demo inbox, pricing toggle, FAQ and inquiry form.',
      description: [
        'Visitors to this responsive sample can inspect a suggested reply, approve it locally and compare monthly and annual plans.',
        'The form checks five fields and prepares an email draft. Both the support copilot and the lead flow are simulations with no backend.'
      ],
      highlights: ['Four interactive conversations', 'Three plans with annual totals', 'Original vector landscape and portraits', 'Light and dark mobile navigation'],
      tierNotes: ['Your logo and hero copy', 'Custom plans and inbox example', 'Extra pages and inquiry flow'],
      captions: ['Support copilot in a mountain landscape', 'Full landing page in daylight', 'Full mobile page in the dark theme']
    }
  ].map(({ captions, specialty, ...item }, i) => {
    const index = String(i + 1).padStart(2, '0');
    const title = item.name.includes('Studio') ? item.name : item.name + ' · ' + item.subtitle;
    const gallery = captions.map((caption, frame) => ({
      src: frame ? 'assets/shots/' + item.id + '-' + frame + '.png' : 'assets/covers/' + item.id + '.png',
      alt: title + ' — ' + caption, caption
    }));
    return {
      liveLabel: 'Interactive demo', ...item, title, index, gallery,
      tags: ['Zero-build', 'Zero-dep', 'Tested', specialty],
      testsLabel: item.tests + ' tests passed',
      cover: gallery[0].src, coverAlt: gallery[0].alt, livePath: 'demos/' + item.id + '/index.html'
    };
  });

  window.KAWAAOKI = { brand, categories, tiers, process, faqs, projects };
})();
