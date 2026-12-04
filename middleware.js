import { NextResponse } from 'next/server';

function normalizePanelPath(value) {
  const segment = String(value || '').trim();
  if (!segment || segment.length < 24 || segment.length > 120 || segment.includes('/') || !/^[a-zA-Z0-9_-]+$/.test(segment)) return '';
  return '/' + segment;
}

export function middleware(request) {
  const pathname = request.nextUrl.pathname;
  const panelPath = normalizePanelPath(process.env.ADMIN_PANEL_PATH);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return new NextResponse('Not Found', { status: 404 });
  }

  if (!panelPath) return NextResponse.next();

  if (pathname === panelPath || pathname.startsWith(panelPath + '/')) {
    const destination = request.nextUrl.clone();
    destination.pathname = '/admin' + pathname.slice(panelPath.length);
    return NextResponse.rewrite(destination);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
