#!/usr/bin/env node
// Mihrab prayer-time calibration: reproduce and check it yourself using the official `mihrab-prayer` package (Node 18+).
//
//   npm install
//   node verify.mjs --country ID --year 2026           fetch the official schedule from its public API and compare
//   node verify.mjs --country MY --year 2026 --month 3
//   node verify.mjs --table city.csv --country MA --lat 34.0209 --lng -6.8416 --tz Africa/Casablanca
//   node verify.mjs --study                            the figures we published for each country
//   node verify.mjs --track --country KZ --lat 43.2389 --lng 76.8897 --tz Asia/Almaty
//                                                      times follow the sun; fixed offsets and fixed tables do not
//
// No official table is stored here: the API mode fetches it live, the table mode reads your own CSV.
import { readFileSync } from 'node:fs';
import { calculateDay, calculateYear, isCalibratedCountry, solarPosition } from 'mihrab-prayer';

const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const SOURCES = { ID: './sources/id.mjs', MY: './sources/my.mjs' };

function toLocation(place) {
  return {
    latitude: place.lat,
    longitude: place.lng,
    time_zone: place.timeZone,
    country_code: place.countryCode,
    city_name: place.asciiName || place.city || undefined,
    city_id: place.cityId || place.studyCityId || undefined,
    elevation_m: place.elevationM || 0,
  };
}

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  args[a.slice(2)] = next === undefined || next.startsWith('--') ? true : (i++, next);
}

const fail = (msg) => { console.error('error: ' + msg); process.exit(2); };
const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };

// Compare one day: official minutes vs engine minutes, per prayer. Midnight wrap is handled (e.g. 23:59 vs 00:00).
function compareDay(place, official) {
  const day = calculateDay(toLocation(place), official.date);
  const out = {};
  for (const p of PRAYERS) {
    const o = toMin(official[p]);
    if (o === null) continue;
    let d = toMin(day[p].time24) - o;
    if (d > 720) d -= 1440; else if (d < -720) d += 1440;
    out[p] = d;
  }
  return out;
}

function report(title, diffs) {
  const rows = [];
  const all = [];
  for (const p of PRAYERS) {
    const ds = diffs.map((d) => d[p]).filter((x) => x !== undefined);
    if (!ds.length) continue;
    all.push(...ds);
    rows.push([p, ds.length, pct(ds, 0), pct(ds, 1), Math.max(...ds.map(Math.abs)), mae(ds)]);
  }
  rows.push(['all', all.length, pct(all, 0), pct(all, 1), Math.max(...all.map(Math.abs)), mae(all)]);
  console.log('\n' + title);
  console.log(pad('prayer', 9) + pad('times', 7) + pad('exact', 9) + pad('±1 min', 9) + pad('max', 5) + 'mean |d|');
  for (const r of rows) console.log(pad(r[0], 9) + pad(r[1], 7) + pad(r[2] + '%', 9) + pad(r[3] + '%', 9) + pad(r[4], 5) + r[5]);
  return { times: all.length, within1: +pct(all, 1), maxAbs: Math.max(...all.map(Math.abs)) };
}
const pct = (ds, lim) => (100 * ds.filter((d) => Math.abs(d) <= lim).length / ds.length).toFixed(2);
const mae = (ds) => (ds.reduce((s, d) => s + Math.abs(d), 0) / ds.length).toFixed(3);
const pad = (v, n) => String(v).padEnd(n);

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'prayer-calibration-verify' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (attempt >= 3) throw new Error(url + ': ' + e.message);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

function study() {
  const s = JSON.parse(readFileSync(new URL('./data/study.json', import.meta.url), 'utf8'));
  console.log(pad('country', 9) + pad('period', 26) + pad('cities', 8) + pad('city-days', 11) + pad('±1 min', 9) + 'max');
  for (const [cc, c] of Object.entries(s)) {
    const m = c.studyMetrics || {};
    console.log(pad(cc, 9) + pad(String(c.dateRange).slice(0, 24), 26) + pad(m.totalStudyCities ?? '', 8) + pad(m.totalCityDays ?? '', 11) + pad((m.afterExceptionsWithin1Pct ?? '') + '%', 9) + (m.maxAbs ?? ''));
  }
}

