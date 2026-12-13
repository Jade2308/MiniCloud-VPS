const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { Client: SSHClient } = require('ssh2');

const KEY_DIR = path.resolve(__dirname, '../../data');
const PRIV_KEY_PATH = path.join(KEY_DIR, 'provisioning_ed25519');
const PUB_KEY_PATH = PRIV_KEY_PATH + '.pub';
const KEY_COMMENT = 'minicloud-provisioning';

function ensureKeyPair() {
  fs.mkdirSync(KEY_DIR, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(PRIV_KEY_PATH) || !fs.existsSync(PUB_KEY_PATH)) {
    if (fs.existsSync(PRIV_KEY_PATH)) fs.unlinkSync(PRIV_KEY_PATH);
    if (fs.existsSync(PUB_KEY_PATH)) fs.unlinkSync(PUB_KEY_PATH);
    execFileSync('ssh-keygen', [
      '-t', 'ed25519',
      '-N', '',
      '-C', KEY_COMMENT,
      '-f', PRIV_KEY_PATH,
    ]);
  }
  fs.chmodSync(PRIV_KEY_PATH, 0o600);
  return {
    privateKey: fs.readFileSync(PRIV_KEY_PATH, 'utf8'),
    publicKey: fs.readFileSync(PUB_KEY_PATH, 'utf8').trim(),
  };
}

function getProvisioningKeys(userSshKeys) {
  const { publicKey } = ensureKeyPair();
  const keys = [];
  if (userSshKeys && userSshKeys.trim()) {
    keys.push(userSshKeys.trim());
  }
  keys.push(publicKey);
  return keys.join('\n');
}

function tryExecViaSsh({ host, username, privateKey, command, readyTimeout = 5000 }) {
  return new Promise((resolve, reject) => {
    const conn = new SSHClient();
    let settled = false;
    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      try { conn.end(); } catch {}
      if (err) reject(err);
      else resolve(result);
    };

    const timer = setTimeout(() => {
      finish(new Error('SSH exec timeout'));
    }, 15000);

    conn.on('ready', () => {
      conn.exec(command, (err, stream) => {
        if (err) {
          clearTimeout(timer);
          return finish(err);
        }
        let stdout = '';
        let stderr = '';
        stream.on('data', (d) => { stdout += d.toString(); });
        stream.stderr.on('data', (d) => { stderr += d.toString(); });
        stream.on('close', (code) => {
          clearTimeout(timer);
          if (code === 0) finish(null, { code, stdout, stderr });
          else finish(new Error('Remote command exited ' + code + ': ' + (stderr || stdout)));
        });
      });
    });

    conn.on('error', (err) => {
      clearTimeout(timer);
      finish(err);
    });

    conn.connect({
      host,
      port: 22,
      username,
      privateKey,
      readyTimeout,
    });
  });
}

async function enablePasswordSsh({ ip, username, allowRoot = false, maxWaitMs = 60000, backgroundContinueMs = 60000 }) {
  const { privateKey } = ensureKeyPair();
  const allowRootFlag = allowRoot ? '1' : '0';
  const script = [
    'set -e',
    'SUDO=""',
    'if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi',
    '$SUDO mkdir -p /etc/ssh/sshd_config.d',
    'for f in /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf; do',
    '  [ -f "$f" ] || continue',
    '  $SUDO sed -i "s/^[#[:space:]]*PasswordAuthentication[[:space:]].*/PasswordAuthentication yes/" "$f"',
    '  if [ "' + allowRootFlag + '" = "1" ]; then',
    '    $SUDO sed -i "s/^[#[:space:]]*PermitRootLogin[[:space:]].*/PermitRootLogin yes/" "$f"',
    '  fi',
    'done',
    '{',
    '  echo "PasswordAuthentication yes"',
    '  if [ "' + allowRootFlag + '" = "1" ]; then echo "PermitRootLogin yes"; fi',
    '} | $SUDO tee /etc/ssh/sshd_config.d/00-minicloud-pwauth.conf >/dev/null',
    '$SUDO chmod 644 /etc/ssh/sshd_config.d/00-minicloud-pwauth.conf',
    'if [ -f "$HOME/.ssh/authorized_keys" ]; then',
    '  grep -vF "' + KEY_COMMENT + '" "$HOME/.ssh/authorized_keys" > "$HOME/.ssh/authorized_keys.tmp" || true',
    '  mv "$HOME/.ssh/authorized_keys.tmp" "$HOME/.ssh/authorized_keys"',
    '  chmod 600 "$HOME/.ssh/authorized_keys"',
    'fi',
    '$SUDO systemctl restart ssh 2>/dev/null || $SUDO systemctl restart sshd 2>/dev/null || $SUDO service ssh restart 2>/dev/null || true',
  ].join('\n');

  const attemptLoop = async (deadlineMs) => {
    while (Date.now() < deadlineMs) {
      try {
        await tryExecViaSsh({ host: ip, username, privateKey, command: script });
        return true;
      } catch (err) {
        if (Date.now() >= deadlineMs) throw err;
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
    return false;
  };

  const firstDeadline = Date.now() + maxWaitMs;
  try {
    await attemptLoop(firstDeadline);
    console.log('[SSHProvision] Password SSH enabled on ' + username + '@' + ip);
    return true;
  } catch (err) {
    console.warn('[SSHProvision] Not ready within ' + maxWaitMs + 'ms for ' + username + '@' + ip + ': ' + err.message + '. Continuing in background...');
    if (backgroundContinueMs > 0) {
      const bgDeadline = Date.now() + backgroundContinueMs;
      attemptLoop(bgDeadline)
        .then(() => console.log('[SSHProvision] Background password SSH enabled on ' + username + '@' + ip))
        .catch((bgErr) => console.error('[SSHProvision] Failed on ' + username + '@' + ip + ':', bgErr.message));
    }
    return false;
  }
}

module.exports = {
  ensureKeyPair,
  getProvisioningKeys,
  enablePasswordSsh,
};
