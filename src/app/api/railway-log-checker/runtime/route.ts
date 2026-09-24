// src/app/api/railway-log-checker/runtime/route.ts
//
// WHY: gives the dashboard an initial snapshot of recent runtime logs
// when the page first loads, before the live SSE stream takes over.
import { NextRequest } from 'next/server';
import logCapture from '../../../../lib/railway-log-checker/logCapture';

export const dynamic = 'force-dynamic';

function isAuthed(req: NextRequest): boolean {
  const token = req.nextUrl.searchParams.get('token') || req.headers.get('x-log-token');
  return Boolean(token) && token === process.env.LOG_ACCESS_TOKEN;
}

export async function GET(req: NextRequest): Promise<Response> {
  if (!process.env.LOG_ACCESS_TOKEN) {
    return new Response(JSON.stringify({ error: 'LOG_ACCESS_TOKEN not set on server' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (!isAuthed(req)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
    console.log("[railway-log-checker] runtime route hit at", new Date().toISOString());
  return Response.json(logCapture.getRuntimeLogs());
}