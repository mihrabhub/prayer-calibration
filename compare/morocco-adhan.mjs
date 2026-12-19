#!/usr/bin/env node
// Morocco: the ministry's published timetables against two calculators, city by city and day by day.
//   - mihrab-prayer, with the rule reverse-engineered from the ministry's tables (elevation-dependent horizon);
//   - Adhan with the MOROCCO method as shipped in meypod/adhan-kotlin (extended_version): Fajr 19, Isha 17,
//     Shafi Asr, sunrise -3, dhuhr +5, maghrib +4 minutes, no elevation. Adhan-js has no MOROCCO preset, so the
//     same parameters are set by hand; both implement the same algorithm.
//
// Nothing is bundled: the script looks for every month the ministry has published in the range and downloads it.
//   node compare/morocco-adhan.mjs                       every published month of the last 24 months
//   node compare/morocco-adhan.mjs --from 2026-01 --to 2026-12
//   node compare/morocco-adhan.mjs --city Rabat --json out.json
import { writeFileSync } from 'node:fs';
import { calculateDay } from 'mihrab-prayer';
import * as adhan from 'adhan';
import * as ma from '../sources/ma.mjs';

const P = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args[a.slice(2)] = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true;
}

const ym = (s) => { const [y, m] = String(s).split('-').map(Number); return y * 12 + m - 1; };
const now = new Date();
const to = args.to ? ym(args.to) : now.getUTCFullYear() * 12 + now.getUTCMonth() + 1;
const from = args.from ? ym(args.from) : to - 24;

const params = new adhan.CalculationParameters('Other', 19, 17);
params.madhab = adhan.Madhab.Shafi;
params.methodAdjustments = { fajr: 0, sunrise: -3, dhuhr: 5, asr: 0, maghrib: 4, isha: 0 };
params.rounding = adhan.Rounding.Nearest;

const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const wrap = (d) => (d > 720 ? d - 1440 : d < -720 ? d + 1440 : d);
const clock = (date, tz) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).split(':').map(Number);
  return h * 60 + m;
};

// Months the ministry has published in the range.
const months = [];
for (let k = from; k <= to; k++) {
  const y = Math.floor(k / 12), m = (k % 12) + 1;
  if (await ma.monthFile(y, m)) months.push([y, m]);
}
if (!months.length) { console.error('no published month found in the range'); process.exit(2); }
console.log(`Published months: ${months.map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`).join(', ')}`);

const cities = args.city ? ma.cities.filter((c) => c.name.toLowerCase() === String(args.city).toLowerCase()) : ma.cities;
const diff = { mihrab: Object.fromEntries(P.map((p) => [p, []])), adhan: Object.fromEntries(P.map((p) => [p, []])) };
const band = {};
let days = 0;
const wholeDay = { mihrab: 0, adhan: 0 };
for (const city of cities) {
  const b = city.elevationM < 500 ? 'below 500 m' : city.elevationM < 1000 ? '500-1000 m' : city.elevationM < 1600 ? '1000-1600 m' : '1600 m and above';
  band[b] ||= { mihrab: [], adhan: [] };
  for (const [y, m] of months) {
    let rows;
    try { rows = await ma.month(city, y, m); } catch { continue; }
    for (const o of rows) {
      const mi = calculateDay({ latitude: city.lat, longitude: city.lng, time_zone: o.timeZone, country_code: 'MA', city_name: city.name,
        city_id: city.studyCityId, elevation_m: city.elevationM }, o.date);
      const [yy, mm, dd] = o.date.split('-').map(Number);
      const ad = new adhan.PrayerTimes(new adhan.Coordinates(city.lat, city.lng), new Date(Date.UTC(yy, mm - 1, dd, 12)), params);
      const ok = { mihrab: true, adhan: true };
      for (const p of P) {
        const off = toMin(o[p]);
        const dm = wrap(toMin(mi[p].time24) - off);
        const da = wrap(clock(ad[p], o.timeZone) - off);
        diff.mihrab[p].push(dm); diff.adhan[p].push(da);
        band[b].mihrab.push(Math.abs(dm)); band[b].adhan.push(Math.abs(da));
        if (Math.abs(dm) > 1) ok.mihrab = false;
        if (Math.abs(da) > 1) ok.adhan = false;
      }
      days++;
      for (const k of ['mihrab', 'adhan']) if (ok[k]) wholeDay[k]++;
    }
  }
}

const pct = (v, f) => (100 * v.filter(f).length / v.length).toFixed(1) + '%';
const line = (label, v) => `${label.padEnd(18)}${pct(v, (x) => Math.abs(x) <= 1).padStart(9)}${pct(v, (x) => x === 0).padStart(9)}${String(Math.max(...v.map(Math.abs))).padStart(6)}`;
console.log(`\n${cities.length} cities · ${days} city-days · ${days * 6} times. Columns: within 1 min, exact, max (min).`);
for (const k of ['adhan', 'mihrab']) {
  console.log(`\n${k === 'adhan' ? 'Adhan MOROCCO (as shipped)' : 'mihrab-prayer'}`);
  for (const p of P) console.log(line(p, diff[k][p]));
  console.log(line('all', P.flatMap((p) => diff[k][p])));
  console.log(`${'whole days'.padEnd(18)}${(100 * wholeDay[k] / days).toFixed(1).padStart(8)}%`);
}
console.log('\nBy city elevation (within 1 min): Adhan / mihrab');
for (const [b, v] of Object.entries(band).sort()) if (v.adhan.length) console.log(`${b.padEnd(18)}${pct(v.adhan, (x) => x <= 1).padStart(9)}${pct(v.mihrab, (x) => x <= 1).padStart(9)}`);
if (args.json) writeFileSync(args.json, JSON.stringify({ months, cities: cities.length, days, diff, wholeDay }, null, 1));
