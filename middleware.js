import { NextResponse } from 'next/server';

function normalizePanelPath(value) {
  const segment = String(value || '').trim();
  if (!segment || segment.length < 32 || segment.length > 120 || segment.includes('/') || !/^[a-zA-Z0-9_-]+$/.test(segment)) return '';
  return '/' + segment;
}

function hardenPrivateResponse(response, { sameOriginFrame = false } = {}) {
  response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  // The owner dashboard embeds the network manager from this same origin.
  // SAMEORIGIN permits that trusted embed while blocking every external frame.
  response.headers.set('X-Frame-Options', sameOriginFrame ? 'SAMEORIGIN' : 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  return response;
}

function isSameOriginMutation(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

export function middleware(request) {
  const pathname = request.nextUrl.pathname;

  // Admin and authentication mutations are browser-only same-origin actions.
  // Reject missing or cross-origin Origin headers before any private API route
  // executes; SameSite cookies remain an additional, independent CSRF control.
  const protectedMutationPath = pathname === '/api/auth' ||
    pathname === '/api/admin' || pathname.startsWith('/api/admin/');
  const mutationMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
  if (protectedMutationPath && mutationMethod && !isSameOriginMutation(request)) {
    return new NextResponse('Forbidden', {
      status: 403,
      headers: {
        'Cache-Control': 'no-store, private, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow, noarchive'
      }
    });
  }

  // AdSense must receive the ads.txt endpoint directly. Never rewrite,
  // redirect, or apply private-route handling to this public verification file.
  if (pathname === '/ads.txt') {
    return NextResponse.next();
  }

  const panelPath = normalizePanelPath(process.env.ADMIN_PANEL_PATH);

  // Only the private, high-entropy owner URL may reach the Admin UI.
  if (panelPath && (pathname === panelPath || pathname.startsWith(panelPath + '/'))) {
    const destination = request.nextUrl.clone();
    destination.pathname = '/admin' + pathname.slice(panelPath.length);
    return hardenPrivateResponse(NextResponse.rewrite(destination));
  }

  // Keep the conventional /admin entry available as a hardened login page.
  // The owner UI still requires the signed HttpOnly admin session for every API.
  if (pathname === '/admin') {
    return hardenPrivateResponse(NextResponse.next());
  }

  // Explicitly allow the read-only CJ prospect review page. Its data API
  // independently verifies the signed admin session; all other /admin paths
  // remain blocked unless reached through the private owner URL above.
  if (pathname === '/admin/prospects' || pathname.startsWith('/admin/prospects/')) {
    return hardenPrivateResponse(NextResponse.next());
  }

  // Do not expose arbitrary paths beneath the admin namespace.
  if (pathname.startsWith('/admin/')) {
    return hardenPrivateResponse(new NextResponse('Not Found', { status: 404 }));
  }

  // The network pages perform their own signed-session check before rendering
  // private data, and every data operation is enforced again by protected APIs.
  // Keep these routes hardened, but do not block the Admin dashboard's links.
  if (pathname === '/owner-networks' || pathname.startsWith('/owner-networks/')) {
    return hardenPrivateResponse(NextResponse.next(), { sameOriginFrame: true });
  }

  if (
    pathname === '/api/auth' || pathname.startsWith('/api/admin/') ||
    pathname === '/api/admin' || pathname === '/api/agent-run'
  ) {
    const response = NextResponse.next();
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
