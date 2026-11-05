export const normalizeVariant = value => value === 'B' ? 'B' : 'A';

export function readVariant() {
  const requested = new URLSearchParams(location.search).get('variant');
  if (requested === 'A' || requested === 'B') return requested;
  try { return normalizeVariant(localStorage.getItem('mercor-booth-variant')); }
  catch { return 'A'; }
}

export function saveVariant(variant) {
  try { localStorage.setItem('mercor-booth-variant', variant); } catch {}
  const url = new URL(location.href);
  url.searchParams.set('variant', variant);
  history.replaceState(null, '', url);
}
