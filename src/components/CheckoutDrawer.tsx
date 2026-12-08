import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculatePackUnitPrice,
  calculatePayoutBreakdown,
  FREE_DELIVERY_THRESHOLD_INR,
  GST_RATE,
  LOCAL_DELIVERY_FEE_INR,
} from '../data/seedCatalog.ts';
import type {
  BuyerSegment,
  CartItem,
  CustomerDetails,
  OrderRecord,
  PaymentIntentResponse,
  PaymentMethod,
  Product,
} from '../types.ts';
import {
  detectCardBrand,
  formatCardNumberDisplay,
  formatInr,
  formatPackWeight,
  isValidLuhn,
} from '../utils/formatters.ts';

interface CheckoutDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQuantity: (
    productId: string,
    packGrams: number,
    delta: number,
    acceptedBidId?: string,
  ) => void;
  onRemoveItem: (productId: string, packGrams: number, acceptedBidId?: string) => void;
  onOrderConfirmed: (order: OrderRecord) => void;
  onViewOrderTracking: (orderCode: string) => void;
}

type CheckoutStep = 'bag' | 'delivery' | 'payment' | 'receipt';

const BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Bank of India',
  'Punjab National Bank (PNB)',
];

export function CheckoutDrawer({
  isOpen,
  cart,
  products,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onOrderConfirmed,
  onViewOrderTracking,
}: CheckoutDrawerProps) {
  const [step, setStep] = useState<CheckoutStep>('bag');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [customer, setCustomer] = useState<CustomerDetails>({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    city: 'Ranchi',
    pincode: '834001',
    buyerSegment: 'household',
  });

  const [paymentIntent, setPaymentIntent] = useState<PaymentIntentResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');

  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);

  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!isOpen) return null;

  const resolvedItems = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const matchedBid = item.acceptedBidId
        ? (product.bids ?? []).find((b) => b.id === item.acceptedBidId)
        : undefined;
      const unitPrice = matchedBid
        ? matchedBid.offeredUnitPrice
        : item.negotiatedUnitPrice ??
          calculatePackUnitPrice(product.pricePerKg, item.packGrams, product.pricingUnit);
      const lineTotal = unitPrice * item.quantity;
      const payout = calculatePayoutBreakdown(product, lineTotal);
      return {
        ...item,
        product,
        matchedBid,
        unitPrice,
        lineTotal,
        farmerShare: payout.farmerShareAmount,
        dropshipMargin: payout.dropshipMarginAmount,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const farmerPreviewTotal = resolvedItems.reduce((sum, item) => sum + item.farmerShare, 0);
  const dropshipPreviewTotal = resolvedItems.reduce((sum, item) => sum + item.dropshipMargin, 0);
  const deliveryFee =
    subtotal === 0 ? 0 : subtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : LOCAL_DELIVERY_FEE_INR;
  const gstAmount = Math.round(subtotal * GST_RATE);
  const estimatedTotal = subtotal + deliveryFee + gstAmount;
  const remainingForFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - subtotal);

  const handleClose = () => {
    setErrorMessage(null);
    if (step === 'receipt') {
      setStep('bag');
      setConfirmedOrder(null);
      setPaymentIntent(null);
    }
    onClose();
  };

  const handleCreatePaymentIntent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer,
          items: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Could not initialize secure checkout.');
        return;
      }
      setPaymentIntent(data as PaymentIntentResponse);
      setStep('payment');
    } catch {
      setErrorMessage('Network error while connecting to checkout server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentIntent) return;
    setErrorMessage(null);

    const payload: Record<string, string> = {
      intentId: paymentIntent.intentId,
      method: paymentMethod,
    };

    if (paymentMethod === 'upi') {
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiId.trim())) {
        setErrorMessage('Enter a valid UPI ID such as yourname@okaxis or mobile@ybl.');
        return;
      }
      payload.upiId = upiId.trim();
    } else if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (!isValidLuhn(digits)) {
        setErrorMessage('Card number failed validation. Check digits and retry.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
        setErrorMessage('Enter card expiry in MM/YY format.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setErrorMessage('Enter a valid 3 or 4 digit security code.');
        return;
      }
      if (cardHolder.trim().length < 2) {
        setErrorMessage('Enter the cardholder name.');
        return;
      }
      payload.cardBrand = detectCardBrand(digits);
      payload.cardLast4 = digits.slice(-4);
    } else if (paymentMethod === 'netbanking') {
      payload.bankName = selectedBank;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Payment authorization failed. Please retry.');
        return;
      }

      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');

      const order = data.order as OrderRecord;
      setConfirmedOrder(order);
      onOrderConfirmed(order);
      setStep('receipt');
    } catch {
      setErrorMessage('Unable to complete payment verification. Check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Secure Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
          <div className="flex items-center gap-3">
            {(step === 'delivery' || step === 'payment') && (
              <button
                type="button"
                aria-label="Go back"
                onClick={() => {
                  setErrorMessage(null);
                  setStep(step === 'payment' ? 'delivery' : 'bag');
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                {step === 'bag' && 'Shopping Bag'}
                {step === 'delivery' && 'Local Delivery Details'}
                {step === 'payment' && 'Secure Payment'}
                {step === 'receipt' && 'Order Confirmed'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {step === 'bag' && `${resolvedItems.length} harvest line item(s)`}
                {step === 'delivery' && 'Step 2 of 3 · Direct from Ranchi Hub'}
                {step === 'payment' && 'Step 3 of 3 · Server-verified total'}
                {step === 'receipt' && 'Verified transaction & split payout logged'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close drawer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs font-medium text-[var(--danger-text)]"
            >
              {errorMessage}
            </div>
          )}

          {/* STEP 1: BAG */}
          {step === 'bag' && (
            <>
              {resolvedItems.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    Your bag is empty
                  </p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Add solar-dried vegetables, herbs, or pressed craft petals directly from farmers
                    and dropship sellers to begin checkout.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-6 rounded-lg bg-[var(--solid)] px-5 py-2.5 text-sm font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"
                  >
                    Browse Marketplace
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                      <Truck className="h-4 w-4 text-[var(--positive)]" aria-hidden="true" />
                      {remainingForFreeDelivery === 0 ? (
                        <span className="font-medium">
                          Free local Ranchi hub delivery unlocked on this order.
                        </span>
                      ) : (
                        <span>
                          Add{' '}
                          <strong className="font-mono tabular-nums">
                            {formatInr(remainingForFreeDelivery)}
                          </strong>{' '}
                          more for free local delivery (threshold{' '}
                          {formatInr(FREE_DELIVERY_THRESHOLD_INR)}).
                        </span>
                      )}
                    </div>
                  </div>

                  <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {resolvedItems.map((entry) => (
                      <li
                        key={`${entry.productId}-${entry.packGrams}-${entry.acceptedBidId ?? 'std'}`}
                        className="p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                              {entry.product.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                              {formatPackWeight(entry.packGrams)} · {entry.product.storefrontName}
                              {entry.product.fulfillmentType === 'dropship' ? ' · Dropship' : ''}
                              {entry.acceptedBidId ? (
                                <span className="font-medium text-[var(--positive)]">
                                  {' · '}Accepted Bid
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.product.title}`}
                            onClick={() =>
                              onRemoveItem(entry.productId, entry.packGrams, entry.acceptedBidId)
                            }
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          {entry.acceptedBidId ? (
                            <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                              Qty {entry.quantity} · Locked Offer ({formatInr(entry.unitPrice)} ea)
                            </span>
                          ) : (
                            <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)]">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  onUpdateQuantity(
                                    entry.productId,
                                    entry.packGrams,
                                    -1,
                                    entry.acceptedBidId,
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                                {entry.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() =>
                                  onUpdateQuantity(
                                    entry.productId,
                                    entry.packGrams,
                                    1,
                                    entry.acceptedBidId,
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          <div className="text-right">
                            <p className="font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                              {formatInr(entry.lineTotal)}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--positive)] tabular-nums">
                              {formatInr(entry.farmerShare)} direct to creator/SHG
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm">
                    <div className="space-y-2 text-xs text-[var(--text-secondary)] tabular-nums">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {formatInr(subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Local Dispatch</span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {deliveryFee === 0 ? 'Free' : formatInr(deliveryFee)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>GST (5% Food &amp; Craft Goods)</span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {formatInr(gstAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-3">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Estimated Total
                      </span>
                      <span className="font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                        {formatInr(estimatedTotal)}
                      </span>
                    </div>

                    <p className="mt-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--positive)]">
                      Direct settlement:{' '}
                      <strong className="font-mono tabular-nums">
                        {formatInr(farmerPreviewTotal)}
                      </strong>{' '}
                      to farmers/SHGs
                      {dropshipPreviewTotal > 0 && (
                        <>
                          {' '}
                          +{' '}
                          <strong className="font-mono text-[var(--accent-text)] tabular-nums">
                            {formatInr(dropshipPreviewTotal)}
                          </strong>{' '}
                          to dropship sellers
                        </>
                      )}
                      .
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 2: DELIVERY */}
          {step === 'delivery' && (
            <form id="delivery-form" onSubmit={handleCreatePaymentIntent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)]">
                  Buyer Type
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'household', label: 'Home Pantry' },
                      { id: 'kitchen_b2b', label: 'Kitchen / B2B' },
                      { id: 'craft_artisan', label: 'Craft Studio' },
                    ] as { id: BuyerSegment; label: string }[]
                  ).map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setCustomer((c) => ({ ...c, buyerSegment: seg.id }))}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        customer.buyerSegment === seg.id
                          ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="chk-name"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Full Name
                </label>
                <input
                  id="chk-name"
                  required
                  type="text"
                  value={customer.fullName}
                  onChange={(e) => setCustomer((c) => ({ ...c, fullName: e.target.value }))}
                  placeholder="e.g., Priya Singh"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="chk-phone"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="chk-phone"
                    required
                    type="tel"
                    value={customer.phone}
                    onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                    placeholder="+91 98350 00000"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chk-email"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Receipt Email (Optional)
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    value={customer.email}
                    onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value }))}
                    placeholder="name@example.in"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="chk-address"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Street Address &amp; Landmark
                </label>
                <textarea
                  id="chk-address"
                  required
                  rows={2}
                  value={customer.address}
                  onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))}
                  placeholder="House/Shop no., Road, Locality"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="chk-city"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    City / District
                  </label>
                  <input
                    id="chk-city"
                    required
                    type="text"
                    value={customer.city}
                    onChange={(e) => setCustomer((c) => ({ ...c, city: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chk-pin"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    6-Digit PIN Code
                  </label>
                  <input
                    id="chk-pin"
                    required
                    type="text"
                    maxLength={6}
                    value={customer.pincode}
                    onChange={(e) =>
                      setCustomer((c) => ({ ...c, pincode: e.target.value.replace(/\D/g, '') }))
                    }
                    placeholder="834001"
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>
            </form>
          )}

          {/* STEP 3: INTEGRATED SECURE PAYMENT */}
          {step === 'payment' && paymentIntent && (
            <form id="payment-form" onSubmit={handleConfirmPayment} className="space-y-5">
              <div className="rounded-xl border border-[var(--hero-border)] bg-[var(--hero-bg)] p-4 text-[var(--hero-text)]">
                <div className="flex items-center justify-between text-xs text-[var(--hero-subtext)]">
                  <span>Server-Verified Payable Amount</span>
                  <span className="font-mono tabular-nums">
                    {paymentIntent.intentId.slice(0, 14)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatInr(paymentIntent.totalAmount)}
                </p>
                <p className="mt-1.5 text-xs text-[var(--hero-subtext)] tabular-nums">
                  Includes {formatInr(paymentIntent.gstAmount)} GST ·{' '}
                  {paymentIntent.deliveryFee === 0
                    ? 'Free local delivery'
                    : `${formatInr(paymentIntent.deliveryFee)} local dispatch`}{' '}
                  ·{' '}
                  <span className="text-[var(--hero-accent)]">
                    {formatInr(paymentIntent.farmerDirectPayoutTotal)} to sellers
                  </span>
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Choose Payment Method
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'upi', label: 'UPI Instant', icon: Smartphone },
                    { id: 'card', label: 'Credit / Debit Card', icon: CreditCard },
                    { id: 'netbanking', label: 'NetBanking', icon: Landmark },
                    { id: 'cod', label: 'Cash on Delivery', icon: Truck },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setErrorMessage(null);
                          setPaymentMethod(m.id as PaymentMethod);
                        }}
                        className={`flex items-center gap-2 rounded-lg border px-3.5 py-3 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[var(--solid)] bg-[var(--solid)] text-[var(--solid-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'upi' && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <label
                    htmlFor="pay-upi"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    UPI ID (GPay, PhonePe, Paytm, BHIM)
                  </label>
                  <input
                    id="pay-upi"
                    required
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    {['@okaxis', '@okhdfcbank', '@ybl', '@sbi'].map((suffix) => (
                      <button
                        key={suffix}
                        type="button"
                        onClick={() => {
                          const base = upiId.split('@')[0] || 'ranchi.buyer';
                          setUpiId(`${base}${suffix}`);
                        }}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                      >
                        {suffix}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {paymentMethod === 'card' && (
                <div className="space-y-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="pay-card"
                        className="text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Card Number
                      </label>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {cardNumber.replace(/\D/g, '').length >= 4
                          ? detectCardBrand(cardNumber)
                          : 'Visa · Mastercard · RuPay'}
                      </span>
                    </div>
                    <input
                      id="pay-card"
                      required
                      inputMode="numeric"
                      autoComplete="cc-number"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumberDisplay(e.target.value))}
                      placeholder="4242 4242 4242 4242"
                      className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pay-exp"
                        className="block text-xs font-semibold text-[var(--text-primary)]"
                      >
                        Expiry (MM/YY)
                      </label>
                      <input
                        id="pay-exp"
                        required
                        maxLength={5}
                        autoComplete="cc-exp"
                        value={cardExpiry}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d/]/g, '');
                          if (raw.length === 2 && !raw.includes('/') && cardExpiry.length === 1) {
                            setCardExpiry(`${raw}/`);
                          } else {
                            setCardExpiry(raw.slice(0, 5));
                          }
                        }}
                        placeholder="08/29"
                        className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-cvv"
                        className="block text-xs font-semibold text-[var(--text-primary)]"
                      >
                        CVV
                      </label>
                      <input
                        id="pay-cvv"
                        required
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        autoComplete="cc-csc"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="•••"
                        className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pay-holder"
                      className="block text-xs font-semibold text-[var(--text-primary)]"
                    >
                      Name on Card
                    </label>
                    <input
                      id="pay-holder"
                      required
                      type="text"
                      autoComplete="cc-name"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="PRIYA SINGH"
                      className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'netbanking' && (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                  <label
                    htmlFor="pay-bank"
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Select Bank for Direct Debit
                  </label>
                  <select
                    id="pay-bank"
                    value={selectedBank}
                    onChange={(e) => setSelectedBank(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  >
                    {BANKS.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {paymentMethod === 'cod' && (
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Cash or UPI on Delivery — Ranchi Local Dispatch
                  </p>
                  <p>
                    Total payable at delivery:{' '}
                    <strong className="font-mono text-[var(--text-primary)] tabular-nums">
                      {formatInr(paymentIntent.totalAmount)}
                    </strong>{' '}
                    (Free delivery threshold: {formatInr(paymentIntent.freeDeliveryThreshold)})
                  </p>
                  <p className="border-t border-[var(--border-subtle)] pt-2 text-[var(--text-primary)]">
                    Delivering to: <strong>{customer.fullName}</strong> · {customer.phone} ·{' '}
                    {customer.address}, {customer.city} {customer.pincode}
                  </p>
                </div>
              )}

              <p className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--positive)]" aria-hidden="true" />
                <span>
                  Card numbers and CVV are validated locally and tokenized before dispatch. Pricing
                  and split payouts are verified on the server with HMAC-SHA256 receipt signing.
                </span>
              </p>
            </form>
          )}

          {/* STEP 4: RECEIPT */}
          {step === 'receipt' && confirmedOrder && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2.5 text-[var(--positive)]">
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-display text-lg font-bold text-[var(--text-primary)]">
                      Order {confirmedOrder.orderCode} Confirmed
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Preparing fresh-sealed shipment at Ranchi Solar Hub
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
                  <div>
                    <dt className="text-[var(--text-muted)]">Payment Reference</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {confirmedOrder.paymentReference}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Method</dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-primary)]">
                      {confirmedOrder.paymentInstrumentSummary}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Total Paid</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatInr(confirmedOrder.totalAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">Verification Digest</dt>
                    <dd className="mt-0.5 font-mono text-[var(--text-secondary)]">
                      {confirmedOrder.signatureDigest}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Automatic Split Settlement Ledger
                </p>
                <ul className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                  {confirmedOrder.items.map((item, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-3 py-2.5">
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          {item.title} ({formatPackWeight(item.packGrams)} × {item.quantity})
                        </p>
                        <p className="text-[var(--text-muted)]">
                          {item.sellerName} · {item.storefrontName}
                          {item.fulfillmentType === 'dropship' && item.supplierHubName
                            ? ` (Dropship via ${item.supplierHubName})`
                            : ''}
                          {item.acceptedBidId ? ' · Accepted Bid' : ''}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-[var(--positive)]">
                          +{formatInr(item.farmerShareAmount)} farm
                        </p>
                        {item.dropshipMarginAmount > 0 && (
                          <p className="text-[11px] font-semibold text-[var(--accent-text)]">
                            +{formatInr(item.dropshipMarginAmount)} seller
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-3 text-xs font-semibold text-[var(--text-primary)]">
                  <div className="flex items-center justify-between">
                    <span>Total Direct Farmer / SHG Payout</span>
                    <span className="font-mono text-sm text-[var(--positive)] tabular-nums">
                      {formatInr(confirmedOrder.farmerDirectPayoutTotal)}
                    </span>
                  </div>
                  {confirmedOrder.dropshipSellerPayoutTotal > 0 && (
                    <div className="flex items-center justify-between">
                      <span>Total Dropship Seller Margin</span>
                      <span className="font-mono text-sm text-[var(--accent-text)] tabular-nums">
                        {formatInr(confirmedOrder.dropshipSellerPayoutTotal)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer CTA */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
          {step === 'bag' && resolvedItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setStep('delivery');
              }}
              className="w-full rounded-lg bg-[var(--accent)] px-5 py-3.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              Proceed to Delivery · {formatInr(estimatedTotal)}
            </button>
          )}

          {step === 'delivery' && (
            <button
              type="submit"
              form="delivery-form"
              disabled={submitting}
              className="w-full rounded-lg bg-[var(--solid)] px-5 py-3.5 text-sm font-semibold text-[var(--solid-ink)] transition-colors hover:bg-[var(--solid-hover)] disabled:opacity-60"
            >
              {submitting ? 'Verifying Inventory & Totals...' : 'Continue to Secure Payment'}
            </button>
          )}

          {step === 'payment' && paymentIntent && (
            <button
              type="submit"
              form="payment-form"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {submitting
                ? 'Authorizing Payment...'
                : paymentMethod === 'cod'
                  ? `Confirm COD Order · ${formatInr(paymentIntent.totalAmount)}`
                  : `Pay Securely · ${formatInr(paymentIntent.totalAmount)}`}
            </button>
          )}

          {step === 'receipt' && confirmedOrder && (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  const code = confirmedOrder.orderCode;
                  handleClose();
                  onViewOrderTracking(code);
                }}
                className="flex-1 rounded-lg bg-[var(--solid)] px-4 py-3 text-sm font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 rounded-lg border border-[var(--border-strong)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Continue Shopping
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
