// COLOUR MAP: seventeen evenly spaced rows (1, 17, 33, ... 241, 256) of the
// 256-row table in colorcet's assets/CET folder, as red, green, blue from 0 to 1.
// CET-I2, isoluminant_cgo_80_c38
const MAP = [
  [0.43773, 0.82141, 1],
  [0.4427, 0.82712, 0.96359],
  [0.4497, 0.83221, 0.91281],
  [0.45956, 0.83656, 0.86075],
  [0.47345, 0.83999, 0.80714],
  [0.49309, 0.84219, 0.75172],
  [0.52094, 0.84262, 0.69447],
  [0.56021, 0.84035, 0.63646],
  [0.61275, 0.83415, 0.58173],
  [0.6745, 0.82363, 0.53744],
  [0.73704, 0.81008, 0.50522],
  [0.7964, 0.79477, 0.4807],
  [0.85287, 0.77769, 0.46563],
  [0.90605, 0.75903, 0.46152],
  [0.95524, 0.7392, 0.46844],
  [0.99999, 0.71865, 0.48503],
  [1, 0.69907, 0.50753],
];

// The colour of the map at t from 0 to 1, as red, green, blue from 0 to 255.
export function sample(t) {
  const at = Math.min(1, Math.max(0, t)) * (MAP.length - 1);
  const low = Math.floor(at);
  const high = Math.min(MAP.length - 1, low + 1);
  return [0, 1, 2].map((channel) => Math.round((MAP[low][channel] + (MAP[high][channel] - MAP[low][channel]) * (at - low)) * 255));
}
