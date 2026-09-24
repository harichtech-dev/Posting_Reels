// src/app/api/railway-log-checker/stream/route.ts
//
// WHY: this is what makes the Runtime tab "live" instead of something
// you have to keep refreshing. It holds the HTTP connection open and
// pushes a new chunk every time logCapture emits a 'log' event, using
// the Server-Sent Events (SSE) protocol - a one-way, auto-reconnecting
// stream that plain fetch/polling can't do as cleanly.
import { NextRequest } from 'next/server';
import logCapture, { LogEntry } from '../../../../lib/railway-log-checker/logCapture';

export const dynamic = 'force-dynamic';

function isAuthed(req: NextRequest): boolean {
  const token = req.nextUrl.searchParams.get('token') || req.headers.get('x-log-token');
  return Boolean(token) && token === process.env.LOG_ACCESS_TOKEN;
}

export async function GET(req: NextRequest): Promise<Response> {
  if (!process.env.LOG_ACCESS_TOKEN) {
    return new Response('LOG_ACCESS_TOKEN not set on server', { status: 500 });
  }
  if (!isAuthed(req)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const encoder = new TextEncoder();
  let onLog: (entry: LogEntry) => void;
  let ping: ReturnType<typeof setInterval>;

  const stream = new ReadableStream({
    start(controller) {
      // Replay whatever's already buffered so a fresh page load isn't
      // empty until the next log line happens.
      logCapture.getRuntimeLogs().forEach((entry) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(entry)}\n\n`));
      });

      onLog = (entry) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(entry)}\n\n`));
      };
      logCapture.on('log', onLog);

      // Without a periodic ping, some proxies/load balancers will kill
      // an idle-looking connection even though it's still valid.
      ping = setInterval(() => {
        controller.enqueue(encoder.encode(':ping\n\n'));
      }, 20000);
    },
    cancel() {
      clearInterval(ping);
      logCapture.off('log', onLog);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}