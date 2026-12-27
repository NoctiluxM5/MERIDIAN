[简体中文](README.md)　·　[Download stable](https://github.com/NoctiluxM5/MERIDIAN/releases/latest)　·　[Setup guide](https://github.com/NoctiluxM5/MERIDIAN/blob/main/README.en.md)　·　[Contribute](CONTRIBUTING.md)

# MERIDIAN　·　1.6

![HORIZON · An Origin 400i crossing the horizon at sunrise](docs/preview-16/horizon.webp)

## Just fly.

How long until you drop out of quantum? How much ground clearance do you have? Which shield took that last hit?

**By the time you glance over, the answer is already there.**

MERIDIAN is a read-only second display for Star Citizen. There are no buttons on the flight display, no keys to bind and no pages to flip through. Game telemetry tells MERIDIAN when to bring a reading into view and when to give you back your flight instruments.

[▶ 1.6 trailer (Dev Only) ↗](https://www.youtube.com/watch?v=kwl0AwXuBJo)　·　[Connect a phone ↗](https://youtu.be/BMVQTmeN3sg?t=114)　·　[Run from source](#run-from-source)

> **Linux source preview · hardware testing pending**　This branch includes the latest 1.6 resupply and alert fixes. Linux support is separate from the Windows 1.6.0 release. [Linux test checklist](#linux-test-checklist) · [Stable Windows downloads](https://github.com/NoctiluxM5/MERIDIAN/releases/latest)

## Take your seat

<p align="center"><img src="docs/preview-16/fleet.webp" width="510" alt="Boarding a Fury, Carrack, Javelin and the Executive Editions of the 600i and F8C"></p>

From the Fury to the Javelin, the silhouette and lettering scale to fit the ship. The 600i and F8C Executive Editions each get a welcome of their own. The library covers 192 models, including four variants that share a silhouette with a sibling.

Take a turret seat and the display changes jobs with you. Fire control brings the active weapon group, ammunition and firing mode into view.

| Gunner station | Fire control |
| :---: | :---: |
| ![Idris-M turret station](docs/horizon/gunner.png) | ![Weapon group and ammunition](docs/horizon/fire-control.png) |

## How much fuel will you have when you arrive?

During calibration, see how far you can go on the fuel in your tank. Once the jump begins and distance data comes in, the same strip shows what the rest of the trip will cost and what you’ll have left. **The game reports your current fuel. MERIDIAN estimates the rest.**

<p align="center"><img src="docs/preview-16/jump.webp" width="510" alt="Arrival lights converge as a simulated M80 flight reaches Crusader"></p>

**ACCELERATION → CRUISE → APPROACHING**　The progress bar marks each phase of the jump. Short hops may skip cruise. Get up to walk around the cabin and the trip folds into a slim timer at the top of the screen. Sit back down and the full display picks up where you left off.

<details>
<summary>Reading the fuel forecast and drive estimate</summary>

- **EST. RANGE** shows estimated range in Gm. Target distance may still be unavailable during calibration.
- **EST. BURN** is the fuel needed to finish the leg, expressed as a percentage of a full tank. **ARRIVAL** is the projected fuel level on arrival. **LOW** flags a predicted shortfall.
- MERIDIAN filters 59 drive profiles by size and compares how distance changes over time. On an M80, `STOCK` uses factory specs, `~ XL-1` carries over an earlier estimate and `XL-1` indicates a match on this leg. Short jumps or sparse readings can leave multiple candidates.
- The countdown alone cannot trigger an arrival. If the target name is missing, MERIDIAN checks your current location for a name. Drive cooldown moves to a small bar at the bottom.

</details>

**Offline preview** — Extract the dev source and open [launch/Quantum.html](launch/Quantum.html) in a browser for a simulated M80 flight. No game connection is required. Press Space to pause or resume, `F` to toggle 4× speed, `→` to skip five seconds, `T` to switch themes and `R` to replay.

## A warning you can read at a glance

Fly low and a pull-up warning appears along the top edge, leaving radar altitude and descent rate in sight. Take a hit and all four shield faces come into view so you can spot the weak side.

<p align="center"><img src="docs/horizon/pull-up.png" width="510" alt="Pull-up warning with radar altitude and descent rate still visible"></p>

### Turn your phone sideways

![Landscape mobile view with shield status, missile warning and boost](docs/mobile-defense.png)

Scan a QR code on a phone or tablet, or enter the address and six-digit pairing code in a browser. You can remember a personal device for 30 days. **Traffic is unencrypted. Use a trusted private network.**

## What was that stutter?

<p align="center"><img src="docs/preview-16/perf.webp" width="510" alt="The frame time graph gives way to a GPU load view and returns to the overview"></p>

The FPS counter has already recovered. The spike is still on the frame time graph. Read it alongside 1% lows, CPU and GPU load, and memory usage. Keep performance in view all the time or switch automatically to flight instruments when you enter Star Citizen.

Two editions are planned for 1.6. **MERIDIAN** combines flight instruments and PC monitoring. **MERIDIAN Performance** focuses on PC monitoring. Both include the standby clock.

Choose a screen and theme in the English or Chinese setup window, then scrub through the timeline to preview each scene. Double-click `MERIDIAN.exe` in the top folder to open or focus settings. Closing settings leaves active displays running. Windows sign-in restores saved displays without opening settings or a pairing window. To pair again, enable the phone in settings and save.

## Run from source

Quit any running instance first. Use Node.js 24 and put Electron 45.8.2 on PATH for the desktop preview.

```sh
cd app
npm ci --ignore-scripts
npm test
npm run demo
```

On Windows, `npm start` opens settings and restores configured displays. The source app shares local preferences with the portable build. See the [Windows launcher](launch/LauncherSource) and [frame reader](app/tools/frames). The stable ZIP builder is disabled for this development version.

## Linux · source preview

This branch integrates [solariz’s contribution](https://github.com/NoctiluxM5/MERIDIAN/pull/1) with MERIDIAN 1.6. From the repository root, use Node.js 24 and native Electron 45.8.2 on PATH, or set `MERIDIAN_ELECTRON` to its absolute path.

```sh
npm --prefix app ci --ignore-scripts
./launch/linux/meridian.sh
```

Launching without arguments opens setup. Choose **Save & demo** to preview without a game. [Wine and Proton, GPU readings and known limits](docs/START-HERE.en.md#linux-notes)

### Linux test checklist

**This merge has not yet been tested with Star Citizen running on Linux.** Automated checks cover the application logic and simulated telemetry reconnects. When convenient, please try the latest `feature/linux` checkout on Ubuntu with KDE Wayland and Wine. No rush, and thank you for helping with the Linux port.

- Start with the standard Electron sandbox enabled. Check setup, **Save & demo**, second-screen placement and whether the saved display returns on relaunch.
- Enable telemetry in the game. Check that the Wine profile is found automatically, then quit and restart the game with MERIDIAN still running. Confirm that live readings resume without re-entering credentials.
- Check NVIDIA readings against `nvidia-smi`, and look for the game’s own FPS in flight. If convenient, try refuelling with the service menu open and drinking water on foot.

For any issue, please note the tested commit, desktop session, Wine version and what you expected to see. Please leave out personal paths, credentials, pairing codes and raw telemetry.

MERIDIAN is an independent fan project for Star Citizen. It has no affiliation with or endorsement from Cloud Imperium Games or Roberts Space Industries. It reads telemetry and never sends commands to the game. Before reporting a problem, remove pairing codes, local addresses, passphrases and personal information.

Original code, documentation and application assets are covered by the [Apache License 2.0](LICENSE). See [Trademark guidelines](TRADEMARK.md) for the MERIDIAN name, twin peaks and brand assets. [Attribution](NOTICE) · [Third-party licenses](THIRD_PARTY.md) · [Sensor runtime](third_party/sensor-runtime/README.md)
