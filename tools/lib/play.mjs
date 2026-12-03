// The quick way into a battle for the browser tests that are not about the ship: the splash's ENTER SHIP (the
// tests go in at once: the fly-in is played for real in tools/smoke-splash.mjs) -> the ship -> a battle at once (the tests' hook). The way the designer goes - the chair, the planet, the door,
// the arrival - is played for real in tools/smoke-ship.mjs.
// (The one save is opened, or begun.)
export async function startGame(page, mode = 'story') {
  const sleep = (ms) => page.waitForTimeout(ms);
  await page.click('#btnEnter');
  await page.waitForFunction(() => window.__game.state === 'hub', null, { timeout: 5000 });
  await sleep(100);
  await page.evaluate((m) => window.__game.debug.battle(m), mode);
  await page.waitForFunction(() => window.__game.state === 'playing', null, { timeout: 5000 });
}

// ---- the ship's own ways, for the tests that need its menus (he is stood at the spot; the keys and the
// clicks are a player's)
const game = (page, fn, arg) => page.evaluate(fn, arg);
// the upgrades up, at the repair table
export async function openUpgrades(page) {
  await game(page, () => window.__game.debug.shipPut(-4.2, -0.9)); await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__game.upgradesOn, null, { timeout: 5000 });
}
// the first planet's E - Travel clicked on the travel screen (the planets are up): its page swaps for the modes
export async function pickPlanet(page) {
  await page.waitForFunction(() => window.__game.ship.state === 'planets' && window.__game.ship.screen.mode === 'on' && window.__game.ship.planet === 0, null, { timeout: 5000 });
  await page.click('#planetGo');
  await page.waitForFunction(() => window.__game.ship.state === 'modes' && window.__game.ship.screen.page === 'modes', null, { timeout: 5000 });
  await page.waitForSelector('#mode-story', { state: 'visible', timeout: 5000 });
}
// the chair's travel up to the modes
export async function openModes(page) {
  await game(page, () => window.__game.debug.shipPut(0, -3.7)); await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await pickPlanet(page);
}
// a mode's card clicked (the modes are up), she travels, he goes to the door: the battle, its arrival over
export async function travelAndTeleport(page, mode = 'story') {
  await page.click(mode === 'endless' ? '#mode-endless' : '#mode-story');
  await page.waitForFunction(() => window.__game.ship.arrived && window.__game.ship.state === 'walk', null, { timeout: 12000 });
  await game(page, () => window.__game.debug.shipPut(-2.5, 3.3)); await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__game.state === 'playing' && !window.__game.intro, null, { timeout: 8000 });
}
// out of the ship to the splash: Esc, Quit to menu
export async function quitToSplash(page) {
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('#btnQuit');
  await page.waitForFunction(() => window.__game.state === 'ready', null, { timeout: 5000 });
  await page.waitForTimeout(150);
}
