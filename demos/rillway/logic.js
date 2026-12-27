(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rillway = api;
})(globalThis, function () {
  'use strict';

  // Keep calculations in cents. Annual contracts bill twelve discounted months.
  function pricing(dollars, cycle) {
    if (!Number.isSafeInteger(dollars) || dollars < 0 || dollars > Number.MAX_SAFE_INTEGER / 1200)
      throw new RangeError('Expected a nonnegative whole-dollar plan price');
    if (!['monthly', 'annual'].includes(cycle)) throw new RangeError('Unknown billing cycle');
    const monthly = dollars * (cycle === 'annual' ? 80 : 100);
    return { monthly, due: monthly * (cycle === 'annual' ? 12 : 1) };
  }
  function money(cents) {
    if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError('Invalid cents');
    return '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
  }

  const checks = {
    name: s => s.length >= 2 && s.length <= 80 && /\p{L}/u.test(s) &&
      /^[\p{L}\p{M} .’'-]+$/u.test(s) ? '' : 'Use 2–80 characters, with letters and no numbers.',
    email(s) {
      const [user, domain, ...extra] = s.split('@');
      const bad = 'Enter a valid work email, such as lee@company.com.';
      if (s.length > 254 || !domain || extra.length || user.length > 64 ||
          !/^[a-z0-9!#$%&'*+/=?^_\x60{|}~.-]+$/i.test(user) || /^\.|\.$|\.\./.test(user)) return bad;
      const labels = domain.split('.');
      if (!/^[a-z]{2,63}$/i.test(labels.at(-1)) || labels.length < 2 ||
          labels.some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))) return bad;
      return '';
    },
    company: s => s.length <= 100 && /[\p{L}\d]/u.test(s) ? '' : 'Enter your company name (up to 100 characters).',
    size: s => ['1–5','6–20','21–50','51+'].includes(s) ? '' : 'Choose the number of people on your team.',
    message: s => s.length >= 10 && s.length <= 600 && /[\p{L}\d]/u.test(s)
      ? '' : 'Describe your goal in 10–600 characters.'
  };
  function validate(field, value) {
    if (!Object.hasOwn(checks, field)) throw new RangeError('Unknown field');
    const input = typeof value === 'string' ? value.trim() : '';
    return input ? checks[field](input) : 'This field is required.';
  }
  function draft(address, plan, values) {
    const body = [values.message, '', values.name, values.email, values.company,
      'Team size: ' + values.size].join('\r\n');
    return 'mailto:' + address + '?subject=' + encodeURIComponent('Rillway demo · ' + plan)
      + '&body=' + encodeURIComponent(body);
  }
  return { pricing, money, validate, draft };
});
