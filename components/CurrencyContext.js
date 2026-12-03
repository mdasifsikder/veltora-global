'use client';
import { createContext, useContext, useState } from 'react';

const RATES = { USD: 1, EUR: 0.92, GBP: 0.79, CAD: 1.36 };
const SYMBOLS = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$' };

const Ctx = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState('USD');
  return (
    <Ctx.Provider value={{ currency, setCurrency, rates: RATES, symbols: SYMBOLS }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(Ctx);
  if (!ctx) return { currency: 'USD', setCurrency: () => {}, rates: RATES, symbols: SYMBOLS };
  return ctx;
}

export function formatPrice(usd, currency) {
  const rate = RATES[currency] || 1;
  const value = usd * rate;
  return `${SYMBOLS[currency] || '$'}${value.toFixed(2)}`;
}

export function CurrencySwitcher({ dark = true }) {
  const { currency, setCurrency } = useCurrency();
  return (
    <select
      value={currency}
      onChange={(e) => setCurrency(e.target.value)}
      aria-label="Currency"
      className={`text-xs font-bold rounded-full px-2 py-1 outline-none cursor-pointer ${
        dark ? 'bg-slate-800 text-white' : 'bg-white border text-slate-900'
      }`}
    >
      {Object.keys(RATES).map((c) => (
        <option key={c} value={c} className="text-slate-900">
          {c} {SYMBOLS[c]}
        </option>
      ))}
    </select>
  );
}