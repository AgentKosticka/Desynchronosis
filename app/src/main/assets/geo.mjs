export const questions = [
  "Hotter / colder",
  "Inside 1.5 km",
  "North of us",
  "Same name length parity",
  "Inside 500 m",
];
export function distance(a, b) {
  const r = Math.PI / 180;
  return (
    12742000 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a[0] - b[0]) * r) / 2) ** 2 +
            Math.cos(a[0] * r) *
              Math.cos(b[0] * r) *
              Math.sin(((a[1] - b[1]) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export function clue(stops, q, target) {
  const t = stops[target],
    b = stops[q.b],
    d = distance(t, b);
  if (q.k === 0) {
    const delta = distance(t, stops[q.a]) - d;
    return Math.abs(delta) < 75 ? "Level" : delta > 0 ? "Hotter" : "Colder";
  }
  return [
    null,
    d <= 1500,
    t[0] > b[0],
    q.k === 3 && t[2].length % 2 === b[2].length % 2,
    d <= 500,
  ][q.k]
    ? "Yes"
    : "No";
}
