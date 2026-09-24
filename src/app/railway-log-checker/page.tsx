'use client';

// src/app/railway-log-checker/page.tsx
//
// WHY: this is the actual UI you look at. It's the only file meant for
// humans - everything else exists purely to feed data to this page.
// It's a client component ('use client') because it uses useState/
// useEffect and a browser-only API (EventSource) for live streaming.

import { useEffect, useRef, useState, CSSProperties } from 'react';

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
}

// Only needed if your API lives on a different origin than this page
// (e.g. separate Railway services). Same-origin here, so it's unused
// unless you set the env var.
const API_BASE = process.env.NEXT_PUBLIC_LOG_API_BASE || '';

export default function LogsDashboard() {
  const [token, setToken] = useState<string>('');
  const [tokenSaved, setTokenSaved] = useState<boolean>(false);
  const [tab, setTab] = useState<'build' | 'runtime'>('runtime');
  const [buildLog, setBuildLog] = useState<string>('');
  const [runtimeLogs, setRuntimeLogs] = useState<LogEntry[]>([]);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Remember the token in localStorage so you don't retype it every visit.
  useEffect(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('log_token') : null;
    if (stored) {
      setToken(stored);
      setTokenSaved(true);
    }
  }, []);

  // Once we have a token: fetch the build log once, fetch a runtime
  // snapshot once, then open a live SSE connection for new runtime lines.
  useEffect(() => {
    if (!tokenSaved) return;

    setError('');

    fetch(`${API_BASE}/api/railway-log-checker/build?token=${encodeURIComponent(token)}`)
      .then((r) => {
        if (!r.ok) throw new Error('Bad token or server error (build logs)');
        return r.text();
      })
      .then(setBuildLog)
      .catch((e: Error) => setError(e.message));

    fetch(`${API_BASE}/api/railway-log-checker/runtime?token=${encodeURIComponent(token)}`)
      .then((r) => {
        if (!r.ok) throw new Error('Bad token or server error (runtime logs)');
        return r.json();
      })
      .then((data: LogEntry[]) => setRuntimeLogs(data))
      .catch((e: Error) => setError(e.message));

    const es = new EventSource(`${API_BASE}/api/railway-log-checker/stream?token=${encodeURIComponent(token)}`);
    es.onmessage = (event: MessageEvent) => {
      if (event.data.startsWith(':')) return;
      try {
        const entry: LogEntry = JSON.parse(event.data);
        setRuntimeLogs((prev) => [...prev.slice(-1999), entry]);
      } catch {
        /* ignore ping/malformed frames */
      }
    };
    es.onerror = () => setError('Log stream disconnected (check token / server).');
    eventSourceRef.current = es;

    return () => es.close();
  }, [tokenSaved]);

  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [runtimeLogs, autoScroll]);

  const saveToken = () => {
    localStorage.setItem('log_token', token);
    setTokenSaved(true);
  };

  const signOut = () => {
    localStorage.removeItem('log_token');
    setTokenSaved(false);
    setToken('');
    eventSourceRef.current?.close();
  };

  if (!tokenSaved) {
    return (
      <div style={styles.page}>
        <div style={styles.authBox}>
          <h2>Enter log access token</h2>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="LOG_ACCESS_TOKEN"
            style={styles.input}
            onKeyDown={(e) => e.key === 'Enter' && saveToken()}
          />
          <button onClick={saveToken} style={styles.button}>
            View Logs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div style={styles.tabs}>
          <button
            onClick={() => setTab('build')}
            style={tab === 'build' ? styles.tabActive : styles.tab}
          >
            Build Logs
          </button>
          <button
            onClick={() => setTab('runtime')}
            style={tab === 'runtime' ? styles.tabActive : styles.tab}
          >
            Runtime Logs
          </button>
        </div>
        <div style={styles.headerRight}>
          <label style={styles.autoScrollLabel}>
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            Auto-scroll
          </label>
          <button onClick={signOut} style={styles.signOut}>
            Sign out
          </button>
        </div>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      <div style={styles.logBox}>
        {tab === 'build' && <pre style={styles.pre}>{buildLog}</pre>}
        {tab === 'runtime' && (
          <>
            {runtimeLogs.map((entry, i) => (
              <div key={i} style={styles[`level_${entry.level}`] || styles.line}>
                <span style={styles.timestamp}>{entry.timestamp}</span>{' '}
                <span style={styles.levelTag}>[{entry.level.toUpperCase()}]</span>{' '}
                {entry.message}
              </div>
            ))}
            <div ref={logEndRef} />
          </>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  page: {
    fontFamily: 'Menlo, Consolas, monospace',
    padding: 20,
    background: '#0d1117',
    color: '#c9d1d9',
    minHeight: '100vh',
  },
  authBox: { maxWidth: 400, margin: '100px auto', textAlign: 'center' },
  input: { padding: 8, width: '100%', marginBottom: 10, boxSizing: 'border-box' },
  button: { padding: '8px 16px', cursor: 'pointer' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  tabs: { display: 'flex', gap: 8 },
  headerRight: { display: 'flex', alignItems: 'center', gap: 16 },
  tab: {
    padding: '8px 16px',
    background: '#161b22',
    color: '#c9d1d9',
    border: '1px solid #30363d',
    cursor: 'pointer',
    borderRadius: 4,
  },
  tabActive: {
    padding: '8px 16px',
    background: '#238636',
    color: '#fff',
    border: '1px solid #238636',
    cursor: 'pointer',
    borderRadius: 4,
  },
  signOut: {
    padding: '6px 12px',
    background: 'transparent',
    color: '#8b949e',
    border: '1px solid #30363d',
    cursor: 'pointer',
    borderRadius: 4,
  },
  autoScrollLabel: { fontSize: 13 },
  logBox: {
    background: '#010409',
    border: '1px solid #30363d',
    borderRadius: 6,
    padding: 12,
    height: '75vh',
    overflowY: 'auto',
    fontSize: 13,
  },
  pre: { whiteSpace: 'pre-wrap', margin: 0 },
  line: { padding: '2px 0' },
  level_error: { padding: '2px 0', color: '#f85149' },
  level_warn: { padding: '2px 0', color: '#d29922' },
  level_info: { padding: '2px 0', color: '#58a6ff' },
  timestamp: { color: '#8b949e' },
  levelTag: { fontWeight: 'bold' },
  error: { color: '#f85149', marginBottom: 10 },
};