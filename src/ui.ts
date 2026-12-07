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

/* ---------- shared filter helpers ---------- */
const searchInput = $('#search') as HTMLInputElement | null;
/* Arabic diacritics and tatweel would break plain substring matching */
const norm = (s: string): string => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').toLowerCase().trim();

/* search filter over the non-card rows of whatever view is showing */
function applyFilter(): void {
  const q = norm(searchInput ? searchInput.value : '');
  const view = document.querySelector<HTMLElement>('.view:not([hidden])');
  if (!view) return;
  const rows = Array.prototype.slice.call(view.querySelectorAll<HTMLElement>('.repo, .entry, .row'))
    .filter((el: HTMLElement) => !el.closest('#projects'));
  let shown = 0;
  rows.forEach((el: HTMLElement) => {
    const hit = !q || norm(el.textContent || '').includes(q);
    el.classList.toggle('hide', !hit);
    if (hit) shown += 1;
  });
  const old = view.querySelector('.nores');
  if (old) old.remove();
  if (q && rows.length && !shown) {
    const p = document.createElement('p');
    p.className = 'pb-empty';
    p.textContent = isEn() ? 'Nothing matches "' + q + '".' : 'مفيش حاجة مطابقة لـ«' + q + '».';
    view.appendChild(p);
  }
}

/* ---------- control panel: search + status + sort + project pick ---------- */
type Status = 'all' | 'today' | 'week' | 'idle';
const panel = { status: 'all' as Status, sort: 'commits', pick: '' };
const chips = Array.prototype.slice.call(document.querySelectorAll<HTMLElement>('#statusFilters [data-status]'));
const sortSel = document.getElementById('sortSel') as HTMLSelectElement | null;
const miniList = document.getElementById('miniList');
const dashTab = (): HTMLElement | null => document.querySelector<HTMLElement>('#tabs button[data-view="dash"]');
const onDash = (): boolean => !!document.querySelector('#view-dash:not([hidden])');

function cards(): HTMLElement[] {
  const wrap = document.getElementById('projects');
  return wrap ? Array.prototype.slice.call(wrap.querySelectorAll<HTMLElement>('.repo')) : [];
}

function applyCards(): void {
  const q = norm(searchInput ? searchInput.value : '');
  const list = cards();
  let shown = 0;
  list.forEach(el => {
    const st = el.dataset.status || 'idle';
    const hit = (!q || norm(el.textContent || '').includes(q)) &&
      (panel.status === 'all' || st === panel.status) &&
      (!panel.pick || el.dataset.repo === panel.pick);
    el.classList.toggle('hide', !hit);
    if (hit) shown += 1;
  });
  const wrap = document.getElementById('projects');
  if (wrap && list.length) {
    const key = panel.sort;
    const keyOf = (el: HTMLElement): string => {
      if (key === 'name') return (el.dataset.repo || '').toLowerCase();
      if (key === 'recent') return String(Number(el.dataset.idle || '99999')).padStart(6, '0');
      return String(99999 - Number(el.dataset.commits || '0')).padStart(6, '0');
    };
    list.slice().sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0)).forEach(el => wrap.appendChild(el));
  }
  const old = document.getElementById('pbEmpty');
  if (old) old.remove();
  if (wrap && list.length && !shown) {
    const p = document.createElement('p');
    p.className = 'pb-empty';
    p.id = 'pbEmpty';
    p.textContent = (isEn() ? 'No repo matches this filter. ' : 'مفيش مشروع مطابق للفلتر ده. ');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-btn';
    b.id = 'pbClear';
    b.textContent = isEn() ? 'Clear filter' : 'مسح الفلتر';
    p.appendChild(b);
    wrap.appendChild(p);
  }
}

function syncPanel(): void {
  chips.forEach(x => {
    const on = (x.dataset.status || 'all') === panel.status;
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (sortSel) sortSel.value = panel.sort;
  document.querySelectorAll<HTMLElement>('#miniList [data-pick]').forEach(b => {
    const on = b.dataset.pick === panel.pick;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function refresh(closeOnMobile?: boolean): void {
  syncPanel();
  applyCards();
  applyFilter();
  if (closeOnMobile && !desktop.matches) setDrawer(false);
}

/* the search box filters whatever the current view shows */
searchInput?.addEventListener('input', () => refresh());

chips.forEach(b => b.addEventListener('click', () => {
  panel.status = (b.dataset.status as Status) || 'all';
  if (!onDash()) dashTab()?.click();
  refresh(true);
}));

sortSel?.addEventListener('change', () => { panel.sort = sortSel.value; refresh(); });

miniList?.addEventListener('click', ev => {
  const b = (ev.target as Element).closest<HTMLElement>('[data-pick]');
  if (!b) return;
  panel.pick = panel.pick === b.dataset.pick ? '' : (b.dataset.pick || '');
  if (!onDash()) dashTab()?.click();
  refresh(true);
});

document.getElementById('projects')?.addEventListener('click', ev => {
  if (!(ev.target as Element).closest('#pbClear')) return;
  panel.status = 'all';
  panel.pick = '';
  if (searchInput) searchInput.value = '';
  refresh();
});

/* "/" opens the drawer on mobile and focuses the search, Escape closes it */
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') setDrawer(false);
  const tag = (ev.target as HTMLElement).tagName;
  if (ev.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
    ev.preventDefault();
    if (!desktop.matches) setDrawer(true);
    searchInput?.focus();
  }
});

/* main.ts fires this once the page has been rendered or re-rendered */
document.addEventListener('pb:render', () => { syncHeader(); refresh(); });
syncHeader();
