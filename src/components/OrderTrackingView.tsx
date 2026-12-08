import { CheckCircle2, PackageCheck, Search, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OrderRecord } from '../types.ts';
import { formatDateShort, formatInr, formatPackWeight } from '../utils/formatters.ts';

interface OrderTrackingViewProps {
  initialOrderCode?: string | null;
  recentSessionOrders: OrderRecord[];
}

export function OrderTrackingView({
  initialOrderCode,
  recentSessionOrders,
}: OrderTrackingViewProps) {
  const [queryCode, setQueryCode] = useState(initialOrderCode || 'DE-2026-1001');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lookupOrder = async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setErrorMsg(data.error || 'Order not found.');
        return;
      }
      setOrder(data.order as OrderRecord);
    } catch {
      setErrorMsg('Unable to reach order verification server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const code = initialOrderCode || 'DE-2026-1001';
    setQueryCode(code);
    void lookupOrder(code);
  }, [initialOrderCode]);

  const stageIndex = order
    ? order.status === 'dispatched'
      ? 2
      : order.status === 'packing'
        ? 1
        : 0
    : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-6 py-12 pb-20">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <p className="text-xs font-medium text-[var(--accent-text)]">
          Order Verification &amp; Payout Receipt
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[var(--text-primary)]">
          Track Dispatch &amp; Split Settlement
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Enter your CraftLoom Order ID to verify payment authorization, packing status, and exact
          payouts routed to makers and dropship sellers.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupOrder(queryCode);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <label className="relative flex-1">
            <span className="sr-only">Order ID</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryCode}
              onChange={(e) => setQueryCode(e.target.value)}
              placeholder="DE-2026-1001"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pr-4 pl-10 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[var(--solid)] px-6 py-2.5 text-sm font-semibold text-[var(--solid-ink)] transition-colors hover:bg-[var(--solid-hover)] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? 'Checking...' : 'Verify Order'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>Sample orders:</span>
          {['DE-2026-1001', 'DE-2026-1002', ...recentSessionOrders.map((o) => o.orderCode)]
            .filter((code, idx, arr) => arr.indexOf(code) === idx)
            .slice(0, 5)
            .map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setQueryCode(code);
                  void lookupOrder(code);
                }}
                className="font-mono font-medium text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-[var(--accent-text)]"
              >
                {code}
              </button>
            ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-5 py-4 text-sm text-[var(--danger-text)]"
        >
          {errorMsg}
        </div>
      )}

      {order && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-xs text-[var(--accent-text)] tabular-nums">
                  Order {order.orderCode} · Placed {formatDateShort(order.createdAt)}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
                  {order.status === 'dispatched'
                    ? 'Dispatched for Local Delivery'
                    : order.status === 'packing'
                      ? 'Graded & Sealing at Ranchi Hub'
                      : 'Confirmed — Preparing Shipment'}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {formatInr(order.totalAmount)}
                </p>
                <p className="text-xs text-[var(--positive)]">
                  {order.paymentStatus === 'paid'
                    ? `Paid via ${order.paymentInstrumentSummary}`
                    : 'Confirmed · Cash on Delivery'}
                </p>
              </div>
            </div>

            {/* Dispatch Steps */}
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                { label: 'Order & Payment Verified', icon: CheckCircle2 },
                { label: 'Moisture-Sealed at Hub', icon: PackageCheck },
                { label: 'Out for Local Delivery', icon: Truck },
              ].map((s, idx) => {
                const Icon = s.icon;
                const reached = idx <= stageIndex;
                return (
                  <li
                    key={s.label}
                    className={`flex items-center gap-3 rounded-xl border p-4 ${
                      reached
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)] opacity-60'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        reached ? 'text-[var(--positive)]' : 'text-[var(--text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold">{s.label}</span>
                  </li>
                );
              })}
            </ol>

            {/* Itemized Receipt & Split Settlement Table */}
            <div className="mt-8">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                Itemized Receipt &amp; Transparent Split Settlement
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2.5 pr-4">Item</th>
                      <th className="px-3 py-2.5">Seller &amp; Fulfillment</th>
                      <th className="px-3 py-2.5 text-right">Line Total</th>
                      <th className="py-2.5 pl-3 text-right">Settlement Split</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {order.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[var(--text-primary)]">{item.title}</p>
                          <p className="text-[var(--text-muted)] tabular-nums">
                            {formatPackWeight(item.packGrams)} × {item.quantity} (
                            {formatInr(item.unitPrice)} each)
                            {item.acceptedBidId ? ' · Accepted Bid' : ''}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[var(--text-secondary)]">
                          <p className="font-medium text-[var(--text-primary)]">
                            {item.sellerName} · {item.storefrontName}
                          </p>
                          <p className="text-[var(--text-muted)]">
                            {item.fulfillmentType === 'dropship' && item.supplierHubName
                              ? `Dropship via ${item.supplierHubName}`
                              : 'Direct Farm Dispatch'}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatInr(item.lineTotal)}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums">
                          <p className="font-semibold text-[var(--positive)]">
                            {formatInr(item.farmerShareAmount)} farm
                          </p>
                          {item.dropshipMarginAmount > 0 && (
                            <p className="text-[11px] font-semibold text-[var(--accent-text)]">
                              {formatInr(item.dropshipMarginAmount)} dropship
                            </p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--text-secondary)] sm:flex-row">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Delivery Destination</p>
                <p className="mt-1">
                  {order.customer.fullName} · {order.customer.address}, {order.customer.city}{' '}
                  {order.customer.pincode}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] sm:justify-end">
                  <ShieldCheck className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
                  Payment Ref {order.paymentReference}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                  HMAC Digest: {order.signatureDigest}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
