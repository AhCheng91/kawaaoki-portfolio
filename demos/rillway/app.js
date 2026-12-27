(() => {
  'use strict';
  const { pricing, money, validate, draft } = window.Rillway;
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const pressed = (button, active) => button.setAttribute('aria-pressed', String(active));

  const root = document.documentElement;
  const theme = byId('theme');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let chosen = root.dataset.theme;
  function syncTheme() {
    root.dataset.theme = chosen || (dark.matches ? 'dark' : 'light');
    pressed(theme, root.dataset.theme === 'dark');
  }
  syncTheme();
  dark.addEventListener('change', syncTheme);
  theme.addEventListener('click', () => {
    chosen = root.dataset.theme === 'dark' ? 'light' : 'dark';
    syncTheme();
    try { localStorage.setItem('rillway-theme', chosen); } catch {}
    try { sessionStorage.setItem('rillway-theme', chosen); } catch {}
  });

  const menu = byId('menu');
  const nav = byId('nav');
  function showMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  }
  menu.onclick = () => {
    const open = !nav.classList.contains('open');
    showMenu(open);
    if (open) nav.firstElementChild.focus();
  };
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      showMenu(false);
      menu.focus();
    }
  });
  matchMedia('(max-width:900px)').addEventListener('change', () => showMenu(false));

  const threads = all('.thread');
  const messages = [
    ['question', 'answer', 'source'].map(id => byId(id).textContent),
    ['Can I still return a jacket I bought three weeks ago? The size is off.',
      'Hi Julian! Yes, you have 30 days from delivery to send it back. Keep the tags on and use the returns portal to print a prepaid label.', 'Returns & exchanges'],
    ['Do you include pricing on the slip inside a gift order?',
      'Hi Amara! Select “This is a gift” at checkout and we’ll include a gift receipt without prices. You can add a personal note there too.', 'Sending a gift'],
    ['I entered the wrong zip code. Can I change it before the box ships?',
      'Hi Theo! We can update the address until packing starts. Send your order number and the correct zip code so I can check right away.', 'Editing an order']
  ];
  const approved = new Set();
  let selected = 0;
  function display(index) {
    selected = index;
    threads.forEach((thread, i) => pressed(thread, i === index));
    const active = threads[index];
    byId('portrait').replaceChildren(active.querySelector('svg').cloneNode(true));
    byId('subject').textContent = active.querySelector('strong').textContent;
    byId('sender').textContent = active.querySelector('b').textContent;
    ['question', 'answer', 'source'].forEach((id, i) => byId(id).textContent = messages[index][i]);
    byId('queue-count').textContent = 12 - approved.size;
    byId('open-count').textContent = (12 - approved.size) + ' open';
    const done = approved.has(index);
    byId('draft-title').textContent = done ? 'Reply approved' : 'Rill AI draft';
    byId('approve-label').textContent = done ? 'Reset preview' : 'Approve reply';
    byId('status').textContent = done ? 'Resolved' : 'Open';
  }
  threads.forEach((thread, i) => thread.onclick = () => display(i));
  byId('approve').onclick = () => {
    if (approved.has(selected)) approved.delete(selected);
    else approved.add(selected);
    display(selected);
  };

  const form = byId('lead');
  const ready = byId('ready');
  let cycle = 'monthly';
  let plan = 'Demo request';
  function refreshChoice() {
    ready.hidden = true;
    byId('choice').textContent = plan + (plan === 'Demo request' ? '' : ' · ' + cycle) + ' · All fields required';
  }
  const cycles = all('[data-cycle]');
  cycles.forEach(button => button.onclick = () => {
    cycle = button.dataset.cycle;
    cycles.forEach(el => pressed(el, el === button));
    all('[data-price]').forEach(el => {
      const cost = pricing(Number(el.dataset.price), cycle);
      el.textContent = money(cost.monthly);
      el.parentElement.nextElementSibling.textContent = cycle === 'monthly'
        ? 'Billed monthly' : money(cost.due) + ' billed annually';
    });
    refreshChoice();
  });
  all('[data-plan]').forEach(link => link.onclick = () => {
    plan = link.dataset.plan;
    refreshChoice();
  });
  const questions = all('.questions button');
  questions.forEach(button => button.onclick = () => {
    const opening = button.getAttribute('aria-expanded') === 'false';
    for (const other of questions) {
      const open = opening && other === button;
      other.setAttribute('aria-expanded', String(open));
      byId(other.getAttribute('aria-controls')).hidden = !open;
    }
  });

  const fields = all('#lead [required]');
  function check(field) {
    const error = validate(field.name, field.value);
    field.setAttribute('aria-invalid', String(Boolean(error)));
    byId(field.getAttribute('aria-describedby')).textContent = error;
    return !error;
  }
  fields.forEach(field => {
    field.onblur = () => check(field);
    field.oninput = () => {
      ready.hidden = true;
      if (field.hasAttribute('aria-invalid')) check(field);
    };
  });
  form.onsubmit = event => {
    event.preventDefault();
    const invalid = fields.filter(field => !check(field));
    if (invalid.length) return invalid[0].focus();
    const values = Object.fromEntries(fields.map(f => [f.name, f.value.trim()]));
    const link = byId('draft-link');
    link.href = draft(link.href.split('?')[0].slice(7), plan + ' / ' + cycle, values);
    ready.hidden = false;
    link.focus();
  };

  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal');
          observer.unobserve(entry.target);
        }
      });
    });
    all('.section .heading, .bento article, figure, .plan').forEach(el => observer.observe(el));
  }
})();
