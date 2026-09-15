/**
 * Stadium coordinates and roof type per NFL team, used for kickoff weather.
 * Home team decides the venue; neutral-site games are rare enough to ignore.
 */

export interface Stadium {
  lat: number;
  lon: number;
  dome: boolean;
}

export const STADIUMS: Record<string, Stadium> = {
  ARI: { lat: 33.5277, lon: -112.2626, dome: true },
  ATL: { lat: 33.7554, lon: -84.4008, dome: true },
  BAL: { lat: 39.2779, lon: -76.6227, dome: false },
  BUF: { lat: 42.7738, lon: -78.787, dome: false },
  CAR: { lat: 35.2258, lon: -80.8528, dome: false },
  CHI: { lat: 41.8623, lon: -87.6167, dome: false },
  CIN: { lat: 39.0955, lon: -84.516, dome: false },
  CLE: { lat: 41.5061, lon: -81.6995, dome: false },
  DAL: { lat: 32.7473, lon: -97.0945, dome: true },
  DEN: { lat: 39.7439, lon: -105.02, dome: false },
  DET: { lat: 42.34, lon: -83.0456, dome: true },
  GB: { lat: 44.5013, lon: -88.0622, dome: false },
  HOU: { lat: 29.6847, lon: -95.4107, dome: true },
  IND: { lat: 39.7601, lon: -86.1639, dome: true },
  JAX: { lat: 30.3239, lon: -81.6373, dome: false },
  KC: { lat: 39.0489, lon: -94.4839, dome: false },
  LAC: { lat: 33.9535, lon: -118.3392, dome: true },
  LAR: { lat: 33.9535, lon: -118.3392, dome: true },
  LV: { lat: 36.0909, lon: -115.1833, dome: true },
  MIA: { lat: 25.958, lon: -80.2389, dome: false },
  MIN: { lat: 44.9738, lon: -93.2578, dome: true },
  NE: { lat: 42.0909, lon: -71.2643, dome: false },
  NO: { lat: 29.9511, lon: -90.0812, dome: true },
  NYG: { lat: 40.8135, lon: -74.0745, dome: false },
  NYJ: { lat: 40.8135, lon: -74.0745, dome: false },
  PHI: { lat: 39.9008, lon: -75.1675, dome: false },
  PIT: { lat: 40.4468, lon: -80.0158, dome: false },
  SEA: { lat: 47.5952, lon: -122.3316, dome: false },
  SF: { lat: 37.403, lon: -121.9697, dome: false },
  TB: { lat: 27.9759, lon: -82.5033, dome: false },
  TEN: { lat: 36.1665, lon: -86.7713, dome: false },
  WAS: { lat: 38.9077, lon: -76.8645, dome: false },
};

export function stadiumFor(team: string): Stadium | null {
  return STADIUMS[team.toUpperCase()] ?? null;
}
