(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined') module.exports = api;
  if (root) root.PrismLogic = api;
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';

  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const presets = {
    Indigo: '#4f46e5', Violet: '#8b5cf6', Rose: '#f43f5e', Orange: '#f97316',
    Amber: '#f59e0b', Emerald: '#10b981', Teal: '#0d9488', Blue: '#3b82f6'
  };
  const semantics = {success: '#169b62', warning: '#f59e0b', danger: '#e4374d', info: '#2680eb'};
  const roles = ['primary', 'secondary', 'neutral', ...Object.keys(semantics)];
  const defaults = {seed: presets.Indigo, hue: 0, chroma: 100, spread: 100};
  const themes = ['light', 'dark', 'system'];
  const ink = '#04050a';
  const paper = '#ffffff';
  const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(n, high));
  const angle = h => (h % 360 + 360) % 360;

  function normalizeHex(value) {
    if (typeof value !== 'string') return null;
    const hex = value.trim().toLowerCase();
    if (!/^#(?:[a-f\d]{3}|[a-f\d]{6})$/.test(hex)) return null;
    return hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
  }

  // RGB arrays contain 8-bit channel values. Linear RGB uses the unit interval.
  function hexToRgb(value) {
    const hex = normalizeHex(value);
    if (!hex) throw new TypeError('Invalid hex color');
    return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  }

  function rgbToHex(rgb) {
    return '#' + rgb.map(c => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');
  }

  function rgbToLinear(rgb) {
    return rgb.map(c => clamp(c / 255)).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }

  function linearToRgb(rgb) {
    return rgb.map(c => clamp(c)).map(c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  }

  function rgbToHsl(rgb) {
    const [r, g, b] = rgb.map(c => clamp(c / 255));
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const d = high - low, l = (high + low) / 2;
    if (!d) return [0, 0, l * 100];
    const h = high === r ? (g - b) / d : high === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [angle(60 * h), 100 * d / (1 - Math.abs(2 * l - 1)), 100 * l];
  }

  function hslToRgb([h, saturation, lightness]) {
    const s = clamp(saturation / 100), l = clamp(lightness / 100);
    const a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => {
      const k = (n + angle(h) / 30) % 12;
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    });
  }

  function linearToOklab([r, g, b]) {
    const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b);
    const m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b);
    const s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
    return [
      0.2104542553*l + 0.793617785*m - 0.0040720468*s,
      1.9779984951*l - 2.428592205*m + 0.4505937099*s,
      0.0259040371*l + 0.7827717662*m - 0.808675766*s
    ];
  }

  function oklabToLinear([L, a, b]) {
    const l = (L + 0.3963377774*a + 0.2158037573*b) ** 3;
    const m = (L - 0.1055613458*a - 0.0638541728*b) ** 3;
    const s = (L - 0.0894841775*a - 1.291485548*b) ** 3;
    return [
      4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
      -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
      -0.0041960863*l - 0.7034186147*m + 1.707614701*s
    ];
  }

  function oklabToOklch([L, a, b]) {
    const C = Math.hypot(a, b);
    return C < 1e-7 ? [L, 0, 0] : [L, C, angle(Math.atan2(b, a) * 180 / Math.PI)];
  }

  function oklchToOklab([L, C, h]) {
    const rad = angle(h) * Math.PI / 180;
    return [clamp(L), Math.max(0, C) * Math.cos(rad), Math.max(0, C) * Math.sin(rad)];
  }

  const hexToOklch = hex => oklabToOklch(linearToOklab(rgbToLinear(hexToRgb(hex))));

  function oklchToHex([L, C, h]) {
    // Reduce chroma along the same hue ray until all channels fit sRGB.
    const channels = c => oklabToLinear(oklchToOklab([L, c, h]));
    const fits = rgb => rgb.every(c => c >= -1e-6 && c <= 1.000001);
    let rgb = channels(C);
    if (!fits(rgb)) {
      let low = 0, high = Math.min(C, 0.5);
      for (let i = 0; i < 18; i++) {
        const mid = (low + high) / 2;
        if (fits(channels(mid))) low = mid;
        else high = mid;
      }
      rgb = channels(low);
    }
    return rgbToHex(linearToRgb(rgb));
  }

  const bounds = {hue: [-30, 30], chroma: [50, 150], spread: [50, 150]};
  function normalizeSettings(input = {}) {
    const result = {seed: normalizeHex(input?.seed) || defaults.seed};
    for (const [key, [min, max]] of Object.entries(bounds)) {
      const n = input?.[key];
      result[key] = Number.isFinite(n) ? clamp(Math.round(n), min, max) : defaults[key];
    }
    return result;
  }

  function scale([L, C, h], spread = 100) {
    const pivot = clamp(L, 0.128, 0.976);
    return Object.fromEntries(steps.map((step, i) => {
      const t = Math.abs(i - 5) / 5;
      const light = i < 5;
      const edge = light ? Math.min(1, Math.max(0.976, pivot + 0.045)) : Math.min(0.205, pivot * 0.38);
      const curve = (spread - 100) / 115 + (light ? 0.38 : 0);
      const room = light ? clamp((0.98 - pivot) / 0.1) : clamp((pivot - 0.14) / 0.13);
      const weight = t + room * curve * t * (1 - t);
      let lightness = pivot + (edge - pivot) * weight;
      // Near black, reserve distinct 8-bit codes for the five darker steps.
      if (!light && room < 1) {
        const low = pivot * Math.cbrt(1 - t);
        lightness = low + room * (lightness - low);
      }
      const chroma = C * (1 - (i < 5 ? 0.93 : 0.78) * t ** 1.45);
      return [step, oklchToHex([lightness, chroma, h])];
    }));
  }

  function generatePalette(input) {
    const {seed, hue, chroma, spread} = normalizeSettings(input);
    const [L, C, H] = hexToOklch(seed);
    const baseHue = angle((C ? H : 270) + hue);
    const palette = {
      primary: scale([L, C * chroma / 100, baseHue], spread),
      secondary: scale([0.69, 0.153 * chroma / 100, baseHue - 116], spread),
      neutral: scale([0.553, 0.023, baseHue], spread)
    };
    for (const [role, color] of Object.entries(semantics)) {
      palette[role] = scale(hexToOklch(color), spread);
    }
    return palette;
  }

  function luminance(hex) {
    const [r, g, b] = rgbToLinear(hexToRgb(hex));
    return 0.2126*r + 0.7152*g + 0.0722*b;
  }

  function contrastRatio(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  function grades(ratio) {
    return {
      normal: ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Fail',
      large: ratio >= 4.5 ? 'AAA' : ratio >= 3 ? 'AA' : 'Fail',
      ui: ratio >= 3 ? 'AA' : 'Fail'
    };
  }

  function accessibleTextOn(background) {
    const white = contrastRatio(paper, background), dark = contrastRatio(ink, background);
    return dark >= white ? {color: ink, ratio: dark} : {color: paper, ratio: white};
  }

  // The closest suitable shade in the requested role, with a neutral fallback.
  function readable(scale, preferred, background, threshold = 4.5) {
    const order = [...steps].sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
    const step = order.find(s => contrastRatio(scale[s], background) >= threshold);
    return step ? scale[step] : accessibleTextOn(background).color;
  }

  function contrastMatrix(primary) {
    function cell(fg, bg) {
      const ratio = contrastRatio(fg, bg);
      return {fg, bg, ratio, grade: grades(ratio).normal};
    }
    return {
      rows: steps.map(step => ({step, white: cell(primary[step], paper), dark: cell(primary[step], ink)})),
      pairs: [700, 800].flatMap(text => [50, 100].map(surface =>
        ({text, surface, ...cell(primary[text], primary[surface])})))
    };
  }

  // Machado, Oliveira and Fernandes (2009), full severity in linear RGB.
  const matrices = {
    normal: [[1,0,0], [0,1,0], [0,0,1]],
    protanopia: [[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
    deuteranopia: [[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
    tritanopia: [[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]]
  };

  function simulateVision(hex, vision) {
    const rgb = rgbToLinear(hexToRgb(hex));
    const result = (Object.hasOwn(matrices, vision) ? matrices[vision] : matrices.normal)
      .map(row => row.reduce((sum, value, i) => sum + value * rgb[i], 0));
    return rgbToHex(linearToRgb(result));
  }

  function themeColors(palette, dark = false) {
    const {neutral: n, primary: p, secondary: s} = palette;
    const surface = n[dark ? 950 : 100], card = n[dark ? 900 : 50];
    const action = readable(p, dark ? 300 : 500, card, 3);
    return {
      surface, card, border: n[dark ? 700 : 200],
      text: readable(n, dark ? 50 : 950, card),
      muted: readable(n, dark ? 300 : 600, card),
      action, 'on-action': accessibleTextOn(action).color,
      accent: readable(s, dark ? 300 : 600, card, 3),
      focus: readable(p, dark ? 300 : 600, card, 3)
    };
  }

  function exportCSS(palette) {
    const vars = object => Object.entries(object).map(([name, color]) => '  --' + name + ': ' + color + ';');
    const lines = [':root {'];
    for (const role of roles) {
      for (const step of steps) lines.push('  --' + role + '-' + step + ': ' + palette[role][step] + ';');
      lines.push('');
    }
    lines.push(...vars(themeColors(palette)), '}', '', '[data-theme="dark"] {', ...vars(themeColors(palette, true)), '}');
    return lines.join('\n') + '\n';
  }

  const exportJSON = palette => JSON.stringify(palette, null, 2) + '\n';

  function parseParams(search) {
    const params = new URLSearchParams(search);
    const result = {demo: params.get('demo') === '1'};
    const seed = params.get('seed');
    const color = seed && normalizeHex(seed.startsWith('#') ? seed : '#' + seed);
    if (color) result.seed = color;
    if (themes.includes(params.get('theme'))) result.theme = params.get('theme');
    if (Object.hasOwn(matrices, params.get('vision'))) result.vision = params.get('vision');
    for (const [key, [min, max]] of Object.entries(bounds)) {
      const value = params.get(key);
      if (value && /^-?\d+$/.test(value) && +value >= min && +value <= max) result[key] = Number(value);
    }
    return result;
  }

  function validSettings(value) {
    return !!normalizeHex(value?.seed) && Object.entries(bounds).every(([key, [min, max]]) =>
      Number.isInteger(value[key]) && value[key] >= min && value[key] <= max);
  }
  const signature = settings => JSON.stringify(normalizeSettings(settings));

  function validateRecent(data) {
    if (!Array.isArray(data)) return [];
    const unique = new Set();
    return data.filter(item => {
      if (!validSettings(item) || unique.has(signature(item))) return false;
      unique.add(signature(item));
      return true;
    }).slice(0, 8).map(normalizeSettings);
  }

  const keys = {theme: 'prism.theme.v1', last: 'prism.last.v1', recent: 'prism.recent.v1'};
  function createStorage(storage) {
    function read(name) {
      try { return JSON.parse(storage.getItem(keys[name])); } catch { return null; }
    }
    function write(name, value) {
      try { storage.setItem(keys[name], JSON.stringify(value)); return true; } catch { return false; }
    }
    return {
      getTheme() { const t = read('theme'); return themes.includes(t) ? t : 'system'; },
      getSettings() { const s = read('last'); return validSettings(s) ? normalizeSettings(s) : {...defaults}; },
      getRecent: () => validateRecent(read('recent')),
      setTheme: t => themes.includes(t) && write('theme', t),
      setSettings: s => validSettings(s) && write('last', normalizeSettings(s)),
      setRecent: list => write('recent', validateRecent(list))
    };
  }

  return {steps, presets, roles, defaults, themes, ink, paper, normalizeHex, hexToRgb, rgbToHex,
    rgbToLinear, linearToRgb, rgbToHsl, hslToRgb, linearToOklab, oklabToLinear,
    oklabToOklch, oklchToOklab, hexToOklch, oklchToHex, normalizeSettings, generatePalette,
    luminance, contrastRatio, grades, accessibleTextOn, readable, contrastMatrix, matrices,
    simulateVision, themeColors, exportCSS, exportJSON, parseParams, validSettings, validateRecent, keys, createStorage};
});
