/* The hangar. Each design is a function of the paper size (c = half the width,
 * h = the height, in cm), so it refolds itself for Letter or A4.
 *
 * shape: how the finished plane is bent.
 *   nose/tail  distance from the center line to the wing crease, front and back
 *   tips       width of the turned-up wing tips (0 for none)
 *   dihedral   how far the wings tilt up, in degrees
 */
(function (root) {
  const Fold = typeof module !== 'undefined' ? require('./fold.js') : root.Fold;
  const sizeOf = (c, h) => h > 28.5 ? 'a4' : 'letter';
  const cm = v => ({ cm: v });
  const PLANES = [
    {
      id: 'dart', color: '#c3262d', name: 'Classic dart', origin: 'Traditional', level: 1, good: ['far'],
      blurb: 'The one everybody learns first. Narrow, quick, and four folds from finished.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [c, h - c], b: [0, h - c * Math.SQRT2], mirror: true, text: 'Fold both slanted edges in to the center line. Keep the nose sharp.' },
      ],
      shape: (c, h) => ({ nose: 0, tail: h * 0.199, tips: 0, dihedral: 8 }),
    },
    {
      id: 'lock', color: '#1d4e9e', name: 'Nakamura lock', origin: 'Traditional', level: 2, good: ['float', 'far'],
      blurb: 'A small triangle locks the nose shut, so it holds its shape throw after throw.',
      steps: (c, h) => {
        const tip = h - 2 * c, y = tip + 1.9;
        return [
          { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
          { a: [0, h], b: [0, tip], text: 'Fold the whole triangle down, creasing along its base.' },
          { a: [c, h - c], b: [0, tip + 2.5], mirror: true, text: ['Fold the new top corners to the center, meeting ', cm(2.5), ' above the triangle’s point. The nose stays blunt.'] },
          { a: [0, tip], b: [0, 2 * y - tip], text: 'Fold the little point up over both flaps. That is the lock.' },
          { flip: true, text: 'Turn the paper over, so the lock ends up on the outside.' },
        ];
      },
      shape: () => ({ nose: 2.2, tail: 2.4, tips: 0, dihedral: 9 }),
    },
    {
      id: 'bulldog', color: '#e8ab1c', name: 'Bulldog dart', origin: 'Traditional', level: 2, good: ['far'],
      blurb: 'A dart with its nose folded back. The extra weight up front keeps it steady.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { flip: true, text: 'Turn the paper over.' },
        { a: [c, h - c], b: [0, h - c * Math.SQRT2], mirror: true, text: 'Fold both slanted edges in to the center line.' },
        { a: [0, h], b: [0, h - c * Math.SQRT2], text: 'Fold the nose down to where the two corners meet.' },
      ],
      shape: () => ({ nose: 2.1, tail: 3.4, tips: 0, dihedral: 8 }),
    },
    {
      id: 'delta', color: '#e0662f', name: 'Delta glider', origin: 'Traditional', level: 1, good: ['float', 'far'],
      blurb: 'Big triangular wings with plenty of paper in the nose. Forgiving to throw.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [0, h], b: [0, h - 2 * c], text: 'Fold the triangle down along its base.' },
        { a: [c, h - c], b: [0, h - 2 * c], mirror: true, text: 'Fold the new top corners down to the center line to make a second point.' },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 0.4, tail: 2.8, tips: 0, dihedral: 8 }),
    },
    {
      id: 'floater', color: '#e07a9f', name: 'Slow floater', origin: 'Creaseworks', level: 2, good: ['float'],
      blurb: 'Wide wings behind a tightly rolled front edge. Let go gently and it drifts.',
      steps: (c, h) => {
        const y1 = h * 0.68, d = h - y1, y2 = y1 - d / 2, y3 = y2 - d / 4;
        return [
          { a: [0, h], b: [0, 2 * y1 - h], text: ['Fold the top edge down by ', cm(2 * d), ', so the crease sits ', cm(d), ' from the top.'] },
          { a: [0, y1], b: [0, 2 * y2 - y1], text: 'Fold that band in half, toward the tail.' },
          { a: [0, y2], b: [0, 2 * y3 - y2], text: 'Roll the thick strip over once more. Press it really flat.' },
        ];
      },
      shape: () => ({ nose: 1.5, tail: 1.5, tips: 1.8, dihedral: 6 }),
    },
    {
      id: 'manta', color: '#2b7f5f', name: 'Manta', origin: 'Creaseworks', level: 2, good: ['float', 'tricks'],
      blurb: 'A hidden triangle weights the middle of a wide, flat wing. Swoops when trimmed up.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [0, h], b: [0, h - 2 * c], text: 'Fold the triangle down along its base.' },
        { a: [0, h - c], b: [0, h - c - 5], text: ['Fold the top edge down again by ', cm(5), '.'] },
        { flip: true, text: 'Turn the paper over for a smooth top.' },
      ],
      shape: () => ({ nose: 1.8, tail: 1.8, tips: 2, dihedral: 7 }),
    },
    {
      id: 'tumbler', color: '#6a48ad', print: 'stars', name: 'Tumbler', origin: 'Creaseworks', level: 1, good: ['tricks'],
      blurb: 'Short and stubby. Bend the tail up, throw it upwards and it will loop.',
      steps: (c, h) => {
        const y = h * 0.625;
        return [
          { a: [0, h], b: [0, h / 2], text: 'Fold the top edge down to the middle of the sheet.' },
          { a: [0, h * 0.75], b: [0, h / 2], text: 'Fold the new top edge down to the same place.' },
          { a: [c, y], b: [c - 4, y - 4], mirror: true, text: ['Fold ', cm(4), ' of each front corner in at a slant.'] },
        ];
      },
      shape: () => ({ nose: 2.4, tail: 2.4, tips: 1.5, dihedral: 7 }),
    },
    {
      id: 'racer', color: '#c3262d', print: 'stripes', name: 'Snub racer', origin: 'Creaseworks', level: 3, good: ['far'],
      blurb: 'A dart with its needle point folded away, so it survives flying into walls. The fiddliest fold here.',
      steps: (c, h) => {
        const p = [1.2, h - 3.5], r = Math.hypot(c - p[0], c - 3.5);
        const y = p[1] - Math.sqrt(r * r - p[0] * p[0]);
        return [
          { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
          { a: [0, h], b: [0, h - 7], text: ['Fold the point down by ', cm(7), '.'] },
          { a: [c, h - c], b: [0, y], mirror: true, text: 'Fold each slanted edge in until its corner touches the center line.' },
          { flip: true, text: 'Turn the paper over.' },
        ];
      },
      shape: () => ({ nose: 1.1, tail: 4.2, tips: 0, dihedral: 8 }),
    },
    {
      id: 'arrow', color: '#2b7f5f', print: 'graph', name: 'Arrowhead', origin: 'Creaseworks', level: 1, good: ['far'],
      blurb: 'Two long slanted folds and a blunted tip. Quick to make, quick through the air.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c * 1.35], mirror: true, text: ['Fold both top corners to the center line, ', cm(c * 1.35), ' below the top edge.'] },
        { a: [0, Fold.bounds(Fold.run(sizeOf(c, h), [{ a: [c, h], b: [0, h - c * 1.35], mirror: true }]).faces).nose], b: [0, h - 15], text: 'Fold the nose down over the flaps.' },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 1.6, tail: 3, tips: 0, dihedral: 9 }),
    },
    {
      id: 'kestrel', color: '#e0662f', print: 'news', name: 'Kestrel', origin: 'Creaseworks', level: 2, good: ['float', 'far'],
      blurb: 'Swept wings with turned-up tips, and a deep fold in the nose to hold them level.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [0, h], b: [0, h - 2 * c + 3.4], text: ['Fold the point down, stopping ', cm(3.4), ' short of the flat base.'] },
        { a: [0, h - c + 1.7], b: [0, h - c - 3.3], text: ['Fold the front edge down by ', cm(5), '.'] },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 1.4, tail: 2.6, tips: 1.6, dihedral: 8 }),
    },
    {
      id: 'moth', color: '#6a48ad', print: 'notebook', name: 'Moth', origin: 'Creaseworks', level: 1, good: ['float'],
      blurb: 'Two big folds and clipped corners. It flutters along slowly enough to walk beside.',
      steps: (c, h) => [
        { a: [0, h], b: [0, h * 0.42], text: ['Fold the top edge down by ', cm(h * 0.58), '.'] },
        { a: [0, h * 0.71], b: [0, h * 0.5], text: ['Fold the new top edge down by ', cm(h * 0.21), '.'] },
        { a: [c, h * 0.605], b: [c - 5.5, h * 0.605 - 5.5], mirror: true, text: ['Fold ', cm(5.5), ' of each front corner in at a slant.'] },
      ],
      shape: () => ({ nose: 1.6, tail: 1.6, tips: 1.4, dihedral: 8 }),
    },
    {
      id: 'swift', color: '#e8ab1c', print: 'checks', name: 'Swift', origin: 'Creaseworks', level: 2, good: ['far', 'tricks'],
      blurb: 'A short dart with a heavy, folded-over nose. Small, tough and hard to upset.',
      steps: (c, h) => [
        { a: [0, h], b: [0, h - 8], text: ['Fold the top edge down by ', cm(8), '.'] },
        { a: [c, h - 4], b: [0, h - 4 - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [0, h - 4], b: [0, h - 11], text: ['Fold the point down by ', cm(7), '.'] },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 1.8, tail: 3, tips: 0, dihedral: 9 }),
    },
    {
      id: 'ray', color: '#1d4e9e', print: 'camo', name: 'Stingray', origin: 'Creaseworks', level: 3, good: ['float', 'tricks'],
      blurb: 'A broad diamond nose on flat wings. Slow, graceful, and it swoops if you bend the tail.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [0, h], b: [0, h - 2 * c], text: 'Fold the triangle down along its base.' },
        { a: [c, h - c], b: [c - 5, h - c - 5], mirror: true, text: ['Fold ', cm(5), ' of each front corner in at a slant.'] },
        { a: [0, h - c], b: [0, h - c - 3.4], text: ['Fold the front edge down by ', cm(3.4), '.'] },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 1.7, tail: 2, tips: 1.5, dihedral: 8 }),
    },
    {
      id: 'needle', color: '#2a2f45', name: 'Needle', origin: 'Creaseworks', level: 3, good: ['far'],
      blurb: 'The slimmest plane here. Throw it hard and flat, and give it plenty of room.',
      steps: (c, h) => [
        { a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
        { a: [c, h - c], b: [0, h - c * Math.SQRT2], mirror: true, text: 'Fold both slanted edges in to the center line.' },
        { a: [0, h], b: [0, h - 9], text: ['Fold the nose back by ', cm(9), '.'] },
        { a: [0, h - 9], b: [0, h - 3], text: ['Fold the tip forward again, so ', cm(1.5), ' sticks out as a blunt nose.'] },
        { flip: true, text: 'Turn the paper over.' },
      ],
      shape: () => ({ nose: 0.9, tail: 3.6, tips: 0, dihedral: 8 }),
    },
  ];

  /* Planes made with sliders. A starter turns two of the sliders into folds:
   *   w  weight in the nose, 0..1
   *   p  how pointed the front is, 0..1
   * and the others bend the wings. Every setting gives a plane that can really
   * be folded. */
  const lerp = (a, b, t) => a + (b - a) * t;
  const STARTS = [
    { id: 'dart', name: 'Dart', set: { w: 40, p: 60, body: 45, taper: 60, tips: 0, tilt: 8 },
      steps: (c, h, w, p) => {
        const out = [{ a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' }];
        if (p > 0.02) { const x = c * (1 - p); out.push({ a: [c, h - c], b: [x, h - c - (c - x) * 0.414], mirror: true, text: 'Fold both slanted edges in toward the center line.' }); }
        const n = lerp(4.5, 13, w); out.push({ a: [0, h], b: [0, h - n], text: ['Fold the nose down by ', cm(n), '.'] });
        return out;
      } },
    { id: 'glider', name: 'Glider', set: { w: 50, p: 50, body: 40, taper: 60, tips: 0, tilt: 8 },
      steps: (c, h, w, p) => {
        const d = c * lerp(0.62, 1, w), y = h - d, half = c;
        const out = [{ a: [c, h], b: [0, h - c], mirror: true, text: 'Fold both top corners down to the center line.' },
          { a: [0, h], b: [0, h - 2 * d], text: ['Fold the point down by ', cm(2 * d), '.'] }];
        if (p > 0.02) out.push({ a: [Math.min(half, d), y], b: [Math.min(half, d) * (1 - p), y - Math.min(half, d) * p], mirror: true, text: 'Fold both front corners in toward the center line.' });
        out.push({ flip: true, text: 'Turn the paper over.' });
        return out;
      } },
    { id: 'wide', name: 'Wide wing', set: { w: 55, p: 0, body: 25, taper: 50, tips: 45, tilt: 6 },
      steps: (c, h, w, p) => {
        const d = lerp(6.4, 10, w), y1 = h - d, y2 = y1 - d / 2, y3 = y2 - d / 4, k = 7 * p;
        const out = [{ a: [0, h], b: [0, h - 2 * d], text: ['Fold the top edge down by ', cm(2 * d), '.'] },
          { a: [0, y1], b: [0, y1 - d], text: 'Fold that band in half, toward the tail.' },
          { a: [0, y2], b: [0, y2 - d / 2], text: 'Roll the thick strip over once more.' }];
        if (k > 0.4) out.push({ a: [c, y3], b: [c - k, y3 - k], mirror: true, text: ['Fold ', cm(k), ' of each front corner in at a slant.'] });
        return out;
      } },
    { id: 'stunt', name: 'Stunt', set: { w: 50, p: 35, body: 50, taper: 50, tips: 35, tilt: 8 },
      steps: (c, h, w, p) => {
        const d = h * lerp(0.2, 0.27, w), y = h - d, y2 = y - d / 2, k = 9 * p;
        const out = [{ a: [0, h], b: [0, h - 2 * d], text: ['Fold the top edge down by ', cm(2 * d), '.'] },
          { a: [0, y], b: [0, y - d], text: ['Fold the new top edge down by ', cm(d), '.'] }];
        if (k > 0.4) out.push({ a: [c, y2], b: [c - k, y2 - k], mirror: true, text: ['Fold ', cm(k), ' of each front corner in at a slant.'] });
        return out;
      } },
  ];
  function make(size, m) {
    const { w, h } = Fold.SIZES[size], c = w / 2, st = STARTS.find(s => s.id === m.start) || STARTS[0];
    const steps = st.steps(c, h, m.w / 100, m.p / 100), b = Fold.bounds(Fold.run(size, steps).faces);
    // body depth is a share of the half width, so there is always wing left over
    const mid = lerp(0.9, Math.min(4.6, b.half * 0.42), m.body / 100), t = (m.taper - 50) / 50;
    const tail = mid * (1 + (t > 0 ? 0.5 : 0.12) * t), nose = mid * (1 - (t > 0 ? 0.85 : 0.12) * t), room = b.half - Math.max(nose, tail);
    return { steps, shape: { nose, tail, tips: m.tips > 3 ? lerp(0.6, Math.min(3.4, room * 0.36), m.tips / 100) : 0, dihedral: m.tilt } };
  }
  if (typeof module !== 'undefined') module.exports = { PLANES, STARTS, make }; else Object.assign(root, { PLANES, STARTS, make });
})(this);
