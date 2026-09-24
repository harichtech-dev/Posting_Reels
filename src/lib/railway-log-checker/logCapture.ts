// src/lib/railway-log-checker/logCapture.ts
//
// This is the ENGINE of the whole thing. Everything else (routes,
// instrumentation, dashboard) just talks to this one singleton object.
//
// What it does:
// 1. Overwrites console.log/info/warn/error/debug so every call is both
//    printed normally (Railway still sees it in its own logs) AND
//    captured into an in-memory buffer + appended to a file.
// 2. Catches uncaught exceptions/rejections too, so a crash still shows
//    up in the viewer instead of just silently killing the process.
// 3. Exposes getRuntimeLogs() / getBuildLogs() for the API routes to read,
//    and emits a 'log' event for the SSE stream to push live updates.
//
// It's a singleton: imported once (via instrumentation.ts), and every
// route.ts imports the SAME instance, so they all see the same buffer.

import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';

export interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
}

type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'debug';

// Strips terminal color/formatting escape codes (e.g. from Next.js's own
// "Compiling..." messages) so the dashboard shows plain, readable text
// instead of raw \u001b[...m sequences.
// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /[\u001b\u009b][[()#;?](?:[0-9]{1,4}(?:;[0-9]{0,4}))?[0-9A-ORZcf-nqry=><]/g;

function stripAnsi(str: string): string {
  return str.replace(ANSI_REGEX, '');
}

// process.cwd() = project root (analytics/), since that's where `node
// server.js` runs from.
const LOG_DIR = path.join(process.cwd(), 'logs');
const RUNTIME_LOG_FILE = path.join(LOG_DIR, 'runtime.log');
const BUILD_LOG_FILE = path.join(LOG_DIR, 'build.log');
const MAX_BUFFER_LINES = 2000;

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

class LogCapture extends EventEmitter {
  private buffer: LogEntry[] = [];
  private original: Partial<Record<ConsoleLevel, (...args: any[]) => void>> = {};

  constructor() {
    super();
    this._patchConsole();
    this._patchUncaught();
  }

  private _patchConsole(): void {
    const levels: ConsoleLevel[] = ['log', 'info', 'warn', 'error', 'debug'];
    levels.forEach((level) => {
      this.original[level] = console[level].bind(console);
      console[level] = (...args: any[]) => {
        this.original[level]?.(...args);
        this._capture(level, args);
      };
    });
  }

  // Without this, a thrown error that kills the process would never show
  // up anywhere you could see it.
  private _patchUncaught(): void {
    process.on('uncaughtException', (err: Error) => {
      this._capture('error', [`Uncaught Exception: ${err.stack || err.message}`]);
    });
    process.on('unhandledRejection', (reason: unknown) => {
      this._capture('error', [`Unhandled Rejection: ${reason}`]);
    });
  }
  

  private _capture(level: ConsoleLevel, args: any[]): void {
    const message = args
      .map((a) => {
        if (typeof a === 'string') return a;
        if (a instanceof Error) return a.stack || a.message;
        try {
          return JSON.stringify(a);
        } catch {
          return String(a);
        }
      })
      .join(' ');

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: stripAnsi(message),
    };

    // Ring buffer: keep memory bounded even if the app runs for days.
    this.buffer.push(entry);
    if (this.buffer.length > MAX_BUFFER_LINES) {
      this.buffer.shift();
    }

    // Best-effort disk write so a restart within the same container
    // still has recent history (doesn't survive a fresh Railway deploy,
    // that's expected).
    fs.appendFile(
      RUNTIME_LOG_FILE,
      `[${entry.timestamp}] [${level.toUpperCase()}] ${message}\n`,
      () => {}
    );

    // Anyone listening (the SSE route) gets this immediately.
    this.emit('log', entry);
  }

  getRuntimeLogs(): LogEntry[] {
    return this.buffer;
  }

  getBuildLogs(): string {
    try {
      if (fs.existsSync(BUILD_LOG_FILE)) {
        return fs.readFileSync(BUILD_LOG_FILE, 'utf-8');
      }
      return (
        '(No build log found yet.\n' +
        'Make sure your Railway build command writes to logs/build.log ' +
        '- see README.md)'
      );
    } catch (err) {
      return `Error reading build log: ${(err as Error).message}`;
    }
  }
}

// Next.js compiles instrumentation.ts and each route.ts as SEPARATE
// bundles. That means a plain module-level singleton (new LogCapture()
// at the bottom of this file) can silently end up as TWO different
// instances - one that instrumentation.ts patches console with, and a
// different, empty one that the API routes read from. Stashing the
// instance on globalThis guarantees every bundle shares the exact same
// object, regardless of how many times this module gets compiled.
declare global {
  // eslint-disable-next-line no-var
  var __railwayLogCaptureInstance: LogCapture | undefined;
}

const logCapture: LogCapture = global.__railwayLogCaptureInstance ?? new LogCapture();
if (!global.__railwayLogCaptureInstance) {
  global.__railwayLogCaptureInstance = logCapture;
}

export default logCapture;
