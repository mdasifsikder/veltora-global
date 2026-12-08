'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'veltora_privacy_choice';
const CHOICES = new Set(['all', 'analytics', 'necessary']);

function applyConsent(choice) {
  const analytics = choice === 'all' || choice === 'analytics' ? 'granted' : 'denied';
  const advertising = choice === 'all' ? 'granted' : 'denied';
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'update', {
    analytics_storage: analytics,
    ad_storage: advertising,
    ad_user_data: advertising,
    ad_personalization: advertising,
    functionality_storage: 'granted',
    security_storage: 'granted',
  });
  window.dataLayer.push({ event: 'veltora_consent_updated', consent_choice: choice });
  window.dispatchEvent(new Event('veltora-consent-updated'));
}

export default function ConsentManager() {
  const [choice, setChoice] = useState('unknown');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (CHOICES.has(saved)) {
        setChoice(saved);
        applyConsent(saved);
      } else {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }

    const openSettings = () => setOpen(true);
    window.addEventListener('veltora-open-consent', openSettings);
    return () => window.removeEventListener('veltora-open-consent', openSettings);
  }, []);

  function save(nextChoice) {
    try { localStorage.setItem(STORAGE_KEY, nextChoice); } catch {}
    applyConsent(nextChoice);
    setChoice(nextChoice);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-3 left-3 z-[60] rounded-full border border-slate-300 bg-white/95 px-3 py-2 text-[11px] font-semibold text-slate-700 shadow-lg backdrop-blur hover:bg-white"
        aria-label="Open cookie and privacy preferences"
      >
        Cookie settings
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="veltora-consent-title"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl sm:inset-x-5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="veltora-consent-title" className="text-sm font-extrabold">Your privacy choices</h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Veltora uses essential storage to remember this choice. With your permission, Google Analytics can measure site use and advertising tags may help show relevant Veltora products on other sites. You can change your choice any time.
          </p>
          <a href="/privacy" className="mt-2 inline-block text-xs font-semibold text-blue-700 underline">Read our Privacy Policy</a>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => save('all')} className="rounded-lg bg-slate-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800">Accept all</button>
        <button type="button" onClick={() => save('analytics')} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50">Analytics only</button>
        <button type="button" onClick={() => save('necessary')} className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50">Reject optional</button>
      </div>
      <p className="mt-3 text-[10px] leading-4 text-slate-500">Advertising personalization is off unless you choose Accept all. Availability of personalized ads also depends on the advertising provider and local consent requirements.</p>
    </section>
  );
}
