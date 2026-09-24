// src/app/api/railway-log-checker/build/route.ts
//
// WHY: exposes logCapture's build log as an HTTP endpoint the dashboard
// (and you, via curl, if you want) can fetch. GET-only, token-gated.
import { NextRequest } from 'next/server';
import logCapture from '../../../../lib/railway-log-checker/logCapture';

// Tells Next not to cache this route or try to statically render it -
// it must run fresh on every request since logs change constantly.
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
  return new Response(logCapture.getBuildLogs(), {
    headers: { 'Content-Type': 'text/plain' },
  });
}