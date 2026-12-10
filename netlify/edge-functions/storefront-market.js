export default async (request, context) => {
  const countryCode = String(context.geo?.country?.code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) return context.next();

  const headers = new Headers(request.headers);
  headers.set('x-market-country', countryCode);
  return context.next(new Request(request, { headers }));
};

export const config = {
  path: '/api/storefront-products',
  method: ['GET']
};
