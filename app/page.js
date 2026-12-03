'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { CurrencyProvider, useCurrency, CurrencySwitcher, formatPrice } from '../components/CurrencyContext';
import { TrustStrip, TrustBadges } from '../components/TrustBar';
import LiveOrderTicker from '../components/LiveOrderTicker';
import AdBanner from '../components/AdBanner';
import {
  ShoppingBag, X, Sparkles, Package,
  Star, Trash2, CheckCircle2, Search, Camera, CreditCard, ShieldCheck
} from 'lucide-react';

const CATS = [
  'All',
  'Fashion & Shirts',
  'Tech Gadgets',
  'Watches & Luxury',
  'Home & Lifestyle',
  'Software & AI'
];

const FALLBACK_IMG =
  'https://images.pexels.com/photos/3921817/pexels-photo-3921817.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';

const getProductImg = (p) => {
  const imgUrl = p.image_url || p.image || p.thumbnail || p.img;
  if (imgUrl && typeof imgUrl === 'string' && (imgUrl.startsWith('http') || imgUrl.startsWith('data:image'))) {
    return imgUrl;
  }
  return FALLBACK_IMG;
};

function StarRow({ rating }) {
  const full = Math.round(Number(rating) || 5);
  return (
    <div className="flex items-center gap-0.5 text-amber-400 text-xs mb-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= full ? 'fill-amber-400' : 'text-slate-300'}`} />
      ))}
    </div>
  );
}

