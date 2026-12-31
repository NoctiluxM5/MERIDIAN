# MERIDIAN 1.6.2-dev R2 PREVIEW · Quick start

**Independent displays** · Select Independent in settings, keep Phone or tablet enabled, then choose Desktop and Mobile separately. For example, set Desktop to Performance + SC server FPS and Mobile to Star Citizen only. Save and pair. Sync uses the desktop selection. Demos remain shared.

**Windows x64 · Second monitor, phone or tablet**

Quit the previous version from the Windows tray. Extract the whole `MERIDIAN-1.6.2-dev-R2-PREVIEW-win-x64.zip` into a new local folder you can write to. Keep the folder structure intact. The runtime is included. Double-click `MERIDIAN.exe` in the top folder and keep `runtime` and `Tools` beside it. Double-click again to reopen settings. Closing settings keeps the dashboard running. Windows sign-in restores saved outputs silently. To pair again, enable the phone in settings and save.

## See the instruments first

Open `Tools/Start-Horizon-Demo.cmd` for a 108-second flight with no game connection. Watch the heading dial give way to quantum alignment, the approach lights converge and the flight instruments return. For a phone, use `Tools/Start-Mobile-Horizon-Demo.cmd` and scan the code on your own PC.

| To see | Run | Look for |
| --- | --- | --- |
| Takeoff, combat and landing | `Tools/Start-1.1-Demo.cmd` | A 60-second loop with hits, missiles and boost |
| Full flight | `Tools/Start-Demo.cmd` | 220 seconds including low flight, contracts and crew states |
| Fleet views | `Tools/Start-Fleet-Demo.cmd` | Gunner at 00:27 and shields at 00:39 |
| A particular ship | `Tools/Start-Random-Boarding.cmd` | Select and hold a ship from the tray. Press V to cycle layouts and R to replay. |
| Phone layout | `Tools/Start-Mobile-Demo.cmd` | Rotate during the 64-second loop. Shield faces appear around 00:33. |

## Connect to Star Citizen

1. Enable telemetry under **Options → Comms, FOIP, VR & Head Tracking** in game.
2. For a second monitor, use **Win + P → Extend**, choose landscape, then run `Tools/Start-Desktop.cmd`. Right-click the twin peaks in the tray and choose **Display location**. Auto-detection looks for a physical 960 × 640 screen. Use `Tools/Start-Preview.cmd` for a window.
3. At **SET PASSPHRASE** or **CHECK PASSPHRASE**, run `Tools/Configure-Telemetry.cmd` and enter the game's telemetry passphrase. Keep your RSI password private.
4. At the main menu, expect a clock. Walk around for vitals, board for the ship name, then take the pilot's seat for flight data. Pages change automatically. For the next flight, `Tools/Start-Live.cmd` restores your saved outputs.

The tray menu defaults to English. Choose **Language / 语言** to change it. From a demo choose **Return to live monitoring** to reconnect to the game.

## Pair one phone or tablet

Use the same trusted private IPv4 subnet. The PC may use Ethernet. Allow access on private networks only. A guest network or VPN can keep the two devices apart.

- `Tools/Start-Mobile.cmd` selects mobile only. For both displays, leave **Desktop display** on and enable **Phone & tablet** in the tray. They share one read-only connection.
- Scan the single-use code within two minutes. **Manage mobile device → Replace device** lets the next browser take over when pairing succeeds. Turning off mobile output revokes the session.
- Tap for display options. With portrait lock enabled, choose **Left** or **Right**. A real landscape rotation clears that override. **Keep awake** can use a silent local clip when the browser cannot acquire a screen lock. Power saving may still dim the screen.

The link uses unencrypted LAN HTTP and WebSocket. Keep pairing codes private. Do not forward the port to the internet. See `SECURITY.md`.

## A separate theme on each display

Both start in **Dark**. On Windows, right-click the tray icon and open **Desktop theme → Horizon Light**. On mobile tap the dashboard and choose **Display options → Theme → Horizon Light**. The current sequence keeps playing. Browser settings are specific to the site. A different host, port, browser or private session may start in Dark.

## If something looks wrong

| Symptom | What to check |
| --- | --- |
| Nothing opens | Run `Tools/Check-Startup.cmd` from the extracted folder. It lists Windows permissions and checks file hashes without editing settings. Keep the output private. If the files match, extract the original ZIP into another writable local folder outside the restricted parent. |
| Clock in the pilot's seat | Check the tray status, game telemetry and passphrase, then choose **Reconnect**. A temporary gap shows LINK HOLD. After about 2.5 seconds the display returns to standby. |
| Desktop output pauses | After repeated renderer exits the tray remains available. Check the local log and enable **Desktop display** again. |
| Missing CPU temperature or power | Open SensorBridge diagnostics from the tray. For CHECK TRAY at sign-in, verify the download source and choose Start SensorBridge from the tray. For CHECK ZIP, quit and extract a verified archive into a fresh folder. For CHECK UAC, look for a Windows prompt. For CHECK FILE, also verify the download source. A download marker alone does not prove Windows blocked the file. Wait for the pending request. For IN USE, check for an open prompt or exit the previous copy from its tray, then select Check again. For NO DATA, check hardware and drivers. Keep Windows protections enabled. |
| Browser cannot connect | Check the network adapter, guest or client isolation and private firewall rules. Request a fresh pairing code on the PC. |

For more detail see `FEATURE-GUIDE.en.md` in the portable folder or `docs/INSTRUMENTS.en.md` in the source. To roll back, quit from the tray and launch the previous copy from its own folder.
