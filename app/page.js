'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import {
  ShoppingBag, MessageCircle, X, Sparkles
} from 'lucide-react';

const CATS = [
  'All', 'Fashion & Shirts', 'Tech Gadgets', 'Home'
];
const INIT = [
  {
    id: '1',
    title: 'Luxury Cotton Slim Shirt',
    description: 'Wrinkle-free global bestseller.',
    category: 'Fashion & Shirts',
    supplier_price: 18,
    selling_price: 24.99,
    image_url: 'https://pollinations.ai'
  },
  {
    id: '2',
    title: 'Smart Neck Massager Pro',
    description: 'Cordless heated relief gadget.',
    category: 'Tech Gadgets',
    supplier_price: 22,
    selling_price: 34.99,
    image_url: 'https://pollinations.ai'
  },
  {
    id: '3',
    title: 'Mini 4K Pocket Projector',
    description: '120-inch smart cinema anywhere.',
    category: 'Tech Gadgets',
    supplier_price: 45,
    selling_price: 64.99,
    image_url: 'https://pollinations.ai'
  }
];

export default function HomePage() {
  const [items, setItems] = useState(INIT);
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [cust, setCust] = useState({
    name: '', email: '', country: '', address: ''
  });
  const [ok, setOk] = useState(false);
  const [chat, setChat] = useState(false);
  const [txt, setTxt] = useState('');
  const [msgs, setMsgs] = useState([
    { r: 'b', t: 'Welcome to Veltora Global!' }
  ]);

  useEffect(() => {
    supabase.from('products').select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data?.length) setItems([...data, ...INIT]);
      });
  }, []);

  const list = items.filter(
    (p) => (cat === 'All' || p.category === cat) &&
           (!q || p.title.toLowerCase()
             .includes(q.toLowerCase()))
  );