function StoreFront() {
  const { currency } = useCurrency();
  const [allItems, setAllItems] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cust, setCust] = useState({
    name: '', email: '', country: '', address: '',
    payment: 'Global Credit / Debit Card'
  });
  const [receipt, setReceipt] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [trxId, setTrxId] = useState('');

  const [paySettings, setPaySettings] = useState({});
  useEffect(() => {
    supabase.from('payment_settings').select('key,value').then(({ data }) => {
      if (data) {
        const map = {};
        data.forEach((row) => { map[row.key] = row.value; });
        setPaySettings(map);
      }
    });
  }, []);

  useEffect(() => {
    supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          setAllItems(data);
          setItems(data);
        }
        setLoading(false);
      });
  }, []);

  const list = items.filter((p) => {
    if (cat === 'All') return true;
    return (p.category || '').toLowerCase() === cat.toLowerCase();
  });

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!q.trim()) {
      setItems(allItems);
      return;
    }
    setCat('All');
    const localMatch = allItems.filter((p) =>
      (p.title || '').toLowerCase().includes(q.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(q.toLowerCase())
    );
    if (localMatch.length > 0) {
      setItems(localMatch);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q })
      });
      const data = await res.json();
      if (data.products && data.products.length > 0) {
        setItems(data.products);
      }
    } catch {}
    setSearching(false);
  };

  const handleImageSearch = (e) => {
    const file = e.target.files && e.target.files.item(0);
    if (!file) return;
    setSearching(true);
    setCat('All');
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const base64 = ev.target.result.split(',')[1];
        const res = await fetch('/api/smart-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType: file.type })
        });
        const data = await res.json();
        if (data.products && data.products.length > 0) {
          setItems(data.products);
        }
      } catch {}
      setSearching(false);
    };
    reader.readAsDataURL(file);
  };

  const buyProduct = (p) => {
    setCart([...cart, p]);
    setCartOpen(true);
  };

  const removeCart = (idx) => {
    setCart(cart.filter((_, i) => i !== idx));
  };

  const total = cart.reduce((acc, item) => acc + Number(item.selling_price || 0), 0);

  const submitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0 || placing) return;
    const needsTrx = cust.payment.startsWith('bKash') || cust.payment.startsWith('Nagad') || cust.payment.startsWith('Bank');
    if (needsTrx && !trxId.trim()) return;
    setPlacing(true);
    const trackingCode = 'VLT-' + Math.floor(10000 + Math.random() * 90000);
    for (const p of cart) {
      await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: p, customer: { ...cust, currency }, trackingCode, trxId })
      });
    }
    setReceipt({ code: trackingCode, total: total.toFixed(2) });
    setCart([]);
    setTrxId('');
    setPlacing(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TrustStrip />
      <header className="bg-slate-900 text-white p-4 sticky top-0 z-40 shadow-md">
        <div className="max-w-5xl mx-auto flex justify-between items-center gap-2">
          <span
            onClick={() => { setCat('All'); setQ(''); setItems(allItems); }}
            className="font-black text-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="text-amber-400 w-5 h-5" />
            VELTORA <span className="text-amber-400">GLOBAL</span>
          </span>
          <div className="flex gap-2 items-center">
            <CurrencySwitcher dark />
            <a href="/track" className="bg-slate-800 px-3 py-1 rounded-full text-xs flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-amber-400" /> Track
            </a>
            <button onClick={() => setCartOpen(true)} className="bg-indigo-600 px-3 py-1 rounded-full text-xs flex items-center gap-1 font-bold">
              <ShoppingBag className="w-3.5 h-3.5" /> ({cart.length})
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="max-w-5xl mx-auto mt-3 flex items-center bg-slate-800 rounded-full p-1 pl-4">
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              if (!e.target.value) setItems(allItems);
            }}
            placeholder="Search anything (English/বাংলা) or upload photo..."
            className="flex-1 bg-transparent text-xs text-white outline-none"
          />
          <label className="cursor-pointer bg-slate-700 p-1.5 rounded-full mr-1">
            <Camera className="w-4 h-4 text-amber-400" />
            <input type="file" accept="image/*" onChange={handleImageSearch} className="hidden" />
          </label>
          <button type="submit" className="bg-indigo-600 text-white px-3 py-1 rounded-full text-xs flex items-center gap-1 font-bold">
            <Search className="w-3.5 h-3.5" /> Search
          </button>
        </form>

        <div className="max-w-5xl mx-auto flex gap-2 overflow-x-auto mt-3 pb-1">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => { setCat(c); setQ(''); setItems(allItems); }}
              className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap font-bold ${
                cat === c ? 'bg-amber-400 text-black' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex-1 w-full">
        <AdBanner slot="homepage-top" className="mb-4 bg-white border rounded-xl p-3" label="Sponsored" />

        {loading || searching ? (
          <div className="bg-white border rounded-xl p-8 text-center">
            <p className="font-bold text-indigo-600 text-sm animate-pulse">
              {searching ? 'Searching Global Suppliers & Calculating Commission...' : 'Loading Live Products...'}
            </p>
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white border rounded-xl p-8 text-center text-sm text-slate-500">
            No products found in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {list.map((p) => {
              const isAffiliate = !!p.affiliate_url;
              return (
                <div key={p.id} className="bg-white rounded-xl border shadow-sm overflow-hidden flex flex-col">
                  <div className="relative">
                    <img
                      src={getProductImg(p)}
                      alt={p.title}
                      onError={(e) => { e.target.onerror = null; e.target.src = FALLBACK_IMG; }}
                      className="w-full h-48 object-cover bg-slate-100"
                    />
                    <span className="absolute top-2 left-2 bg-slate-900/80 text-white text-[10px] px-2 py-0.5 rounded-full">
                      {p.category || 'Trending'}
                    </span>
                    <span className="absolute top-2 right-2 bg-emerald-600/90 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                      Buyer Protection
                    </span>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 text-xs mb-1">
                        <StarRow rating={p.rating} />
                        <span className="text-slate-400 text-[10px]">
                          ({Number(p.rating || 4.7).toFixed(1)} • {p.review_count || 0} verified reviews)
                        </span>
                      </div>
                      <h2 className="font-bold text-sm text-slate-900">{p.title}</h2>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
                    </div>
                    <div className="mt-3 pt-2 border-t space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-black text-base text-slate-900">{formatPrice(Number(p.selling_price), currency)}</span>
                        {isAffiliate ? (
                          <a href={p.affiliate_url} target="_blank" rel="noreferrer sponsored"
                            className="bg-amber-400 text-black px-3.5 py-1.5 rounded-lg text-xs font-bold">
                            View at Partner
                          </a>
                        ) : (
                          <button onClick={() => buyProduct(p)} className="bg-slate-900 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
                            <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                          </button>
                        )}
                      </div>
                      <TrustBadges compact />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <AdBanner slot="homepage-bottom" className="mt-6 bg-white border rounded-xl p-3" label="Sponsored" />
      </main>

      {cartOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-4 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setCartOpen(false)} className="absolute right-3 top-3 text-slate-400">
              <X className="w-5 h-5" />
            </button>
            {receipt ? (
              <div className="text-center space-y-2 py-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <h3 className="font-black">Order Confirmed!</h3>
                <p className="text-xs bg-slate-100 p-2 rounded">Receipt / Tracking Code: <b>{receipt.code}</b></p>
                <p className="text-xs">Total Paid: ${receipt.total} (charged in USD)</p>
                <a href="/track" className="inline-block bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold">Track Order →</a>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-black text-sm">Secure Checkout</h3>
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                  <TrustBadges compact />
                </div>
                {cart.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs border-b pb-2">
                    <span className="font-medium">{item.title}</span>
                    <div className="flex gap-2 items-center">
                      <b>{formatPrice(Number(item.selling_price), currency)}</b>
                      <button onClick={() => removeCart(idx)}><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>
                    </div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <form onSubmit={submitOrder} className="space-y-2 pt-2">
                    <input required placeholder="Full Name" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, name: e.target.value })} />
                    <input required type="email" placeholder="Email Address" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                    <input required placeholder="Country" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, country: e.target.value })} />
                    <input required placeholder="Full Shipping Address" className="w-full border p-2 rounded text-xs" onChange={(e) => setCust({ ...cust, address: e.target.value })} />
                    <div className="border p-2 rounded text-xs bg-slate-50 flex items-center justify-between">
                      <span className="flex items-center gap-1 font-bold text-slate-700"><CreditCard className="w-3.5 h-3.5 text-indigo-600" /> Payment</span>
                      <select
                        className="bg-transparent font-bold text-indigo-600 outline-none"
                        value={cust.payment}
                        onChange={(e) => { setCust({ ...cust, payment: e.target.value }); setTrxId(''); }}
                      >
                        {['Global Credit / Debit Card (Payoneer)', 'PayPal / Payoneer', 'Apple Pay / Google Pay', 'Crypto / USDT',
                          'bKash (Bangladesh)', 'Nagad (Bangladesh)', 'Bank Transfer (Bangladesh)'
                        ].map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </div>
                    {cust.payment.startsWith('bKash') && paySettings.bkash_number && (
                      <div className="bg-pink-50 border border-pink-200 rounded-lg p-2.5 text-[11px] space-y-1.5">
                        <p className="font-bold text-pink-700">Send {formatPrice(total, 'USD')} to bKash:</p>
                        <p className="font-black text-pink-900 text-sm select-all">{paySettings.bkash_number}</p>
                        <input required placeholder="Enter bKash Transaction ID (TrxID)" value={trxId}
                          onChange={(e) => setTrxId(e.target.value)}
                          className="w-full border border-pink-300 p-1.5 rounded text-xs outline-none" />
                      </div>
                    )}
                    {cust.payment.startsWith('Nagad') && paySettings.nagad_number && (
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-2.5 text-[11px] space-y-1.5">
                        <p className="font-bold text-orange-700">Send {formatPrice(total, 'USD')} to Nagad:</p>
                        <p className="font-black text-orange-900 text-sm select-all">{paySettings.nagad_number}</p>
                        <input required placeholder="Enter Nagad Transaction ID (TrxID)" value={trxId}
                          onChange={(e) => setTrxId(e.target.value)}
                          className="w-full border border-orange-300 p-1.5 rounded text-xs outline-none" />
                      </div>
                    )}
                    {cust.payment.startsWith('Bank') && paySettings.bank_account && (
                      <div className="bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-[11px] space-y-1.5">
                        <p className="font-bold text-sky-700">Bank Transfer details:</p>
                        <p className="text-sky-900 whitespace-pre-line select-all">{paySettings.bank_account}</p>
                        <input required placeholder="Enter Bank Reference / Slip Number" value={trxId}
                          onChange={(e) => setTrxId(e.target.value)}
                          className="w-full border border-sky-300 p-1.5 rounded text-xs outline-none" />
                      </div>
                    )}
                    {cust.payment.startsWith('Crypto') && paySettings.usdt_wallet && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-[11px] space-y-1.5">
                        <p className="font-bold text-emerald-700">Send USDT to:</p>
                        <p className="text-emerald-900 break-all select-all">{paySettings.usdt_wallet}</p>
                      </div>
                    )}
                    {(cust.payment.includes('Payoneer') || cust.payment.includes('Global Credit')) && paySettings.payoneer_link && (
                      <a href={paySettings.payoneer_link} target="_blank" rel="noreferrer"
                        className="block text-center bg-slate-900 text-white py-2 rounded-lg text-xs font-bold">
                        Pay {formatPrice(total, 'USD')} via Payoneer →
                      </a>
                    )}
                    <button disabled={placing} className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-bold text-xs shadow flex items-center justify-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      {placing ? 'Processing Securely...' : `Complete Order • ${formatPrice(total, currency)}`}
                    </button>
                    <p className="text-[10px] text-slate-400 text-center">
                      Prices shown in {currency}. Checkout is processed and charged in USD.
                    </p>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <footer className="bg-slate-900 text-slate-400 text-xs p-6 mt-8">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="font-black text-white mb-2">VELTORA GLOBAL</p>
              <p className="text-[11px] leading-relaxed">World-class automated global marketplace. Verified suppliers, insured shipping, buyer protection on every order.</p>
            </div>
            <div>
              <p className="font-bold text-white mb-2">Customer Care</p>
              <div className="flex flex-col gap-1.5">
                <a href="/policies#shipping">Shipping Policy</a>
                <a href="/policies#refund">Refund & Returns</a>
                <a href="/policies#privacy">Privacy Policy</a>
                <a href="/policies#terms">Terms of Service</a>
              </div>
            </div>
            <div>
              <p className="font-bold text-white mb-2">About & Support</p>
              <div className="flex flex-col gap-1.5">
                <a href="/policies#about">About Veltora</a>
                <a href="mailto:support@veltora.global">support@veltora.global</a>
                <a href="/track">Track Your Order</a>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-3">
            <TrustBadges compact />
            <p className="mt-2 text-[10px]">© {new Date().getFullYear()} Veltora Global. All rights reserved.</p>
          </div>
        </div>
      </footer>

      <LiveOrderTicker />
    </div>
  );
}

export default function HomePage() {
  return (
    <CurrencyProvider>
      <StoreFront />
    </CurrencyProvider>
  );
}