// Screenshot staging for TWINLIGHT ATELIER.
//
// The entry's four screenshots are real renders of this game, staged
// through URL parameters (?shot=cover, ?shot=map, ?shot=loupe,
// ?shot=results) so the exact frame can be reproduced: a mid-inspection
// cover with rings already found and differences still hiding, the level
// map with stars earned, the twin-lens loupe magnifying a forgery, and
// the results card. Staging only drives the public game API — the same
// start, mark and hint calls a player makes — and never touches saved
// progress.

export function shotNameFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot') || '';
}

/**
 * Stage one screenshot frame through the game API. Returns true when a
 * known shot was staged. `api` is the object twinlight-game.js exposes:
 * startLevel, markDifference, setClock, setScore, showMap, showResults,
 * placeLoupe, freezeClock.
 */
export function stageScreenshot(api, shot) {
  if (shot === 'cover') {
    // Crimson theatre, mid-inspection: three rings found, four still
    // hiding, combo hot, clock and checklist telling the story.
    api.startLevel(7, { staged: true });
    api.markDifference(0);
    api.markDifference(1);
    api.markDifference(2);
    api.setClock(107);
    api.setCombo(3);
    api.sayTicker('Three found, four still hiding — the forger\'s Act II is coming apart.');
    api.freezeClock(true);
    return true;
  }
  if (shot === 'map') {
    api.startLevel(5, { staged: true });
    api.seedProgress({
      stars: { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 2, 6: 1 },
      unlocked: 8,
      totalScore: 18450,
    });
    api.showMap();
    api.freezeClock(true);
    return true;
  }
  if (shot === 'loupe') {
    // Emerald greenhouse under the loupe: two rings found, the magnifier
    // parked over a still-hidden difference on the forgery panel.
    api.startLevel(8, { staged: true });
    api.markDifference(0);
    api.markDifference(3);
    api.setClock(132);
    api.setCombo(2);
    const target = api.differences().find((d) => !d.found && d.y < 400 && d.x > 180 && d.x < 640)
      || api.differences().find((d) => !d.found);
    if (target) api.placeLoupe('forgery', target.x, target.y);
    api.sayTicker('Twin-lens loupe up. Every brushstroke under oath.');
    api.freezeClock(true);
    return true;
  }
  if (shot === 'results') {
    api.startLevel(2, { staged: true });
    api.setClock(64);
    api.differences().forEach((_, i) => api.markDifference(i, { silent: true }));
    api.showResults({ staged: true });
    api.freezeClock(true);
    return true;
  }
  return false;
}
