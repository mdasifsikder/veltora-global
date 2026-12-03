'use client';
import { useEffect, useRef } from 'react';

export default function AdBanner({ slot, className = '', label = 'Advertisement' }) {
  const adRef = useRef(null);
  const adsenseId = process.env.NEXT_PUBLIC_ADSENSE_ID;
  const monetagZone = process.env.NEXT_PUBLIC_MONETAG_ZONE_ID;
  const pushed = useRef(false);

  useEffect(() => {
    if (adsenseId && !pushed.current && adRef.current) {
      try {
        pushed.current = true;
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {}
    }
  }, [adsenseId]);

  if (!adsenseId && !monetagZone) return null;

  return (
    <div className={`ad-banner ${className}`} aria-label={label}>
      <span className="block text-[10px] text-slate-400 mb-1 text-center uppercase tracking-wide">{label}</span>
      {adsenseId ? (
        <ins
          ref={adRef}
          className="adsbygoogle block"
          style={{ display: 'block' }}
          data-ad-client={adsenseId}
          data-ad-slot={slot || 'auto'}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : monetagZone ? (
        <div
          ref={adRef}
          data-monetag-zone={monetagZone}
          className="min-h-[90px] bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-400"
        >
          Sponsored
        </div>
      ) : null}
    </div>
  );
}