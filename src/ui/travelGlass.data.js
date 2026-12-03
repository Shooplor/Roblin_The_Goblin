// THE GLASS OF THE COCKPIT WINDOW as the room's camera sees it at the window (CONFIG.hub.travel.camera), traced by
// hand on the designer's picture of that view (2000 x 1125, 16:9: tests/screens/travel-screen/window-view.webp; the
// game's own picture of it matches to a pixel). Its edge is the frame's, and where the lamp at the top, the two side
// screens and the console stand in front of the glass, theirs. Clockwise from where the left screen meets the frame;
// the two points at y 1170 lie under the picture (the glass goes on under its bottom edge there). The travel screen
// lies exactly on this (src/main.js: each point is put on the glass's plane once, then projected as the camera sees it).
// A new room or a new camera at the window: trace it again (the designer approved this edge, 2026-12-03).
export const GLASS_SIZE = [2000, 1125];
export const GLASS = [
  [306,366], [325,344], [356,316], [400,287], [444,262], [500,244], [600,222], [700,212], [781,204], [790,225],
  [800,250], [837,262], [950,262], [1162,262], [1187,253], [1206,231], [1219,205], [1262,212], [1350,220], [1450,234],
  [1512,253], [1562,275], [1606,300], [1650,331], [1687,362], [1731,400], [1762,437], [1790,490], [1750,506], [1725,531],
  [1712,562], [1706,600], [1704,700], [1706,812], [1697,831], [1690,869], [1684,919], [1637,931], [1575,969], [1512,1006],
  [1425,1050], [1344,1081], [1337,1069], [1312,1037], [1275,1012], [1225,1003], [1150,1003], [1075,1006], [1000,1016], [950,1025],
  [925,1037], [900,1062], [897,1075], [894,1170], [850,1170], [800,1115], [750,1106], [700,1094], [650,1081], [600,1069],
  [550,1050], [500,1031], [444,1000], [387,962], [337,925], [300,900], [300,809], [356,797], [381,781], [391,762],
  [392,650], [392,525], [391,475], [384,444], [366,406], [337,378],
];
