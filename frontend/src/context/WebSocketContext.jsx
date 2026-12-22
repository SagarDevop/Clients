import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getAuthToken } from '../api/axios';

const WebSocketContext = createContext(null);

function buildWsUrl() {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
  const base = apiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  const wsBase = base.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
  const token = getAuthToken();
  return token ? `${wsBase}/ws?token=${encodeURIComponent(token)}` : `${wsBase}/ws`;
}

export function WebSocketProvider({ children }) {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);
  const listenersRef = useRef(new Set());
  const reconnectListenersRef = useRef(new Set());
  const wsRef = useRef(null);
  const retryCountRef = useRef(0);
  const hasConnectedOnceRef = useRef(false);

  const subscribe = useCallback((handler) => {
    listenersRef.current.add(handler);
    return () => {
      listenersRef.current.delete(handler);
    };
  }, []);

  const onReconnect = useCallback((handler) => {
    reconnectListenersRef.current.add(handler);
    return () => {
      reconnectListenersRef.current.delete(handler);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setConnected(false);
      hasConnectedOnceRef.current = false;
      return undefined;
    }

    let unmounted = false;
    let reconnectTimer = null;

    function connect() {
      if (unmounted) return;
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        setConnected(true);
        const wasReconnect = hasConnectedOnceRef.current;
        hasConnectedOnceRef.current = true;
        retryCountRef.current = 0;

        if (wasReconnect) {
          for (const cb of reconnectListenersRef.current) {
            cb();
          }
        }
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          for (const cb of listenersRef.current) {
            cb(msg);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnected(false);
        wsRef.current = null;
        const delay = Math.min(1000 * 2 ** retryCountRef.current, 15000);
        retryCountRef.current += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [user]);

  return (
    <WebSocketContext.Provider value={{ connected, subscribe, onReconnect }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error('useWebSocket must be used within WebSocketProvider');
  }
  return ctx;
}
