// Page logic: renders shows, NEW badges, Just Announced, filters, favorites, calendar, sharing.
// You normally never need to edit this file — edit concerts.js or config.js (seasonal events: seasonal.js + seasonal-app.js) instead.
(function () {


  const C = (typeof CONFIG !== 'undefined' && CONFIG) || {}, NEW_DAYS = C.NEW_DAYS || 7, SITE = C.SITE_URL || location.href.split('#')[0];
  const $ = s => document.querySelector(s);
  const h = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  // Security: card links must be http(s); anything else (e.g. javascript:) becomes '#'.
  [CONCERTS].forEach(a => a && a.forEach(x => ['link', 'affiliate'].forEach(k => { if (x[k] && !/^https?:\/\//i.test(String(x[k]))) x[k] = '#'; })));
  // Testing only: ?today=YYYY-MM-DD pretends it's that day; ?demo=mix also back-dates 2 of every 3 items by 30 days (in this browser only) so NEW and older cards can be compared.
  const initQs = new URLSearchParams(location.search), qt = initQs.get('today');
  const today = /^\d{4}-\d{2}-\d{2}$/.test(qt || '') ? qt : new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' });
  if (initQs.get('demo') === 'mix') [CONCERTS].forEach(a => a.forEach((x, i) => { if (i % 3 && x.added) x.added = new Date(Date.parse(x.added) - 30 * 864e5).toISOString().slice(0, 10); }));
  const ago = d => (Date.parse(today) - Date.parse(d)) / 864e5;
  const isNew = x => x.added && ago(x.added) >= 0 && ago(x.added) < NEW_DAYS;
  const newBadge = x => isNew(x) ? `<span class="new">NEW</span>` : '';
  const addedLine = x => isNew(x) ? `<p class="added-on">Added ${new Date(x.added + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>` : '';
  function newCount(n, cb) {
    const el = $('#newcount'); if (!el) return;
    el.hidden = !n;
    el.innerHTML = `<span class="new">NEW</span> <strong>${n}</strong> new listing${n === 1 ? '' : 's'} added this week <button type="button" class="b newtoggle" aria-pressed="${cb.checked}">${cb.checked ? 'Show all' : 'Show only new'}</button>`;
  }
  const fmt = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const cid = c => 'show-' + GRICS.id(c);
  const sortKey = c => c.date + String(GRICS.to24(c.time)[0]).padStart(2, '0') + String(GRICS.to24(c.time)[1]).padStart(2, '0');
  // last night of a multi-night run: optional end:"YYYY-MM-DD", else read from a title like "(Nov 5–7)", "(…, Jan 15–24)", "(Nov 20–Dec 20)"
  const MON = 'JanFebMarAprMayJunJulAugSepOctNovDec';
  const endOf = c => { if (/^\d{4}-\d{2}-\d{2}$/.test(c.end || '')) return c.end;
    const m = /\b([A-Z][a-z]{2})\s+(\d{1,2})\s*[–-]\s*(?:([A-Z][a-z]{2})\s+)?(\d{1,2})\)\s*$/.exec(c.artist); if (!m) return c.date;
    const em = MON.indexOf(m[3] || m[1]) / 3 + 1; if (em < 1) return c.date; const y = +c.date.slice(0, 4) + (em < +c.date.slice(5, 7) ? 1 : 0);
    const e = `${y}-${String(em).padStart(2, '0')}-${String(m[4]).padStart(2, '0')}`; return e > c.date ? e : c.date; };
  const shows = CONCERTS.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b)));


  // ---- favorites ("I'm going" / "I'm interested"): shared code in marks.js, stored only in this browser ----
  Marks.seedDemo(shows.filter(c => c.week === 'this' && endOf(c) >= today).map(cid));


  $('#updated').textContent = 'Last updated ' + LAST_UPDATED;


  const BIO = (typeof BIOS !== 'undefined' && BIOS) || {};
  const VMAP = (typeof VENUES !== 'undefined' && VENUES) || {};
  const WEEKS = GRPane.weeks(today);
  const WEEK_NAME = { this: 'This Week', next: 'Next Week', later: 'Later' };


  // ---- date helpers (UTC noon math avoids DST shifts) ----
  function addDays(iso, n) {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function dow(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
  function shortcutRange(key) {
    if (key === 'tonight') return { range: [today, today], label: 'Tonight' };
    if (key === 'next7') return { range: [today, addDays(today, 6)], label: 'Next 7 days' };
    if (key === 'weekend') {
      const d = dow(today);
      const startOff = d === 0 ? 0 : (d === 6 ? 0 : 5 - d);
      const endOff = d === 0 ? 0 : 7 - d;
      return { range: [addDays(today, startOff), addDays(today, endOff)], label: 'This weekend' };
    }
    return null;
  }
  const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
  const DAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
  function parseQueryDate(raw) {
    let text = String(raw || '');
    let matchRange = null, label = '';
    const consume = (re, fn) => {
      if (matchRange) return;
      const m = re.exec(text);
      if (!m) return;
      const res = fn(m);
      if (res) { matchRange = res.range; label = res.label; text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim(); }
    };
    // "weekend" as date ONLY when whole query or preceded by on/this/next (so "Not My Weekend" stays text).
    consume(/^\s*weekend\s*$/i, () => shortcutRange('weekend'));
    consume(/\b(on|this|next)\s+weekend\b/i, m => {
      const base = shortcutRange('weekend');
      if (m[1].toLowerCase() === 'next') {
        return { range: [addDays(base.range[0], 7), addDays(base.range[1], 7)], label: 'Next weekend' };
      }
      return base;
    });
    consume(/\bnext\s+7\s+days?\b|\bnext\s+seven\s+days?\b/i, () => shortcutRange('next7'));
    consume(/\b(?:tonight|today)\b/i, () => shortcutRange('tonight'));
    consume(/\btomorrow\b/i, () => { const t = addDays(today, 1); return { range: [t, t], label: 'Tomorrow' }; });
    consume(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i, m => {
      const mo = MONTHS[m[1].toLowerCase()], da = +m[2];
      if (!mo || da < 1 || da > 31) return null;
      let y = +today.slice(0, 4);
      let iso = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
      if (iso < today) { y += 1; iso = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`; }
      const dt = new Date(iso + 'T12:00:00Z');
      if (dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== da) return null;
      return { range: [iso, iso], label: fmt(iso) };
    });
    // Weekday as date ONLY when whole query or preceded by on/this/next (so "Zero Sun" stays text).
    consume(/^\s*(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\s*$/i, m => {
      const target = DAYS[m[1].toLowerCase()];
      const diff = (target - dow(today) + 7) % 7;
      const iso = addDays(today, diff);
      return { range: [iso, iso], label: fmt(iso) };
    });
    consume(/\b(on|this|next)\s+(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b/i, m => {
      const mod = m[1].toLowerCase();
      const target = DAYS[m[2].toLowerCase()];
      let diff = (target - dow(today) + 7) % 7;
      if (mod === 'next' && diff === 0) diff = 7;
      const iso = addDays(today, diff);
      return { range: [iso, iso], label: fmt(iso) };
    });
    return { range: matchRange, label, remainder: text };
  }


  // ---- derived facts strictly from existing data (never guessed) ----
  const TOWN_UNKNOWN = 'Town not listed';
  function townOf(venue) {
    const entry = VMAP[venue];
    if (entry && typeof entry === 'object' && (entry.town || entry.city)) {
      return String(entry.town || entry.city).trim() || TOWN_UNKNOWN;
    }
    const addr = typeof entry === 'string' ? entry : (entry && entry.address) || '';
    const m = /,\s*([^,]+?),\s*(?:MI|Michigan)\b/i.exec(addr);
    return m ? m[1].trim() : TOWN_UNKNOWN;
  }
  const hasAnyCoords = Object.values(VMAP).some(v => v && typeof v === 'object' && Number.isFinite(v.lat) && Number.isFinite(v.lng));
  const distNoteEl = $('#f-dist-note');
  if (distNoteEl && hasAnyCoords) distNoteEl.hidden = true;


  // Price: ONLY where data explicitly states Free or a dollar price; never guessed.
  const FREE_RE = /\((?:[^)]*\b(?:free|no\s+cover)\b[^)]*)\)|^\s*free\b(?:\s*[-–:]|\s+(?:community|concert|show|event|admission|entry|music)\b)|\bno\s+cover\b/i;
  function priceInfo(c) {
    if (c.free === true) return { kind: 'free', amount: 0, label: 'Free (stated)' };
    if (typeof c.price === 'number' && Number.isFinite(c.price)) {
      return c.price === 0 ? { kind: 'free', amount: 0, label: 'Free (stated)' } : { kind: 'paid', amount: c.price, label: `$${c.price} (stated)` };
    }
    const src = [c.price, c.admission, c.artist].filter(Boolean).join(' ');
    if (FREE_RE.test(src)) return { kind: 'free', amount: 0, label: 'Free (stated)' };
    const dm = /\$\s*(\d+(?:\.\d{1,2})?)/.exec(src);
    if (dm) {
      const amt = parseFloat(dm[1]);
      return amt === 0 ? { kind: 'free', amount: 0, label: 'Free (stated)' } : { kind: 'paid', amount: amt, label: `$${dm[1]} (stated)` };
    }
    return { kind: 'unknown', amount: null, label: 'Price unknown' };
  }


  // Age: ONLY where data explicitly states All ages, 21+, or 18+; otherwise not stated.
  function ageInfo(c) {
    const src = [c.age, c.artist].filter(Boolean).join(' ');
    if (/\ball[\s-]?ages\b/i.test(src)) return { code: 'all-ages', label: 'All ages (stated)' };
    if (/\b21\s*\+/i.test(src)) return { code: '21+', label: '21+ (stated)' };
    if (/\b18\s*\+/i.test(src)) return { code: '18+', label: '18+ (stated)' };
    return { code: 'not-stated', label: 'Age not stated' };
  }


  // Category chips derived strictly from existing genre values; only categories with listings render.
  const CAT_ORDER = ['Music', 'Comedy', 'Classical & Choral', 'Theater & Arts', 'Family', 'Arena & Sports', 'Food & Drink', 'Outdoors', 'Community'];
  function categoryOf(genre) {
    const g = String(genre || '').trim();
    if (/comedy|stand-?up|improv/i.test(g)) return 'Comedy';
    if (/classical|orchestral|choral|symphony|opera/i.test(g)) return 'Classical & Choral';
    if (/farmers?\s*market|\bfood\b|\bdrink\b|\bmarket\b/i.test(g)) return 'Food & Drink';
    if (/nature|hik(?:e|ing)|\bpark\b|outdoor/i.test(g)) return 'Outdoors';
    if (/library|lecture|\btalk\b|festival|street\s*event|community/i.test(g)) return 'Community';
    if (/family|kids|storytime|museum\s*studio/i.test(g)) return 'Family';
    if (/dance\s+party/i.test(g)) return 'Music';
    if (/theat(?:er|re)|musical|ballet|\bdance\b|broadway|arts|live show/i.test(g)) return 'Theater & Arts';
    if (/arena|sports|wrestling|monster|circus/i.test(g)) return 'Arena & Sports';
    return 'Music';
  }


  function concertRow(c) {
    const end = endOf(c);
    return GRPane.rowHTML(cid(c), GRPane.timeCell(c.date, c.time, end > c.date ? end : ''), `${h(c.artist)}${newBadge(c)}`, `${h(c.venue)} · ${h(c.genre)}`, isNew(c) ? ' is-new' : '');
  }
  function detailHTML(c) {
    if (!c) return '';
    const id = cid(c), end = endOf(c), bio = BIO[c.artist], aff = !!c.affiliate;
    const share = c.artist + ' at ' + c.venue + ', ' + fmt(c.date);
    const p = priceInfo(c), a = ageInfo(c), town = townOf(c.venue);
    return `<article class="read-card">
      <h2 class="read-title" id="read-title">${h(c.artist)}${newBadge(c)}</h2>
      <p class="read-when"><time datetime="${h(c.date)}">${h(GRPane.whenLine(c.date, c.time, end > c.date ? end : ''))}</time></p>
      <p class="read-place">${h(c.venue)}${town !== TOWN_UNKNOWN ? ` · ${h(town)}` : ''}</p>
      <div class="read-maps">${GRMAP.buttons(c.venue)}</div>
      <p class="read-tags"><span class="tag read-tag">${h(c.genre)}</span> <span class="tag read-tag">${h(p.label)}</span> <span class="tag read-tag">${h(a.label)}</span></p>
      ${addedLine(c)}
      ${GRPane.ticketsHTML(c.affiliate || c.link, 'Tickets', aff)}
      ${GRPane.bioHTML(bio ? [{ title: c.artist, text: bio.text, source: bio.source }] : [])}
      <div class="read-actions">${Marks.buttons(id)}<button type="button" class="b share" data-id="${id}" data-title="${h(share)}">Share</button>${GRPane.calHTML(id, GRICS.google(c))}</div>
    </article>`;
  }
  // ---- Just Announced: newest additions first (upcoming shows; seasonal events live on seasonal.html) ----
  const recent = [...shows.filter(c => ago(c.date) <= 0).map(c => ({ k: c.added, t: c.artist, s: `${c.venue} · ${fmt(c.date)}`, id: cid(c), n: isNew(c) }))]
    .filter(x => x.k).sort((a, b) => b.k.localeCompare(a.k)).slice(0, C.JUST_ANNOUNCED_MAX || 8);
  $('#just').innerHTML = recent.length ? recent.map(x =>
    `<li><a href="#${x.id}">${h(x.t)}</a> <span class="muted">${h(x.s)} · added ${fmt(x.k)}</span>${x.n ? ' <span class="new">NEW</span>' : ''}</li>`).join('')
    : '<li>Nothing new yet.</li>';


  // ---- populate filter dropdowns & category chips ----
  const uniq = vals => [...new Set(vals)].sort();
  const fill = (sel, vals) => sel.insertAdjacentHTML('beforeend', vals.map(v => `<option value="${h(v)}">${h(v)}</option>`).join(''));
  const towns = uniq(shows.map(c => townOf(c.venue))).sort((a, b) => a === TOWN_UNKNOWN ? 1 : (b === TOWN_UNKNOWN ? -1 : a.localeCompare(b)));
  fill($('#f-town'), towns);
  fill($('#f-venue'), uniq(shows.map(c => c.venue)));
  fill($('#f-genre'), uniq(shows.map(c => c.genre)));


  const presentCats = CAT_ORDER.filter(cat => shows.some(c => categoryOf(c.genre) === cat));
  const catWrap = $('#f-cat');
  if (catWrap) {
    catWrap.innerHTML = `<button type="button" class="chip on" data-cat="" aria-pressed="true">All</button>` +
      presentCats.map(cat => `<button type="button" class="chip" data-cat="${h(cat)}" aria-pressed="false">${h(cat)}</button>`).join('');
  }


  // ---- search normalization ----
  const norm = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/['’`´]s\b/g, '')
    .replace(/['’`´.]/g, '')
    .replace(/\bsaint\b/g, 'st')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  const searchBlob = c => {
    const bio = (BIO[c.artist] && BIO[c.artist].text) || '';
    const extra = /^(classical|orchestral)$/i.test(c.genre) ? ' classical orchestral symphony concerto philharmonic' : '';
    const vExtra = c.venue === 'St. Cecilia Music Center' ? ' saint cecilia royce auditorium' : '';
    const t = townOf(c.venue);
    const tExtra = t !== TOWN_UNKNOWN ? ' ' + t : '';
    return norm(c.artist + ' ' + c.venue + ' ' + c.genre + ' ' + categoryOf(c.genre) + ' ' + bio + extra + vExtra + tExtra);
  };


  const qEl = $('#f-q'), townEl = $('#f-town'), venueEl = $('#f-venue'), genreEl = $('#f-genre');
  const priceEl = $('#f-price'), ageEl = $('#f-age'), mineEl = $('#f-mine'), newEl = $('#f-new');
  const whenWrap = $('#f-when');


  let whenState = '', catState = '';
  function setWhenUI(val) {
    whenState = val || '';
    if (!whenWrap) return;
    whenWrap.querySelectorAll('button[data-when]').forEach(b => {
      const on = b.dataset.when === whenState;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setCatUI(val) {
    catState = val || '';
    if (!catWrap) return;
    catWrap.querySelectorAll('button[data-cat]').forEach(b => {
      const on = b.dataset.cat === catState;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setSelectIfValid(el, val, ci) {
    if (!el) return;
    if (!val) { el.value = ''; return; }
    const low = val.toLowerCase();
    const match = [...el.options].find(o => ci ? o.value.toLowerCase() === low : o.value === val);
    el.value = match ? match.value : '';
  }


  let pane, booted = false, lockWeek = false, syncingUrl = false;
  function applyFromUrl() {
    const p = new URLSearchParams(location.search);
    if (qEl) qEl.value = p.get('q') || '';
    const rawWhen = (p.get('when') || '').toLowerCase();
    setWhenUI(['tonight', 'weekend', 'next7'].includes(rawWhen) ? rawWhen : '');
    const rawCat = (p.get('cat') || '').toLowerCase();
    const matchedCat = presentCats.find(cat => cat.toLowerCase() === rawCat) || '';
    setCatUI(matchedCat);
    setSelectIfValid(townEl, p.get('town'), true);
    setSelectIfValid(venueEl, p.get('venue'), true);
    setSelectIfValid(genreEl, p.get('genre'), true);
    const rawPrice = p.get('price') || (p.get('free') === '1' ? 'free' : '');
    setSelectIfValid(priceEl, rawPrice, true);
    setSelectIfValid(ageEl, p.get('age'), true);
    setSelectIfValid(mineEl, p.get('mine'), true);
    if (newEl) newEl.checked = p.get('new') === '1';
    const wk = (p.get('week') || '').toLowerCase();
    if (pane && ['this', 'next', 'later'].includes(wk) && pane.week() !== wk) pane.setWeek(wk);
  }
  function syncUrl(push) {
    if (syncingUrl) return;
    const p = new URLSearchParams(location.search);
    const setOrDel = (k, v) => { if (v) p.set(k, v); else p.delete(k); };
    setOrDel('q', qEl ? qEl.value.trim() : '');
    setOrDel('when', whenState);
    setOrDel('cat', catState);
    setOrDel('town', townEl ? townEl.value : '');
    setOrDel('venue', venueEl ? venueEl.value : '');
    setOrDel('genre', genreEl ? genreEl.value : '');
    setOrDel('price', priceEl ? priceEl.value : '');
    p.delete('free');
    setOrDel('age', ageEl ? ageEl.value : '');
    setOrDel('mine', mineEl ? mineEl.value : '');
    setOrDel('new', newEl && newEl.checked ? '1' : '');
    const wk = pane ? pane.week() : 'this';
    setOrDel('week', (!range() && !whenState && wk && wk !== 'this') ? wk : '');
    const qsStr = p.toString();
    const nextUrl = location.pathname + (qsStr ? '?' + qsStr : '') + location.hash;
    const curUrl = location.pathname + location.search + location.hash;
    if (nextUrl === curUrl) return;
    syncingUrl = true;
    try { history[push ? 'pushState' : 'replaceState'](null, '', nextUrl); } finally { syncingUrl = false; }
  }


  function render(urlMode) {
    const t = townEl ? townEl.value : '', v = venueEl.value, g = genreEl.value;
    const pr = priceEl ? priceEl.value : '', ag = ageEl ? ageEl.value : '';
    const mine = mineEl.value, nw = newEl.checked;
    const rawQ = qEl ? qEl.value : '';
    const parsed = parseQueryDate(rawQ);
    const q = norm(parsed.remainder);
    const qFiltered = q ? q.split(' ').filter(w => w && !/^(a|an|the|at|in|on|of|for|to)$/.test(w)) : [];
    const qToks = qFiltered.length ? qFiltered : (q ? q.split(' ').filter(Boolean) : []);


    const genreOk = c => !g || c.genre === g || ((g === 'Classical' || g === 'Orchestral') && (c.genre === 'Classical' || c.genre === 'Orchestral'));
    const catOk = c => !catState || categoryOf(c.genre) === catState;
    const townOk = c => !t || townOf(c.venue) === t;
    const priceOk = c => {
      if (!pr) return true;
      const info = priceInfo(c);
      if (pr === 'free') return info.kind === 'free';
      if (pr === 'under20') return info.amount !== null && info.amount < 20;
      if (pr === 'unknown') return info.kind === 'unknown';
      return true;
    };
    const ageOk = c => !ag || ageInfo(c).code === ag;
    const qOk = c => !qToks.length || (c._q || (c._q = searchBlob(c)), qToks.every(tok => c._q.includes(tok)));
    const ok = c => townOk(c) && (!v || c.venue === v) && catOk(c) && genreOk(c) && priceOk(c) && ageOk(c) && Marks.match(cid(c), mine) && (!nw || isNew(c)) && qOk(c);


    const customRg = range();
    const shortRg = !customRg && whenState ? shortcutRange(whenState) : null;
    const typedRg = !customRg && !shortRg && parsed.range ? parsed : null;
    const activeRg = customRg || (shortRg && shortRg.range) || (typedRg && typedRg.range) || null;
    const activeLabel = customRg ? `${md(customRg[0])} to ${md(customRg[1])}` : (shortRg ? shortRg.label : (typedRg ? typedRg.label : ''));
    const inR = !!activeRg, wk = pane.week();
    const hasFilter = !!(t || v || catState || g || pr || ag || mine || nw || qToks.length || whenState || typedRg);


    const upcoming = w => shows.filter(c => c.week === w && endOf(c) >= today);
    const counts = { this: upcoming('this').filter(ok).length, next: upcoming('next').filter(ok).length, later: upcoming('later').filter(ok).length };
    const all = inR ? shows.filter(c => c.date <= activeRg[1] && endOf(c) >= activeRg[0]) : upcoming(wk);
    const list = all.filter(ok);
    if (!booted) {
      booted = true;
      if (!inR && !location.hash && !list.length && !initQs.get('week')) {
        const jump = ['this', 'next', 'later'].find(w => counts[w]);
        if (jump && jump !== wk) { pane.setWeek(jump); render(false); return; }
      }
    }
    $('.subtitle').textContent = inR ? (customRg ? `Shows from ${activeLabel}` : `Concerts, ${activeLabel}`) : `Concerts, ${WEEK_NAME[wk]}`;
    const note = $('#list-note');
    if (inR) {
      note.hidden = false;
      const span = activeRg[0] === activeRg[1] ? md(activeRg[0]) : `${md(activeRg[0])} to ${md(activeRg[1])}`;
      note.textContent = `${list.length} show${list.length === 1 ? '' : 's'}` + (list.length < all.length ? ` (of ${all.length}, filters on)` : '') + ` for ${activeLabel} (${span})`;
    } else if (hasFilter) {
      note.hidden = false;
      note.textContent = `${list.length} show${list.length === 1 ? '' : 's'} (of ${all.length}) in ${WEEK_NAME[wk]}`;
    } else {
      note.hidden = true;
      note.textContent = '';
    }
    const windowStart = inR ? activeRg[0] : WEEKS.ranges[wk][0];
    const empty = all.length ? 'No shows match these filters.' : (inR ? 'Nothing listed in those dates yet; check back, we add shows daily.' : (wk === 'this' ? 'No shows this week.' : wk === 'next' ? 'No shows next week.' : 'Nothing listed later yet.'));
    const agenda = $('#agenda');
    agenda.innerHTML = list.length ? GRPane.groupDays(list, c => GRPane.anchorDate(c.date, endOf(c), windowStart, today), concertRow, today) : `<p class="few">${empty}</p>`;
    if (!inR && wk === 'this' && list.length && list.length === all.length && all.length < 3 && !hasFilter) agenda.insertAdjacentHTML('beforeend', '<p class="few">Few shows found this week.</p>');
    pane.setCounts(counts);
    pane.afterRender(list.map(cid));
    newCount(shows.filter(c => ago(c.date) <= 0 && isNew(c)).length, newEl);
    if (urlMode === 'push') syncUrl(true);
    else if (urlMode === 'replace') syncUrl(false);
  }


  // ---- date range picker ("Looking for something further out?"): shared code in date-range.js ----
  const DR = DateRange.init({ today, lastDate: shows.map(endOf).sort().pop(), onChange: () => { if (range() && whenState) setWhenUI(''); render('replace'); }, toast: m => toast(m) }), range = DR.range, md = DR.md;
  pane = GRPane.attach({
    weekOf: id => { const c = shows.find(c => cid(c) === id); return c ? c.week : null; },
    inRange: () => !!(range() || whenState),
    clearRange() { lockWeek = true; if (range()) $('#r-back').click(); if (whenState) setWhenUI(''); lockWeek = false; },
    render: () => render('push'),
    detail: id => detailHTML(shows.find(c => cid(c) === id)),
    emptyDetail: () => `<p class="read-empty">${(range() || whenState) ? 'Nothing in those dates to open.' : 'Nothing to open ' + (WEEK_NAME[pane.week()] || 'here').toLowerCase() + '.'}</p>`,
    listLabel: () => (range() || whenState) ? 'Shows in the selected dates' : WEEK_NAME[pane.week()] + ' shows'
  });


  $('#r-back').addEventListener('click', () => { if (!lockWeek) pane.setWeek('this'); }, true);
  document.querySelectorAll('.filters select, .filters input').forEach(x => x.addEventListener('change', () => render('push')));
  if (qEl) {
    qEl.addEventListener('input', () => render('replace'));
    qEl.addEventListener('keydown', ev => { if (ev.key === 'Enter') syncUrl(true); });
  }
  if (whenWrap) {
    whenWrap.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-when]'); if (!b) return;
      const next = whenState === b.dataset.when ? '' : b.dataset.when;
      if (next && range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; }
      setWhenUI(next);
      render('push');
    });
  }
  if (catWrap) {
    catWrap.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-cat]'); if (!b) return;
      setCatUI(catState === b.dataset.cat ? '' : b.dataset.cat);
      render('push');
    });
  }
  $('#f-clear').addEventListener('click', () => {
    if (townEl) townEl.value = '';
    venueEl.value = genreEl.value = '';
    if (priceEl) priceEl.value = '';
    if (ageEl) ageEl.value = '';
    mineEl.value = '';
    newEl.checked = false;
    if (qEl) qEl.value = '';
    setWhenUI('');
    setCatUI('');
    if (range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; }
    render('push');
  });
  $('#newcount') && $('#newcount').addEventListener('click', ev => { if (ev.target.closest('.newtoggle')) { newEl.checked = !newEl.checked; render('push'); } });
  $('#just').addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]'); if (!a) return;
    if (pane.openId(a.getAttribute('href').slice(1), { toTop: true })) ev.preventDefault();
  });
  window.addEventListener('popstate', () => { applyFromUrl(); render(false); });


  applyFromUrl();
  render(false);
  syncUrl(false);


  // ---- buttons (event delegation) ----
  const byId = id => shows.find(c => cid(c) === id);
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2500); }
  // Google link: title reflects the current mark at click time (★ Going / ♥ Interested)
  const gcalFix = ev => { const a = ev.target.closest('a.gcal'); if (!a || !a.dataset.id) return; const c = byId(a.dataset.id); if (c) a.href = GRICS.google(c, Marks.state(a.dataset.id)); };
  document.addEventListener('click', gcalFix, true); document.addEventListener('auxclick', gcalFix, true); document.addEventListener('contextmenu', gcalFix, true);
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const id = b.dataset.id;
    if (Marks.handle(b)) {
      if (mineEl.value) render(false);
    } else if (b.classList.contains('share')) {
      const url = SITE + '#' + id, title = b.dataset.title;
      if (navigator.share) { try { await navigator.share({ title, text: title + ' — Grand Rapids Happenings', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); toast('Link copied!'); } catch (e) { window.prompt('Copy this link:', url); }
    } else if (b.classList.contains('ics')) {
      const c = byId(id); if (!c) return;
      const blob = new Blob([GRICS.calendar([c], c.artist, Marks.state(id))], { type: 'text/calendar' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = GRICS.id(c) + '.ics';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });


  // Bios render in the reading pane (bios.js). bio-modal.js stays available if a page still opens it.


  // ---- calendar subscribe links ----
  const feed = SITE.replace(/\/?$/, '/') + 'concerts.ics';
  $('#sub-webcal').href = feed.replace(/^https?:/, 'webcal:');
  $('#sub-google').href = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(feed.replace(/^https?:/, 'webcal:'));
  $('#sub-url').textContent = feed;


  // ---- schema.org Event JSON-LD (helps Google show these as events) ----
  const ld = shows.filter(c => ago(c.date) <= 0).map(c => ({
    '@context': 'https://schema.org', '@type': /^(Theater|Comedy|Musical|Live Show|Family Show)$/.test(c.genre) ? 'Event' : 'MusicEvent', name: c.artist, startDate: GRICS.startISO(c),
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: c.venue, address: { '@type': 'PostalAddress', ...(VMAP[c.venue] ? { streetAddress: typeof VMAP[c.venue] === 'string' ? VMAP[c.venue] : VMAP[c.venue].address } : {}), addressLocality: townOf(c.venue) !== TOWN_UNKNOWN ? townOf(c.venue) : 'Grand Rapids', addressRegion: 'MI', addressCountry: 'US' } },
    performer: { '@type': 'PerformingGroup', name: c.artist }, url: c.link,
    ...GRICS.eventLd(c, BIO[c.artist] && BIO[c.artist].text)
  }));
  const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(ld); document.head.appendChild(s);


  // ---- optional: Submit-an-event form + giscus comments (hidden until set in config.js) ----
  if (C.SUBMIT_FORM_URL) { $('#submit').hidden = false; $('#submit-link').href = C.SUBMIT_FORM_URL; }
  const G = C.GISCUS || {};
  if (G.repo && G.repoId && G.category && G.categoryId) {
    $('#comments').hidden = false;
    const gs = document.createElement('script'); gs.src = 'https://giscus.app/client.js'; gs.async = true; gs.crossOrigin = 'anonymous';
    Object.entries({ repo: G.repo, 'repo-id': G.repoId, category: G.category, 'category-id': G.categoryId, mapping: 'pathname',
      'reactions-enabled': '1', 'input-position': 'top', theme: 'light', lang: 'en', loading: 'lazy' }).forEach(([k, v]) => gs.setAttribute('data-' + k, v));
    $('#giscus').appendChild(gs);
  }
})();
