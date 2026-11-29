'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function AdminDashboard() {
  const [pass, setPass] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState('');
  const [orders, setOrders] = useState([]);
  const [leads, setLeads] = useState([]);
  const [logs, setLogs] = useState([]);
  const [dbStatus, setDbStatus] = useState('Checking...');

  useEffect(() => {
    if (!auth) return;
    async function loadAll() {
      const { data: oData, error: oErr } = await supabase
        .from('orders').select('*').order('created_at', { ascending: false });
      if (oErr) { setDbStatus('Error: ' + oErr.message); }
      else { setDbStatus('Connected (Supabase Live)'); setOrders(oData || []); }
      const { data: lData } = await supabase.from('customers_leads').select('*');
      setLeads(lData || []);
      const { data: gData } = await supabase.from('agent_logs').select('*').limit(10);
      setLogs(gData || []);
    }
    loadAll();
  }, [auth]);
