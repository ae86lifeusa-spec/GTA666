# God Theft Auto

An open-world action game set in biblical times. Roam the Land on foot, by donkey or by chariot, take jobs from
fences and dice-house keepers, stay ahead of the Roman guards, and play missions drawn from the Bible's stories
across two chapters, the Old and New Testament. Targets web, PC, iOS and Android.

Everything (buildings, carts, people, audio) is generated from code; there are no downloaded assets.

## Credits and license

Built on [Leonida](https://github.com/bridge-mind/leonida) by BridgeMind, released under the MIT License (see
[LICENSE](LICENSE)). This project is not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.

Horse and donkey models: "Ultimate Animated Animals" by [Quaternius](https://quaternius.com), CC0 1.0 (see
[public/models/animals/LICENSE-Quaternius.txt](public/models/animals/LICENSE-Quaternius.txt)).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Click the canvas to lock the mouse. `Esc` pauses. Controls are in [CONTROLS.md](CONTROLS.md).

```bash
npm run typecheck  # tsc --noEmit
npm test           # vitest
npm run build      # production bundle in dist/
npm run smoke      # headless boot check
```

## Debugging

- `F3` toggles the performance overlay.
- `window.__game` is the `Game` instance; `__game.debug.list()` prints every debug action.
- URL params: `?systems=...`, `&actions=...`, `&autotest=<name>`, `&notitle`, `&spawn=x,z`. See `src/debug/`.

## Layout

```
src/core       game loop, events, input, time, save, state
src/physics    Rapier wrapper
src/world      road graph, city generator, districts, landmarks, water, day/night, interiors
src/entities   Player, Vehicle, Ped, Pickup
src/systems    one folder per system (player, vehicles, traffic, peds, wanted, missions, ...)
src/ui         HTML/CSS overlays
src/missions   story missions (Moses arc in Bible order: ot1 the Egyptian, ot2 the Burning Bush, ot3 the Exodus)
src/data       tunable tables (weapons, vehicles, peds, prices, landmarks, dialogue, game title)
docs           engineering notes inherited from Leonida
```
