// The way into a battle, as the designer goes: the splash -> a save slot -> the hub -> New Battle -> a mode.
// For the browser tests (a fresh browser: no saves; one with saves: the newest is continued).
export async function startGame(page, mode = 'story') {
  const sleep = (ms) => page.waitForTimeout(ms);
  if (await page.isVisible('#btnSurvive')) { await page.click('#btnSurvive'); await sleep(100); await page.click('#start .card[data-slot="0"]'); }
  else { await page.click('#btnContinue'); await sleep(100); if (await page.isVisible('#start .card.full')) await page.click('#start .card.full'); }
  await page.waitForFunction(() => window.__game.state === 'hub', null, { timeout: 5000 });
  await sleep(100);
  await page.click('#hubNewBattle'); await sleep(100);
  await page.click(mode === 'endless' ? '#btnEndless' : '#btnStart');
  await page.waitForFunction(() => window.__game.state === 'playing', null, { timeout: 5000 });
}
