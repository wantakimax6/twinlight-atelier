# TWINLIGHT ATELIER — Spot the Forgery

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/wantakimax6/twinlight-atelier/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/wantakimax6/twinlight-atelier/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

An original spot-the-difference game for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).
A master forger repainted the gallery's scenes overnight; you are the
night inspector with a twin-lens loupe. Every level hangs the original
painting and the forgery side by side — find every change before the
gallery opens.

![TWINLIGHT ATELIER cover — mid-inspection in the Crimson Theatre, three rings found, four still hiding](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no libraries. Every scene is drawn
as crisp vector shapes on canvas and every sound is synthesised with
WebAudio. Progress is saved in `localStorage`.

## The game

- **15 levels, 5 scene families** — amber atelier, teal harbor, crimson
  theatre, emerald greenhouse and violet observatory, each scene
  procedurally composed from 65–81 placed elements (architecture, props,
  characters, signs, sky objects) from a deterministic seed.
- **5–9 real, fair differences per level** — a prop vanishes, a colour
  swaps, an object moves, a sign's text or a clock's hands change, an
  extra guest appears, a pattern flips, a window light toggles, a prop
  is resized. A pixel-diff self-test proves every declared difference
  actually renders differently in the two panels.
- **Click either panel to mark** — gold rings bloom on both paintings,
  the inspector's checklist ticks, score popups fly, and finds within
  8 seconds of each other raise the combo multiplier up to ×5.
- **Mistakes cost** — a wrong click steals 10 seconds and breaks the
  combo; three mistakes or an empty clock ends the inspection. Leftover
  time converts to a bonus and clean, fast runs earn three stars.
- **Hints that narrow** — three charges per level: the first pulses a
  quadrant, the next a circle, the last all but points at the lie.
- **Twin-lens loupe** — a ×2.3 circular magnifier that follows your
  pointer (or the keyboard reticle) over either panel.
- **Broadcast HUD** — timer with drain bar, found/total pips, score,
  combo meter, mistake and hint slots, stars at stake, checklist rail
  with accuracy stats, and a live inspector commentary ticker that
  reacts to finds, streaks, mistakes and the closing clock.
- **Forgery of the Day + Endless Gallery** — one seeded daily forgery
  for every inspector, and an escalating endless mode with more
  differences and a tighter clock each round.
- **Keyboard inspection** — arrow keys move the reticle, Tab switches
  panels, Enter marks; H hint, L loupe, P pause, R restart, M mute.
  Panels stack vertically on narrow screens with big tap targets.

## Screenshots

| | |
| --- | --- |
| ![Cover — Crimson Theatre mid-inspection](screenshots/1-cover.jpg) | ![Level map — fifteen forgeries, stars and unlocks](screenshots/2-level-map.jpg) |
| ![Twin-lens loupe over the Emerald Greenhouse forgery](screenshots/3-loupe.jpg) | ![Results — forgery exposed, three stars](screenshots/4-results.jpg) |

Screenshots are real renders of the game, staged reproducibly through
`?shot=cover|map|loupe|results` (see `shots.json` and
`game/src/screenshot-staging.js`).

## Source layout

- `game/index.html` + `game/style.css` — the inspection desk: header,
  dense HUD, twin panels, checklist rail, commentary ticker.
- `game/src/twinlight-game.js` — game state, marking, combo/mistake/
  hint systems, loupe, overlays, keyboard, progress saving.
- `game/src/level-catalogue.js` — five scene families, procedural
  composition, the forger's mutation engine, 15 levels, daily/endless.
- `game/src/scene-painters.js` — ~45 vector painters for every prop,
  character and sky object in the gallery.
- `game/src/inspector-audio.js` — WebAudio chimes, thuds, hints, pad.
- `game/src/commentary-lines.js` — the inspector's reactive ticker.
- `main.ts` — hands the entry in: inspects the game and screenshots,
  copies them out and writes `dossier.json` with the vendored library.

## License

MIT — see [LICENSE](LICENSE).
