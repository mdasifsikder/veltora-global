'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, X, Sparkles, Package,
  Star, Trash2, CheckCircle2, Search, Camera
} from 'lucide-react';

const CATS = [
  'All', 'Fashion & Shirts', 'Tech Gadgets',
  'Watches & Luxury', 'Home & Lifestyle', 'Software & AI'
];

const P1 = 'https://pexels.com';
const P2 = '?auto=compress&cs=tinysrgb&w=600';

const INIT = [
  {
    id: '1',
    title: 'Milanese Oxford Slim-Fit Shirt',
    description: 'Wrinkle-free 100% cotton luxury shirt.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 29.99,
    image_url: P1 + '297933/pexels-photo-297933.jpeg' + P2
  },
  {
    id: '2',
    title: 'ThermaPulse Smart Neck Massager',
    description: 'Cordless heated deep-tissue relief.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 39.99,
    image_url: P1 + '3757942/pexels-photo-3757942.jpeg' + P2
  },
  {
    id: '3',
    title: 'LuminaBeam Mini 4K Projector',
    description: 'Portable 120-inch smart cinema.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 69.99,
    image_url: P1 + '2774556/pexels-photo-2774556.jpeg' + P2
  },
  {
    id: '4',
    title: 'ChronoApex Titanium Smart Watch',
    description: 'AMOLED display, 14-day battery life.',
    category: 'Watches & Luxury',
    supplier_price: 35,
    selling_price: 59.99,
    image_url: P1 + '190819/pexels-photo-190819.jpeg' + P2
  }
];

export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cust, setCust] = useState({
    name: '', email: '', country: '', address: ''
  });
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    supabase.from('products').select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data?.length) setItems([...data, ...INIT]);
      });
  }, []);

  const list = items.filter(
    (p) => (cat === 'All' || p.category === cat) &&
           (!q || p.title.toLowerCase().includes(q.toLowerCase()))
  );

  async function handleSearch(e) {
    e.preventDefault();
    if (!q.trim() || list.length > 0) return;
    setSearching(true);
    const r = await fetch('/api/smart-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q })
    });
    const d = await r.json();
    if (d.products?.length) setItems((prev) => [...d.products, ...prev]);
    setSearching(false);
  }

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSearching(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',')[1];
      const r = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type })
      });
      const d = await r.json();
      if (d.products?.length) {
        setItems((prev) => [...d.products, ...prev]);
        setCat('All');
        setQ('');
      }
      setSearching(false);
    };
    reader.readAsDataURL(file);
  }

  function buyProduct(p) {
    setCart((prev) => [...prev, p]);
    setReceipt(null);
    setCartOpen(true);
  }

  function removeCart(idx) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  const total = cart.reduce((s, p) => s + Number(p.selling_price || 0), 0);

  async function submitOrder(e) {
    e.preventDefault();
    if (!cart.length) return;
    for (const p of cart) {
      await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product: p, customer: cust })
      });
    }
    setReceipt({
      code: 'VLT-' + Math.floor(10000 + Math.random() * 90000),
      total: total.toFixed(2)
    });
    setCart([]);
  }
