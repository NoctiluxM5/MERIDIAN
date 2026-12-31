# MERIDIAN 1.6.2-dev R2 · Instrument guide

**Independent displays** · Select Independent in settings, keep Phone or tablet enabled, then choose Desktop and Mobile separately. For example, set Desktop to Performance + SC server FPS and Mobile to Star Citizen only. Save and pair. Sync uses the desktop selection. Demos remain shared.

## Using 1.6

- Double-click MERIDIAN.exe to open settings. Windows sign-in restores saved displays silently when enabled. Connection changes update the open panel without resetting pending choices.
- Tap the mobile dashboard to open display options. Narrow screens place version and diagnostic information below the heading. Desktop and mobile themes remain independent.
- Fire control follows the active loadout. Severe faults and low health replace the seat label. Missile alerts remain visible during a seat change on the same ship. SYNC means the display is waiting for new data.
- During quantum travel, a surface destination with a unique match and a live ETA gets an estimated local arrival time above its name. DAYLIGHT, NIGHT, SUNRISE and SUNSET describe light at the site centre when the jump ends. The forecast assumes a clear horizon. A planet, orbital marker or space station alone has no surface forecast.
- The header and solar page show local time only for a confirmed site with a reliable clock. Alerts take priority.
- A target confirmed during calibration can supply a forecast for the same uninterrupted jump. It never sets the current location.
- Local solar time and the destination forecast use server UTC. If the timestamp drops out while telemetry continues, the last valid time advances for up to two seconds. Without a reliable time source, these readings disappear. The travel countdown still uses live telemetry.
- ETA counts down the live jump. The separate EST. countdown after leaving a seat cannot confirm arrival.
- A shared silhouette does not determine the quantum profile. For example, the Guardian MX Wikelo War Special starts with the XL-1 profile and the standard MX starts with Crossfield. STOCK indicates a factory estimate. Observed drive performance can replace it. Only an unambiguous model can store a learned profile.
- The header shows the starting value and rolls up to the new reading for water, food, health and refuelling while landed. Continued gains update the same indicator. Quantum and hydrogen fuel have separate readings. Reduced motion shows the new value directly.
- A gain needs at least half a percentage point and a change in the displayed integer. A reading of at least 99.9% for 0.75 seconds earns 100% and a check mark. Connecting, changing ships or restoring a lost signal establishes a new baseline.
- While landed, both fuel readings can appear with the service menu open. The roll starts at first display. Unseen readings expire 20 seconds after the last update. On foot or in EVA, refills can share space with food, water and mild oxygen warnings (oxygen at least 85%). The local clock, quantum ETA and urgent alerts retain priority.
- On foot, in EVA or while parked, water or food below 20% for 0.65 seconds triggers a reminder for up to 3.3 seconds when the display is free. Low readings appear together. Each gauge must recover to at least 25% for two seconds before another reminder.
- The standby clock keeps 96 strokes and connects its orange hand to the seconds marker. Normal CPU readings appear without a status label. Connection, retry and error messages remain visible. Missing readings stay as --.
- Timed contracts use the server UTC clock when available. Local planetary time does not determine a deadline.

A live flight follows telemetry. The times below belong to the built-in demonstrations. Desktop and mobile demos may start at different times. In live mode both displays subscribe to the same flight.

## From the pilot’s seat

| Situation | What to read |
| --- | --- |
| On foot or in EVA | Vitals and surroundings. A pressure drop, low blood oxygen or a sudden temperature change can bring a short alert forward. |
| Boarding | The name, hull and trails adapt to 192 models from 17 manufacturers. Urgent combat alerts take precedence. |
| Departure and approach | A front view of the ship connects the ground, liftoff and gear transitions to the heading dial. The approach sequence returns to the parked display on touchdown. |
| In space | After two seconds without terrain data, look below velocity for a ten-second trace and signed rate of change. G-load has its own reading. A steady flight brings both fuel levels forward. |
| Near terrain | LOW ALTITUDE enters after 0.35 s at or below 250 m radar height. It clears after 1.2 s above 350 m. ALT MSL is a separate reference. |
| Turret | GUNNER gives way to grouped weapons, power and remaining counts. The silhouette identifies the ship. It does not locate a particular turret. |
| Stale data | LINK HOLD freezes the last reading briefly. Missing or invalid values show dashes. A longer gap returns to the clock. |

## Navigation and warnings

