'use client';
import { ShieldCheck, RotateCcw, Globe2, BadgeCheck } from 'lucide-react';

export function TrustBadges({ compact = false }) {
  const items = [
    { icon: ShieldCheck, label: '256-Bit SSL Encrypted' },
    { icon: RotateCcw, label: '30-Day Money-Back Guarantee' },
    { icon: Globe2, label: 'Insured Express Shipping to 180+ Countries' },
    { icon: BadgeCheck, label: 'Verified Buyer Protection' }
  ];
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${compact ? 'text-[10px]' : 'text-xs'}`}>
      {items.map(({ icon: Icon, label }) => (
        <span key={label} className="flex items-center gap-1 text-emerald-300 font-semibold">
          <Icon className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} /> {label}
        </span>
      ))}
    </div>
  );
}

export function TrustStrip() {
  return (
    <div className="bg-emerald-900 text-white">
      <div className="max-w-5xl mx-auto px-4 py-1.5">
        <TrustBadges compact />
      </div>
    </div>
  );
}

export default TrustStrip;