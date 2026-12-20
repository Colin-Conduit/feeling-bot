/** Tiny DOM builder: h('button', { class: 'x', onclick: fn }, 'Text', child). */
export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids) if (kid != null) el.append(kid);
  return el;
};

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Small JSON store in localStorage under "feeling-bot:<key>". Never throws. */
export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(`feeling-bot:${key}`);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(`feeling-bot:${key}`);
      else localStorage.setItem(`feeling-bot:${key}`, JSON.stringify(value));
    } catch {
      /* private mode or storage full: carry on without saving */
    }
  },
};
