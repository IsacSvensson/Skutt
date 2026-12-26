/* Knappen för en ny spelare: en siluett med plustecken */
export function plus() {
  const el = document.createElement('span');
  el.innerHTML = '<svg class="figur" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#b9d9ef"/><path d="M24 13v22M13 24h22" stroke="#12304f" stroke-width="5" stroke-linecap="round"/></svg>';
  return el.firstChild;
}
