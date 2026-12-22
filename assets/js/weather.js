// The weather outside, from Open-Meteo. https://open-meteo.com/en/docs lists the
// fields and what each weather code means.

export const HOME = { latitude: 37.772, longitude: -122.431, name: 'lower haight' };

// Two decimals is about a kilometre: close enough for weather, without telling
// the forecast service which building you are in.
const round = (degrees) => Math.round(degrees * 100) / 100;

export function weatherUrl({ latitude, longitude }) {
  return `https://api.open-meteo.com/v1/forecast?latitude=${round(latitude)}&longitude=${round(longitude)}`
    + '&current=temperature_2m,apparent_temperature,precipitation,wind_speed_10m,wind_gusts_10m,weather_code,is_day'
    + '&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto';
}

// What to call a place: home by its name, anywhere else just "where you are".
export function placeName({ latitude, longitude }) {
  const north = (latitude - HOME.latitude) * 111;
  const east = (longitude - HOME.longitude) * 111 * Math.cos((HOME.latitude * Math.PI) / 180);
  return Math.hypot(north, east) < 1.5 ? HOME.name : 'where you are';
}

function describeSky(code) {
  if (code <= 1) return 'clear';
  if (code === 2) return 'partly cloudy';
  if (code === 3) return 'overcast';
  if (code <= 48) return 'foggy';
  if (code <= 57) return 'drizzling';
  if (code <= 67 || (code >= 80 && code <= 82)) return 'raining';
  if (code <= 77 || code === 85 || code === 86) return 'snowing';
  return 'stormy';
}

export function readWeather(current) {
  let sky = describeSky(current.weather_code);
  // Rain that has fallen in the last few minutes counts, whatever the sky says.
  if (current.precipitation > 0 && current.weather_code <= 48) sky = 'raining';
  return {
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    sky,
    raining: ['drizzling', 'raining', 'snowing', 'stormy'].includes(sky),
    snowing: sky === 'snowing',
    windy: current.wind_speed_10m >= 20 || current.wind_gusts_10m >= 30,
    sunny: current.is_day === 1 && current.weather_code <= 2 && sky !== 'raining',
  };
}
