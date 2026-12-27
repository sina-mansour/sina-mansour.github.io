// THE COIN
//
// The logo is a coin with the drawn face on one side and the brain on the
// other. Every few seconds it turns to its other side, in the bar and in the
// browser's tab: the bar's coin is turned by a style rule (this script only
// counts the turns), and the tab's icon is redrawn frame by frame from the
// same two pictures. Browsers that do not follow changes to the icon (Safari)
// keep the still one. Under reduced motion nothing turns.

const EVERY = 3000; // milliseconds between two turns
const TURN = 800; // length of a turn, the same as the bar's transition
const FRAMES = 16; // pictures of the tab's icon during a turn
const SIZE = 64; // pixels of the tab's icon

export function startCoin() {
  const turning = document.querySelector('.coin-turn');
  const sides = [...document.querySelectorAll('.coin-side')];
  if (!turning || sides.length < 2) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  let turns = 0;

  // The tab's icon at a moment of the turn: `at` counts half turns, so 0 is
  // the face, 1 the brain, and between them the coin is seen ever narrower,
  // then wider again with its other side.
  const paint = (at) => {
    const within = ((at % 2) + 2) % 2;
    const side = within < 0.5 || within >= 1.5 ? sides[0] : sides[1];
    if (!side.complete || !side.naturalWidth) return;
    const width = Math.max(1, SIZE * Math.abs(Math.cos(within * Math.PI)));
    context.clearRect(0, 0, SIZE, SIZE);
    context.drawImage(side, (SIZE - width) / 2, 0, width, SIZE);
    const address = canvas.toDataURL('image/png');
    for (const icon of document.querySelectorAll('link[rel="icon"]')) icon.href = address;
  };

  const turn = () => {
    if (still.matches) return;
    const from = turns;
    turns += 1;
    turning.style.setProperty('--flips', String(turns));
    // A tab in the background gets few timer calls: its icon changes sides
    // without the pictures in between.
    if (document.hidden) {
      paint(turns);
      return;
    }
    let frame = 0;
    const next = () => {
      frame += 1;
      const share = Math.min(1, frame / FRAMES);
      paint(from + 1 - (1 - share) ** 3);
      if (share < 1) setTimeout(next, TURN / FRAMES);
    };
    next();
  };
  setInterval(turn, EVERY);
}
