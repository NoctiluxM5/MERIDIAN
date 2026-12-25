[简体中文](README.md) · [dev](https://github.com/NoctiluxM5/MERIDIAN/tree/dev) · [Contributing](CONTRIBUTING.md) · [Stable downloads](https://github.com/NoctiluxM5/MERIDIAN/releases/latest)

# MERIDIAN · 1.6.0-dev

This branch tracks MERIDIAN 1.6. We plan to offer two editions. **MERIDIAN** combines Star Citizen flight instruments with performance monitoring. **MERIDIAN Performance** focuses on PC performance monitoring. Both include the standby clock. Windows testing is in progress. For everyday use, see the [stable guide](https://github.com/NoctiluxM5/MERIDIAN/blob/main/README.en.md).

![MERIDIAN · Origin 400i](docs/horizon/horizon.gif)

## What's in development

- Track frame times, 1% lows, CPU, GPU and memory load. Pin performance or switch automatically to flight instruments in Star Citizen.
- Pick a display and theme in the bilingual setup window and scrub through the demo. The packaged Windows app can start at sign-in.
- Pair a phone or tablet by QR or address and six-digit code. Remember a personal device for up to 30 days. Use a trusted private network because traffic is unencrypted.
- Top views cover all 192 ship models, including four variants that share silhouettes.

## Quantum travel

Desktop and mobile share the same flight model. Current fuel comes from game telemetry. Forecasts update as the remaining distance and drive estimate change.

| Phase | What to look for |
| --- | --- |
| Calibration | **EST. RANGE** shows how far the ship can travel on its current fuel in Gm. Target distance may still be unavailable. |
| After launch | Once distance is available, **EST. BURN** shows the fuel needed for the rest of the leg as a percentage of tank capacity. **ARRIVAL** shows the predicted fuel level on arrival, or **LOW** if fuel may run out. |
| In flight | The progress bar tracks **ACCELERATION → CRUISE → APPROACHING**. Short jumps may skip cruise. Leave the seat to see a thin ETA strip at the top of the cabin view. Sit back down to resume the full display. |
| Arrival | An expired timer alone cannot trigger arrival. If the target name is blank, the display tries to use the actual location. Drive cooldown moves to a compact bar at the bottom. |

**Reading the drive estimate** — The display filters 59 drive profiles by size and compares distance over time. On an M80, for example, `STOCK` means the factory configuration, `~ XL-1` is an estimate from a previous leg, and `XL-1` indicates a match on this leg. Short jumps or sparse samples may leave the model uncertain. After a refit, watch for changes in the forecast.

**Offline preview** — Extract the dev source and open [launch/Quantum.html](launch/Quantum.html) in a browser for a simulated M80 flight. No game connection is required. Press Space to pause or resume, `F` to toggle 4× speed, `→` to skip five seconds, `T` to switch themes and `R` to replay.

## Run from source

Quit any running instance first. Use Node.js 24 and put Electron 45.8.2 on PATH for the desktop preview.

```sh
cd app
npm ci --ignore-scripts
npm test
npm run demo
```

On Windows, `npm start` opens setup or uses saved preferences. The source app shares local preferences with the portable build. See the [Windows launcher](launch/LauncherSource) and [frame reader](app/tools/frames). The stable ZIP builder is disabled for this development version.

## Linux

Native Linux launch is being reviewed in [PR #1](https://github.com/NoctiluxM5/MERIDIAN/pull/1). This branch provides the 1.6 baseline for comparison. Linux changes are pending integration.

MERIDIAN is an independent fan project for Star Citizen. It has no affiliation with or endorsement from Cloud Imperium Games or Roberts Space Industries. It reads telemetry and never sends commands to the game. Before reporting a problem, remove pairing codes, local addresses, passphrases and personal information.

Original code, documentation and application assets are covered by the [Apache License 2.0](LICENSE). See [Trademark guidelines](TRADEMARK.md) for the MERIDIAN name, twin peaks and brand assets. [Attribution](NOTICE) · [Third-party licenses](THIRD_PARTY.md) · [Sensor runtime](third_party/sensor-runtime/README.md)
