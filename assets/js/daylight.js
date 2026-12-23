// Whether the sun is up in Lower Haight right now, worked out from the date and
// the place alone. A plain script, so the page can ask before it is first drawn.
// The formula: https://aa.usno.navy.mil/faq/sun_approx
window.daylight = (date = new Date()) => {
  const turn = Math.PI / 180;
  const latitude = 37.772 * turn;
  const days = date / 86_400_000 - 10_957.5; // since noon on 1 January 2000
  const anomaly = (357.529 + 0.98560028 * days) * turn;
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * turn;
  const tilt = (23.439 - 0.00000036 * days) * turn;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(along));
  const angle = (280.46062 + 360.98564737 * days - 122.431) * turn - ascension;
  const height = Math.asin(Math.sin(latitude) * Math.sin(declination)
    + Math.cos(latitude) * Math.cos(declination) * Math.cos(angle));
  return height > -0.833 * turn; // sunrise is when the top edge shows
};
