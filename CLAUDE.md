# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`@thatoneneji/mikronode-ng`: an async MikroTik RouterOS API library for Node.js (RouterOS **7.x only**
since 1.2.0, Node >= 22). Forked from the archived `gtjoseph/mikronode-ng` to github.com/ThatOneNeji/mikronode-ng.
It is **not** a Node-RED plugin: there is no `node-red` field or dependency here. The plugin is
**node-red-contrib-mikronode-ng** (`~/repos/_mine/node-red-contrib-mikronode-ng`, branch `develop`), which
depends on this library. Keep this library generic; Node-RED-specific code belongs in the plugin.

## Commands

- `npm run lint` - ESLint, flat config in `eslint.config.js`.
- `npm run documentation` - JSDoc into `doc/` (git-ignored, no longer committed).
- `npm test` - unit tests (`node --test test/*.test.js`): sentence parsing and channel routing, fed raw
  frames, no device. `test/test1.js` is a legacy manual script, not part of it.
- `node examples/<name>.js <host> <user> <password> [...]` - examples against a real device.

## Architecture

- `lib/index.js` - entry point: `getConnection(host, user, password, options)`, `parseItems`,
  `Connection`, `Channel`.
- `lib/connection.js` - socket, sentence parser, login state machine, channel management, reconnect.
  `_read()` splits the byte stream into sentences (a zero-length word ends one); `sentence()` routes each
  by its own `.tag`. Never route by TCP chunk: with several busy channels one chunk holds sentences of
  many channels.
- `lib/channel.js` - one tagged command stream; emits `data`/`read`/`done`/`trap`/`error`, with the
  channel itself as the 2nd argument so consumers can read `channel.id`.
- `lib/trap.js`, `lib/utils.js` - trap/error types and helpers. Private state uses `private-parts` (`_(this)`).
- Object-form params are **not** auto-prefixed with `=`: write `{'=interface': 'ether1'}`, otherwise
  RouterOS traps with "missing =interface=".

## Design decisions (agreed with the user)

- **One Connection, one Channel per feature.** `openChannel()` supports many concurrent channels; use named
  channels (`openChannel('traffic')`, `'wifi-reg'`, `'routes'`). Reference: `examples/monitorMultipleWithReconnect.js`.
- **No envelope wrapping in `lib/`.** The plugin maps `channel.id` -> `msg.topic` and parsed data ->
  `msg.payload` (Node-RED convention).
- **Channels are per feature, not per resource.** `/interface/monitor-traffic` takes `=interface=ether1,ether2`
  in one command and each row carries its own `name`.
- **Reconnect is opt-in:** `options.reconnect` (`true` or `{retries, delay, maxDelay, factor}`, exponential
  backoff) with `reconnecting`/`reconnected` events. Channels do not survive a reconnect; reopen them in
  the `reconnected` handler. On reconnect the sentence-parser state (`currentChannelId`, `currentReply`,
  buffers) must be reset or the next login gets corrupted.

## Examples

`examples/` doubles as the debugging reference for the plugin's nodes: each `monitor*.js` mirrors one
plugin node so a RouterOS upgrade can be checked against the API layer on its own, without Node-RED.
Keep them in step with the plugin (`monitorTraffic`, `monitorRoutes`, `monitorWifiRegistration`,
`monitorOvpnClient`, `monitorLog`, `monitorWifiCfg`, `monitorWireguard`, `getInformation`, ...).
`monitorWireguard` is ahead of the plugin: its `mikrotik-wireguard` node doesn't exist yet.

## History

Version history is in `CHANGELOG.md` (Keep a Changelog format). Add each user-visible change under
`[Unreleased]` in the same commit; on release, rename it to the version and date and add the compare link.
Notes the changelog doesn't carry:

- `ac0ccde` ("Added new example monitorMultipleWithReconnect") is actually the reconnect / disconnect
  detection work in `lib/connection.js`.
- Named channels never received `!re` rows before the post-1.4.0 fix (only `done`); every example used
  unnamed numeric channels, so it went unnoticed.

## Long-running commands

`Channel.saveBuffer` (default on, re-enabled by every `write()`) keeps each row until `done`. Commands that
never finish (`follow`, `monitor-traffic`, `listen`, `=interval=`) must set `ch.saveBuffer = false` in the
write callback, or memory grows for as long as they run.

Since 1.7.0 every `!re` row is its own `read` event (`parseItems` gives a one-item array). Before, rows were
grouped by TCP chunk, which was timing-dependent and is what misrouted rows between channels; don't
reintroduce batching in `lib/`. A consumer that wants batches collects them itself (e.g. 100-200 ms).

Removals in `listen`/`follow` streams arrive as `{".id":"*D5",".dead":"true"}` (id only, `.dead` is a
string). In `/log/print =follow=` / `=follow-only=` they are RouterOS dropping its oldest in-memory log
line as each new one arrives, not an error (seen on a device 2026-11-04).

## Branches and releases

Work on `develop`, merge to `main` for releases, tag `vX.Y.Z`. Commit only when the user asks.

## Local files

`tmp/` is git-ignored and holds the user's planning notes (`tmp/node-red-plugin-checklist.md`,
`tmp/features_functions.MD`). Its checkboxes are out of date; ask the user what's actually done.
Don't commit or reorganise it.
