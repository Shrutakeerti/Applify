export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const store = (k) => chrome.storage.local.get(k).then((o) => o[k]);
export const save = (o) => chrome.storage.local.set(o);
export const list = (a) => (Array.isArray(a) ? a : []);
export const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
export const box = (cls, html) => `<div class="alert ${cls}">${html}</div>`;
export const SPIN = '<span class="spin" style="display:inline-block;vertical-align:-2px"></span>';
export const TAILORED = '__tailored';

export function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 1700);
}

export async function busy(btn, label, fn) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span>${esc(label)}`;
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = old; }
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not copy. Select the text and copy it.'); }
}

// A colourful avatar for any resume name
export function avatar(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  const letter = esc((name.trim()[0] || '?').toUpperCase());
  return `<div class="role-ico" style="background:linear-gradient(135deg,hsl(${h},75%,62%),hsl(${(h + 50) % 360},75%,58%));color:#fff;font-weight:800">${letter}</div>`;
}

export function ago(ts) {
  const d = Math.floor((Date.now() - ts) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return `${d} days ago`;
}
