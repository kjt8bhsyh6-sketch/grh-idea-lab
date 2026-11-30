// Page logic: renders shows, NEW badges, Just Announced, filters, favorites, calendar, sharing.
// You normally never need to edit this file — edit concerts.js or config.js (seasonal events: seasonal.js + seasonal-app.js) instead.
(function () {
  const C = (typeof CONFIG !== 'undefined' && CONFIG) || {}, NEW_DAYS = C.NEW_DAYS || 7, SITE = C.SITE_URL || location.href.split('#')[0];
  const $ = s => document.querySelector(s);
  const h = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  const fmtShort = d => new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
  function daysBetween(a, b) {
    return Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
  }
  function dow(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
  function shortcutRange(key) {
    if (key === 'tonight') return { range: [today, today], label: 'Tonight', short: 'Tonight' };
    if (key === 'next7') return { range: [today, addDays(today, 6)], label: 'Next 7 days', short: 'Next 7d' };
    if (key === 'weekend') {
      const d = dow(today);
      const startOff = d === 0 ? 0 : (d === 6 ? 0 : 5 - d);
      const endOff = d === 0 ? 0 : 7 - d;
      return { range: [addDays(today, startOff), addDays(today, endOff)], label: 'This weekend', short: 'Weekend' };
    }
    return null;
  }
  const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
  const DAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };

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

  // Categories with emoji icons (Community excludes "Talk" so Film & Talk keeps its current category).
  const CAT_ORDER = ['Music', 'Comedy', 'Classical & Choral', 'Theater & Arts', 'Family', 'Arena & Sports', 'Food & Drink', 'Outdoors', 'Community'];
  const CAT_ICON = {
    Music: '🎸',
    Comedy: '🎤',
    'Classical & Choral': '🎻',
    'Theater & Arts': '🎭',
    Family: '👨‍👩‍👧',
    'Arena & Sports': '🏟️',
    'Food & Drink': '🍽️',
    Outdoors: '🌲',
    Community: '🏛️'
  };
  function categoryOf(genre) {
    const g = String(genre || '').trim();
    if (/comedy|stand-?up|improv/i.test(g)) return 'Comedy';
    if (/classical|orchestral|choral|symphony|opera/i.test(g)) return 'Classical & Choral';
    if (/farmers?\s*market|\bfood\b|\bdrink\b|\bmarket\b/i.test(g)) return 'Food & Drink';
    if (/nature|hik(?:e|ing)|\bpark\b|outdoor/i.test(g)) return 'Outdoors';
    if (/library|lecture|festival|street\s*event|community/i.test(g)) return 'Community';
    if (/family|kids|storytime|museum\s*studio/i.test(g)) return 'Family';
    if (/dance\s+party/i.test(g)) return 'Music';
    if (/theat(?:er|re)|musical|ballet|\bdance\b|broadway|arts|live show/i.test(g)) return 'Theater & Arts';
    if (/arena|sports|wrestling|monster|circus/i.test(g)) return 'Arena & Sports';
    return 'Music';
  }

  // ---- populate town buttons, drawer dropdowns & autocomplete datalist ----
  const uniq = vals => [...new Set(vals)].sort();
  const fill = (sel, vals) => sel.insertAdjacentHTML('beforeend', vals.map(v => `<option value="${h(v)}">${h(v)}</option>`).join(''));
  const towns = uniq(shows.map(c => townOf(c.venue))).sort((a, b) => a === TOWN_UNKNOWN ? 1 : (b === TOWN_UNKNOWN ? -1 : a.localeCompare(b)));
  const knownTowns = towns.filter(t => t !== TOWN_UNKNOWN).sort((a, b) => b.length - a.length);
  fill($('#f-venue'), uniq(shows.map(c => c.venue)));
  fill($('#f-genre'), uniq(shows.map(c => c.genre)));

  const townListEl = $('#f-town-list');
  if (townListEl) {
    townListEl.innerHTML = `<button type="button" class="popbtn on" data-town="" aria-pressed="true">All towns</button>` +
      towns.map(tw => `<button type="button" class="popbtn" data-town="${h(tw)}" aria-pressed="false">${h(tw)}</button>`).join('');
  }
  const presentCats = CAT_ORDER.filter(cat => shows.some(c => categoryOf(c.genre) === cat));
  const suggestEl = $('#f-suggest');
  if (suggestEl) {
    const upcomingAll = shows.filter(c => endOf(c) >= today);
    const sugItems = uniq([...knownTowns, ...upcomingAll.map(c => c.venue), ...upcomingAll.map(c => c.artist)]);
    suggestEl.innerHTML = sugItems.map(v => `<option value="${h(v)}"></option>`).join('');
  }

  // ---- normalization, stopwords, genre-only synonyms, Damerau-Levenshtein & mixed-query parser ----
  const norm = s => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`´]s\b/g, '')
    .replace(/['’`´.]/g, '')
    .replace(/\bsaint\b/g, 'st')
    .replace(/[^a-z0-9]+/g, ' ').trim();

  const STOPWORDS = /^(?:and|the|a|an|of|at|in|on|with|for)$/;

  // Synonyms match ONLY against genre/category text (never artist names or bios).
  const SYNONYMS = {
    standup: ['comedy', 'improv', 'standup'],
    'stand up': ['comedy', 'improv', 'standup'],
    comedian: ['comedy', 'improv', 'standup'],
    comedians: ['comedy', 'improv', 'standup'],
    comic: ['comedy', 'improv'],
    comics: ['comedy', 'improv'],
    laugh: ['comedy', 'improv'],
    kids: ['family', 'kids', 'storytime', 'children'],
    kid: ['family', 'kids', 'storytime', 'children'],
    children: ['family', 'kids', 'storytime'],
    child: ['family', 'kids', 'storytime'],
    toddler: ['family', 'storytime', 'kids'],
    symphony: ['classical', 'orchestral', 'symphony', 'choral'],
    orchestra: ['classical', 'orchestral', 'symphony'],
    orchestral: ['classical', 'orchestral', 'symphony'],
    philharmonic: ['classical', 'orchestral', 'symphony'],
    concerto: ['classical', 'orchestral'],
    choir: ['choral', 'classical'],
    choral: ['choral', 'classical'],
    jazz: ['jazz', 'swing', 'big band'],
    blues: ['blues', 'soul', 'rhythm'],
    bluegrass: ['bluegrass', 'folk', 'americana', 'roots'],
    country: ['country', 'americana', 'bluegrass'],
    rock: ['rock', 'indie', 'alternative', 'alt', 'metal', 'punk', 'classic rock'],
    'hip hop': ['hip hop', 'rap', 'r b'],
    hiphop: ['hip hop', 'rap', 'r b'],
    rap: ['hip hop', 'rap'],
    edm: ['dance party', 'electronic', 'dj'],
    dj: ['dance party', 'electronic', 'dj'],
    rave: ['dance party', 'electronic'],
    electronic: ['dance party', 'electronic', 'edm'],
    play: ['theater', 'theatre', 'musical', 'broadway'],
    plays: ['theater', 'theatre', 'musical'],
    broadway: ['theater', 'theatre', 'musical'],
    ballet: ['dance', 'ballet', 'theater'],
    hike: ['outdoors', 'nature', 'hike', 'park'],
    hiking: ['outdoors', 'nature', 'hike', 'park'],
    trail: ['outdoors', 'nature', 'park'],
    nature: ['outdoors', 'nature', 'park'],
    farmers: ['farmers market', 'food', 'market'],
    author: ['library', 'lecture', 'community'],
    books: ['library', 'storytime', 'community']
  };

  function editDist(a, b, maxD) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > maxD) return maxD + 1;
    if (a === b) return 0;
    const d = Array.from({ length: la + 1 }, () => new Array(lb + 1));
    for (let i = 0; i <= la; i++) d[i][0] = i;
    for (let j = 0; j <= lb; j++) d[0][j] = j;
    for (let i = 1; i <= la; i++) {
      let rowMin = maxD + 1;
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          v = Math.min(v, d[i - 2][j - 2] + 1);
        }
        d[i][j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > maxD) return maxD + 1;
    }
    return d[la][lb];
  }
  const maxErr = w => w.length >= 5 ? 2 : (w.length >= 3 ? 1 : 0);
  function fuzzyWordIn(tok, words) {
    const lim = maxErr(tok);
    if (!lim) return words.some(w => w === tok || w.startsWith(tok));
    return words.some(w => w.includes(tok) || editDist(tok, w, lim) <= lim);
  }

  function idx(c) {
    if (c._idx) return c._idx;
    const t = townOf(c.venue);
    const bioText = [BIO[c.artist] && BIO[c.artist].text, c.description, c.desc, c.notes].filter(Boolean).join(' ');
    const vExtra = c.venue === 'St. Cecilia Music Center' ? ' saint cecilia royce auditorium' : '';
    const gExtra = /^(classical|orchestral)$/i.test(c.genre) ? ' classical orchestral symphony concerto philharmonic' : '';
    const title = norm(c.artist);
    const venueTown = norm(c.venue + vExtra + (t !== TOWN_UNKNOWN ? ' ' + t : ''));
    const genreCat = norm(c.genre + ' ' + categoryOf(c.genre) + gExtra);
    const bio = norm(bioText);
    const fuzzyWords = [...new Set((title + ' ' + venueTown).split(' ').filter(Boolean))];
    return (c._idx = { title, venueTown, genreCat, bio, fuzzyWords });
  }

  const CAT_QUERY_PATTERNS = [
    { re: /\b(?:classical|choral)\b/i, cat: 'Classical & Choral' },
    { re: /\b(?:theater|theatre)\b/i, cat: 'Theater & Arts' },
    { re: /\b(?:food\s*(?:&|and)\s*drink|farmers?\s*market)\b/i, cat: 'Food & Drink' },
    { re: /\b(?:arena\s*(?:&|and)\s*sports|sports)\b/i, cat: 'Arena & Sports' },
    { re: /\boutdoors?\b/i, cat: 'Outdoors' },
    { re: /\bcommunity\b/i, cat: 'Community' },
    { re: /\bfamily\b/i, cat: 'Family' },
    { re: /\bcomedy\b/i, cat: 'Comedy' },
    { re: /\bmusic\b/i, cat: 'Music' }
  ];

  function parseQuery(raw) {
    let text = String(raw || '').trim();
    let range = null, dateLabel = '', dateShort = '', whenKey = '', town = '', price = '', age = '', cat = '';
    const matched = { date: '', town: '', price: '', age: '', cat: '' };
    const strip = (re, kind, fn) => {
      const m = re.exec(text);
      if (!m) return false;
      const res = fn(m);
      if (!res) return false;
      if (kind) matched[kind] = m[0];
      text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
      return true;
    };

    strip(/\b(on|this|next)\s+weekend\b/i, 'date', m => {
      const base = shortcutRange('weekend');
      if (m[1].toLowerCase() === 'next') { range = [addDays(base.range[0], 7), addDays(base.range[1], 7)]; dateLabel = 'Next weekend'; dateShort = 'Next wknd'; }
      else { range = base.range; dateLabel = base.label; dateShort = base.short; whenKey = 'weekend'; }
      return true;
    });
    if (!range) strip(/\bnext\s+7\s+days?\b|\bnext\s+seven\s+days?\b/i, 'date', () => { const r = shortcutRange('next7'); range = r.range; dateLabel = r.label; dateShort = r.short; whenKey = 'next7'; return true; });
    if (!range) strip(/\b(?:tonight|today)\b/i, 'date', () => { const r = shortcutRange('tonight'); range = r.range; dateLabel = r.label; dateShort = r.short; whenKey = 'tonight'; return true; });
    if (!range) strip(/\btomorrow\b/i, 'date', () => { const t = addDays(today, 1); range = [t, t]; dateLabel = 'Tomorrow'; dateShort = 'Tomorrow'; return true; });
    if (!range) strip(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i, 'date', m => {
      const mo = MONTHS[m[1].toLowerCase()], da = +m[2];
      if (!mo || da < 1 || da > 31) return false;
      let y = +today.slice(0, 4);
      let iso = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
      if (iso < today) { y += 1; iso = `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`; }
      const dt = new Date(iso + 'T12:00:00Z');
      if (dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== da) return false;
      range = [iso, iso]; dateLabel = fmt(iso); dateShort = fmtShort(iso); return true;
    });
    if (!range) strip(/\b(on|this|next)\s+(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b/i, 'date', m => {
      const mod = m[1].toLowerCase(), target = DAYS[m[2].toLowerCase()];
      let diff = (target - dow(today) + 7) % 7;
      if (mod === 'next' && diff === 0) diff = 7;
      const iso = addDays(today, diff);
      range = [iso, iso]; dateLabel = fmt(iso); dateShort = fmtShort(iso); return true;
    });

    if (!strip(/\b(?:free|no\s+cover)\b/i, 'price', () => { price = 'free'; return true; })) {
      strip(/\b(?:under\s*\$?\s*20|cheap)\b/i, 'price', () => { price = 'under20'; return true; });
    }
    if (!strip(/\ball[\s-]?ages\b/i, 'age', () => { age = 'all-ages'; return true; })) {
      if (!strip(/\b21\s*\+/i, 'age', () => { age = '21+'; return true; })) {
        strip(/\b18\s*\+/i, 'age', () => { age = '18+'; return true; });
      }
    }
    for (const tw of knownTowns) {
      if (strip(new RegExp('\\b' + escRe(tw) + '\\b', 'i'), 'town', () => { town = tw; return true; })) break;
    }
    for (const cp of CAT_QUERY_PATTERNS) {
      if (presentCats.includes(cp.cat) && strip(cp.re, 'cat', () => { cat = cp.cat; return true; })) break;
    }
    if (!range) {
      strip(/^\s*weekend\s*$/i, 'date', () => { const r = shortcutRange('weekend'); range = r.range; dateLabel = r.label; dateShort = r.short; whenKey = 'weekend'; return true; });
    }
    if (!range) {
      strip(/^\s*(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\s*$/i, 'date', m => {
        const target = DAYS[m[1].toLowerCase()];
        const diff = (target - dow(today) + 7) % 7;
        const iso = addDays(today, diff);
        range = [iso, iso]; dateLabel = fmt(iso); dateShort = fmtShort(iso); return true;
      });
    }
    return { range, dateLabel, dateShort, whenKey, town, price, age, cat, remainder: text, matched };
  }

  function removePhrase(raw, phrase) {
    if (!phrase) return raw;
    return String(raw || '').replace(new RegExp('\\b' + escRe(phrase).replace(/\s+/g, '\\s+') + '\\b', 'i'), ' ')
      .replace(/\s+/g, ' ').trim();
  }

  // Tiered ranking: 1=exact title, 2=venue/town, 3=genre/category or synonym (genre/category ONLY), 4=bio (literal tokens), 5=fuzzy
  function scoreShow(c, qToks, rawPhrase, allowFuzzy) {
    if (!qToks.length) return 1;
    const ix = idx(c);
    if (qToks.every(tok => ix.title.includes(tok))) return 1;
    const tv = ix.title + ' ' + ix.venueTown;
    if (qToks.every(tok => tv.includes(tok))) return 2;
    const phraseSyns = SYNONYMS[rawPhrase] || null;
    if (phraseSyns && phraseSyns.some(s => ix.genreCat.includes(s))) return 3;
    const tokGenreSyn = tok => tv.includes(tok) || ix.genreCat.includes(tok) || (SYNONYMS[tok] && SYNONYMS[tok].some(s => ix.genreCat.includes(s)));
    if (qToks.every(tokGenreSyn)) return 3;
    const allLit = tv + ' ' + ix.genreCat + ' ' + ix.bio;
    if (qToks.every(tok => allLit.includes(tok))) return 4;
    if (allowFuzzy && qToks.every(tok => fuzzyWordIn(tok, ix.fuzzyWords))) return 5;
    return 0;
  }

  function bestDidYouMean(remRaw, pool) {
    const qn = norm(remRaw);
    if (!qn || qn.length < 3) return [];
    const qToks = qn.split(' ').filter(w => w && !STOPWORDS.test(w));
    if (!qToks.length) return [];
    const cands = new Map();
    pool.forEach(c => {
      if (!cands.has(c.artist)) cands.set(c.artist, norm(c.artist));
      if (!cands.has(c.venue)) cands.set(c.venue, norm(c.venue));
    });
    const scored = [];
    for (const [label, nl] of cands.entries()) {
      const words = nl.split(' ').filter(Boolean);
      let total = 0, matchedCount = 0;
      for (const t of qToks) {
        const lim = t.length >= 5 ? 3 : (t.length >= 3 ? 1 : 0);
        let best = lim + 1;
        for (const w of words) {
          const d = w.includes(t) ? 0 : editDist(t, w, lim);
          if (d < best) best = d;
        }
        if (best <= lim) { matchedCount++; total += best; }
      }
      if (matchedCount === qToks.length) scored.push({ label, score: total, lenDiff: Math.abs(nl.length - qn.length) });
    }
    scored.sort((a, b) => a.score - b.score || a.lenDiff - b.lenDiff || a.label.localeCompare(b.label));
    return scored.slice(0, 3).map(x => x.label);
  }

  function nearestDates(targetIso, pool) {
    const byDate = new Map();
    pool.forEach(c => {
      if (endOf(c) < today) return;
      const d = c.date >= today ? c.date : today;
      byDate.set(d, (byDate.get(d) || 0) + 1);
    });
    return [...byDate.entries()]
      .map(([date, count]) => ({ date, count, dist: Math.abs(daysBetween(date, targetIso)) }))
      .sort((a, b) => a.dist - b.dist || a.date.localeCompare(b.date))
      .slice(0, 3);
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
  function renderJustAnnounced(pool, hasFilter) {
    const justEl = $('#just');
    if (!justEl) return;
    const recent = pool.filter(c => ago(c.date) <= 0 && c.added)
      .map(c => ({ k: c.added, t: c.artist, s: `${c.venue} · ${fmt(c.date)}`, id: cid(c), n: isNew(c) }))
      .sort((a, b) => b.k.localeCompare(a.k))
      .slice(0, C.JUST_ANNOUNCED_MAX || 8);
    justEl.innerHTML = recent.length ? recent.map(x =>
      `<li><a href="#${x.id}">${h(x.t)}</a> <span class="muted">${h(x.s)} · added ${fmt(x.k)}</span>${x.n ? ' <span class="new">NEW</span>' : ''}</li>`).join('')
      : `<li>${hasFilter ? 'No matching new announcements.' : 'Nothing new yet.'}</li>`;
  }

  const qEl = $('#f-q'), venueEl = $('#f-venue'), genreEl = $('#f-genre');
  const ageEl = $('#f-age'), mineEl = $('#f-mine'), newEl = $('#f-new');
  const whenWrap = $('#f-when'), catWrap = $('#f-cat'), activeWrap = $('#f-active'), priceListEl = $('#f-price-list');
  const popPairs = [
    { btn: $('#p-when-btn'), pop: $('#p-when') },
    { btn: $('#p-where-btn'), pop: $('#p-where') },
    { btn: $('#p-price-btn'), pop: $('#p-price') }
  ];
  const moreBtn = $('#f-more-btn'), drawerEl = $('#f-drawer'), backdropEl = $('#f-backdrop'), drawerCloseBtn = $('#f-drawer-close');

  let whenState = '', townState = '', priceState = '', catState = '';
  let activePopBtn = null;
  const qDriven = { town: false, price: false, age: false, cat: false, when: false };
  let lastParsed = parseQuery('');

  function closePopovers(restoreFocus) {
    const prev = activePopBtn;
    activePopBtn = null;
    popPairs.forEach(({ btn, pop }) => {
      if (pop) pop.hidden = true;
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
    if (restoreFocus && prev) prev.focus();
  }
  function openPopover(targetBtn, targetPop) {
    const wasOpen = !targetPop.hidden;
    closePopovers(false);
    if (!wasOpen) {
      targetPop.hidden = false;
      targetBtn.setAttribute('aria-expanded', 'true');
      activePopBtn = targetBtn;
    }
  }
  function setDrawer(open) {
    if (!drawerEl || !backdropEl) return;
    if (open) closePopovers(false);
    drawerEl.hidden = !open;
    backdropEl.hidden = !open;
    if (moreBtn) moreBtn.setAttribute('aria-expanded', String(open));
    if (open && drawerCloseBtn) drawerCloseBtn.focus();
    else if (!open && moreBtn) moreBtn.focus();
  }

  function setWhenUI(val) {
    whenState = val || '';
    if (!whenWrap) return;
    whenWrap.querySelectorAll('button[data-when]').forEach(b => {
      const on = b.dataset.when === whenState;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setTownUI(val) {
    townState = val || '';
    if (!townListEl) return;
    townListEl.querySelectorAll('button[data-town]').forEach(b => {
      const on = b.dataset.town === townState;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setPriceUI(val) {
    priceState = val || '';
    if (!priceListEl) return;
    priceListEl.querySelectorAll('button[data-price]').forEach(b => {
      const on = b.dataset.price === priceState;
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
    Object.keys(qDriven).forEach(k => { qDriven[k] = false; });
    if (qEl) qEl.value = p.get('q') || '';
    const rawWhen = (p.get('when') || '').toLowerCase();
    setWhenUI(['tonight', 'weekend', 'next7'].includes(rawWhen) ? rawWhen : '');
    const rawCat = (p.get('cat') || '').toLowerCase();
    catState = presentCats.find(cat => cat.toLowerCase() === rawCat) || '';
    const rawTown = (p.get('town') || '').toLowerCase();
    setTownUI(towns.find(tw => tw.toLowerCase() === rawTown) || '');
    setSelectIfValid(venueEl, p.get('venue'), true);
    setSelectIfValid(genreEl, p.get('genre'), true);
    const rawPrice = (p.get('price') || (p.get('free') === '1' ? 'free' : '')).toLowerCase();
    setPriceUI(['free', 'under20', 'unknown'].includes(rawPrice) ? rawPrice : '');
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
    setOrDel('town', townState);
    setOrDel('venue', venueEl ? venueEl.value : '');
    setOrDel('genre', genreEl ? genreEl.value : '');
    setOrDel('price', priceState);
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

  function syncQueryToControls(parsed) {
    if (parsed.town && (!townState || qDriven.town)) { setTownUI(parsed.town); qDriven.town = true; }
    else if (!parsed.town && qDriven.town) { setTownUI(''); qDriven.town = false; }
    if (parsed.price && (!priceState || qDriven.price)) { setPriceUI(parsed.price); qDriven.price = true; }
    else if (!parsed.price && qDriven.price) { setPriceUI(''); qDriven.price = false; }
    if (ageEl) {
      if (parsed.age && (!ageEl.value || qDriven.age)) { ageEl.value = parsed.age; qDriven.age = true; }
      else if (!parsed.age && qDriven.age) { ageEl.value = ''; qDriven.age = false; }
    }
    if (parsed.cat && (!catState || qDriven.cat)) { catState = parsed.cat; qDriven.cat = true; }
    else if (!parsed.cat && qDriven.cat) { catState = ''; qDriven.cat = false; }
    if (parsed.whenKey && (!whenState || qDriven.when)) { setWhenUI(parsed.whenKey); qDriven.when = true; }
    else if (!parsed.whenKey && qDriven.when) { setWhenUI(''); qDriven.when = false; }
  }

  function updateToolbarLabels(shortDateLabel, moreCount) {
    const wb = $('#p-when-btn'), wh = $('#p-where-btn'), pb = $('#p-price-btn');
    if (wb) {
      wb.textContent = (shortDateLabel || 'When') + ' ▾';
      wb.setAttribute('aria-label', shortDateLabel ? `When: ${shortDateLabel}` : 'When');
      wb.classList.toggle('on', !!shortDateLabel);
    }
    if (wh) {
      wh.textContent = (townState || 'Where') + ' ▾';
      wh.setAttribute('aria-label', townState ? `Where: ${townState}` : 'Where');
      wh.classList.toggle('on', !!townState);
    }
    if (pb) {
      const pl = priceState === 'free' ? 'Free' : (priceState === 'under20' ? 'Under $20' : (priceState === 'unknown' ? 'Unknown' : ''));
      pb.textContent = (pl || 'Price') + ' ▾';
      pb.setAttribute('aria-label', pl ? `Price: ${pl}` : 'Price');
      pb.classList.toggle('on', !!priceState);
    }
    if (moreBtn) {
      moreBtn.textContent = moreCount ? `More (${moreCount})` : 'More filters';
      moreBtn.setAttribute('aria-label', moreCount ? `More filters (${moreCount} active)` : 'More filters');
      moreBtn.classList.toggle('on', moreCount > 0);
    }
  }

  function renderCategoryBar(catBaseList, activeCat) {
    if (!catWrap) return;
    const tally = new Map();
    catBaseList.forEach(c => {
      const k = categoryOf(c.genre);
      tally.set(k, (tally.get(k) || 0) + 1);
    });
    if (activeCat && !tally.has(activeCat)) tally.set(activeCat, 0);
    const sorted = [...tally.entries()]
      .filter(([cat, n]) => n > 0 || cat === activeCat)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    catWrap.innerHTML =
      `<button type="button" class="${!activeCat ? 'on' : ''}" data-cat="" aria-pressed="${!activeCat}" aria-label="All ${catBaseList.filter(c => categoryOf(c.genre) !== 'Community').length}, excluding Community">All ${catBaseList.filter(c => categoryOf(c.genre) !== 'Community').length}</button>` +
      sorted.map(([cat, n]) => {
        const on = activeCat === cat;
        const icon = CAT_ICON[cat] || '🎵';
        return `<button type="button" class="${on ? 'on' : ''}" data-cat="${h(cat)}" aria-pressed="${on}">${icon} ${h(cat)} ${n}</button>`;
      }).join('');
  }

  function renderActiveTags(state) {
    if (!activeWrap) return;
    const tags = [];
    if (state.when) tags.push({ key: 'when', label: shortcutRange(state.when).label });
    else if (state.dateLabel) tags.push({ key: 'date', label: state.dateLabel });
    if (state.cat) tags.push({ key: 'cat', label: `${CAT_ICON[state.cat] || ''} ${state.cat}`.trim() });
    if (state.town) tags.push({ key: 'town', label: state.town });
    if (state.venue) tags.push({ key: 'venue', label: state.venue });
    if (state.genre) tags.push({ key: 'genre', label: state.genre });
    if (state.price) tags.push({ key: 'price', label: state.price === 'free' ? 'Free' : (state.price === 'under20' ? 'Under $20' : 'Price unknown') });
    if (state.age) tags.push({ key: 'age', label: state.age === 'all-ages' ? 'All ages' : (state.age === 'not-stated' ? 'Age not stated' : state.age) });
    if (state.nw) tags.push({ key: 'new', label: 'New only' });
    if (state.mine) tags.push({ key: 'mine', label: state.mine === 'going' ? 'Going' : (state.mine === 'interested' ? 'Interested' : 'My shows') });
    if (state.remText) tags.push({ key: 'q', label: `“${state.remText}”` });
    activeWrap.hidden = !tags.length;
    if (!tags.length) { activeWrap.innerHTML = ''; return; }
    activeWrap.innerHTML = tags.map(p => `<button type="button" class="ftag" data-drop="${h(p.key)}" aria-label="Remove ${h(p.label)} filter">${h(p.label)} <span aria-hidden="true">✕</span></button>`).join('') +
      `<button type="button" class="ftag-clear" data-reset="1">Clear all</button>`;
  }

  function render(urlMode) {
    const rawQ = qEl ? qEl.value.trim() : '';
    const parsed = parseQuery(rawQ);
    lastParsed = parsed;
    syncQueryToControls(parsed);

    const t = townState || parsed.town;
    const v = venueEl.value, g = genreEl.value;
    const cat = catState || parsed.cat;
    const pr = priceState || parsed.price;
    const ag = (ageEl && ageEl.value) || parsed.age;
    const mine = mineEl.value, nw = newEl.checked;
    const qNorm = norm(parsed.remainder);
    const qToks = qNorm ? qNorm.split(' ').filter(w => w && !STOPWORDS.test(w)) : [];

    const genreOk = c => !g || c.genre === g || ((g === 'Classical' || g === 'Orchestral') && (c.genre === 'Classical' || c.genre === 'Orchestral'));
    // Default All (no category selected) and Just Announced omit Community
    // so library and community programs don't flood the main list. Tap Community to see them.
    const catOk = c => cat ? categoryOf(c.genre) === cat : categoryOf(c.genre) !== 'Community';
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
    const nonCatOk = c => townOk(c) && (!v || c.venue === v) && genreOk(c) && priceOk(c) && ageOk(c) && Marks.match(cid(c), mine) && (!nw || isNew(c));
    const nonNewStructOk = c => townOk(c) && (!v || c.venue === v) && catOk(c) && genreOk(c) && priceOk(c) && ageOk(c) && Marks.match(cid(c), mine);
    const structOk = c => nonNewStructOk(c) && (!nw || isNew(c));

    const customRg = range();
    const shortRg = !customRg && whenState ? shortcutRange(whenState) : null;
    const typedRg = !customRg && !shortRg && parsed.range ? { range: parsed.range, label: parsed.dateLabel, short: parsed.dateShort } : null;
    const activeRg = customRg || (shortRg && shortRg.range) || (typedRg && typedRg.range) || null;
    const activeLabel = customRg ? `${md(customRg[0])} to ${md(customRg[1])}` : (shortRg ? shortRg.label : (typedRg ? typedRg.label : ''));
    const shortDateLabel = customRg ? (customRg[0] === customRg[1] ? fmtShort(customRg[0]) : `${fmtShort(customRg[0])}–${fmtShort(customRg[1])}`) : (shortRg ? shortRg.short : (typedRg ? typedRg.short : ''));
    const inR = !!activeRg, wk = pane.week();
    const hasFilter = !!(t || v || cat || g || pr || ag || mine || nw || qToks.length || whenState || typedRg || customRg);

    const matchWith = (pool, pred, allowFuzzy) => {
      const out = [];
      for (const c of pool) {
        if (!pred(c)) continue;
        const sc = scoreShow(c, qToks, qNorm, allowFuzzy);
        if (sc) out.push({ c, sc });
      }
      out.sort((a, b) => a.sc - b.sc || sortKey(a.c).localeCompare(sortKey(b.c)));
      return out;
    };

    const upcoming = w => shows.filter(c => c.week === w && endOf(c) >= today);
    const all = inR ? shows.filter(c => c.date <= activeRg[1] && endOf(c) >= activeRg[0]) : upcoming(wk);
    let scored = matchWith(all, structOk, false);
    let usedFuzzy = false;
    if (!scored.length && qToks.length) {
      scored = matchWith(all, structOk, true);
      if (scored.length) usedFuzzy = true;
    }
    const list = scored.map(x => x.c);
    const catBase = matchWith(all, nonCatOk, usedFuzzy).map(x => x.c);
    const counts = {
      this: matchWith(upcoming('this'), structOk, usedFuzzy).length,
      next: matchWith(upcoming('next'), structOk, usedFuzzy).length,
      later: matchWith(upcoming('later'), structOk, usedFuzzy).length
    };

    if (!booted) {
      booted = true;
      if (!inR && !location.hash && !list.length && !initQs.get('week')) {
        const jump = ['this', 'next', 'later'].find(w => counts[w]);
        if (jump && jump !== wk) { pane.setWeek(jump); render(false); return; }
      }
    }

    const moreCount = [v, g, ag, mine, nw ? '1' : ''].filter(Boolean).length;
    updateToolbarLabels(shortDateLabel, moreCount);
    renderCategoryBar(catBase, cat);
    renderActiveTags({
      when: whenState,
      dateLabel: !whenState && (customRg || typedRg) ? activeLabel : '',
      cat,
      town: t,
      venue: v,
      genre: g,
      price: pr,
      age: ag,
      nw,
      mine,
      remText: qToks.length ? parsed.remainder : ''
    });

    // Just Announced and "N new listings" follow active filters (category, when, where, price, search, etc.)
    const dateScopedUpcoming = inR
      ? shows.filter(c => c.date <= activeRg[1] && endOf(c) >= activeRg[0] && endOf(c) >= today)
      : shows.filter(c => endOf(c) >= today);
    const justFiltered = matchWith(dateScopedUpcoming, structOk, usedFuzzy).map(x => x.c);
    renderJustAnnounced(justFiltered, hasFilter);
    const newFilteredCount = matchWith(dateScopedUpcoming, nonNewStructOk, usedFuzzy).filter(x => isNew(x.c)).length;
    newCount(newFilteredCount, newEl);

    $('.subtitle').textContent = inR ? (customRg ? `Shows from ${activeLabel}` : `Concerts, ${activeLabel}`) : `Concerts, ${WEEK_NAME[wk]}`;

    const note = $('#list-note');
    const fuzzyTag = usedFuzzy ? ' (close spelling matches)' : '';
    if (inR) {
      note.hidden = false;
      const span = activeRg[0] === activeRg[1] ? md(activeRg[0]) : `${md(activeRg[0])} to ${md(activeRg[1])}`;
      note.textContent = `${list.length} show${list.length === 1 ? '' : 's'}${fuzzyTag}` + (list.length < all.length ? ` (of ${all.length}, filters on)` : '') + ` for ${activeLabel} (${span})`;
    } else if (hasFilter) {
      note.hidden = false;
      note.textContent = `${list.length} show${list.length === 1 ? '' : 's'}${fuzzyTag} (of ${all.length}) in ${WEEK_NAME[wk]}`;
    } else {
      note.hidden = true;
      note.textContent = '';
    }

    const windowStart = inR ? activeRg[0] : WEEKS.ranges[wk][0];
    const agenda = $('#agenda');
    if (list.length) {
      const tiers = [...new Set(scored.map(x => x.sc))];
      if (tiers.length <= 1) {
        agenda.innerHTML = GRPane.groupDays(list, c => GRPane.anchorDate(c.date, endOf(c), windowStart, today), concertRow, today);
      } else {
        agenda.innerHTML = tiers.map(tr => {
          const chunk = scored.filter(x => x.sc === tr).map(x => x.c);
          return GRPane.groupDays(chunk, c => GRPane.anchorDate(c.date, endOf(c), windowStart, today), concertRow, today);
        }).join('');
      }
      if (!inR && wk === 'this' && list.length === all.length && all.length < 3 && !hasFilter) {
        agenda.insertAdjacentHTML('beforeend', '<p class="few">Few shows found this week.</p>');
      }
    } else {
      const upcomingPool = shows.filter(c => endOf(c) >= today);
      const otherMatched = inR ? matchWith(upcomingPool, structOk, true).map(x => x.c) : [];
      const near = inR ? nearestDates(activeRg[0], otherMatched) : [];
      const hasOtherFilters = !!(t || v || cat || g || pr || ag || mine || nw || qToks.length);
      let html = '';
      if (inR && hasOtherFilters && !near.length) {
        html = '<p class="few">No shows match these filters.</p>';
      } else if (inR && near.length) {
        html = `<p class="few">Nothing that day; nearest shows are…</p><div class="popgrid" role="group" aria-label="Nearest show dates">` +
          near.map(n => `<button type="button" class="popbtn" data-near-date="${h(n.date)}">${h(fmt(n.date))} (${n.count})</button>`).join('') + `</div>`;
      } else {
        const emptyMsg = all.length ? 'No shows match these filters.' : (inR ? 'Nothing listed in those dates yet; check back, we add shows daily.' : (wk === 'this' ? 'No shows this week.' : wk === 'next' ? 'No shows next week.' : 'Nothing listed later yet.'));
        html = `<p class="few">${emptyMsg}</p>`;
      }
      if (qToks.length) {
        const dym = bestDidYouMean(parsed.remainder, upcomingPool);
        if (dym.length) {
          html += `<p class="few">Did you mean…</p><div class="popgrid" role="group" aria-label="Did you mean">` +
            dym.map(s => `<button type="button" class="popbtn" data-suggest="${h(s)}">${h(s)}</button>`).join('') + `</div>`;
        }
      }
      if (hasFilter) {
        html += `<div class="popgrid"><button type="button" class="popbtn" data-reset="1">Clear filters</button></div>`;
      }
      agenda.innerHTML = html;
    }

    pane.setCounts(counts);
    pane.afterRender(list.map(cid));
    if (urlMode === 'push') syncUrl(true);
    else if (urlMode === 'replace') syncUrl(false);
  }

  function clearAll() {
    Object.keys(qDriven).forEach(k => { qDriven[k] = false; });
    setTownUI('');
    setPriceUI('');
    setWhenUI('');
    catState = '';
    venueEl.value = genreEl.value = '';
    if (ageEl) ageEl.value = '';
    mineEl.value = '';
    newEl.checked = false;
    if (qEl) qEl.value = '';
    if (range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; }
    closePopovers(false);
    render('push');
  }

  // ---- date range picker inside When popover: shared code in date-range.js ----
  const DR = DateRange.init({ today, lastDate: shows.map(endOf).sort().pop(), onChange: () => { if (range() && whenState) { setWhenUI(''); qDriven.when = false; } closePopovers(true); render('replace'); }, toast: m => toast(m) }), range = DR.range, md = DR.md;
  pane = GRPane.attach({
    weekOf: id => { const c = shows.find(c => cid(c) === id); return c ? c.week : null; },
    inRange: () => !!(range() || whenState),
    clearRange() { lockWeek = true; if (range()) $('#r-back').click(); if (whenState) { setWhenUI(''); qDriven.when = false; } lockWeek = false; },
    render: () => render('push'),
    detail: id => detailHTML(shows.find(c => cid(c) === id)),
    emptyDetail: () => `<p class="read-empty">${(range() || whenState) ? 'Nothing in those dates to open.' : 'Nothing to open ' + (WEEK_NAME[pane.week()] || 'here').toLowerCase() + '.'}</p>`,
    listLabel: () => (range() || whenState) ? 'Shows in the selected dates' : WEEK_NAME[pane.week()] + ' shows'
  });

  // ---- popover & drawer interactions ----
  popPairs.forEach(({ btn, pop }) => {
    if (btn && pop) btn.addEventListener('click', ev => { ev.stopPropagation(); openPopover(btn, pop); });
  });
  document.addEventListener('click', ev => {
    if (activePopBtn && !ev.target.closest('.fbar-item')) closePopovers(true);
  });
  if (moreBtn) moreBtn.addEventListener('click', () => setDrawer(drawerEl.hidden));
  if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', () => setDrawer(false));
  if (backdropEl) backdropEl.addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (drawerEl && !drawerEl.hidden) { setDrawer(false); return; }
      if (activePopBtn) { closePopovers(true); return; }
    }
    if (ev.key === '/' && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement && document.activeElement.tagName) || '')) {
      if (qEl) { ev.preventDefault(); qEl.focus(); qEl.select(); }
    }
  });

  $('#r-back').addEventListener('click', () => { if (!lockWeek) pane.setWeek('this'); }, true);
  if (ageEl) ageEl.addEventListener('change', () => { qDriven.age = false; if (qEl && lastParsed.matched.age && !ageEl.value) qEl.value = removePhrase(qEl.value, lastParsed.matched.age); render('push'); });
  [venueEl, genreEl, mineEl, newEl].forEach(x => x && x.addEventListener('change', () => render('push')));
  if (qEl) {
    qEl.addEventListener('input', () => render('replace'));
    qEl.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') syncUrl(true);
      else if (ev.key === 'Escape' && qEl.value) { qEl.value = ''; render('push'); }
    });
  }
  if (whenWrap) {
    whenWrap.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-when]'); if (!b) return;
      const next = whenState === b.dataset.when ? '' : b.dataset.when;
      qDriven.when = false;
      if (!next && qEl && lastParsed.matched.date) qEl.value = removePhrase(qEl.value, lastParsed.matched.date);
      if (next && range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; }
      setWhenUI(next);
      closePopovers(true);
      render('push');
    });
  }
  if (townListEl) {
    townListEl.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-town]'); if (!b) return;
      const next = townState === b.dataset.town ? '' : b.dataset.town;
      qDriven.town = false;
      if (!next && qEl && lastParsed.matched.town) qEl.value = removePhrase(qEl.value, lastParsed.matched.town);
      setTownUI(next);
      closePopovers(true);
      render('push');
    });
  }
  if (priceListEl) {
    priceListEl.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-price]'); if (!b) return;
      const next = priceState === b.dataset.price ? '' : b.dataset.price;
      qDriven.price = false;
      if (!next && qEl && lastParsed.matched.price) qEl.value = removePhrase(qEl.value, lastParsed.matched.price);
      setPriceUI(next);
      closePopovers(true);
      render('push');
    });
  }
  if (catWrap) {
    catWrap.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-cat]'); if (!b) return;
      const next = catState === b.dataset.cat ? '' : b.dataset.cat;
      qDriven.cat = false;
      if (!next && qEl && lastParsed.matched.cat) qEl.value = removePhrase(qEl.value, lastParsed.matched.cat);
      catState = next;
      render('push');
    });
  }
  if (activeWrap) {
    activeWrap.addEventListener('click', ev => {
      if (ev.target.closest('button[data-reset]')) { clearAll(); return; }
      const b = ev.target.closest('button[data-drop]'); if (!b) return;
      const k = b.dataset.drop;
      if (k === 'when') { setWhenUI(''); qDriven.when = false; if (qEl && lastParsed.matched.date) qEl.value = removePhrase(qEl.value, lastParsed.matched.date); }
      else if (k === 'date') { if (range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; } if (qEl && lastParsed.matched.date) qEl.value = removePhrase(qEl.value, lastParsed.matched.date); }
      else if (k === 'cat') { catState = ''; qDriven.cat = false; if (qEl && lastParsed.matched.cat) qEl.value = removePhrase(qEl.value, lastParsed.matched.cat); }
      else if (k === 'town') { setTownUI(''); qDriven.town = false; if (qEl && lastParsed.matched.town) qEl.value = removePhrase(qEl.value, lastParsed.matched.town); }
      else if (k === 'venue') venueEl.value = '';
      else if (k === 'genre') genreEl.value = '';
      else if (k === 'price') { setPriceUI(''); qDriven.price = false; if (qEl && lastParsed.matched.price) qEl.value = removePhrase(qEl.value, lastParsed.matched.price); }
      else if (k === 'age' && ageEl) { ageEl.value = ''; qDriven.age = false; if (qEl && lastParsed.matched.age) qEl.value = removePhrase(qEl.value, lastParsed.matched.age); }
      else if (k === 'mine') mineEl.value = '';
      else if (k === 'new') newEl.checked = false;
      else if (k === 'q' && qEl) { qEl.value = removePhrase(qEl.value, lastParsed.remainder); }
      render('push');
    });
  }
  $('#f-clear').addEventListener('click', () => { clearAll(); setDrawer(false); });
  $('#f-copy-link') && $('#f-copy-link').addEventListener('click', async () => {
    syncUrl(false);
    const url = location.href;
    try { await navigator.clipboard.writeText(url); toast('Search link copied!'); }
    catch (e) { window.prompt('Copy this search link:', url); }
  });
  $('#agenda').addEventListener('click', ev => {
    const sug = ev.target.closest('button[data-suggest]');
    if (sug && qEl) { qEl.value = sug.dataset.suggest; render('push'); return; }
    const near = ev.target.closest('button[data-near-date]');
    if (near) {
      const iso = near.dataset.nearDate;
      if (whenState) { setWhenUI(''); qDriven.when = false; }
      if (range()) { lockWeek = true; $('#r-back').click(); lockWeek = false; }
      if (qEl) {
        const keep = [lastParsed.matched.price, lastParsed.matched.age, lastParsed.matched.town, lastParsed.matched.cat, lastParsed.remainder].filter(Boolean).join(' ');
        qEl.value = (keep ? keep + ' ' : '') + fmtShort(iso);
      }
      render('push');
      return;
    }
    if (ev.target.closest('button[data-reset]')) clearAll();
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
