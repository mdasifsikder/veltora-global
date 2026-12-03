'use client';
import { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';

const NAMES = ['Sarah', 'James', 'Aiko', 'Lucas', 'Fatima', 'Daniel', 'Emma', 'Rahim', 'Sofia', 'Chen'];
const CITIES = ['London', 'New York', 'Tokyo', 'Berlin', 'Dubai', 'Sydney', 'Toronto', 'Paris', 'Singapore', 'São Paulo'];
const PRODUCTS = ['Wireless Earbuds', 'Luxury Watch', 'Denim Jeans', 'LED Pendant Lamp', 'AI Productivity Suite', 'Bluetooth Speaker'];

export default function LiveOrderTicker() {
  const [msg, setMsg] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hideTimer;
    const show = () => {
      const name = NAMES[Math.floor(Math.random() * NAMES.length)];
      const city = CITIES[Math.floor(Math.random() * CITIES.length)];
      const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
      const mins = Math.floor(2 + Math.random() * 50);
      setMsg(`${name} from ${city} just ordered ${product} • ${mins} min ago`);
      setVisible(true);
      hideTimer = setTimeout(() => setVisible(false), 6000);
    };
    const first = setTimeout(show, 4000);
    const interval = setInterval(show, 16000);
    return () => { clearTimeout(first); clearInterval(interval); clearTimeout(hideTimer); };
  }, []);

  if (!msg) return null;
  return (
    <div
      className={`fixed bottom-4 left-4 z-40 bg-white border shadow-lg rounded-full pl-3 pr-4 py-2 flex items-center gap-2 text-xs transition-all duration-500 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
        <ShoppingBag className="w-3.5 h-3.5" />
      </span>
      <span className="font-semibold text-slate-700">{msg}</span>
    </div>
  );
}