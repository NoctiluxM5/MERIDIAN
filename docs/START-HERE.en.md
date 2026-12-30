# MERIDIAN 1.6.1 LIVE · Quick start

**Independent displays** · Select Independent in settings, keep Phone or tablet enabled, then choose Desktop and Mobile separately. For example, set Desktop to Performance + SC server FPS and Mobile to Star Citizen only. Save and pair. Sync uses the desktop selection. Demos remain shared.

## Linux notes

Extract the whole Linux package (`MERIDIAN-*-linux-x64.tar.gz`) into a folder you want to keep, then double-click `linux_start.sh`. If your file manager opens it as text, right-click the file, choose Run or allow running it as a program in its properties. You can also start it in a terminal:

```sh
./linux_start.sh
```

The package contains everything, so no internet access, Node.js or root is needed. MERIDIAN then appears in your app menu. If you move the folder or extract a newer version, start `linux_start.sh` there once to update the menu entry. `--no-menu` starts without adding it and `--remove-menu` removes it.

The source archive starts the same way. Its first start downloads about 125 MB: Electron 45.8.2 from its official GitHub release into `~/.local/share/meridian` and the pinned packages from npm into the `app` folder. Both are checked against fixed checksums.

For development, use Node.js 24 with `npm --prefix app ci --ignore-scripts` and `./launch/linux/meridian.sh`. Set `MERIDIAN_ELECTRON` to use your own Electron. All options below work with both scripts.

- Launching without arguments opens setup every time and restores any saved displays. Running the script again brings settings to the front. For a direct demo run `./launch/linux/meridian.sh --demo --full-demo --windowed`. Explicit `--live` bypasses setup.
- In a Wayland session the script runs Electron through XWayland, because Wayland apps cannot choose their monitor. Pass `--ozone-platform=wayland` for native Wayland. The compositor then decides where the dashboard opens. Displays are numbered from the primary with their position, such as “Display 2 (right)”. The choice is saved by side and orientation and survives scaling changes. Select the display again after rearranging monitors.
- MERIDIAN runs natively. For Star Citizen under Wine or Proton, enable Game Telemetry. The app looks for `attributes.xml` in common Wine, Lutris, Bottles and Steam prefixes. For a custom library, set `SC_TELEMETRY_PROFILE_ROOT` to the game channel directory containing the user folder. The connection stays on `127.0.0.1:2942`.
- Automatic detection works without a keyring. Saving manually requires an unlocked GNOME Keyring or KWallet backend. If startup fails, see [Sandbox on Ubuntu](#sandbox-on-ubuntu).
- CPU load and memory come from the OS. The CPU temperature comes from the `k10temp`, `zenpower` or `coretemp` kernel driver and needs no root. CPU power is root-only on Linux, so the field is left out. NVIDIA metrics require `nvidia-smi`. The 1.6 performance view can show fresh game-reported FPS and server FPS while in game, even when tabbed out. It cannot measure other Linux applications or 1% lows. Windows login startup and SensorBridge are Windows-only.
- Use a trusted LAN for mobile pairing. Omit addresses, codes, logs, passphrases and raw telemetry from public reports.

### Sandbox on Ubuntu

Ubuntu 24.04 and later can block the sandbox that Electron uses to isolate its pages. MERIDIAN never turns the sandbox off by itself. If it cannot start, allow it for MERIDIAN's Electron once with an administrator account. The rule applies to packages extracted anywhere in your home folder, so keep the folder name. Save this as `/etc/apparmor.d/meridian-electron`:

```
abi <abi/4.0>,
include <tunables/global>

profile meridian-electron @{HOME}/{**/MERIDIAN-*-linux-x64/runtime,.local/share/meridian/electron-*}/electron flags=(unconfined) {
  userns,
}
```

Then run `sudo apparmor_parser -r /etc/apparmor.d/meridian-electron` and start MERIDIAN again.

## Windows x64 · Second monitor, phone or tablet

Quit the previous version from the Windows tray. Extract the whole `MERIDIAN-1.6.1-LIVE-win-x64.zip` into a new local folder you can write to. Keep the folder structure intact. The runtime is included. Double-click `MERIDIAN.exe` in the top folder and keep `runtime` and `Tools` beside it. Double-click again to reopen settings. Closing settings keeps the dashboard running. Windows sign-in restores saved outputs silently. To pair again, enable the phone in settings and save.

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
| Missing CPU temperature or power | These sensors are optional. Check the tray first. If needed, start `Tools/Start-SensorBridge.cmd` from this build and review the Windows prompt. Support depends on hardware and drivers. |
| Browser cannot connect | Check the network adapter, guest or client isolation and private firewall rules. Request a fresh pairing code on the PC. |

For more detail see `FEATURE-GUIDE.en.md` in the portable folder or `docs/INSTRUMENTS.en.md` in the source. To roll back, quit from the tray and launch the previous copy from its own folder.
