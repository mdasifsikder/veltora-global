'use client';

import { useState } from 'react';

export default function ProductUpdatesSignup() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!consent || busy) return;
    setBusy(true);
    setStatus('');
    const website = String(new FormData(event.currentTarget).get('website') || '');
    try {
      const response = await fetch('/api/marketing-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consent, website }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Signup failed.');
      setStatus(data.message || 'Your request was saved.');
      setEmail('');
      setConsent(false);
    } catch (error) {
      setStatus(error.message || 'Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="product-updates-title" className="border-t border-slate-800 bg-slate-900 px-5 py-10 text-white">
      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[1fr_1fr] md:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-300">Stay in the loop</p>
          <h2 id="product-updates-title" className="mt-2 text-2xl font-black">Hear about new finds.</h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-slate-300">
            Optionally subscribe to Veltora product announcements. This is separate from buying, checkout and order processing. Your subscription stays inactive until email verification is available.
          </p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="product-updates-email" className="sr-only">Email address</label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="product-updates-email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="Your email address"
              className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-800 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-400 focus:border-blue-400"
            />
            <button disabled={!consent || busy} className="rounded-xl bg-blue-500 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
              {busy ? 'Saving…' : 'Keep me updated'}
            </button>
          </div>
          <label className="flex items-start gap-2 text-xs leading-5 text-slate-300">
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-1" />
            <span>I agree that Veltora may email me about new products and collection updates. This is optional, separate from any purchase, and I can withdraw consent. Read the <a href="/privacy" className="underline">Privacy Policy</a>.</span>
          </label>
          {status && <p role="status" aria-live="polite" className="text-xs text-blue-200">{status}</p>}
          <p className="text-[10px] leading-4 text-slate-400">Your request is stored as pending confirmation. No marketing email will be sent until a working verification and unsubscribe process is enabled.</p>
        </form>
      </div>
    </section>
  );
}
