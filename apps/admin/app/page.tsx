'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminOrder,
  ApiError,
  Stats,
  getOrders,
  getStats,
  getToken,
  retryOrder,
  signIn,
  signOut,
} from '../lib/api';

const STATUSES = [
  'pending_payment',
  'paid',
  'rendering',
  'fulfillment_failed',
  'submitted_to_provider',
  'in_production',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

const money = (cents: number, currency = 'usd') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

export default function AdminPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => setSignedIn(Boolean(getToken())), []);
  if (signedIn === null) return null;
  return signedIn ? (
    <Dashboard
      onSignOut={() => {
        signOut();
        setSignedIn(false);
      }}
    />
  ) : (
    <Login onDone={() => setSignedIn(true)} />
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <form
        className="bg-white shadow rounded-lg p-8 w-full max-w-sm space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await signIn(email, password);
            onDone();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Sign-in failed');
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="text-xl font-semibold">SnapPrint Pro admin</h1>
        <input
          className="w-full border rounded px-3 py-2"
          type="email"
          placeholder="Email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="w-full border rounded px-3 py-2"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full bg-blue-600 text-white rounded py-2 disabled:opacity-50" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [skip, setSkip] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, o] = await Promise.all([getStats(), getOrders(status, skip)]);
      setStats(s);
      setOrders(o.orders);
      setTotal(o.total);
      setError('');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return onSignOut();
      setError(err instanceof Error ? err.message : 'Could not load');
    }
  }, [status, skip, onSignOut]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const count = (s: string) => stats?.ordersByStatus[s] ?? 0;

  return (
    <main className="min-h-screen bg-gray-50 p-6 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">SnapPrint Pro admin</h1>
        <button className="text-sm text-gray-600 underline" onClick={onSignOut}>
          Sign out
        </button>
      </header>

      {error && <p className="text-red-600">{error}</p>}

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Tile label="Revenue (paid orders)" value={stats ? money(stats.revenueCents) : '…'} />
        <Tile label="Customers" value={stats ? String(stats.customers) : '…'} />
        <Tile label="Being printed or shipped" value={String(count('submitted_to_provider') + count('in_production') + count('shipped'))} />
        <Tile label="Need attention" value={String(count('fulfillment_failed'))} alert={count('fulfillment_failed') > 0} />
      </section>

      <section className="bg-white rounded-lg shadow">
        <div className="flex items-center gap-3 p-4 border-b">
          <h2 className="font-semibold mr-auto">Orders ({total})</h2>
          <select
            className="border rounded px-2 py-1 text-sm"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setSkip(0);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')} ({count(s)})
              </option>
            ))}
          </select>
        </div>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500">
            <tr>
              <th className="p-3"></th>
              <th className="p-3">Created</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Product</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <OrderRow key={o.id} order={o} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)} onChanged={load} />
            ))}
            {orders.length === 0 && (
              <tr>
                <td className="p-6 text-center text-gray-500" colSpan={6}>
                  No orders
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="flex justify-end gap-2 p-4">
          <button className="px-3 py-1 border rounded disabled:opacity-40" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - 25))}>
            Newer
          </button>
          <button className="px-3 py-1 border rounded disabled:opacity-40" disabled={skip + 25 >= total} onClick={() => setSkip(skip + 25)}>
            Older
          </button>
        </div>
      </section>
    </main>
  );
}

function Tile({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className={`rounded-lg shadow p-4 ${alert ? 'bg-red-50' : 'bg-white'}`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-2xl font-semibold ${alert ? 'text-red-700' : ''}`}>{value}</p>
    </div>
  );
}

function OrderRow({ order: o, open, onToggle, onChanged }: { order: AdminOrder; open: boolean; onToggle: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  return (
    <>
      <tr className="border-t hover:bg-gray-50 cursor-pointer" onClick={onToggle}>
        <td className="p-3 w-14">
          {o.design.previewUrl && <img src={o.design.previewUrl} alt="" className="w-10 h-10 object-cover rounded" />}
        </td>
        <td className="p-3">{new Date(o.createdAt).toLocaleString()}</td>
        <td className="p-3">
          {o.customer.name}
          <div className="text-gray-500">{o.customer.email}</div>
        </td>
        <td className="p-3">
          {o.productVariant.catalogItem.title} · {o.productVariant.title} × {o.quantity}
        </td>
        <td className="p-3">{money(o.totalCents, o.currency)}</td>
        <td className="p-3">
          <span className={`px-2 py-0.5 rounded text-xs ${o.status === 'fulfillment_failed' ? 'bg-red-100 text-red-800' : 'bg-gray-100'}`}>
            {o.status.replace(/_/g, ' ')}
          </span>
        </td>
      </tr>
      {open && (
        <tr className="bg-gray-50">
          <td colSpan={6} className="p-4 space-y-2">
            <p>
              <b>Order:</b> {o.id}
              {o.providerOrderId && (
                <>
                  {' '}
                  · <b>Print provider:</b> {o.providerOrderId}
                </>
              )}
              {o.trackingNumber && (
                <>
                  {' '}
                  · <b>Tracking:</b>{' '}
                  {o.trackingUrl ? (
                    <a className="underline" href={o.trackingUrl} target="_blank" rel="noreferrer">
                      {o.trackingNumber}
                    </a>
                  ) : (
                    o.trackingNumber
                  )}
                </>
              )}
            </p>
            {o.shippingSnapshot && (
              <p>
                <b>Ship to:</b> {o.shippingSnapshot.recipientName}, {o.shippingSnapshot.city} {o.shippingSnapshot.state},{' '}
                {o.shippingSnapshot.country}
              </p>
            )}
            {o.failureReason && <p className="text-red-700"><b>Problem:</b> {o.failureReason}</p>}
            {o.status === 'fulfillment_failed' && !o.providerOrderId && (
              <button
                className="px-3 py-1 bg-blue-600 text-white rounded disabled:opacity-50"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await retryOrder(o.id);
                    setMsg('Sent to printing again');
                    onChanged();
                  } catch (err) {
                    setMsg(err instanceof Error ? err.message : 'Retry failed');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Retry printing
              </button>
            )}
            {msg && <p className="text-sm">{msg}</p>}
            <ul className="text-xs text-gray-600">
              {o.events.map((e) => (
                <li key={e.id}>
                  {new Date(e.createdAt).toLocaleString()} · {e.type.replace(/_/g, ' ')}
                  {typeof e.payload.message === 'string' && ` · ${e.payload.message}`}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}
