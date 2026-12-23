// The weather in Lower Haight, from Open-Meteo. https://open-meteo.com/en/docs lists
// the fields and what each weather code means.

export const PLACE = 'lower haight';
export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.772&longitude=-122.431'
  + '&current=temperature_2m,apparent_temperature,precipitation,wind_speed_10m,wind_gusts_10m,weather_code,cloud_cover,is_day'
  + '&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FLos_Angeles';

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

// How hard it is coming down, from 0 to 1.
function amountOf(code, falling) {
  if (!falling) return 0;
  if ([55, 57, 65, 67, 75, 82, 86, 97, 99].includes(code)) return 1;
  if ([53, 63, 73, 81, 95, 96].includes(code)) return 0.65;
  return 0.35;
}

// How much of the sky is cloud, from 0 to 100. The measured share, kept within
// what the word for the sky promises.
function coverOf(sky, measured) {
  const [least, most] = { clear: [0, 20], 'partly cloudy': [25, 70] }[sky] || [85, 100];
  return Math.min(most, Math.max(least, Math.round(measured ?? least)));
}

export function readWeather(current) {
  let sky = describeSky(current.weather_code);
  // Rain that has fallen in the last few minutes counts, whatever the sky says.
  if (current.precipitation > 0 && current.weather_code <= 48) sky = 'raining';
  const raining = ['drizzling', 'raining', 'snowing', 'stormy'].includes(sky);
  return {
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    sky,
    raining,
    amount: amountOf(current.weather_code, raining),
    cover: coverOf(sky, current.cloud_cover),
    wind: Math.round(current.wind_speed_10m),
    snowing: sky === 'snowing',
    windy: current.wind_speed_10m >= 20 || current.wind_gusts_10m >= 30,
    sunny: current.is_day === 1 && current.weather_code <= 2 && sky !== 'raining',
  };
}
