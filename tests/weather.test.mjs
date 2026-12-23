import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readWeather } from '../assets/js/weather.js';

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

test('cloud cover stays within what the sky is called, and heavy rain is heavier', () => {
  assert.equal(reading({ weather_code: 0, cloud_cover: 60 }).cover, 20);
  assert.equal(reading({ weather_code: 2, cloud_cover: 45 }).cover, 45);
  assert.equal(reading({ weather_code: 3 }).cover, 85);
  assert.equal(reading().amount, 0);
  assert.ok(reading({ weather_code: 65 }).amount > reading({ weather_code: 61 }).amount);
});

test('knows when the sun is up in Lower Haight', () => {
  const window = {};
  new Function('window', readFileSync(new URL('../assets/js/daylight.js', import.meta.url), 'utf8'))(window);
  const up = (time) => window.daylight(new Date(time));
  // Sunrise and sunset in San Francisco: 7:21 to 4:55 at the winter solstice, 5:48 to 8:35 at the summer one.
  assert.deepEqual(['2026-12-21T07:15-08:00', '2026-12-21T07:28-08:00', '2026-12-21T16:48-08:00', '2026-12-21T17:02-08:00'].map(up), [false, true, true, false]);
  assert.deepEqual(['2026-06-21T05:41-07:00', '2026-06-21T05:55-07:00', '2026-06-21T20:28-07:00', '2026-06-21T20:42-07:00'].map(up), [false, true, true, false]);
});
