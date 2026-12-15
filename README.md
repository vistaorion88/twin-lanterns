# twin-lanterns

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/vistaorion88/twin-lanterns/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/vistaorion88/twin-lanterns/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twin Lanterns** — a spot-the-difference game where every picture is drawn
by code. Two framed scenes sit side by side: a lantern-lit village street,
a harbor at first light, a walled garden, a market at golden hour, a snowy
village and an observatory hill on festival night. The twin picture hides
5–10 seeded changes — something vanished, changed colour, moved, grew,
looks different, or something extra appeared. Click either picture to mark
a difference (gold rings appear on both); a miss costs five seconds, hints
pulse a ring around one difference, streaks build bonus points, and each
level ends with stars, a time bonus and a plain-words list of what changed.
Mouse, touch and keyboard (arrows + Enter move a magnifier, H = hint,
P = pause, R = retry, M = mute), synthesized WebAudio sound, fully offline.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in a desktop browser
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # seeded verification + dossier
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mellow-heron-98-6895&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
