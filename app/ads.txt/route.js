const ADS_TXT_CONTENT =
  'google.com, pub-2661036936692240, DIRECT, f08c47fec0942fa0';

export function GET() {
  return new Response(ADS_TXT_CONTENT, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
