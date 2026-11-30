'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, Play, X, Sparkles, Package, Search
} from 'lucide-react';

const CATS = ['All', 'Fashion & Shirts', 'Tech Gadgets', 'Home'];
const INIT = [
  {
    id: '1',
    title: 'Luxury Cotton Slim Shirt',
    description: 'Wrinkle-free Italian weave cotton shirt.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 24.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '2',
    title: 'Smart Neck Massager Pro',
    description: 'Cordless heated deep-tissue relief.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 34.99,
    image_url: 'https://unsplash.com',
    video_url: 'https://mixkit.co'
  },
  {
    id: '3',
    title: 'Mini 4K Pocket Projector',
    description: '120-inch smart cinema anywhere.',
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
  const [sel, setSel] = useState(null);
  const [vid, setVid] = useState(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackEmail, setTrackEmail] = useState('');
  const [myOrders, setMyOrders] = useState([]);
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

  async function doOrder(e) {
    e.preventDefault();
    const orderCode = 'VLT-' + Math.floor(1000 + Math.random() * 9000);
    const r = await fetch('/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: sel, customer: cust })
    });
    if (r.ok) {
      setReceipt({
        code: orderCode,
        item: sel.title,
        price: sel.selling_price,
        email: cust.email
      });
    }
  }

  async function checkTrack(e) {
    e.preventDefault();
    const { data } = await supabase.from('orders')
      .select('*')
      .eq('customer_email', trackEmail.trim())
      .order('created_at', { ascending: false });
    setMyOrders(data || []);
  }
