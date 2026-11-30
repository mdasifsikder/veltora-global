'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, Play, X, Sparkles, Package,
  Star, Plus, Trash2, CheckCircle2, Search, Camera
} from 'lucide-react';

const CATS = ['All', 'Fashion & Shirts', 'Tech Gadgets', 'Home'];
const INIT = [
  {
    id: '1',
    title: 'Milanese Oxford Slim-Fit Shirt',
    description: 'Wrinkle-free 100% cotton dress shirt.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 24.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '2',
    title: 'ThermaPulse Smart Neck Massager',
    description: 'Cordless heated deep-tissue massager.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 34.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '3',
    title: 'LuminaBeam Mini 4K Projector',
    description: 'Portable 120-inch smart cinema.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 64.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  }
];

export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [vid, setVid] = useState(null);
  const [cust, setCust] = useState({ name: '', email: '', country: '', address: '' });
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

  async function handleTextSearch(e) {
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

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSearching(true);
    setQ('Photo Match');
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result.split(',');
      const r = await fetch('/api/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type })
      });
      const d = await r.json();
      if (d.products?.length) {
        setItems((prev) => [...d.products, ...prev]);
        setQ('');
        setCat('All');
      }
      setSearching(false);
    };
    reader.readAsDataURL(file);
  }

  function addToCart(p) {
    setCart((prev) => [...prev, p]);
    setCartOpen(true);
  }

  function removeFromCart(idx) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  const total = cart.reduce((s, p) => s + Number(p.selling_price || 0), 0);

  async function checkoutCart(e) {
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