async function api() {
  const cc = String(args.country).toUpperCase();
  if (!SOURCES[cc]) fail(`no public API adapter for ${cc} yet (available: ${Object.keys(SOURCES).join(', ')}). Use --table with your own CSV.`);
  if (!isCalibratedCountry(cc)) fail(`${cc} is not a calibrated country`);
  const src = await import(SOURCES[cc]);
  const year = +args.year || new Date().getFullYear();
  const months = args.month ? [+args.month] : Array.from({ length: 12 }, (_, i) => i + 1);
  const pick = args.city ? src.cities.filter((c) => c.name.toLowerCase() === String(args.city).toLowerCase() || c.id === args.city) : src.cities;
  if (!pick.length) fail('unknown city; available: ' + src.cities.map((c) => c.name).join(', '));
  console.log(`${cc} · ${src.name} · ${year}${args.month ? '-' + String(args.month).padStart(2, '0') : ''} · ${pick.length} cities`);
  const all = [];
  for (const city of pick) {
    const diffs = [];
    for (const m of months) {
      let days;
      try { days = await src.month(city, year, m, get); } catch (e) { console.log(`  ${city.name} ${m}: skipped (${e.message})`); continue; }
      const place = { countryCode: cc, lat: city.lat, lng: city.lng, elevationM: city.elevationM || 0, timeZone: city.timeZone, studyCityId: city.studyCityId, asciiName: city.name };
      for (const d of days) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) { console.log(`  ${city.name}: skipped a day with an unreadable date (${d.date})`); continue; }
        diffs.push(compareDay(place, d));
      }
    }
    if (!diffs.length) continue;
    const r = report(`${city.name} (${city.id}) · ${diffs.length} days`, diffs);
    all.push(...diffs);
    if (args.details) printWorst(diffs);
    void r;
  }
  if (all.length && pick.length > 1) report(`${cc} total · ${all.length} city-days`, all);
}

function printWorst(diffs) {
  const worst = diffs.flatMap((d, i) => Object.entries(d).filter(([, v]) => Math.abs(v) > 1).map(([p, v]) => `day ${i + 1} ${p} ${v > 0 ? '+' : ''}${v}`));
  if (worst.length) console.log('  over 1 minute: ' + worst.slice(0, 15).join(', ') + (worst.length > 15 ? ` … (${worst.length})` : ''));
}

function table() {
  const cc = String(args.country || '').toUpperCase();
  if (!isCalibratedCountry(cc)) fail('--country must be a calibrated country (see --study)');
  for (const k of ['lat', 'lng', 'tz']) if (args[k] === undefined) fail(`--${k} is required with --table`);
  const lines = readFileSync(args.table, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0].split(/[,;\t]/).map((h) => h.trim().toLowerCase());
  const col = (n) => head.indexOf(n);
  for (const n of ['date', ...PRAYERS]) if (col(n) < 0 && n !== 'sunrise') fail(`the CSV needs a "${n}" column (header: date,fajr,sunrise,dhuhr,asr,maghrib,isha)`);
  const place = { countryCode: cc, lat: +args.lat, lng: +args.lng, elevationM: +(args.elev || 0), timeZone: args.tz, studyCityId: args['study-city'] };
  const diffs = lines.slice(1).map((l) => {
    const c = l.split(/[,;\t]/).map((x) => x.trim());
    const row = { date: c[col('date')] };
    for (const p of PRAYERS) if (col(p) >= 0) row[p] = c[col(p)];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) fail(`bad date "${row.date}" (use YYYY-MM-DD)`);
    return compareDay(place, row);
  });
  report(`${args.table} · ${cc} · ${diffs.length} days`, diffs);
  if (args.details) printWorst(diffs);
}

