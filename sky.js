// Sun and moon positions, worked out here so they need no outside service.
// Low-precision astronomy: good to a couple of minutes for the sun.
const HOUR = 60 * 60 * 1000;
const RAD = Math.PI / 180;

const daysSince2000 = (t) => t / (24 * HOUR) - 10957.5;

function sunLongitude(d) {
  const m = (357.5291 + 0.98560028 * d) * RAD;
  return (282.9372 + 357.5291 + 0.98560028 * d + 1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m)) * RAD;
}

function sunAltitude(t) {
  const d = daysSince2000(t);
  const lon = sunLongitude(d);
  const tilt = 23.4397 * RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lon));
  const ra = Math.atan2(Math.sin(lon) * Math.cos(tilt), Math.cos(lon));
  const hourAngle = (280.16 + 360.9856235 * d + BAY[1]) * RAD - ra;
  const lat = BAY[0] * RAD;
  return Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle)) / RAD;
}

const sunCache = new Map();
// First and last light (civil twilight), sunrise and sunset for the day starting at dayStart.
function sunTimes(dayStart) {
  if (sunCache.has(dayStart)) return sunCache.get(dayStart);
  const cross = (angle, rising) => {
    const step = HOUR / 6;
    for (let t = dayStart; t < dayStart + 24 * HOUR; t += step) {
      const a = sunAltitude(t) - angle;
      const b = sunAltitude(t + step) - angle;
      if (rising ? a < 0 && b >= 0 : a >= 0 && b < 0) return t + (step * a) / (a - b);
    }
  };
  const times = { dawn: cross(-6, true), rise: cross(-0.833, true), set: cross(-0.833, false), dusk: cross(-6, false) };
  sunCache.set(dayStart, times);
  return times;
}

// Altitude and hour angle of the moon, in degrees. Good to a few minutes for rise and set.
function moonPosition(t) {
  const d = daysSince2000(t);
  const lon = (218.316 + 13.176396 * d + 6.289 * Math.sin((134.963 + 13.064993 * d) * RAD)) * RAD;
  const lat = 5.128 * Math.sin((93.272 + 13.22935 * d) * RAD) * RAD;
  const tilt = 23.4397 * RAD;
  const dec = Math.asin(Math.sin(lat) * Math.cos(tilt) + Math.cos(lat) * Math.sin(tilt) * Math.sin(lon));
  const ra = Math.atan2(Math.sin(lon) * Math.cos(tilt) - Math.tan(lat) * Math.sin(tilt), Math.cos(lon));
  const hour = (280.16 + 360.9856235 * d + BAY[1]) * RAD - ra;
  const here = BAY[0] * RAD;
  const altitude = Math.asin(Math.sin(here) * Math.sin(dec) + Math.cos(here) * Math.cos(dec) * Math.cos(hour)) / RAD;
  return { altitude, hour: ((((hour / RAD) % 360) + 540) % 360) - 180 };
}

const moonCache = new Map();
// Moon times for one day: overhead and underfoot are "major" times, rise and set are "minor".
function moonTimes(dayStart, dayEnd) {
  if (moonCache.has(dayStart)) return moonCache.get(dayStart);
  const out = [];
  const step = HOUR / 6;
  for (let t = dayStart; t < dayEnd; t += step) {
    const a = moonPosition(t), b = moonPosition(t + step);
    const at = (x, y) => t + (step * x) / (x - y);
    if (a.hour < 0 && b.hour >= 0) out.push({ time: at(a.hour, b.hour), name: "Moon overhead", major: true });
    if (a.hour > 90 && b.hour < -90) out.push({ time: at(a.hour - 180, b.hour + 180), name: "Moon underfoot", major: true });
    const rise = 0.125; // Allows for the moon being close and the air bending its light
    if (a.altitude < rise && b.altitude >= rise) out.push({ time: at(a.altitude - rise, b.altitude - rise), name: "Moonrise", major: false });
    if (a.altitude >= rise && b.altitude < rise) out.push({ time: at(a.altitude - rise, b.altitude - rise), name: "Moonset", major: false });
  }
  moonCache.set(dayStart, out);
  return out;
}

// phase runs 0 (new) to 0.5 (full) and back to 1.
function moonAt(t) {
  const d = daysSince2000(t);
  const lon = (218.316 + 13.176396 * d + 6.289 * Math.sin((134.963 + 13.064993 * d) * RAD)) * RAD;
  const turns = (lon - sunLongitude(d)) / (2 * Math.PI);
  const phase = turns - Math.floor(turns);
  const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return { phase, lit: (1 - Math.cos(2 * Math.PI * phase)) / 2, name: names[Math.round(phase * 8) % 8] };
}
