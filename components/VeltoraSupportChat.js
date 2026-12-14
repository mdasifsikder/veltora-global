'use client';

import { useEffect, useRef, useState } from 'react';

const STARTER = {
  role: 'assistant',
  content: 'Hello! Welcome to Veltora Global. I can help with product discovery, seller information and how affiliate shopping works. What would you like to know?',
};

export default function VeltoraSupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([STARTER]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, messages, busy]);

  async function sendMessage(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy || text.length > 1200) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/support-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(-9).map(({ role, content }) => ({ role, content })) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Support chat is temporarily unavailable.');
      setMessages((current) => [...current, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err.message || 'Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Close Veltora support chat' : 'Chat with Veltora support'}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-[70] flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white shadow-xl ring-1 ring-slate-200 transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-blue-200"
      >
        <img src="/veltora-global-logo.svg" alt="" className="h-10 w-10 object-contain" />
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Veltora Global support chat"
          className="fixed bottom-24 right-4 z-[70] flex h-[min( min(640px, calc(100dvh-8rem)), 540px)] max-h-[calc(100dvh-7rem)] w-[min( calc(100vw-2rem), 380px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:right-5"
        >
          <header className="flex items-center gap-3 bg-[#102b63] px-4 py-3 text-white">
            <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white">
              <img src="/veltora-global-logo.svg" alt="Veltora Global" className="h-8 w-8 object-contain" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Veltora Support</p>
              <p className="text-[11px] text-blue-100">Product discovery & shopping help</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-xl leading-none hover:bg-white/10" aria-label="Close chat">×</button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <p className={message.role === 'user'
                  ? 'max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#2457e6] px-3 py-2 text-sm leading-5 text-white'
                  : 'max-w-[92%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-md border border-slate-200 bg-white px-3 py-2 text-sm leading-5 text-slate-800'}>
                  {message.content}
                </p>
              </div>
            ))}
            {busy && <p className="text-xs text-slate-500">Veltora Support is typing…</p>}
            {error && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>}
            <div ref={endRef} />
          </div>

          <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-3">
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor="veltora-support-message">Your message</label>
              <textarea
                id="veltora-support-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event); } }}
                maxLength={1200}
                rows={2}
                placeholder="Type your message…"
                className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <button type="submit" disabled={busy || !input.trim()} className="rounded-xl bg-[#f07819] px-4 py-3 text-sm font-bold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50">Send</button>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-slate-500">Veltora is an independent discovery platform. Purchases and payments are completed with the seller.</p>
          </form>
        </section>
      )}
    </>
  );
}
