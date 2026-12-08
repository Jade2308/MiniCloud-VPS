import { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Terminal, PlugZap, PowerOff } from 'lucide-react';
import { auth } from '../lib/firebase';
import { WS_BASE_URL } from '../lib/api';

export default function WebSshTerminal({ vmid, defaultUser = 'ubuntu', status }) {
  const termContainerRef = useRef(null);
  const xtermRef = useRef(null);
  const fitRef = useRef(null);
  const wsRef = useRef(null);

  const [username, setUsername] = useState(defaultUser);
  const [password, setPassword] = useState('');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const term = new XTerm({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'JetBrains Mono, Fira Code, monospace',
      theme: {
        background: '#0f172a',
        foreground: '#e2e8f0',
      },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(termContainerRef.current);
    fitAddon.fit();
    term.writeln('Web SSH Terminal san sang. Nhap thong tin dang nhap ben tren roi bam Ket noi.');

    xtermRef.current = term;
    fitRef.current = fitAddon;

    const onResize = () => {
      fitAddon.fit();
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows })
        );
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      wsRef.current?.close();
      term.dispose();
    };
  }, [vmid]);

  const disconnect = () => {
    wsRef.current?.close();
    wsRef.current = null;
    setConnected(false);
    setConnecting(false);
  };

  const connectSsh = async (e) => {
    e.preventDefault();
    if (status !== 'running') {
      setErrorMsg('VPS phải ở trạng thái running để SSH.');
      return;
    }
    disconnect();
    setErrorMsg('');
    setConnecting(true);

    try {
      const token = await auth.currentUser.getIdToken();
      const ws = new WebSocket(`${WS_BASE_URL}/ws/ssh/${vmid}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      const term = xtermRef.current;
      fitRef.current?.fit();

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'auth',
            username: username.trim() || defaultUser,
            password,
            cols: term.cols,
            rows: term.rows,
          })
        );
        setConnected(true);
        setConnecting(false);
        term.clear();
        term.focus();
      };

      const inputDisp = term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'input', data }));
        }
      });

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'data') {
            term.write(msg.data);
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message);
            term.writeln('');
            term.writeln(`[SSH Error] ${msg.message}`);
          }
        } catch {
          term.write(ev.data);
        }
      };

      ws.onclose = () => {
        inputDisp.dispose();
        setConnected(false);
        setConnecting(false);
        term.writeln('');
        term.writeln('[SSH Disconnected]');
      };
    } catch (err) {
      setConnecting(false);
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <form
        onSubmit={connectSsh}
        className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mr-2">
          <Terminal className="w-4 h-4 text-emerald-600" />
          Web SSH
        </div>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username (vd: ubuntu)"
          disabled={connected}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 w-36 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 disabled:bg-slate-100"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu VPS"
          disabled={connected}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 w-44 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 disabled:bg-slate-100"
        />
        {connected ? (
          <button
            type="button"
            onClick={disconnect}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700"
          >
            <PowerOff className="w-3.5 h-3.5" />
            Ngắt SSH
          </button>
        ) : (
          <button
            type="submit"
            disabled={connecting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50"
          >
            <PlugZap className="w-3.5 h-3.5" />
            {connecting ? 'Đang kết nối...' : 'Kết nối SSH'}
          </button>
        )}
      </form>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      <div ref={termContainerRef} className="w-full h-[460px] bg-slate-900 p-2" />
    </div>
  );
}
