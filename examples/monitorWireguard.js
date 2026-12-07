// Debugging reference for a future node-red-contrib-mikronode-ng mikrotik-wireguard
// node, and a smoke test to re-run against a new RouterOS version.
//
// WireGuard has no .../monitor command (unlike ovpn-client); the live state of a tunnel
// is in the peer table itself. Two commands, one named channel each:
//   - /interface/wireguard/print              - one-shot list of WireGuard interfaces
//     (name, listen-port, mtu, public-key, running, disabled)
//   - /interface/wireguard/peers/print =interval=N - every peer of every interface,
//     repeated every N seconds. Each row carries its own "interface", so one command
//     covers all tunnels (channels are per feature, not per resource). The status
//     fields are "last-handshake" (time since, absent until the first handshake),
//     "rx"/"tx" (bytes) and "current-endpoint-address"/"current-endpoint-port".
//
// print returns secrets in plain text (interface "private-key", peer "preshared-key"
// and, since 7.15, peer "private-key" for generated client configs). They are
// redacted below before anything is logged.
//
// Usage: node monitorWireguard.js <host> <user> <password> [interval]
//   - [interval] in seconds, default 5
const MikroNode = require('../lib/index.js');

const interval = process.argv[5] || '5';
const SECRETS = ['private-key', 'preshared-key'];

function redact(rows) {
    return rows.map(function (row) {
        SECRETS.forEach(function (key) {
            if (key in row) {
                row[key] = '<redacted>';
            }
        });
        return row;
    });
}

const connection = MikroNode.getConnection(process.argv[2], process.argv[3], process.argv[4]);
connection.on('error', function (err) {
    console.error('Connection error: ' + err);
});

connection.connect(function () {
    const ifaces = connection.openChannel('wg-interfaces');
    ifaces.write('/interface/wireguard/print', function () {
        console.log('Listing WireGuard interfaces...');
    });
    ifaces.on('done', function (data) {
        const list = redact(MikroNode.parseItems(data));
        console.log(JSON.stringify(list, null, 2));
        if (list.length === 0) {
            console.log('No WireGuard interfaces configured.');
            return;
        }
        monitorPeers();
    });
    ifaces.on('trap', function (trap) {
        console.error('Interface list failed: ' + JSON.stringify(trap));
    });
    ifaces.on('error', function () {});
});

function monitorPeers() {
    console.log('Peers every ' + interval + 's - press Ctrl-C to stop.');
    const peers = connection.openChannel('wg-peers');
    // Long-running (never sends 'done'): stop buffering rows - see CLAUDE.md "Long-running commands".
    peers.write('/interface/wireguard/peers/print', { '=interval': interval }, function (ch) {
        ch.saveBuffer = false;
    });
    // One 'read' per peer row; a cycle of the interval re-sends every row.
    peers.on('read', function (data, ch) {
        console.log(ch.id + ': ' + JSON.stringify(redact(MikroNode.parseItems(data))));
    });
    peers.on('trap', function (trap) {
        console.error('Peer monitor failed: ' + JSON.stringify(trap));
    });
    // See monitorMultipleWithReconnect.js for why this is needed: an unhandled
    // channel-level 'error' throws and crashes the process.
    peers.on('error', function () {});
}

// Example /interface/wireguard/print output (values illustrative, not from a real
// device):
// [
//   {
//     ".id": "*1",
//     "name": "wg0",
//     "mtu": 1420,
//     "listen-port": 13231,
//     "private-key": "<redacted>",
//     "public-key": "Base64PublicKeyOfTheInterface=",
//     "running": "true",
//     "disabled": "false"
//   }
// ]
//
// Example /interface/wireguard/peers/print row (one per peer, per interval):
// [{ ".id": "*2", "interface": "wg0", "name": "peer1", "public-key": "Base64PeerKey=",
//    "endpoint-address": "vpn.example.com", "endpoint-port": 13231,
//    "current-endpoint-address": "203.0.113.10", "current-endpoint-port": 13231,
//    "allowed-address": "10.10.0.2/32", "persistent-keepalive": "25s",
//    "rx": 1234567, "tx": 7654321, "last-handshake": "1m12s", "disabled": "false" }]
