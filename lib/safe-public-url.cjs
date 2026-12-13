'use strict';

// Shape-level validation for URLs stored or sent to a visitor's browser.
// This deliberately does NOT resolve DNS and is NOT an SSRF defense for server-side fetches.
const net = require('node:net');

function isAcceptableHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 4096) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    if (url.port && url.port !== '443') return false;
    const hostname = url.hostname.toLowerCase().replace(/\\.$/, '');
    const unwrappedHost = hostname.startsWith('[') && hostname.endsWith(']')
      ? hostname.slice(1, -1)
      : hostname;
    if (!hostname || net.isIP(unwrappedHost) !== 0) return false;
    if (hostname === 'localhost' || /\\.(localhost|local|internal|lan)$/.test(hostname)) return false;
    if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$/i.test(hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

module.exports = { isAcceptableHttpsUrl };
