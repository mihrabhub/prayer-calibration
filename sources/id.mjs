// Indonesia — Kemenag (Bimas Islam) schedule, served by api.myquran.com. One request per city and month.
export const name = 'Kemenag Bimas Islam (api.myquran.com)';
export const cities = [
  { id: '1301', name: 'Jakarta', lat: -6.21462, lng: 106.84513, timeZone: 'Asia/Jakarta' },
  { id: '1638', name: 'Surabaya', lat: -7.24917, lng: 112.75083, timeZone: 'Asia/Jakarta' },
  { id: '0228', name: 'Medan', lat: 3.58333, lng: 98.66667, timeZone: 'Asia/Jakarta' },
  { id: '1433', name: 'Semarang', lat: -6.99306, lng: 110.42083, timeZone: 'Asia/Jakarta' },
  { id: '0816', name: 'Palembang', lat: -2.91673, lng: 104.7458, timeZone: 'Asia/Jakarta' },
  { id: '0119', name: 'Banda Aceh', lat: 5.54167, lng: 95.33333, timeZone: 'Asia/Jakarta' },
  { id: '2013', name: 'Pontianak', lat: -0.03194, lng: 109.325, timeZone: 'Asia/Pontianak' },
  { id: '2622', name: 'Makassar', lat: -5.14861, lng: 119.43194, timeZone: 'Asia/Makassar' },
  { id: '1709', name: 'Denpasar', lat: -8.65, lng: 115.21667, timeZone: 'Asia/Makassar' },
  { id: '2308', name: 'Balikpapan', lat: -1.26753, lng: 116.82887, timeZone: 'Asia/Makassar' },
  { id: '3329', name: 'Jayapura', lat: -2.53371, lng: 140.71813, timeZone: 'Asia/Jayapura' },
];
export async function month(city, year, m, get) {
  const j = await get(`https://api.myquran.com/v2/sholat/jadwal/${city.id}/${year}/${String(m).padStart(2, '0')}`);
  return (j?.data?.jadwal || []).map((d) => ({
    date: d.date, fajr: d.subuh, sunrise: d.terbit, dhuhr: d.dzuhur, asr: d.ashar, maghrib: d.maghrib, isha: d.isya,
  }));
}