// --track: the engine solves the sun's position for every day and place; three shortcuts that apps use instead are
// measured against it. Differences are taken on UTC instants, so time-zone and DST changes never count.
function track() {
  const cc = String(args.country || '').toUpperCase();
  if (!isCalibratedCountry(cc)) fail('--country must be a calibrated country (see --study)');
  for (const k of ['lat', 'lng', 'tz']) if (args[k] === undefined) fail(`--${k} is required with --track`);
  const year = +(args.year || new Date().getFullYear());
  const lat = +args.lat, lng = +args.lng;
  const where = (la, ln) => ({ latitude: la, longitude: ln, time_zone: args.tz, country_code: cc, elevation_m: +(args.elev || 0) });
  const days = (loc, y, cfg) => calculateYear(loc, y, cfg);
  const min = (a, b) => Math.round((a.timestamp_ms - b.timestamp_ms) / 60000);
  const engine = days(where(lat, lng), year);
  const row = (label, errs, over = 1) => {
    const cells = PRAYERS.map((p) => {
      const e = errs[p];
      const max = Math.max(...e.map(Math.abs));
      const n = e.filter((x) => Math.abs(x) > over).length;
      return pad(`${max}m ${Math.round((100 * n) / e.length)}%`, 12);
    });
    console.log(pad(label, 26) + cells.join(''));
  };
  const header = (title) => {
    console.log('\n' + title);
    console.log(pad('', 26) + PRAYERS.map((p) => pad(p, 12)).join(''));
  };

  // 1. The sun itself: what changes from season to season at this place.
  console.log(`${cc} · ${lat}, ${lng} · ${year}\n\nThe sun at this place (solar noon declination and day length):`);
  for (const md of ['03-20', '06-21', '09-22', '12-21']) {
    const d = engine.find((x) => x.date.endsWith(md));
    if (!d) continue;
    const sun = solarPosition(d.dhuhr.timestamp_ms, lat, lng);
    const len = (d.maghrib.timestamp_ms - d.sunrise.timestamp_ms) / 60000;
    console.log(`  ${d.date}  declination ${sun.declination_deg.toFixed(1).padStart(5)}°  day ${Math.floor(len / 60)}h${String(Math.round(len % 60)).padStart(2, '0')}  fajr ${d.fajr.time24}  isha ${d.isha.time24}`);
  }

  // 2. A general method (18°/17°, Shafi'i asr) with fixed minute offsets, fitted on one month.
  const fit = +(args.fit || 1);
  const general = days(where(lat, lng), year, { mode: 'AstronomicalOnly', fajr_angle: 18, isha_angle: 17 });
  const inFit = (d) => +d.date.slice(5, 7) === fit;
  const offs = {};
  for (const p of PRAYERS) {
    const ds = engine.map((d, i) => [d, min(d[p], general[i][p])]).filter(([d]) => inFit(d)).map(([, x]) => x);
    offs[p] = Math.round(ds.reduce((a, b) => a + b, 0) / ds.length);
  }
  header(`Fixed offsets: 18°/17° plus ${PRAYERS.map((p) => `${p} ${offs[p] >= 0 ? '+' : ''}${offs[p]}`).join(', ')} (fitted on month ${fit}) — largest gap, share of days over 1 min:`);
  const offErr = {};
  for (const p of PRAYERS) offErr[p] = engine.map((d, i) => min(general[i][p], d[p]) + offs[p]);
  row('whole year', offErr);

  // 3. A fixed table: this year's times reused, date for date, in later years.
  header('Fixed table: this year\'s times reused in later years — largest gap, share of days that differ at all:');
  const byDate = (list) => Object.fromEntries(list.map((d) => [d.date.slice(5), d]));
  const base = byDate(engine);
  for (const y of [year + 1, year + 2, year + 5, year + 10]) {
    const later = days(where(lat, lng), y);
    const errs = {};
    for (const p of PRAYERS) errs[p] = later.filter((d) => base[d.date.slice(5)]).map((d) => {
      const b = base[d.date.slice(5)][p];
      // same clock time on the same date, as a printed table gives it
      return Math.round((b.minutes - d[p].minutes));
    });
    row(String(y), errs, 0);
  }

  // 4. One city's table used at a nearby place.
  header('One table for a wider area: this place\'s times used nearby — largest gap, share of days that differ at all:');
  for (const [dla, dln, label] of [[0.5, 0, '0.5° north (~55 km)'], [0, 0.5, '0.5° east'], [1, 1, '1° north-east (~150 km)']]) {
    const near = days(where(lat + dla, lng + dln), year);
    const errs = {};
    for (const p of PRAYERS) errs[p] = near.map((d, i) => min(engine[i][p], d[p]));
    row(label, errs, 0);
  }

  // 5. Elevation: only where the official rule changes the times with height (others keep one horizon for all).
  const flat = days({ ...where(lat, lng), elevation_m: 0 }, year);
  const heights = [500, 1000, 2000].map((h) => [h, days({ ...where(lat, lng), elevation_m: h }, year)]);
  const moved = heights.some(([, list]) => list.some((d, i) => PRAYERS.some((p) => d[p].timestamp_ms !== flat[i][p].timestamp_ms)));
  if (moved) {
    header(`Elevation: ${cc}'s official rule changes the times with height — gap from sea level, share of days that differ:`);
    for (const [h, list] of heights) {
      const errs = {};
      for (const p of PRAYERS) errs[p] = list.map((d, i) => min(d[p], flat[i][p]));
      row(`${h} m`, errs, 0);
    }
  } else {
    console.log(`\nElevation: ${cc}'s official rule uses one horizon for every elevation, so the times do not change with height.`);
  }

  console.log(`
Why they differ:
  - Fixed offsets: a shift fitted in one season holds only if the general method already uses the official angles and
    asr rule. Twilight at 18° lasts longer in summer than in winter, so with another angle (or the Hanafi asr) the
    needed shift changes through the year and no single number can follow it.
  - Fixed table: the sun is not at the same place on the same date every year (the leap-year cycle moves it by up to
    a quarter of a day), so a reused table is off by a minute on many days.
  - Wider area: every place has its own sunrise, sunset and twilight; a few dozen kilometres move them by minutes.
  - Elevation: where the authority counts it, a higher place sees the sun rise earlier and set later; a table made
    for the valley does not fit the mountain. Where it does not, the engine keeps one horizon too.
The engine avoids these by solving the sun's position for each day and each place.`);
}

if (args.track) track();
else if (args.study) study();
else if (args.table) table();
else if (args.country) await api();
else {
  console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}
