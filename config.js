// Everything you might want to change lives here.
const STATION = "9410170"; // NOAA tide station: San Diego, Broadway pier
const ZONE = "America/Los_Angeles";
const BAY = [32.714, -117.1736]; // Wind, sun and moon
const OCEAN = [32.63, -117.3]; // Swell, just outside Point Loma
const ALERT_ZONES = "CAZ043,PZZ740"; // San Diego coast, and the ocean out to 10 miles

// Wind limits in knots. Set these to what you and your boat are happy with.
const LIMITS = {
  sail: { drifting: 5, maybeWind: 15, maybeGust: 18, stopWind: 20, stopGust: 25 },
  shore: { maybeWind: 14, maybeGust: 20, stopWind: 20, stopGust: 28 },
  boat: { maybeWind: 12, maybeGust: 15, stopWind: 15, stopGust: 20 },
};

// How fast the tide has to move, in feet per hour, to help the fishing.
const CURRENT = { strong: 1.2, some: 0.5 };

// The bite score is out of 100. These are the most points each part can give.
const BITE = { current: 50, light: 25, pressure: 15, wind: 10 };
const BITE_WORDS = [[75, "Great"], [55, "Good"], [35, "Fair"], [0, "Slow"]];

// A coastal flood warning only counts against you when the water is at least this high, in feet.
const FLOOD_TIDE = 6.5;

const AIRPORT = "KSAN"; // Measured wind, pressure and visibility, right beside the bay

// Visibility in miles below which the ratings drop to Maybe, then Stay home.
const VISIBILITY = { maybe: 3, stop: 1 };

// Chart Room spots, all from public sources and all approximate:
// ramps, piers, the light and wrecks from OpenStreetMap; reefs and the Ruby E and El Rey
// from the state's artificial reef guide (2001); banks from the undersea feature gazetteers;
// buoys from the National Data Buoy Center.
// Don't add secret spots here, because this file is public. Use "Drop a mark" on the chart instead.
const dms = (d, m, s = 0) => d + m / 60 + s / 3600;
const SPOTS = [
  { name: "Shelter Island launch", type: "launch", at: [32.71551, -117.22333] },
  { name: "Glorietta Bay launch", type: "launch", at: [32.67601, -117.16938] },
  { name: "Pepper Park launch", type: "launch", at: [32.64964, -117.11083] },
  { name: "Chula Vista launch", type: "launch", at: [32.62124, -117.10323] },
  { name: "Dana Landing launch", type: "launch", at: [32.7668, -117.23453] },
  { name: "South Shores launch", type: "launch", at: [32.76418, -117.21792] },
  { name: "Shelter Island Pier", type: "pier", at: [32.71146, -117.22805] },
  { name: "Embarcadero South Pier", type: "pier", at: [32.70318, -117.16478] },
  { name: "Bayside Park Pier", type: "pier", at: [32.6243, -117.10545] },
  { name: "Imperial Beach Pier", type: "pier", at: [32.57955, -117.13468] },
  { name: "Coronado Ferry Landing Pier", type: "pier", at: [32.69928, -117.16862] },
  { name: "Pepper Park Pier", type: "pier", at: [32.64933, -117.11216] },
  { name: "Crystal Pier", type: "pier", at: [32.79583, -117.25887] },
  { name: "Oceanside Pier", type: "pier", at: [33.1929, -117.38675] },
  { name: "Oceanside Harbor Pier", type: "pier", at: [33.20802, -117.39442] },
  { name: "Point Loma Light", type: "light", at: [32.66508, -117.24268] },
  { name: "HMCS Yukon", type: "wreck", at: [32.77158, -117.27105] },
  { name: "Ruby E", type: "wreck", at: [dms(32, 46, 2), -dms(117, 16, 36)] },
  { name: "El Rey", type: "wreck", at: [dms(32, 45, 51), -dms(117, 16, 38)] },
  { name: "SS Monte Carlo", type: "wreck", at: [32.67428, -117.17318] },
  { name: "USS PC-815", type: "wreck", at: [32.63204, -117.23694] },
  { name: "Pacific Beach Reef", type: "reef", at: [dms(32, 47, 30), -dms(117, 16, 30)] },
  { name: "Torrey Pines Reef", type: "reef", at: [dms(32, 53, 35), -dms(117, 15, 35)] },
  { name: "International Reef", type: "reef", at: [dms(32, 32, 40.3), -dms(117, 14, 53.1)] },
  { name: "Coronado Bank", type: "bank", at: [32.58333, -117.4] },
  { name: "Thirtymile Bank", type: "bank", at: [32.66667, -117.78333] },
  { name: "Fortymile Bank", type: "bank", at: [32.65, -117.96667] },
  { name: "Tanner Bank", type: "bank", at: [32.7, -119.13333] },
  { name: "Cortes Bank", type: "bank", at: [32.46667, -119.16667] },
  { name: "Point Loma South buoy", type: "buoy", at: [32.517, -117.425], buoy: "46232" },
  { name: "Mission Bay West buoy", type: "buoy", at: [32.749, -117.502], buoy: "46258" },
  { name: "Imperial Beach buoy", type: "buoy", at: [32.57, -117.169], buoy: "46235" },
  { name: "Torrey Pines Outer buoy", type: "buoy", at: [32.933, -117.391], buoy: "46225" },
  { name: "San Clemente Basin buoy", type: "buoy", at: [32.504, -118.029], buoy: "46086" },
];

// Lettering on the chart. The number is the closest-out zoom it still shows at.
const PLACES = [
  ["Pacific Ocean", 32.62, -117.62, 8, "sea"], ["San Diego", 32.735, -117.12, 9], ["Point Loma", 32.705, -117.2455, 12],
  ["Coronado", 32.6845, -117.181, 12], ["San Diego Bay", 32.644, -117.129, 12, "sea"], ["Mission Bay", 32.779, -117.226, 12, "sea"],
  ["La Jolla", 32.846, -117.258, 10], ["Tijuana", 32.51, -117.02, 9], ["Oceanside", 33.2, -117.35, 9],
  ["San Clemente Island", 32.9, -118.49, 8], ["Coronado Islands", 32.405, -117.27, 10], ["Imperial Beach", 32.577, -117.112, 12],
];
