import { handleSiegeAssessment } from '../../server/siegeAssessment.ts';

const MAX_BODY_BYTES = 1024 * 1024;

function extractClientIp(request: Request): string {
  const netlifyIp = request.headers.get('x-nf-client-connection-ip');
  if (netlifyIp) return netlifyIp;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return 'netlify-anonymous';
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method Not Allowed' }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json',
          Allow: 'POST',
        },
      },
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return new Response(JSON.stringify({ error: 'Unable to read request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Request payload exceeds 1MB limit.' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let parsedBody: unknown;
  try {
    parsedBody = rawText ? JSON.parse(rawText) : null;
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = await handleSiegeAssessment(parsedBody, extractClientIp(request));
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      'Content-Type': 'application/json',
      ...(result.headers ?? {}),
    },
  });
}

