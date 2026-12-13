# prayer-calibration

**Mihrab** ([mihrabhub.com](https://mihrabhub.com)) computes prayer times with one calibrated rule per country: the
angles, horizon and rounding that reproduce that country's official calendar. This repository lets anyone check
that claim on their own machine.

- `engine/` is the exact engine the Mihrab app uses, with every country's rules in
  [`engine/calibrated-rules.json`](engine/calibrated-rules.json). Nothing is hidden.
- No official table is stored here. You either download it from the authority's public API (to your machine), or
  bring your own file.
- No dependencies. Node 18 or later.

```bash
git clone --depth 1 https://github.com/mihrabhub/prayer-calibration
cd prayer-calibration
node verify.mjs --selftest
node verify.mjs --country ID --year 2026
```

## What you can check

| Command | What it shows |
|---|---|
| `node verify.mjs --selftest` | The engine here gives the same times, to the second, as the engine inside the app (`data/golden.json`, 474 cases in 23 countries). |
| `node verify.mjs --study` | The figures we published for each country: period, cities, city-days, share within one minute, largest difference. |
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

1. **Astronomy.** The sun's position from the USNO equations, in `engine/solar-position.cjs`.
2. **The rule.** For each country, the fajr and isha angles (or fixed minutes), the asr shadow, the horizon
   (sea level, terrain dip, or the authority's own convention) and the rounding.
3. **The measure.** Every prayer of every day of every study city, compared with the official calendar.
4. **Held-out cities.** The study also reports the share within one minute for cities not used to fit the rule
   (`holdoutWithin1Pct` in `data/study.json`). A city that needs its own correction is listed under `exceptions`,
   with the offsets applied, so nothing is adjusted silently.

## Found a difference?

Open an issue with the country, city, dates and the official source. If the official calendar changed, the rule is
recalibrated and the app updated.

## Using the engine in your project

Free and paid projects (including subscriptions) may use the engine, under the [Mihrab Calibration Engine
License](LICENSE) ([Arabic](LICENSE_AR.md)). In short:

- Show this sentence with the prayer times, where users can see it:
  `Prayer times calculated by the Mihrab engine · mihrabhub.com`
  (or `مواقيت الصلاة محسوبة بمحرك محراب · mihrabhub.com`; if you changed the rules, say "with modifications").
- Your product must not contain or promote content that Islam forbids: pornography, gambling, alcohol and drugs,
  interest-based loans, sorcery, mockery of Islam, or music (the full list is in Section 3).
- The engine is shipped only inside your product, never on its own as a library or package. An API for others needs our written approval: contact@mihrabhub.com.
- Keep it up to date with each new version (30 days after notice).
- You may modify it, but say it is built on the Mihrab engine, and don't present your rules as Mihrab's.

The engine is source-available, not open source.

---

## بالعربية

يحسب **محراب** مواقيت الصلاة بقاعدة معايرة لكل دولة، تُطابق تقويمها الرسمي. هذا المستودع يتيح لأي أحد أن يتحقق من ذلك
بنفسه: المحرك هنا هو نفسه الذي في التطبيق، والقواعد كاملة في `engine/calibrated-rules.json`، ولا نحتفظ بأي جدول رسمي.

- `node verify.mjs --selftest`: التأكد أن المحرك هنا يطابق محرك التطبيق.
- `node verify.mjs --study`: أرقام دراستنا المنشورة لكل دولة.
- `node verify.mjs --country ID --year 2026`: تنزيل الجدول الرسمي من واجهته العامة ومقارنته يومًا بيوم.
- `node verify.mjs --table ملف.csv --country XX --lat .. --lng .. --tz ..`: المقارنة بجدول تأتي به أنت.

**استعمال المحرك في مشروعك:** مسموح للمشاريع المجانية والمدفوعة، داخل المشروع فقط لا كمكتبة أو خدمة مستقلة، بشرط عرض عبارة «مواقيت الصلاة محسوبة بمحرك محراب · mihrabhub.com» مع المواقيت، وتحديث المحرك مع كل إصدار، وألا يحتوي المشروع على محتوى محرّم ولا موسيقى. المحرك «مصدر متاح» وليس مفتوح المصدر. التفاصيل في [الترخيص](LICENSE_AR.md).

