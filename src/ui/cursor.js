// The mouse cursor, drawn in the game's own style: big pixels, a cream shape with a dark outline.
// SINCE 2026-12-03 (the designer: "Mouse cursor should be like a pointy ear of a goblin. In battle if using mouse the
// mouse cursor should be a yellow-whitish wacky crosshair"): the pointer is A GOBLIN'S EAR - its tip points, yellow
// with its inside in orange, paler over what can be worked (EAR, EAR_LIT) - and in a fight the mouse aims with a
// crooked yellow-white crosshair (AIM). The arrow and the hand below are the old game's, no longer shown.
// An arrow everywhere; a small pointing hand over anything that can be worked (and over buttons);
// a red crosshair over an enemy (a right click there orders an attack on it).
// They are pictures made here in code and given to the browser as its cursor, so the cursor is
// always there and always moves with the real mouse.
export const ARROW = [
  '#',
  '##',
  '#o#',
  '#oo#',
  '#ooo#',
  '#oooo#',
  '#ooooo#',
  '#oooooo#',
  '#ooooooo#',
  '#oooooooo#',
  '#ooooo#####',
  '#oo#oo#',
  '#o# #oo#',
  '##  #oo#',
  '#    #oo#',
  '     #oo#',
  '      ##',
];
export const HAND = [
  '     ##',
  '    #oo#',
  '    #oo#',
  '    #oo#',
  '    #oo###',
  '    #oo#oo###',
  '    #oo#oo#oo##',
  ' ## #oo#oo#oo#o#',
  '#oo##oooooooo#o#',
  '#ooo#ooooooooooo#',
  ' #oooooooooooooo#',
  '  #ooooooooooooo#',
  '  #ooooooooooooo#',
  '   #oooooooooooo#',
  '   #ooooooooooo#',
  '    #oooooooooo#',
  '    #oooooooooo#',
  '    ############',
];

// (its middle pixel is the hot spot)
export const CROSSHAIR = [
  '      ###      ',
  '      #o#      ',
  '      #o#      ',
  '      #o#      ',
  '      ###      ',
  '               ',
  '####   #   ####',
  '#ooo# #o# #ooo#',
  '####   #   ####',
  '               ',
  '      ###      ',
  '      #o#      ',
  '      #o#      ',
  '      #o#      ',
  '      ###      ',
];

// the middle button held (dragging the map): a cross with an arrow head at each end (its middle
// pixel is the hot spot)
export const MOVE = [
  '       #       ',
  '      #o#      ',
  '     #ooo#     ',
  '    #ooooo#    ',
  '    ###o###    ',
  '   #  #o#  #   ',
  '  ##  #o#  ##  ',
  ' #o####o####o# ',
  '#ooooooooooooo#',
  ' #o####o####o# ',
  '  ##  #o#  ##  ',
  '   #  #o#  #   ',
  '    ###o###    ',
  '    #ooooo#    ',
  '     #ooo#     ',
  '      #o#      ',
  '       #       ',
];

// at the edge of the picture, scrolling the map that way (the designer, 2026-11-22): a fat arrow
// pointing right; turned for the other three (its tip is the hot spot)
export const PAN_RIGHT = [
  '     #      ',
  '     ##     ',
  '     #o#    ',
  '     #oo#   ',
  '######ooo#  ',
  '#oooooooooo#',
  '#ooooooooooo#',
  '#oooooooooo#',
  '######ooo#  ',
  '     #oo#   ',
  '     #o#    ',
  '     ##     ',
  '     #      ',
];
// A GOBLIN'S EAR, its tip the hot spot: '#' its outline, 'o' its skin, 'i' its inside, 'h' a light along its rim
export const EAR = [
  '#',
  '##',
  '#h#',
  '#oh#',
  '#ooh#',
  '#oiih#',
  '#oiiih#',
  ' #oiiioh#',
  ' #oiiiioh#',
  '  #oiiiiioh#',
  '  #ooiiiiiooh#',
  '   #ooiiiiiioo#',
  '   #ooiiiiiiioo#',
  '    #ooiiiiiiioo#',
  '    #oooiiiiiioo#',
  '     #oooiiiiooo#',
  '      ##oooooooo#',
  '        ##oooooo#',
  '          ######',
];
// THE AIM in a fight: crooked arms, uneven, a dot in its middle (its middle pixel, 9 9, is the hot spot)
export const AIM = [
  '         ##        ',
  '        #oo#       ',
  '        #o#        ',
  '       #oo#        ',
  '       #o#         ',
  '       ###         ',
  '                   ',
  ' ###          ##   ',
  '#ooo##  ###  #oo## ',
  '#ooooo# #o# #ooooo#',
  ' ##ooo# ### ##ooo# ',
  '   ###        ###  ',
  '                   ',
  '         ###       ',
  '         #o#       ',
  '          #o#      ',
  '          #oo#     ',
  '          #o#      ',
  '          ##       ',
];
const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w)); };
const mirror = (rows) => pad(rows).map((r) => [...r].reverse().join(''));
const turn = (rows) => { const p = pad(rows); return [...p[0]].map((_, x) => p.map((r) => r[x]).reverse().join('')); }; // (a quarter turn clockwise)

// rows: the picture ('#' outline, 'o' inside); scale: screen pixels per pixel of it;
// hot: the pixel of it that does the pointing. Returns a CSS cursor value.
function cursorOf(rows, scale, hot, colors, fallback) {
  const w = Math.max(...rows.map((r) => r.length)), c = document.createElement('canvas');
  c.width = w * scale; c.height = rows.length * scale;
  const ctx = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ' ') return;
    ctx.fillStyle = ch === '#' ? colors.edge : ch === 'i' ? colors.inner : ch === 'h' ? colors.light : colors.fill;
    ctx.fillRect(x * scale, y * scale, scale, scale);
  }));
  return `url(${c.toDataURL()}) ${hot[0] * scale + 1} ${hot[1] * scale + 1}, ${fallback}`;
}

// { arrow, hand, crosshair }: CSS cursor values. C: CONFIG.cursor { scale, fill, edge, target }.
export function pixelCursors(C) {
  const E = C.ear, AI = C.aim;
  return { ear: cursorOf(EAR, C.scale, [0, 0], { edge: C.edge, ...E.colors }, 'default'), earLit: cursorOf(EAR, C.scale, [0, 0], { edge: C.edge, ...E.lit }, 'pointer'),
    aim: cursorOf(AIM, C.scale, [9, 9], { edge: C.edge, fill: AI.fill }, 'crosshair'), arrow: cursorOf(ARROW, C.scale, [0, 0], C, 'default'), hand: cursorOf(HAND, C.scale, [5, 0], C, 'pointer'), crosshair: cursorOf(CROSSHAIR, C.scale, [7, 7], { fill: C.target, edge: C.edge }, 'crosshair'), move: cursorOf(MOVE, C.scale, [7, 8], C, 'move'),
    // (the four scrolling arrows: right, left, down, up - each hot at its tip)
    panRight: cursorOf(PAN_RIGHT, C.scale, [12, 6], C, 'e-resize'), panLeft: cursorOf(mirror(PAN_RIGHT), C.scale, [0, 6], C, 'w-resize'),
    panDown: cursorOf(turn(PAN_RIGHT), C.scale, [6, 12], C, 's-resize'), panUp: cursorOf(mirror(turn(PAN_RIGHT)).reverse(), C.scale, [6, 0], C, 'n-resize') };
}
