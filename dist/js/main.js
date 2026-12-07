/* Projects Board: reads data/snapshot.json (GitHub API cache) and data/log.json (work log).
   Day, week and month grouping is computed from the commit dates at render time. */
import { STR } from './i18n.js';
const TZ = 'Africa/Cairo';
const DAY = 86400000;
const params = new URLSearchParams(location.search);
const state = { lang: 'ar', view: 'dash', logProject: 'all', logLimit: 40 };
const t = (key, vars) => {
    let s = (STR[state.lang] && STR[state.lang][key]) || STR.ar[key] || key;
    if (vars)
        for (const k in vars)
            s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    return s;
};
const num = (v) => new Intl.NumberFormat('en-US').format(Number(v) || 0);
const isArabic = (s) => /[\u0600-\u06FF]/.test(String(s || ''));
const dirClass = (s) => (isArabic(s) ? '' : ' class="ltr"');
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ESC[c]);
const locale = () => (state.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');
const $ = (sel) => document.querySelector(sel);
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = (iso) => dayFmt.format(new Date(iso));
function fmtDay(iso, opts) {
    return new Intl.DateTimeFormat(locale(), Object.assign({ timeZone: TZ, day: 'numeric', month: 'long' }, opts || {})).format(new Date(iso));
}
function fmtTime(iso) {
    return new Intl.DateTimeFormat(locale(), { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}
function fmtRange(from, to) {
    return fmtDay(from) + ' – ' + fmtDay(to, { year: 'numeric' });
}
function relDay(key) {
    const m = state.model;
    if (key === m.today)
        return t('today');
    const yKey = dayKey(new Date(Date.now() - DAY).toISOString());
    if (key === yKey)
        return t('yesterday');
    return fmtDay(key + 'T12:00:00Z');
}
function dayLabel(key) {
    const m = state.model;
    if (key === m.today)
        return t('today');
    const yKey = dayKey(new Date(Date.now() - DAY).toISOString());
    if (key === yKey)
        return t('yesterday');
    return fmtDay(key + 'T12:00:00Z');
}
function agoText(days) {
    if (days <= 0)
        return t('today');
    if (days === 1)
        return t('yesterday');
    return t('daysAgo', { n: days });
}
/* ---------------- model ---------------- */
function buildModel() {
    const now = Date.now();
    const keys = [];
    for (let i = 29; i >= 0; i--)
        keys.push(dayKey(new Date(now - i * DAY).toISOString()));
    const today = keys[keys.length - 1];
    const weekSet = new Set(keys.slice(-7));
    const prevSet = new Set(keys.slice(-14, -7));
    const monthSet = new Set(keys);
    const commits = state.snap.commits.map(c => Object.assign({}, c, { day: dayKey(c.date) }));
    commits.sort((a, b) => b.date.localeCompare(a.date));
    const days = keys.slice(-14).map(k => ({ key: k, c: 0, f: 0 }));
    const dayMap = new Map(days.map(d => [d.key, d]));
    for (const c of commits) {
        const d = dayMap.get(c.day);
        if (d) {
            d.c += 1;
            d.f += (c.files || 0);
        }
    }
    const week = commits.filter(c => weekSet.has(c.day));
    const prev = commits.filter(c => prevSet.has(c.day));
    const month = commits.filter(c => monthSet.has(c.day));
    const sumFiles = (arr) => arr.reduce((s, c) => s + (c.files || 0), 0);
    const repos = state.snap.repos.map(r => {
        const cs = commits.filter(c => c.repo === r.name);
        const wk = cs.filter(c => weekSet.has(c.day));
        const td = cs.filter(c => c.day === today);
        const mo = cs.filter(c => monthSet.has(c.day));
        const last = cs[0] || null;
        const lastIso = last ? last.date : r.pushed_at;
        return Object.assign({}, r, {
            commits: cs, weekCs: wk, todayCs: td, monthCs: mo,
            lastIso: lastIso,
            daysIdle: last ? Math.floor((now - new Date(last.date).getTime()) / DAY) : 999,
            weekFiles: sumFiles(wk),
        });
    });
    repos.sort((a, b) => (b.weekCs.length - a.weekCs.length) || (b.monthCs.length - a.monthCs.length) || b.lastIso.localeCompare(a.lastIso));
    const active = repos.filter(r => r.weekCs.length > 0);
    const idle = repos.filter(r => r.weekCs.length === 0);
    return {
        now, today, days, commits, week, prev, month, repos, active, idle,
        commitsToday: commits.filter(c => c.day === today).length,
        filesWeek: sumFiles(week),
        filesMonth: sumFiles(month),
        filesToday: sumFiles(commits.filter(c => c.day === today)),
        fromWeek: new Date(now - 6 * DAY).toISOString(),
        fromMonth: new Date(now - 29 * DAY).toISOString(),
        to: new Date(now).toISOString(),
    };
}
/* small line chart of the last two weeks, drawn under the number */
function sparkSvg(series) {
    if (!series.length)
        return '';
    const max = Math.max(1, ...series);
    const w = 100, h = 26;
    const pts = series.map((v, i) => {
        const x = series.length === 1 ? w : (i / (series.length - 1)) * w;
        const y = h - (v / max) * (h - 4) - 2;
        return x.toFixed(2) + ' ' + y.toFixed(2);
    });
    const line = 'M' + pts.join(' L');
    return '<svg class="spark" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">' +
        '<path class="spark-area" d="' + line + ' L100 ' + h + ' L0 ' + h + ' Z"/>' +
        '<path class="spark-line" pathLength="1" d="' + line + '"/></svg>';
}
/* ring gauge: how much of the whole the number covers */
function ringSvg(part) {
    const p = Math.max(0, Math.min(1, part));
    return '<svg class="ring" viewBox="0 0 56 56" aria-hidden="true">' +
        '<circle class="ring-bg" cx="28" cy="28" r="22"/>' +
        '<circle class="ring-fg" cx="28" cy="28" r="22" pathLength="1" style="--off:' + (1 - p).toFixed(3) + '"/>' +
        '</svg>';
}
function statCard(cls, key, value, sub, extra) {
    const spark = extra && extra.spark && extra.spark.length ? sparkSvg(extra.spark) : '';
    const ring = extra && typeof extra.ring === 'number' ? ringSvg(extra.ring) : '';
    return '<div class="card stat"><div class="k">' + esc(t(key)) + '</div>' +
        '<div class="v ' + cls + '" data-to="' + num(value) + '">' + num(value) + '</div>' +
        '<div class="s">' + sub + '</div>' + spark + ring + '</div>';
}
/* counters, sparkline draw-in and ring sweep, once the markup is in the page */
function animateStats(root) {
    root.querySelectorAll('.ring-fg, .spark-line').forEach(el => el.classList.add('on'));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    root.querySelectorAll('.stat .v').forEach(el => {
        const to = Number(el.dataset.to || 0);
        if (!to)
            return;
        const start = performance.now();
        const dur = 720;
        const tick = (now) => {
            const p = Math.min(1, (now - start) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = num(Math.round(to * eased));
            if (p < 1)
                requestAnimationFrame(tick);
            else
                el.textContent = num(to);
        };
        el.textContent = '0';
        requestAnimationFrame(tick);
    });
}
const DIST_COLORS = ['#f6a623', '#4fdfc0', '#ff8b7a', '#ffd08a', '#9fb4c7', '#5b6577'];
function distByRepo(list) {
    const map = new Map();
    for (const c of list)
        map.set(c.repo, (map.get(c.repo) || 0) + 1);
    const arr = [...map.entries()].sort((a, b) => b[1] - a[1]);
    const top = arr.slice(0, 5);
    const restTotal = arr.slice(5).reduce((s, x) => s + x[1], 0);
    if (restTotal)
        top.push([t('other'), restTotal, true]);
    return { all: arr, top };
}
/* ---------------- dashboard ---------------- */
function renderDash() {
    const m = state.model;
    renderTools(m);
    $('#week-head').textContent = t('weekHead');
    $('#week-range').textContent = fmtRange(m.fromWeek, m.to);
    $('#chart-title').textContent = t('chartTitle');
    $('#dist-title').textContent = t('distTitle');
    $('#projects-head').textContent = t('projectsHead');
    $('#projects-count').textContent = t('projectsCount', { n: num(m.repos.length), m: num(m.active.length) });
    const idleMin = m.idle.length ? Math.min.apply(null, m.idle.map(r => r.daysIdle)) : 0;
    const totalRepos = m.repos.length || 1;
    const sparkC = m.days.map(d => d.c);
    const sparkF = m.days.map(d => d.f);
    $('#cards').innerHTML =
        statCard('violet', 'kCommits', m.week.length, t('sWeek', { n: num(m.active.length), m: num(m.commitsToday) }), { spark: sparkC }) +
            statCard('teal', 'kFiles', m.filesWeek, t('sFiles', { n: num(m.week.length) }), { spark: sparkF }) +
            statCard('amber', 'kActive', m.active.length, t('sActive', { n: num(m.repos.length) }), { ring: m.active.length / totalRepos }) +
            statCard(m.idle.length ? 'rose' : 'white', 'kIdle', m.idle.length, m.idle.length ? t('sIdle', { n: idleMin }) : t('sAllMoved'), { ring: m.idle.length / totalRepos });
    const diff = m.week.length - m.prev.length;
    const cls = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
    const sign = diff > 0 ? '+' + num(diff) : num(diff);
    $('#delta').innerHTML =
        '<div class="dtext"><b>' + esc(t('deltaTitle')) + '</b>' +
            '<small>' + (diff === 0 ? esc(t('deltaFlat')) : esc(t('deltaSub', { a: num(m.week.length), b: num(m.prev.length) }))) + '</small></div>' +
            '<span class="pillnum ' + cls + '">' + sign + '</span>';
    // this month, in one line
    const monthRepos = m.repos.filter(r => r.monthCs.length > 0).length;
    $('#miniline').innerHTML =
        '<span class="lg"><i style="background:#4fdfc0"></i>' + esc(t('kMonth')) + '</span>' +
            '<span><b>' + num(m.month.length) + '</b> ' + esc(t('changesWord')) + '</span>' +
            '<span class="sep">·</span><span>' + esc(t('sProjectsOnly', { n: num(monthRepos) })) + '</span>' +
            '<span class="sep">·</span><span><b>' + num(m.filesMonth) + '</b> ' + esc(t('filesWord')) + '</span>';
    // chart: shared scale with a round top, faint gridlines, hover/tap tooltip
    const peak = Math.max(1, ...m.days.map(d => Math.max(d.c, d.f)));
    const step = peak <= 10 ? 2 : peak <= 40 ? 10 : 20;
    const top = Math.max(step * 2, Math.ceil(peak / step) * step);
    let daysHtml = '';
    m.days.forEach((d, i) => {
        const hc = d.c ? Math.max(3, d.c / top * 100) : 0;
        const hf = d.f ? Math.max(3, d.f / top * 100) : 0;
        daysHtml += '<div class="day' + (d.key === m.today ? ' today' : '') + '" data-key="' + d.key + '" data-c="' + d.c + '" data-f="' + d.f + '">' +
            '<div class="bars">' +
            '<span class="bar v' + (hc ? '' : ' zero') + '" style="height:' + hc + '%;animation-delay:' + (i * 30) + 'ms"></span>' +
            '<span class="bar t' + (hf ? '' : ' zero') + '" style="height:' + hf + '%;animation-delay:' + (i * 30 + 70) + 'ms"></span>' +
            '</div>' +
            '<span class="dlabel">' + d.key.slice(8) + '</span></div>';
    });
    $('#chart').innerHTML =
        '<div class="yaxis"><span>' + num(top) + '</span><span>' + num(Math.round(top / 2)) + '</span><span>0</span></div>' +
            '<div class="plot"><div class="grid"><i></i><i></i><i></i></div>' +
            '<div class="days">' + daysHtml + '</div><div class="tip" id="tip"></div></div>';
    $('#chart-legend').innerHTML =
        '<span class="lg"><i style="background:#f6a623"></i>' + esc(t('lCommits')) + '</span>' +
            '<span class="lg"><i style="background:#4fdfc0"></i>' + esc(t('lFiles')) + '</span>';
    // distribution (this week)
    const dist = distByRepo(m.week);
    const total = m.week.length || 1;
    $('#dist-total').textContent = t('distTotal', { n: num(m.week.length) });
    let segs = '', leg = '';
    dist.top.forEach((item, i) => {
        const w = item[1] / total * 100;
        segs += '<span style="width:' + w.toFixed(2) + '%;background:' + DIST_COLORS[i] + '"></span>';
        leg += '<div><i style="background:' + DIST_COLORS[i] + '"></i><span class="nm">' + esc(item[0]) + '</span><b>' + num(item[1]) + '</b></div>';
    });
    $('#dist').innerHTML = '<div class="dist-bar">' + segs + '</div><div class="dist-legend">' + leg + '</div>';
    // projects
    let html = '';
    m.repos.forEach((r, idx) => {
        const idle = r.weekCs.length === 0;
        const pill = r.todayCs.length ? '<span class="pill on">' + esc(t('pillToday')) + '</span>'
            : !idle ? '<span class="pill wk">' + esc(t('pillWeek')) + '</span>'
                : '<span class="pill off">' + esc(t('pillIdle', { n: r.daysIdle })) + '</span>';
        const rest = r.weekCs.filter(c => c.day !== m.today);
        const inline = r.todayCs.length ? [] : rest.slice(0, 3);
        const later = r.todayCs.length ? rest : rest.slice(inline.length);
        const listItem = (c) => '<li' + dirClass(c.subject) + '>' + esc(c.subject) + '</li>';
        const todayItems = r.todayCs.map(listItem).join('');
        const inlineItems = inline.map(listItem).join('');
        const weekItems = later.map(listItem).join('');
        const st = r.todayCs.length ? 'today' : idle ? 'idle' : 'week';
        html += '<article class="card repo' + (idle ? ' idle' : '') + '" data-repo="' + esc(r.name) + '" data-status="' + st + '"' +
            ' data-commits="' + r.weekCs.length + '" data-idle="' + r.daysIdle + '"' +
            ' style="animation-delay:' + Math.min(idx * 35, 400) + 'ms">' +
            '<div class="repo-head"><div class="repo-name"><i></i><span>' + esc(r.name) + '</span></div>' + pill + '</div>' +
            '<div class="repo-meta">' +
            (idle
                ? '<span>' + esc(t('lastMove')) + ': <b>' + esc(agoText(r.daysIdle)) + '</b></span>' +
                    '<span>' + esc(fmtDay(r.lastIso)) + '</span>'
                : '<span><b>' + num(r.weekCs.length) + '</b> ' + esc(t('changesWord')) + '</span>' +
                    '<span><b>' + num(r.weekFiles) + '</b> ' + esc(t('filesWord')) + '</span>' +
                    '<span>' + esc(t('lastMove')) + ': <b>' + esc(agoText(r.daysIdle)) + '</b></span>') +
            '</div>' +
            (todayItems ? '<div class="repo-today"><h4>' + esc(t('today')) + '</h4><ul>' + todayItems + '</ul></div>' : '') +
            (inlineItems ? '<div class="repo-today week"><h4>' + esc(t('weekList')) + '</h4><ul>' + inlineItems + '</ul></div>' : '') +
            (weekItems ? '<details class="repo-week"><summary>' + esc(t('allWeek', { n: num(r.weekCs.length) })) + '</summary><ul>' + weekItems + '</ul></details>' : '') +
            '<div class="repo-links"><a href="' + esc(r.url) + '" target="_blank" rel="noopener">GitHub ↗</a>' +
            (r.pages_url ? '<a href="' + esc(r.pages_url) + '" target="_blank" rel="noopener">' + esc(t('site')) + ' ↗</a>' : '') +
            '</div></article>';
    });
    $('#projects').innerHTML = html;
}
/* ---------------- rail control panel ---------------- */
function renderTools(m) {
    const setTxt = (id, v) => {
        const el = document.getElementById(id);
        if (el)
            el.textContent = v;
    };
    setTxt('toolsFilterTitle', t('toolsFilter'));
    setTxt('toolsSortTitle', t('toolsSort'));
    setTxt('toolsListTitle', t('toolsList'));
    const sel = document.getElementById('sortSel');
    if (sel) {
        const labels = [t('sortCommits'), t('sortRecent'), t('sortName')];
        Array.prototype.forEach.call(sel.options, (o, i) => {
            if (labels[i])
                o.textContent = labels[i];
        });
    }
    const counts = { all: m.repos.length, today: 0, week: 0, idle: 0 };
    m.repos.forEach(r => {
        if (r.todayCs.length)
            counts.today += 1;
        else if (r.weekCs.length)
            counts.week += 1;
        else
            counts.idle += 1;
    });
    const names = { all: t('fAll'), today: t('fToday'), week: t('fWeek'), idle: t('fIdle') };
    document.querySelectorAll('#statusFilters [data-status]').forEach(b => {
        const k = b.dataset.status || 'all';
        b.innerHTML = esc(names[k] || k) + ' <b>' + num(counts[k]) + '</b>';
    });
    const list = document.getElementById('miniList');
    if (list) {
        const rows = m.repos.slice().sort((a, b) => (b.weekCs.length - a.weekCs.length) || a.name.localeCompare(b.name));
        list.innerHTML = rows.map(r => {
            const st = r.todayCs.length ? 'today' : r.weekCs.length ? 'week' : 'idle';
            return '<li><button type="button" class="mini-row" data-pick="' + esc(r.name) + '" aria-pressed="false">' +
                '<i class="dot ' + st + '" aria-hidden="true"></i>' +
                '<span class="mini-name">' + esc(r.name) + '</span>' +
                '<b class="mini-n">' + num(r.weekCs.length) + '</b></button></li>';
        }).join('');
    }
}
/* ---------------- reports ---------------- */
function renderReport(kind) {
    const m = state.model;
    const isWeek = kind === 'week';
    const list = isWeek ? m.week : m.month;
    const from = isWeek ? m.fromWeek : m.fromMonth;
    const byRepo = distByRepo(list).all;
    const repoCount = byRepo.length;
    const dayCounts = new Map();
    for (const c of list)
        dayCounts.set(c.day, (dayCounts.get(c.day) || 0) + 1);
    const busiest = [...dayCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const top = byRepo[0];
    const topRepo = top ? m.repos.find(r => r.name === top[0]) : null;
    let summary = t('summaryFlat');
    if (list.length) {
        summary = t('summary', {
            c: num(list.length), p: num(repoCount),
            top: top ? esc(top[0]) : '-', n: top ? num(top[1]) : 0,
            day: busiest ? fmtDay(busiest[0] + 'T12:00:00Z') : '-', m: busiest ? num(busiest[1]) : 0,
        });
    }
    let rows = '';
    byRepo.forEach(item => {
        const r = m.repos.find(x => x.name === item[0]);
        const lastC = r ? (isWeek ? r.weekCs : r.monthCs)[0] : null;
        const files = r ? (isWeek ? r.weekFiles : r.monthCs.reduce((s, c) => s + (c.files || 0), 0)) : 0;
        const pct = top ? Math.max(6, Math.round(item[1] / top[1] * 100)) : 0;
        rows += '<div class="row"><div class="rhead"><span class="rname">' + esc(item[0]) + '</span>' +
            '<span class="rnum"><b class="violet">' + num(item[1]) + '</b><small>' + esc(t('repCommits')) + '</small>' +
            '<b class="teal">' + num(files) + '</b><small>' + esc(t('filesWord')) + '</small></span></div>' +
            (lastC ? '<div class="rlast">' + esc(t('lastThing')) + ': ' + esc(lastC.subject) + '</div>' : '') +
            '<div class="barline"><span style="width:' + pct + '%"></span></div></div>';
    });
    const idleRows = m.repos.filter(r => !(isWeek ? r.weekCs.length : r.monthCs.length))
        .map(r => '<div class="row"><div class="rhead"><span class="rname">' + esc(r.name) + '</span>' +
        '<span class="rnum"><small>' + esc(t('pillIdle', { n: r.daysIdle })) + '</small></span></div>' +
        '<div class="rlast">' + esc(t('lastMove')) + ': ' + esc(fmtDay(r.lastIso)) + ' · ' + esc(agoText(r.daysIdle)) + '</div></div>').join('');
    const totalFiles = isWeek ? m.filesWeek : m.filesMonth;
    const html = '<div class="report-head"><h2>' + esc(isWeek ? t('reportWeek') : t('reportMonth')) + '</h2>' +
        '<div class="rng">' + esc(fmtRange(from, m.to)) + '</div>' +
        '<p class="summary">' + summary + '</p></div>' +
        '<div class="cards">' +
        statCard('violet', 'repCommits', list.length, isWeek ? t('sWeek', { n: num(repoCount), m: num(m.commitsToday) }) : t('sProjectsOnly', { n: num(repoCount) }), { spark: m.days.map(d => d.c) }) +
        statCard('teal', 'repFiles', totalFiles, t('sFiles', { n: num(list.length) }), { spark: m.days.map(d => d.f) }) +
        statCard('amber', 'repProjects', repoCount, t('sActive', { n: num(m.repos.length) }), { ring: repoCount / (m.repos.length || 1) }) +
        statCard('white', 'idleProjects', m.repos.length - repoCount, t('sActive', { n: num(m.repos.length) }), { ring: (m.repos.length - repoCount) / (m.repos.length || 1) }) +
        '</div>' +
        '<article class="card wide"><div class="card-head"><h3>' + esc(t('topProject')) + '</h3>' +
        (topRepo ? '<span class="muted">' + num(isWeek ? topRepo.weekCs.length : topRepo.monthCs.length) + ' ' + esc(t('changesWord')) + ' · ' + esc(t('lastMove')) + ' ' + esc(agoText(topRepo.daysIdle)) + '</span>' : '') +
        '</div>' +
        (top ? '<div class="row"><div class="rhead"><span class="rname big">' + esc(top[0]) + '</span>' +
            '<span class="rnum"><b class="violet">' + num(top[1]) + '</b><small>' + esc(t('repCommits')) + '</small></span></div>' +
            '<div class="barline"><span style="width:100%"></span></div></div>' : '<p class="muted">' + esc(t('empty')) + '</p>') +
        '</article>' +
        '<article class="card wide"><div class="card-head"><h3>' + esc(t('perProject')) + '</h3></div><div class="rows">' +
        (rows || '<p class="muted">' + esc(t('empty')) + '</p>') + '</div></article>' +
        (idleRows ? '<article class="card wide"><div class="card-head"><h3>' + esc(t('idleProjects')) + '</h3></div><div class="rows">' + idleRows + '</div></article>' : '');
    $('#view-' + kind).innerHTML = html;
}
/* ---------------- log / timeline ---------------- */
function renderLog() {
    const m = state.model;
    const entries = (state.log && state.log.entries ? state.log.entries : [])
        .slice()
        .sort((a, b) => String(b.ts || b.date).localeCompare(String(a.ts || a.date)));
    $('#log-head').textContent = t('logHead');
    const projects = ['all'].concat([...new Set(entries.map(e => e.project))].sort());
    $('#log-chips').innerHTML = projects.map(p => '<button type="button" class="chip-btn' + (state.logProject === p ? ' on' : '') + '" data-project="' + esc(p) + '">' +
        esc(p === 'all' ? t('all') : p) + '</button>').join('');
    const filtered = state.logProject === 'all' ? entries : entries.filter(e => e.project === state.logProject);
    const shown = filtered.slice(0, state.logLimit);
    $('#log-count').textContent = t('logCount', { a: num(shown.length), b: num(filtered.length) });
    let html = '', lastDay = null;
    for (const e of shown) {
        if (e.date !== lastDay) {
            if (lastDay)
                html += '</div>';
            html += '<div class="daygroup"><div class="daytitle">' + esc(dayLabel(e.date)) + '</div>';
            lastDay = e.date;
        }
        const text = state.lang === 'ar' ? (e.ar || e.text) : (e.en || e.text);
        html += '<div class="entry"><span class="time">' + esc(e.ts ? fmtTime(e.ts) : '') + '</span>' +
            '<div class="body"><div class="etext' + (isArabic(text) ? '' : ' ltr') + '">' + esc(text) + '</div>' +
            '<div class="emeta' + (isArabic(text) ? '' : ' ltr') + '"><span class="tag">' + esc(e.project) + '</span>' +
            '<span class="tag ' + (e.source === 'manual' ? 'manual' : 'commit') + '">' + esc(e.source === 'manual' ? t('srcManual') : t('srcCommit')) + '</span>' +
            '</div></div></div>';
    }
    if (lastDay)
        html += '</div>';
    $('#timeline').innerHTML = html || '<p class="muted">' + esc(t('empty')) + '</p>';
    const more = $('#log-more');
    more.hidden = filtered.length <= state.logLimit;
    more.textContent = t('more') + ' (' + num(filtered.length - shown.length) + ')';
}
/* ---------------- chrome ---------------- */
function renderChrome() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('name') + ' · ' + t('brand', { n: num(state.model.repos.length) });
    $('#brand-title').textContent = t('name');
    const stamp = fmtDay(state.snap.generated_at) + ' · ' + fmtTime(state.snap.generated_at);
    $('#brand-sub').textContent = '@' + state.snap.account.login + ' · ' + t('reposCount', { n: num(state.model.repos.length) });
    $('#brand-meta').textContent = t('meta', { d: stamp, cmd: 'update.sh' });
    document.querySelectorAll('#tabs button').forEach(b => {
        b.textContent = t({ dash: 'tabDash', week: 'tabWeek', month: 'tabMonth', log: 'tabLog' }[b.dataset.view]);
        b.classList.toggle('on', b.dataset.view === state.view);
        b.setAttribute('aria-selected', b.dataset.view === state.view ? 'true' : 'false');
    });
    document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === state.lang));
    $('#foot-note').textContent = t('foot', { d: stamp });
    const av = $('#avatar');
    if (state.snap.account.avatar_url && !av.querySelector('img')) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.src = state.snap.account.avatar_url;
        img.onerror = () => { img.remove(); };
        av.innerHTML = '';
        av.appendChild(img);
    }
}
function bindChartTip() {
    const chart = document.getElementById('chart');
    if (!chart)
        return;
    const show = (dayEl) => {
        const tip = document.getElementById('tip');
        if (!tip)
            return;
        tip.innerHTML =
            '<div><b>' + esc(dayLabel(dayEl.dataset.key)) + '</b></div>' +
                '<div class="trow"><i style="background:#f6a623"></i><b>' + num(dayEl.dataset.c) + '</b> ' + esc(t('changesWord')) + '</div>' +
                '<div class="trow"><i style="background:#4fdfc0"></i><b>' + num(dayEl.dataset.f) + '</b> ' + esc(t('filesWord')) + '</div>';
        const plot = chart.querySelector('.plot');
        const pr = plot.getBoundingClientRect();
        const dr = dayEl.getBoundingClientRect();
        const half = 74;
        const x = Math.max(half, Math.min(pr.width - half, dr.left - pr.left + dr.width / 2));
        tip.style.left = x + 'px';
        tip.classList.add('on');
    };
    const hide = () => {
        const tip = document.getElementById('tip');
        if (tip)
            tip.classList.remove('on');
    };
    chart.addEventListener('pointerover', ev => {
        const d = ev.target.closest('.day');
        if (d)
            show(d);
    });
    chart.addEventListener('pointerleave', hide);
    chart.addEventListener('click', ev => {
        const d = ev.target.closest('.day');
        if (d)
            show(d);
        else
            hide();
    });
    window.addEventListener('scroll', hide, { passive: true });
}
function showView(view) {
    state.view = view;
    ['dash', 'week', 'month', 'log'].forEach(v => {
        const section = document.getElementById('view-' + v);
        if (section)
            section.hidden = v !== view;
    });
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === view));
}
function renderAll() {
    renderChrome();
    renderDash();
    renderReport('week');
    renderReport('month');
    renderLog();
    showView(state.view);
    animateStats(document);
    document.dispatchEvent(new CustomEvent('pb:render'));
}
/* ---------------- boot ---------------- */
async function boot() {
    state.lang = params.get('lang') === 'en' ? 'en' : 'ar';
    const view = params.get('view');
    state.view = (['week', 'month', 'log'].indexOf(view || '') >= 0 ? view : (location.hash.replace('#', '') || 'dash'));
    document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => {
        if (state.lang === b.dataset.lang)
            return;
        state.lang = b.dataset.lang;
        renderAll();
    }));
    document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => {
        showView(b.dataset.view);
        if (history.replaceState)
            history.replaceState(null, '', '#' + b.dataset.view);
    }));
    $('#log-chips').addEventListener('click', ev => {
        const btn = ev.target.closest('[data-project]');
        if (!btn)
            return;
        state.logProject = btn.dataset.project;
        state.logLimit = 40;
        renderLog();
    });
    $('#log-more').addEventListener('click', () => { state.logLimit += 60; renderLog(); });
    try {
        const [snap, log] = await Promise.all([
            fetch('data/snapshot.json').then(r => { if (!r.ok)
                throw new Error('snapshot'); return r.json(); }),
            fetch('data/log.json').then(r => (r.ok ? r.json() : { entries: [] })).catch(() => ({ entries: [] })),
        ]);
        state.snap = snap;
        state.log = log;
    }
    catch (err) {
        document.querySelector('main').innerHTML = '<p class="summary">' + esc(STR[state.lang].loadError) + '</p>';
        return;
    }
    state.model = buildModel();
    renderAll();
    bindChartTip();
}
boot();
