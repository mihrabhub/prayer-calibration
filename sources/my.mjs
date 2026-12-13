// Malaysia — JAKIM e-Solat. One request per zone and month. The zones are those named in the rules
// (the city exceptions) plus Kuala Lumpur.
export const name = 'JAKIM e-Solat (e-solat.gov.my)';
export const cities = [
  { id: 'WLY01', name: 'Kuala Lumpur', lat: 3.1412, lng: 101.68653, timeZone: 'Asia/Kuala_Lumpur' },
  { id: 'KTN01', name: 'Kota Bharu', lat: 6.12361, lng: 102.24333, timeZone: 'Asia/Kuala_Lumpur', elevationM: 6, studyCityId: 'MY_KTN01' },
  { id: 'PHG02', name: 'Kuantan', lat: 3.8077, lng: 103.326, timeZone: 'Asia/Kuala_Lumpur', elevationM: 8, studyCityId: 'MY_PHG02' },
  { id: 'SWK08', name: 'Kuching', lat: 1.55, lng: 110.33333, timeZone: 'Asia/Kuching', studyCityId: 'MY_SWK08' },
];
const MON = { Jan: 1, Feb: 2, Mac: 3, Apr: 4, Mei: 5, Jun: 6, Jul: 7, Ogo: 8, Ogos: 8, Aug: 8, Mar: 3, May: 5, Oct: 10, Dec: 12, Sep: 9, Okt: 10, Nov: 11, Dis: 12 };
export async function month(city, year, m, get) {
  const j = await get(`https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=month&zone=${city.id}&month=${m}&year=${year}`);
  const hm = (t) => String(t || '').slice(0, 5);
  return (j?.prayerTime || []).map((d) => {
    const [dd, mm, yy] = d.date.split('-');
    return { date: `${yy}-${String(MON[mm]).padStart(2, '0')}-${dd}`, fajr: hm(d.fajr), sunrise: hm(d.syuruk), dhuhr: hm(d.dhuhr), asr: hm(d.asr), maghrib: hm(d.maghrib), isha: hm(d.isha) };
  });
}