**Quantum.** Alignment opens into the tunnel and the two banks of lights converge on approach. A confirmed destination gets an arrival, with an orbital view for a system crossing. With known distance left, an early exit shows QT INTERRUPTED for about 2.4 s. An uncertain outcome reads TRANSIT ENDED / UNCONFIRMED. Existing damage and new faults can still surface during departure.

**Terrain.** After liftoff, with gear fully up and valid radar height, PULL UP uses four seconds of projected descent, clamped to 10–120 m, sustained for 150 ms. Lowering the gear clears it. Without valid gear state only the rapid-descent rule applies. PROX uses the top strip and yields to higher-priority warnings.

**Shields.** With four valid faces, hits on at least two faces within 1.55 s bring up the full diagram. Fore, aft, port and starboard stay at the top, bottom, left and right. A depleted face turns red. The 3.2 s limit applies to the single-face close-up. The four-face display can stay up through sustained fire. NAV, missing data and power changes do not count as hits.

**Missiles and boost.** MISSILE stays at the upper right. A measurable decrease in DECOY stock triggers the scatter animation. It does not predict a hit. BOOST stays at the lower right while engaged. The warning slows at 20% reserve and flashes faster at zero. REGEN follows actual recovery. READY needs at least 99.5% for about 250 ms after use. The steady-lights option suppresses warning and arrival flashes.

**Fuel.** Hydrogen and quantum fuel have separate 75%, 50% and 25% thresholds. The first reading sets a baseline. Recovering at least two percentage points above a threshold for 0.5 s rearms it. If several thresholds are crossed at once, the lowest wins. Hydrogen wins a tie. A reminder waits for 0.6 s of clear flight display, normally within eight seconds. Quantum arrival, cooldown and urgent alerts take priority.

**Server performance.** LOW SERVER FPS uses a positive server reading of 15 or less. It contracts after about 2.6 s and clears at 17 or after two seconds above 15. Missing or zero readings clear the indicator.

## Reproduce a sequence

| Demo | Time | What changes |
| --- | --- | --- |
| `Start-Horizon-Demo.cmd` | 00:30 / 00:40 | Arrival and system crossing |
| Same | 01:01 / 01:32 / 01:43.5 | Orison platforms, Levski mine and an interrupted jump |
| `Start-Fleet-Demo.cmd` | 00:27 / 00:39 | Turret and shields |
| `Start-1.1-Demo.cmd` | 00:03 / 00:08–00:29 / 00:41–01:00 | Liftoff, defence and approach |
| `Start-Demo.cmd` | 02:38–02:48 | Velocity history, server FPS, terrain and a missile |
| Same | 02:59 / 03:12 / 03:26 | Contract progress, gunner and crew states |
| `Start-Mobile-Demo.cmd` | 00:03 / 00:15 / 00:20 / 00:28 | Boarding, alignment, tunnel and arrival |
| Same | 00:33 / 00:48 | Shield diagram and approach |

In the full demo, contract progress needs an initial baseline. A cancelled objective or a balance change alone cannot confirm payout. INCAPACITATED, DECEASED and REGENERATED follow the observed crew state. A real session may skip intermediate states.

## Fleet and display controls

Run `Start-Random-Boarding.cmd` or `Start-Mobile-Random-Boarding.cmd`. Use the tray to select and hold a ship. In the desktop demo press **V** to change layouts and **R** to replay. Ordinary ships use A and 02. The 600i Executive-Edition and F8C Lightning Executive Edition use A Horizon, B Section, C1 Shadow, C2 Ribbon and C3 Fineline. Each live boarding draws one of five with equal probability. Repeats are possible. Both outputs share that draw.

All 192 catalogue models have overhead views. Carrack Expedition, F8A Lightning, MPUV Personnel and Scorpius Wikelo Sneak Special share their plan views with Carrack, F8C Lightning, MPUV Cargo and Scorpius respectively. Boarding and gunner introductions also retain the full names of 61 additional special editions (66 class IDs) while using the corresponding hulls. The 315p, 125a and 325a are useful for checking lowercase lettering in Horizon Light.

Both outputs start in Dark. Change **Desktop theme** from the tray or **Display options → Theme** from the browser. Rotation keeps the current event. Narrow screens stack readings. Wide screens use the sides for supporting data. Foldables can separate the main display and supporting data if the browser exposes a physical hinge. Mobile rendering targets up to 60 fps in flight and 24 fps in live standby, depending on the device.

**Labels** · PWR power · THR thrusters · SHLD shield · COOL cooling · QDRV quantum drive · WPN weapons · RADR radar
