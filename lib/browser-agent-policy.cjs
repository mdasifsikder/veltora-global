const { isIP } = require('node:net');

const READ_ONLY_INTENT = /\b(open|visit|browse|navigate|read|inspect|check|review|summari[sz]e|view|look at)\b|দেখ|খুলে|পরীক্ষা|পড়|ব্রাউজ/i;
const DISALLOWED_ACTION = /\b(submit|purchase|buy|order|apply|accept|agree|send|publish|post|delete|cancel|pay|checkout|login|log in|sign in|register|create account|upload|download|edit|update|change|message|email|book|reserve)\b|জমা|কিনুন|অর্ডার|আবেদন|গ্রহণ|পোস্ট|প্রকাশ|মুছ|পেমেন্ট|লগইন|সাইন.?ইন/i;

function isPrivateAddress(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return true;
  const version = isIP(host);
  if (version === 4) {
    const octets = host.split('.').map(Number);
    return octets[0] === 0 || octets[0] === 10 || octets[0] === 127 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) ||
      (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127);
  }
  if (version === 6) return host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80');
  return false;
}

function classifyReadOnlyBrowserTask(command) {
  const text = String(command || '').trim();
  const matches = text.match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  if (!matches.length || !READ_ONLY_INTENT.test(text)) return { isBrowserTask: false };
  if (DISALLOWED_ACTION.test(text)) {
    return { isBrowserTask: true, allowed: false, reason: 'This local browser agent is read-only. It cannot submit forms, sign in for you, apply, purchase, publish, send, or change website data.' };
  }
  if (matches.length !== 1) {
    return { isBrowserTask: true, allowed: false, reason: 'One HTTPS page URL is required per browser task.' };
  }
  const rawUrl = matches[0].replace(/[),.;!?]+$/g, '');
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return { isBrowserTask: true, allowed: false, reason: 'The page URL is invalid.' }; }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || isPrivateAddress(parsed.hostname)) {
    return { isBrowserTask: true, allowed: false, reason: 'Only public HTTPS pages are allowed. Local, private-network, credential-bearing and non-HTTPS URLs are blocked.' };
  }
  parsed.hash = '';
  return {
    isBrowserTask: true,
    allowed: false,
    reason: 'Browser-agent navigation is temporarily disabled until DNS resolution, redirect validation and private-network egress protections are enforced for every request.'
  };
}

module.exports = { classifyReadOnlyBrowserTask, isPrivateAddress };
