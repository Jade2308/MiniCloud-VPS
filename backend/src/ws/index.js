const WebSocket = require('ws');
const { Client: SSHClient } = require('ssh2');
const env = require('../config/env');
const { verifyTokenString } = require('../middleware/auth');
const User = require('../models/User');
const Instance = require('../models/Instance');
const proxmox = require('../services/proxmox');

async function authorizeWsInstance(urlObj) {
  const token = urlObj.searchParams.get('token');
  if (!token) throw new Error('Missing token query param');
  const decoded = await verifyTokenString(token);
  const user = await User.findOne({ firebaseUid: decoded.uid });
  if (!user) throw new Error('User not found');

  const parts = urlObj.pathname.split('/').filter(Boolean); // ['ws', 'vnc'|'ssh', vmid]
  const vmid = Number(parts[2]);
  const filter = user.role === 'admin' ? { vmid } : { vmid, userId: user._id };
  const inst = await Instance.findOne(filter);
  if (!inst) throw new Error('Instance not found or access denied');
  return { user, inst };
}

function attachWebSockets(server) {
  const wss = new WebSocket.Server({ noServer: true });

  server.on('upgrade', async (request, socket, head) => {
    try {
      const urlObj = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      if (!urlObj.pathname.startsWith('/ws/vnc/') && !urlObj.pathname.startsWith('/ws/ssh/')) {
        socket.destroy();
        return;
      }
      const { inst } = await authorizeWsInstance(urlObj);
      wss.handleUpgrade(request, socket, head, (clientWs) => {
        if (urlObj.pathname.startsWith('/ws/vnc/')) {
          handleVncProxy(clientWs, inst, urlObj);
        } else {
          handleSshProxy(clientWs, inst);
        }
      });
    } catch (err) {
      socket.write('HTTP/1.1 401 Unauthorized' + String.fromCharCode(13, 10, 13, 10));
      socket.destroy();
    }
  });
}

async function handleVncProxy(clientWs, inst, urlObj) {
  let pveWs = null;
  const pendingClientMsgs = [];
  clientWs.on('message', (data, isBinary) => {
    if (pveWs && pveWs.readyState === WebSocket.OPEN) {
      pveWs.send(data, { binary: isBinary });
    } else {
      pendingClientMsgs.push({ data, isBinary });
    }
  });
  try {
    const qPort = urlObj?.searchParams?.get('port');
    const qTicket = urlObj?.searchParams?.get('ticket');
    const vnc = qPort && qTicket
      ? { port: qPort, ticket: qTicket }
      : await proxmox.createVncProxy(inst.vmid, inst.type);
    const wsUrl =
      `wss://${env.pve.host}:${env.pve.port}/api2/json/nodes/${env.pve.node}/${inst.type}/${inst.vmid}/vncwebsocket` +
      `?port=${encodeURIComponent(vnc.port)}&vncticket=${encodeURIComponent(vnc.ticket)}`;

    pveWs = new WebSocket(wsUrl, ['binary'], {
      rejectUnauthorized: false,
      headers: {
        Authorization: `PVEAPIToken=${env.pve.tokenId}=${env.pve.tokenSecret}`,
      },
    });

    pveWs.on('open', () => {
      while (pendingClientMsgs.length > 0 && pveWs.readyState === WebSocket.OPEN) {
        const m = pendingClientMsgs.shift();
        pveWs.send(m.data, { binary: m.isBinary });
      }
    });
    pveWs.on('message', (data, isBinary) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data, { binary: isBinary });
      }
    });
    pveWs.on('close', () => clientWs.close());
    pveWs.on('error', () => clientWs.close());
    clientWs.on('close', () => pveWs && pveWs.close());
  } catch (err) {
    clientWs.close(1011, err.message.slice(0, 120));
    if (pveWs) pveWs.close();
  }
}

function handleSshProxy(clientWs, inst) {
  const ssh = new SSHClient();
  let stream = null;
  let connected = false;

  clientWs.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'auth' && !connected) {
        connected = true;
        ssh.on('ready', () => {
          ssh.shell({ term: 'xterm-256color', cols: msg.cols || 80, rows: msg.rows || 24 }, (err, sh) => {
            if (err) {
              clientWs.send(JSON.stringify({ type: 'error', message: err.message }));
              clientWs.close();
              return;
            }
            stream = sh;
            sh.on('data', (chunk) => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: 'data', data: chunk.toString('utf8') }));
              }
            });
            sh.on('close', () => clientWs.close());
          });
        });
        ssh.on('error', (err) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'error', message: err.message }));
          }
          clientWs.close();
        });
        ssh.connect({
          host: inst.ipAddress,
          port: 22,
          username: msg.username || inst.ciUser || 'ubuntu',
          password: msg.password,
          privateKey: msg.privateKey,
          readyTimeout: 15000,
        });
      } else if (msg.type === 'input' && stream) {
        stream.write(msg.data);
      } else if (msg.type === 'resize' && stream) {
        stream.setWindow(msg.rows || 24, msg.cols || 80, 0, 0);
      }
    } catch {
      if (stream) stream.write(raw);
    }
  });

  clientWs.on('close', () => ssh.end());
}

module.exports = { attachWebSockets };
