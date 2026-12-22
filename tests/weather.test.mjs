import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME, placeName, readWeather, weatherUrl } from '../assets/js/weather.js';

const reading = (extra = {}) => readWeather({
  temperature_2m: 60, apparent_temperature: 58, precipitation: 0, wind_speed_10m: 5, wind_gusts_10m: 9, weather_code: 0, is_day: 1, ...extra,
});

test('weather codes read the way the sky looks', () => {
  const skies = {
    0: 'clear', 1: 'clear', 2: 'partly cloudy', 3: 'overcast', 45: 'foggy', 51: 'drizzling', 61: 'raining', 66: 'raining',
    71: 'snowing', 80: 'raining', 86: 'snowing', 95: 'stormy', 97: 'stormy', 99: 'stormy',
  };
  for (const [code, sky] of Object.entries(skies)) assert.equal(reading({ weather_code: Number(code) }).sky, sky, code);
});

test('rain just measured counts even under a dry code, and is never sunny', () => {
  const wet = reading({ weather_code: 2, precipitation: 0.2 });
  assert.equal(wet.sky, 'raining');
  assert.ok(wet.raining && !wet.sunny);
});

test('snow is wet too, gusts count as wind, and nights are not sunny', () => {
  assert.ok(reading({ weather_code: 73 }).raining && reading({ weather_code: 73 }).snowing);
  assert.ok(reading({ wind_gusts_10m: 35 }).windy && !reading().windy);
  assert.ok(reading().sunny && !reading({ is_day: 0 }).sunny);
});

test('home has a name, and your exact position is never sent', () => {
  assert.equal(placeName(HOME), 'lower haight');
  assert.equal(placeName({ latitude: 40.7128, longitude: -74.006 }), 'where you are');
  const url = weatherUrl({ latitude: 40.712776, longitude: -74.005974 });
  assert.match(url, /latitude=40\.71&longitude=-74\.01&/);
});
