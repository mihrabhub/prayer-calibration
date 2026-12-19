<div align="center">

# prayer-calibration

**Prayer times that match the official calendar, in 23 countries. Don't trust us: run it.**

[![countries](https://img.shields.io/badge/countries-23-0F6E56)](#results-at-a-glance)
[![engine](https://img.shields.io/badge/engine-mihrab--prayer-0F6E56)](https://github.com/mihrabhub/mihrab-prayer)
[![node](https://img.shields.io/badge/node-%E2%89%A518-0F6E56)](package.json)
[![license](https://img.shields.io/badge/license-MIT%20(scripts)-0F6E56)](LICENSE)

[mihrabhub.com](https://mihrabhub.com) ·
[How we prove it (article)](https://mihrabhub.com/prayer/verify-engine) ·
[The study](https://mihrabhub.com/prayer/calibration-study) ·
[Use it in your app: mihrab-prayer](https://github.com/mihrabhub/mihrab-prayer)

</div>

**Mihrab** computes prayer times with one calibrated rule per country: the angles, horizon and rounding that
reproduce that country's official calendar. This repository verifies the official **[mihrab-prayer](https://github.com/mihrabhub/mihrab-prayer)**
package directly against live official schedules and tables you provide.

## Try it in 30 seconds

```bash
git clone --depth 1 https://github.com/mihrabhub/prayer-calibration
cd prayer-calibration
npm install
node verify.mjs --country ID --year 2026 --month 3
```

```
ID total · 341 city-days
prayer   times  exact    ±1 min   max  mean |d|
all      2046   90.71%   100.00%  1    0.093
```

(Output of our own run on 13 December 2026.)

## Results at a glance

Share of prayer times within one minute of the official calendar (`node verify.mjs --study`):

| Country | Cities | City-days | ±1 min | Country | Cities | City-days | ±1 min |
|---|--:|--:|--:|---|--:|--:|--:|
| 🇲🇦 Morocco | 102 | 5,942 | 100% | 🇹🇷 Türkiye | 30 | 10,950 | 100% |
| 🇸🇦 Saudi Arabia | 14 | 2,100 | 100% | 🇩🇿 Algeria | 68 | 24,820 | 100% |
| 🇪🇬 Egypt | 49 | 17,885 | 100% | 🇮🇩 Indonesia | 22 | 4,718 | 100% |
| 🇯🇴 Jordan | 16 | 5,840 | 100% | 🇰🇿 Kazakhstan | 36 | 13,140 | 100% |
| 🇴🇲 Oman | 27 | 10,220 | 100% | 🇰🇬 Kyrgyzstan | 28 | 10,220 | 99.998% |
| 🇹🇳 Tunisia | 31 | 5,680 | 100% | 🇱🇾 Libya | 59 | 21,535 | 99.95% |
| 🇦🇪 UAE | 22 | 4,809 | 99.75% | 🇸🇬 Singapore | 1 | 1,096 | 99.89% |
| 🇶🇦 Qatar | 4 | 382 | 100% | 🇸🇾 Syria | 8 | 2,928 | 97.22% |
| 🇰🇼 Kuwait | 1 | 362 | 100% | 🇱🇧 Lebanon | 20 | 7,320 | 96.79% |
| 🇧🇭 Bahrain | 8 | 2,840 | 100% | 🇲🇾 Malaysia | 26 | 5,460 | 94.78% |
| 🇾🇪 Yemen | 6 | 2,190 | 100% | 🇮🇶 Iraq | 1 | 365 | 100% |
| 🇵🇸 Palestine | 1 | 366 | 100% | | | | |

Where a country publishes no calendar there is nothing to compare with; the engine itself is the same everywhere.

## What you can check

| Command | What it shows |
|---|---|
| `node verify.mjs --study` | The figures we published for each country: period, cities, city-days, share within one minute, largest difference. |
| `node verify.mjs --track --country KZ --lat 43.2389 --lng 76.8897 --tz Asia/Almaty` | The times follow the sun at that place through the year: what a general method with fixed minute offsets, a table reused in later years, one table for a wider area, and (where the authority counts it) elevation would get wrong instead. Differences are measured on UTC instants. |
| `node verify.mjs --country ID --year 2026` | Downloads the official schedule from the public API and compares every prayer of every day. |
| `node verify.mjs --table file.csv --country XX --lat .. --lng .. --tz ..` | The same comparison with a table you provide, for any of the 23 countries. |

Add `--month 3` for one month, `--city Jakarta` for one city, `--details` to list every difference over a minute.

### Public APIs included

| Country | Source |
|---|---|
| ID Indonesia | Kemenag Bimas Islam, via `api.myquran.com` (11 cities) |
| MY Malaysia | JAKIM e-Solat, `e-solat.gov.my` (4 zones) |

For the other countries there is no API adapter here yet: use `--table`.

### Table format

CSV with a header, one row per day, local times `HH:MM` (24 h). `sunrise` is optional.

```
date,fajr,sunrise,dhuhr,asr,maghrib,isha
2026-06-01,04:36,05:54,11:54,15:15,17:47,19:01
```

```bash
node verify.mjs --table jakarta.csv --country ID --lat -6.21462 --lng 106.84513 --tz Asia/Jakarta
```

Use the city's coordinates, its IANA time zone, and `--elev <metres>` for cities above a few hundred metres (several
countries change the horizon for highland cities). Most wrong results come from the wrong time zone or a table in
12-hour format, not from the engine.

## How to read the result

For each prayer: `exact` = same minute, `±1 min` = at most one minute apart, `max` = the largest difference,
`mean |d|` = the average difference in minutes. Official calendars round to the minute and many add a precaution of
one or two minutes, so a difference of one minute is the expected limit; larger differences are worth reporting.

Results can differ a little from the published study: official calendars are revised, and the API city may sit a
few kilometres from the coordinates used here.

## How the calibration works

1. **Astronomy.** The sun's position from the USNO equations, implemented in [`mihrab-prayer/src/astronomy.rs`](https://github.com/mihrabhub/mihrab-prayer/blob/main/src/astronomy.rs).
2. **The rule.** For each country, the fajr and isha angles (or fixed minutes), the asr shadow, the horizon
   (sea level, terrain dip, or the authority's own convention) and the rounding.
3. **The measure.** Every prayer of every day of every study city, compared with the official calendar.
4. **Held-out cities.** The study also reports the share within one minute for cities not used to fit the rule
   (`holdoutWithin1Pct` in `data/study.json`). A city that needs its own correction is listed under `exceptions`,
   with the offsets applied, so nothing is adjusted silently.

## Found a difference?

Open an issue with the country, city, dates and the official source. If the official calendar changed, the rule is
recalibrated and the app updated.

## Using the engine & License

The verification scripts and test fixtures in this repository are licensed under the **MIT License** (see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE)).

**Important:** The MIT License applies **only** to the verification scripts in this repository. It does **not** grant any license, waiver, or exception for **`mihrab-prayer`**, which is installed separately via npm and remains governed exclusively by the **[Mihrab Calibration Engine License 1.0](https://github.com/mihrabhub/mihrab-prayer/blob/main/LICENSE)**.

To use the engine in your own app, install the official library **[mihrab-prayer](https://github.com/mihrabhub/mihrab-prayer)**:

```bash
cargo add mihrab-prayer     # Rust
pip install mihrab-prayer   # Python
npm i mihrab-prayer         # JavaScript / TypeScript
```

---

## بالعربية

يحسب **محراب** مواقيت الصلاة بقاعدة معايرة لكل دولة تُطابق تقويمها الرسمي. يتيح هذا المستودع التحقق المباشر من المكتبة الرسمية **[mihrab-prayer](https://github.com/mihrabhub/mihrab-prayer)** أمام الجداول الرسمية الحية وأمام جداول تأتي بها أنت دون الاحتفاظ بأي جدول رسمي.

- `node verify.mjs --study`: أرقام دراستنا المنشورة لكل دولة.
- `node verify.mjs --track --country KZ --lat .. --lng .. --tz ..`: أن الأوقات تتبع الشمس في ذلك المكان على مدار السنة، وكم يخطئ بدلًا منها: طريقة عامة بإزاحات ثابتة، أو جدول يُعاد في السنوات التالية، أو جدول واحد لمنطقة أوسع، أو الارتفاع حيث تعتدّ به الجهة الرسمية.
- `node verify.mjs --country ID --year 2026`: جلب الجدول الرسمي من واجهته العامة ومقارنته يومًا بيوم.
- `node verify.mjs --table ملف.csv --country XX --lat .. --lng .. --tz ..`: المقارنة بجدول تأتي به أنت.

**الترخيص:** تخضع سكربتات التحقق في هذا المستودع لترخيص **MIT** (انظر [`LICENSE`](LICENSE) و[`NOTICE`](NOTICE))، بينما تبقى مكتبة **`mihrab-prayer`** خاضعة لترخيصها الخاص (**Mihrab Calibration Engine License 1.0**) دون أي استثناء أو تنازل.
