# D-Link Smart Monitor

Modern Electron desktop dashboard for monitoring a D-Link DWR-M922 router.

The project is built with Electron, HTML, CSS, and JavaScript only. It includes a mock router adapter by default so the full dashboard works immediately, plus a clean `RouterService` boundary where real DWR-M922 endpoints can be added for your firmware.

## Features

- Real-time router and internet status
- LTE signal strength, RSRP, RSRQ, SINR, and band
- Upload, download, ping, jitter, and packet-loss monitoring
- Weighted Network Health Score using radio metrics, LTE band, speed, latency, jitter, and packet loss
- Data balance tracking with total plan, used data, remaining GB/MB, estimated days left, and circular progress
- Smart diagnostics with slow-internet reasons and recommendations
- Connected devices with IP, MAC, hostname, connection time, limits, and usage
- Block, unblock, pause, resume, rename, speed limit, and daily data limit actions
- Live, daily, weekly, monthly, signal history, and per-device bandwidth charts
- New device, internet disconnect, weak signal, poor health, low data, and data limit alerts
- Windows tray integration with signal, health, data remaining, and transfer summary
- Background mode, auto-start setting, and local settings storage
- QR code WiFi sharing, guest network controls, reboot action, speed test, PDF report export

## Install

```powershell
npm install
npm start
```

## Development

```powershell
npm run dev
```

## Build Windows Installer

```powershell
npm run dist
```

The installer output will be generated in `dist/`.

## Router Setup

Open the app settings panel and set:

- Router address, usually `http://192.168.0.1` or `http://192.168.1.1`
- Admin username and password
- Signal alert threshold
- Poor network health threshold
- Total data plan and low-data warning threshold
- WiFi SSID and password for QR sharing

## Network Health Algorithm

The app does not treat signal percentage as network quality. It calculates a 0-100 health score in [src/renderer/js/services/network-intelligence.js](src/renderer/js/services/network-intelligence.js) with weighted inputs:

- Signal dBm
- RSRP
- RSRQ
- SINR
- LTE band quality
- Download speed
- Upload speed
- Ping latency
- Jitter
- Packet loss

That means a router can show `Signal: 70%` and still show `Network Health: 42%` when SINR is weak, packet loss is high, latency is poor, or the LTE tower is congested.

The app currently uses the mock adapter unless real firmware endpoints are configured in [src/renderer/js/services/router-service.js](src/renderer/js/services/router-service.js). D-Link web interfaces differ by firmware, so keep those calls isolated in that service.

## Project Structure

```text
d-link-smart-monitor/
  assets/
  scripts/
  src/
    main/
      main.js
      preload.js
      tray.js
    renderer/
      index.html
      css/
      js/
        app.js
        config.js
        services/
        ui/
```

## Notes

- Settings and device state are stored locally through Electron IPC.
- The app updates live data every 3 seconds.
- Management actions are implemented against local state and the router service boundary, ready to map onto real router commands.
- PDF export uses the browser print pipeline through Electron.
