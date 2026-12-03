// ENTER SHIP: the splash's fly-in as the rules know it (the designer, 2026-12-03: "once we click the button we
// have this fast zoom in ... towards the ship and inside the cockpit ... when we are at the window a fade to black
// and then from that black we fade into the interior of the ship"). Pure and tested (tests/enter.test.js): the
// camera's flight is drawn by src/world/splashView.js, the black and the music are set by src/main.js.
//
// Its parts, in order (z: seconds since the button was pressed):
//   the flight  0 .. Z.time        the camera goes from where it stands to inside the cockpit; the title and the
//                                  button are gone after Z.menuOut; the picture goes black between Z.darkFrom and
//                                  Z.darkBy metres before the end (the window fills the picture, then the pane)
//   the black   Z.time .. +Z.hold  the ship's inside is put up under it (`inside`: src/main.js goes to the hub)
//   the opening .. +Z.open         the black lifts slowly; then it is `over`
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// z: seconds since the press (null: not pressed); Z: CONFIG.splash.enter; dist: metres the camera has to fly.
// Returns { e: how far along its way the camera is (0..1), look: how far its look has turned to the cockpit,
// menu: how much of the title and button is left, dark: how black the picture is, music: 0 far .. 1 there,
// inside: the ship's inside is to be shown now, over: all done }
export function flyAt(z, Z, dist) {
  if (z == null || z < 0) return { e: 0, look: 0, menu: 1, dark: 0, music: 0, inside: false, over: false };
  const u = Math.min(1, z / Z.time), e = sm(u ** Z.power), left = (1 - e) * dist, o0 = Z.time + Z.hold;
  return {
    e, look: sm(u * 2.5),
    menu: 1 - Math.min(1, z / Z.menuOut),
    dark: z < o0 ? sm((Z.darkFrom - left) / (Z.darkFrom - Z.darkBy)) : 1 - sm((z - o0) / Z.open),
    music: e, // (it comes nearer as the ship does)
    inside: z >= Z.time,
    over: z >= o0 + Z.open,
  };
}
