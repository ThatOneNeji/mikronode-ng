<!-- markdownlint-configure-file { "MD024": { "siblings_only": true } } -->
# Changelog

All notable changes to `@thatoneneji/mikronode-ng` are listed here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.8.0] - 2026-12-07

### Added

- `examples/monitorWireguard.js`: WireGuard interfaces (one-off list) and their peers' live state
  (`last-handshake`, `rx`/`tx`, current endpoint) via `/interface/wireguard/peers/print =interval=`.
  Private and preshared keys are redacted before logging.

## [1.7.0] - 2026-11-04

### Changed

- Every `!re` row is now its own `read` event (`parseItems` gives a one-item array). Rows used to be
  grouped by TCP chunk, which depended on timing. A consumer that wants batches collects them itself.

### Fixed

- **Replies of several channels on one connection no longer get mixed up.** Incoming data was
  collected per TCP chunk rather than per sentence and handed to whichever channel's `.tag` came last,
  so with several busy channels (e.g. a `print` snapshot next to `monitor-traffic` and `/log/print
  =follow=`), rows turned up in another channel's `read`/`done` and went missing from their own. Each
  sentence is now split off at its terminating empty word and routed by its own `.tag`. Words split
  across TCP chunks, including multi-byte UTF-8 characters, are reassembled before decoding.
- `parseItems()` no longer empties the row arrays it is given. A `read` listener that parsed its rows
  left empty rows behind in the channel's buffer, so the `done` that followed lost them.

### Added

- `npm test`: unit tests for sentence parsing and channel routing (`test/*.test.js`, Node's built-in
  test runner, no device needed).

## [1.6.0] - 2026-11-04

### Added

- `examples/monitorWifiCfg.js`: wifi interface configuration, old (`/caps-man/actual-interface-configuration`)
  or new (`/interface/wifi`) CAPsMAN, change-only (snapshot + `listen`) or periodic (`print =interval=`).

### Fixed

- Long-running examples (`monitorTraffic`, `monitorRoutes`, `monitorWifiRegistration`, `monitorOvpnClient`,
  `monitorMultipleWithReconnect`, `watchIPList`) now set `saveBuffer = false` on commands that never
  send `done` (`listen`, `monitor`, `=interval=`), so they no longer keep every row in memory. One-off
  `print` snapshots still buffer, since their `done` event delivers the whole table.
- `examples/watchIPList.js` reports connection errors (e.g. an unreachable host) instead of crashing with
  an unhandled `error` event.

## [1.5.0] - 2026-10-29

### Added

- `examples/monitorLog.js`: `/log/print` in `follow-only` (new entries only, the default) or `follow`
  (all previous entries, then new ones) mode.
- `CHANGELOG.md`, included in the npm package.

### Fixed

- Named channels (`connection.openChannel('log')`) now receive `read`/`data` events. Rows were only
  delivered to channels with a numeric id, so a named channel running a streaming command
  (`follow`, `monitor-traffic`, `listen`, ...) silently got nothing. Commands that end with `done` were
  not affected.

### Changed

- eslint dev dependency bumped to `^10.13.0`.

## [1.4.0] - 2026-08-29

### Added

- Examples matching the `node-red-contrib-mikronode-ng` nodes: `getInformation.js`, `monitorTraffic.js`,
  `monitorRoutes.js`, `monitorWifiRegistration.js`, `monitorOvpnClient.js`.

### Changed

- `examples/getInterfaces.js`, `getIpList.js` and `monitorMultipleWithReconnect.js` reworked.
- Lint now covers `examples/` as well as `lib/`, with stricter rules (`curly`, 4-space `indent`, ...).

### Removed

- The Readme's "Upgrading from versions < 1.0.0" section.

## [1.3.0] - 2026-08-29

### Changed

- **`parseItems()` now returns numbers for numeric values.** Integers and decimals are converted with
  `Number()`; everything else stays a string, including `.id` values like `*80000001`, MAC and IP
  addresses, `true`/`false`, and integers too large for a JS number to hold exactly (e.g. long-running
  byte counters). Code that expected every value to be a string may need updating.

### Fixed

- A socket error during login, for example while re-logging in after a reconnect, no longer crashes
  the process with an unhandled `error` event.

## [1.2.0] - 2026-08-29

### Removed

- **Support for RouterOS versions before 7.x.** Login is now the single-step `/login =name= =password=`;
  the old two-step MD5 challenge login (RouterOS before 6.43) is gone.

## [1.1.0] - 2026-08-28

First release of the fork, published as `@thatoneneji/mikronode-ng`.

### Added

- Opt-in automatic reconnect: `options.reconnect` (`true` or `{retries, delay, maxDelay, factor}`, with
  exponential backoff) and `reconnecting`/`reconnected` events. Channels do not survive a reconnect;
  reopen them in the `reconnected` handler.
- Examples, including `monitorMultipleWithReconnect.js`.
- `LICENSE` (MIT).

### Changed

- Package renamed from `mikronode-ng` to `@thatoneneji/mikronode-ng`.
- Requires Node.js 22 or later.
- Dependencies updated (`debug` 4, `jsdoc` 4, grunt plugins); `lib/` passes eslint.
- Generated `doc/` HTML is no longer committed; build it with `npm run documentation`.

### Fixed

- A clean disconnect from the device is now detected (the socket's `close` event was not handled).
- Reconnecting resets the sentence-parser state, which could otherwise corrupt the next login.

## 1.0.11 and earlier

Releases of the original [`mikronode-ng`](https://github.com/gtjoseph/mikronode-ng) by Brandon Myers
and George Joseph.

[Unreleased]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.8.0...develop
[1.8.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/ThatOneNeji/mikronode-ng/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ThatOneNeji/mikronode-ng/releases/tag/v1.1.0
