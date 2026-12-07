/* Page shell: rail collapse, mobile drawer, header title and the search filter.
   Kept out of main.ts so the data rendering stays untouched. */
const $ = <T extends HTMLElement = HTMLElement>(sel: string): T | null => document.querySelector(sel) as T | null;
const body = document.body;
const RAIL_KEY = 'pb-rail-collapsed';
const desktop = window.matchMedia('(min-width: 1000px)');
const isEn = (): boolean => document.documentElement.lang === 'en';

/* ---------- rail collapse (desktop only) ---------- */
function setRail(collapsed: boolean): void {
  body.classList.toggle('rail-collapsed', collapsed);
  const btn = $('#railToggle');
  if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  try { localStorage.setItem(RAIL_KEY, collapsed ? '1' : '0'); } catch (err) { /* private mode */ }
}
try { if (localStorage.getItem(RAIL_KEY) === '1') setRail(true); } catch (err) { /* private mode */ }
$('#railToggle')?.addEventListener('click', () => setRail(!body.classList.contains('rail-collapsed')));

/* ---------- mobile drawer ---------- */
function setDrawer(open: boolean): void {
  body.classList.toggle('drawer-open', open);
  const scrim = $('#scrim');
  if (scrim) scrim.hidden = !open;
  $('#drawerBtn')?.setAttribute('aria-expanded', open ? 'true' : 'false');
}
$('#drawerBtn')?.addEventListener('click', () => setDrawer(true));
$('#scrim')?.addEventListener('click', () => setDrawer(false));
document.querySelectorAll<HTMLElement>('#tabs button').forEach(b => b.addEventListener('click', () => { setDrawer(false); syncHeader(); }));
desktop.addEventListener('change', ev => { if (ev.matches) setDrawer(false); });

/* ---------- header ---------- */
function syncHeader(): void {
  const active = document.querySelector<HTMLElement>('#tabs button.on');
  const title = $('#pageTitle');
  if (active && title) title.textContent = active.textContent || '';
  const meta = $('#brand-meta');
  const sub = $('#pageSub');
  if (meta && sub) sub.textContent = meta.textContent || '';
  const input = $('#search') as HTMLInputElement | null;
  if (input) {
    input.placeholder = isEn() ? 'Search projects…' : 'ابحث في المشاريع…';
    input.setAttribute('aria-label', isEn() ? 'Search' : 'بحث');
  }
}

/* ---------- search filter over whatever the current view shows ---------- */
const searchInput = $('#search') as HTMLInputElement | null;
/* Arabic diacritics and tatweel would break plain substring matching */
const norm = (s: string): string => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').toLowerCase().trim();

function applyFilter(): void {
  const q = norm(searchInput ? searchInput.value : '');
  const view = document.querySelector<HTMLElement>('.view:not([hidden])');
  if (!view) return;
  const rows = view.querySelectorAll<HTMLElement>('.repo, .entry, .row');
  let shown = 0;
  rows.forEach(el => {
    const hit = !q || norm(el.textContent || '').includes(q);
    el.classList.toggle('hide', !hit);
    if (hit) shown += 1;
  });
  const old = view.querySelector('.nores');
  if (old) old.remove();
  if (q && rows.length && !shown) {
    const p = document.createElement('p');
    p.className = 'nores';
    p.textContent = isEn() ? 'Nothing matches "' + q + '".' : 'مفيش حاجة مطابقة لـ«' + q + '».';
    view.appendChild(p);
  }
}

searchInput?.addEventListener('input', applyFilter);

/* "/" focuses the search, Escape closes the drawer */
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') setDrawer(false);
  const tag = (ev.target as HTMLElement).tagName;
  if (ev.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
    ev.preventDefault();
    searchInput?.focus();
  }
});

/* main.ts fires this once the page has been rendered or re-rendered */
document.addEventListener('pb:render', () => { syncHeader(); applyFilter(); });
syncHeader();
