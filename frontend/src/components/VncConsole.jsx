import { useEffect, useRef, useState } from 'react';
import RFB from '@novnc/novnc';
import { Monitor, Maximize2, Keyboard, PowerOff, RotateCw } from 'lucide-react';
import { auth } from '../lib/firebase';
import { api, extractApiError, WS_BASE_URL } from '../lib/api';

export default function VncConsole({ vmid, status }) {
  const screenRef = useRef(null);
  const rfbRef = useRef(null);
  const [connState, setConnState] = useState('disconnected'); // disconnected | connecting | connected | error
  const [errorMsg, setErrorMsg] = useState('');

  const disconnect = () => {
    if (rfbRef.current) {
      try {
        rfbRef.current.disconnect();
      } catch {
        // ignore
      }
      rfbRef.current = null;
    }
    setConnState('disconnected');
  };

  const connect = async () => {
    if (status !== 'running') {
      setErrorMsg('VPS phải ở trạng thái running để mở noVNC Console.');
      setConnState('error');
      return;
    }
    disconnect();
    setErrorMsg('');
    setConnState('connecting');

    try {
      const [vncRes, token] = await Promise.all([
        api.post(`/api/vps/vmid/${vmid}/vnc`),
        auth.currentUser.getIdToken(),
      ]);
      const { port, ticket } = vncRes.data;
      const url = `${WS_BASE_URL}/ws/vnc/${vmid}?token=${encodeURIComponent(token)}&port=${encodeURIComponent(port)}&ticket=${encodeURIComponent(ticket)}`;
      const rfb = new RFB(screenRef.current, url, {
        wsProtocols: ['binary'],
        credentials: { password: ticket },
      });
      rfb.scaleViewport = true;
      rfb.resizeSession = false;

      rfb.addEventListener('connect', () => {
        setConnState('connected');
      });
      rfb.addEventListener('securityfailure', (e) => {
        setConnState('error');
        setErrorMsg(e.detail?.reason || 'Xác thực noVNC thất bại.');
      });
      rfb.addEventListener('disconnect', (e) => {
        rfbRef.current = null;
        if (e.detail?.clean) {
          setConnState('disconnected');
        } else {
          setConnState('error');
          setErrorMsg('Kết nối noVNC bị ngắt bất ngờ.');
        }
      });
      rfbRef.current = rfb;
    } catch (err) {
      setConnState('error');
      setErrorMsg(extractApiError(err) || 'Không thể mở kết nối noVNC.');
    }
  };

  useEffect(() => {
    return () => {
      if (rfbRef.current) {
        try {
          rfbRef.current.disconnect();
        } catch {
          // ignore
        }
      }
    };
  }, [vmid]);

  const handleFullscreen = () => {
    if (screenRef.current?.requestFullscreen) {
      screenRef.current.requestFullscreen();
    }
  };

  const sendCtrlAltDel = () => {
    rfbRef.current?.sendCtrlAltDel();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Monitor className="w-4 h-4 text-sky-600" />
          <span className="font-semibold text-slate-900">noVNC Web Console</span>
          <span
            className={`px-2 py-0.5 rounded-md text-xs font-mono border ${
              connState === 'connected'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : connState === 'connecting'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : connState === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {connState}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {connState === 'connected' ? (
            <>
              <button
                onClick={sendCtrlAltDel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 shadow-sm"
              >
                <Keyboard className="w-3.5 h-3.5" />
                Ctrl+Alt+Del
              </button>
              <button
                onClick={handleFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 shadow-sm"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Toàn màn hình
              </button>
              <button
                onClick={disconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700"
              >
                <PowerOff className="w-3.5 h-3.5" />
                Ngắt kết nối
              </button>
            </>
          ) : (
            <button
              onClick={connect}
              disabled={connState === 'connecting'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-sm disabled:opacity-50"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {connState === 'connecting' ? 'Đang kết nối...' : 'Kết nối noVNC'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      <div
        ref={screenRef}
        className={`w-full h-[540px] flex items-center justify-center text-sm ${
          connState === 'disconnected'
            ? 'bg-slate-50 text-slate-500'
            : 'bg-slate-950 text-slate-400'
        }`}
      >
        {connState === 'disconnected' && 'Bấm "Kết nối noVNC" để mở màn hình điều khiển từ xa.'}
      </div>
    </div>
  );
}
