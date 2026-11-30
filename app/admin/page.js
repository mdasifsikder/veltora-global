'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function RealPhotoAdmin() {
  const [pass, setPass] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [logs, setLogs] = useState([]);
  const [editId, setEditId] = useState(null);
  const [prod, setProd] = useState({
    title: '', description: '', category: 'Tech Gadgets',
    supplier_price: '', selling_price: '', image_url: ''
  });
  const [msg, setMsg] = useState('');

  async function login(e) {
    e.preventDefault();
    const r = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pass })
    });
    if (r.ok) { setAuth(true); setErr(''); }
    else { setErr('Access Denied!'); }
  }

  async function loadAll() {
    const { data: p } = await supabase.from('products')
      .select('*').order('created_at', { ascending: false });
    setProducts(p || []);
    const { data: o } = await supabase.from('orders')
      .select('*').order('created_at', { ascending: false });
    setOrders(o || []);
    const { data: l } = await supabase.from('agent_logs')
      .select('*').order('created_at', { ascending: false }).limit(10);
    setLogs(l || []);
  }

  useEffect(() => { if (auth) loadAll(); }, [auth]);

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 700;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setProd((prev) => ({ ...prev, image_url: compressed }));
        setMsg('Original Photo Attached!');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function saveProduct(e) {
    e.preventDefault();
    if (!prod.image_url.trim()) {
      setMsg('Please upload an original photo or paste image URL!');
      return;
    }
    const payload = {
      title: prod.title,
      description: prod.description || 'Original verified product with worldwide shipping.',
      category: prod.category,
      supplier_price: Number(prod.supplier_price),
      selling_price: Number(prod.selling_price),
      image_url: prod.image_url.trim()
    };

    if (editId) {
      await supabase.from('products').update(payload).eq('id', editId);
      setMsg('Product Updated with Original Photo!');
      setEditId(null);
    } else {
      await supabase.from('products').insert([payload]);
      setMsg('Published Live with Exact Original Photo!');
    }
    setProd({
      title: '', description: '', category: 'Tech Gadgets',
      supplier_price: '', selling_price: '', image_url: ''
    });
    loadAll();
    setTimeout(() => setMsg(''), 3000);
  }

  function startEdit(item) {
    setEditId(item.id);
    setProd({
      title: item.title,
      description: item.description || '',
      category: item.category || 'Tech Gadgets',
      supplier_price: item.supplier_price,
      selling_price: item.selling_price,
      image_url: item.image_url || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteProduct(id) {
    await supabase.from('products').delete().eq('id', id);
    setMsg('Deleted!');
    loadAll();
    setTimeout(() => setMsg(''), 2000);
  }

  async function updateOrderStatus(id, st) {
    await supabase.from('orders').update({ status: st }).eq('id', id);
    loadAll();
  }
