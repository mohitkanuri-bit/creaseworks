/* The hangar. Each design is a function of the paper size (c = half the width,
 * h = the height, in cm), so it refolds itself for Letter or A4.
 *
 * shape: how the finished plane is bent.
 *   nose/tail  distance from the center line to the wing crease, front and back
 *   tips       width of the turned-up wing tips (0 for none)
 *   dihedral   how far the wings tilt up, in degrees
 */
(function (root) {
  const cm = v => ({ cm: v });
  const PLANES = [
    {
      id: 'dart', color: '#d42f35', name: 'Classic dart', origin: 'Traditional', level: 1, good: ['far'],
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
      id: 'bulldog', color: '#f2b61f', name: 'Bulldog dart', origin: 'Traditional', level: 2, good: ['far'],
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
      id: 'delta', color: '#ef6c3a', name: 'Delta glider', origin: 'Traditional', level: 1, good: ['float', 'far'],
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
      id: 'floater', color: '#ef7fa8', name: 'Slow floater', origin: 'Creaseworks', level: 2, good: ['float'],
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
      id: 'manta', color: '#2f8f6b', name: 'Manta', origin: 'Creaseworks', level: 2, good: ['float', 'tricks'],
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
      id: 'tumbler', color: '#7a4fc0', name: 'Tumbler', origin: 'Creaseworks', level: 1, good: ['tricks'],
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
      id: 'racer', color: '#f6f5f1', name: 'Snub racer', origin: 'Creaseworks', level: 3, good: ['far'],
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
  ];
  if (typeof module !== 'undefined') module.exports = PLANES; else root.PLANES = PLANES;
})(this);
