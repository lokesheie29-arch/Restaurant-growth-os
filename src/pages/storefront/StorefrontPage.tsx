import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChefHat,
  CreditCard,
  Globe2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/contexts/LanguageContext';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { StatusBadge } from '@/components/StatusBadge';
import { formatInr } from '@/lib/validation';
import type {
  PublicMenuItem,
  PublicMenuPayload,
  PublicOrderCreated,
  PublicOrderDetails,
  PublicStorefront,
} from '@/types/database';

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function StorefrontPage({ customDomain }: { customDomain?: string }) {
  const { slug } = useParams<{ slug: string }>();
  const { t, language, setLanguage } = useLanguage();

  const [storefront, setStorefront] = useState<PublicStorefront | null>(null);
  const [menu, setMenu] = useState<PublicMenuPayload>({ categories: [], items: [] });
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});

  // Customer checkout fields
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderType, setOrderType] = useState<'dine_in' | 'pickup' | 'delivery'>('dine_in');
  const [tableOrAddress, setTableOrAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'pay_at_counter'>(
    'pay_at_counter'
  );
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Placed order tracking
  const [activeOrderAuth, setActiveOrderAuth] = useState<{
    orderId: string;
    trackingToken: string;
  } | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<PublicOrderDetails | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadStorefrontAndMenu() {
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc('get_public_storefront', {
          p_slug: slug ?? undefined,
          p_domain: customDomain ?? undefined,
        });
        if (!mounted) return;
        if (error || !data || data.length === 0) {
          setStorefront(null);
          return;
        }

        const row = data[0];
        setStorefront(row);
        if (row.default_language === 'ta' || row.default_language === 'en') {
          setLanguage(row.default_language);
        }
        if (row.razorpay_enabled) {
          setPaymentMethod('razorpay');
        } else {
          setPaymentMethod('pay_at_counter');
        }

        const { data: menuJson } = await supabase.rpc('get_public_menu', {
          p_restaurant_id: row.id,
        });
        if (mounted && menuJson && typeof menuJson === 'object') {
          const parsed = menuJson as unknown as PublicMenuPayload;
          setMenu({
            categories: Array.isArray(parsed.categories) ? parsed.categories : [],
            items: Array.isArray(parsed.items) ? parsed.items : [],
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadStorefrontAndMenu();
    return () => {
      mounted = false;
    };
  }, [slug, customDomain, setLanguage]);

  const refreshOrderStatus = useCallback(
    async (auth: { orderId: string; trackingToken: string }) => {
      const { data } = await supabase.rpc('get_public_order_status', {
        p_order_id: auth.orderId,
        p_tracking_token: auth.trackingToken,
      });
      if (data && typeof data === 'object') {
        setTrackedOrder(data as unknown as PublicOrderDetails);
      }
    },
    []
  );

  const itemMap = useMemo(
    () => new Map<string, PublicMenuItem>(menu.items.map((i) => [i.id, i])),
    [menu.items]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.items.filter((item) => {
      if (selectedCategory !== 'all' && item.category_id !== selectedCategory) return false;
      if (vegOnly && !item.is_veg) return false;
      if (q) {
        const hay = `${item.name_en} ${item.name_ta} ${item.description_en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menu.items, selectedCategory, vegOnly, searchQuery]);

  const cartLines = useMemo(() => {
    const lines: { item: PublicMenuItem; quantity: number; lineTotalPaise: number }[] = [];
    for (const [id, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const item = itemMap.get(id);
      if (!item) continue;
      lines.push({ item, quantity: qty, lineTotalPaise: item.price_paise * qty });
    }
    return lines;
  }, [cart, itemMap]);

  const subtotalPaise = useMemo(
    () => cartLines.reduce((sum, l) => sum + l.lineTotalPaise, 0),
    [cartLines]
  );
  const taxPaise = Math.round(subtotalPaise * 0.05);
  const totalPaise = subtotalPaise + taxPaise;

  const adjustQty = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(99, (prev[itemId] ?? 0) + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!storefront || cartLines.length === 0) return;

    setOrderError(null);
    setPlacing(true);
    try {
      const itemsPayload = cartLines.map((l) => ({
        menu_item_id: l.item.id,
        quantity: l.quantity,
      }));

      if (paymentMethod === 'pay_at_counter') {
        const { data, error } = await supabase.rpc('create_customer_order', {
          p_restaurant_id: storefront.id,
          p_customer_name: customerName.trim(),
          p_customer_phone: customerPhone.trim(),
          p_order_type: orderType,
          p_table_or_address: tableOrAddress.trim(),
          p_notes: notes.trim(),
          p_payment_method: 'pay_at_counter',
          p_items: itemsPayload,
        });

        if (error || !data) {
          setOrderError(error?.message || 'Unable to place order.');
          return;
        }

        const created = data as unknown as PublicOrderCreated;
        const auth = { orderId: created.order_id, trackingToken: created.tracking_token };
        setActiveOrderAuth(auth);
        setCart({});
        await refreshOrderStatus(auth);
        return;
      }

      // Razorpay Direct-to-Restaurant Checkout flow via Vercel API
      const res = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: storefront.id,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          orderType,
          tableOrAddress: tableOrAddress.trim(),
          notes: notes.trim(),
          items: itemsPayload,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        orderId?: string;
        orderNumber?: string;
        trackingToken?: string;
        razorpayOrderId?: string;
        razorpayKeyId?: string;
        amountPaise?: number;
        currency?: string;
      };

      if (!res.ok || !payload.razorpayOrderId || !payload.razorpayKeyId || !payload.orderId || !payload.trackingToken) {
        setOrderError(payload.error || 'Could not initialize Razorpay checkout.');
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setOrderError('Failed to load Razorpay Checkout script.');
        return;
      }

      const auth = { orderId: payload.orderId, trackingToken: payload.trackingToken };
      const rzp = new window.Razorpay({
        key: payload.razorpayKeyId,
        amount: payload.amountPaise,
        currency: payload.currency || 'INR',
        name: storefront.name,
        description: `Order ${payload.orderNumber}`,
        order_id: payload.razorpayOrderId,
        prefill: {
          name: customerName.trim(),
          contact: customerPhone.trim(),
        },
        handler: async (response: RazorpayCheckoutResponse) => {
          const verifyRes = await fetch('/api/razorpay/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: auth.orderId,
              trackingToken: auth.trackingToken,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          if (!verifyRes.ok) {
            const errJson = (await verifyRes.json()) as { error?: string };
            setOrderError(errJson.error || 'Payment signature verification failed.');
            return;
          }
          setActiveOrderAuth(auth);
          setCart({});
          await refreshOrderStatus(auth);
        },
        modal: {
          ondismiss: () => {
            setPlacing(false);
          },
        },
      });
      rzp.open();
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600 shadow-xs">
          {t.common.loading}
        </div>
      </div>
    );
  }

  if (!storefront) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <ChefHat className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {t.storefront.notFoundTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t.storefront.notFoundDesc}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {t.common.backHome}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-900">{storefront.name}</p>
              <p className="text-[11px] text-slate-500">/{storefront.slug}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitch compact />
            <Link
              to="/"
              className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
            >
              {t.brand.name}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Restaurant Hero Summary */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.storefront.badge}</span>
            </span>
            {storefront.razorpay_enabled && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                <CreditCard className="h-3.5 w-3.5" />
                <span>Razorpay Online Ordering</span>
              </span>
            )}
          </div>

          <h1 className="font-display mt-4 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {storefront.name}
          </h1>
          {storefront.description && (
            <p className="mt-2 max-w-2xl text-sm text-slate-600">{storefront.description}</p>
          )}

          <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Utensils className="h-3.5 w-3.5 text-indigo-600" />
              <span>{storefront.cuisine_type || 'Multi-Cuisine'}</span>
            </span>
            {(storefront.city || storefront.state) && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                <span>
                  {[storefront.city, storefront.state, storefront.country]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Globe2 className="h-3.5 w-3.5 text-indigo-600" />
              <span>{storefront.primary_domain || `/r/${storefront.slug}`}</span>
            </span>
          </div>
        </section>

        {/* Active Order Tracking Card */}
        {trackedOrder && activeOrderAuth && (
          <section className="mt-6 rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {t.storefront.orderConfirmedTitle} — {trackedOrder.order_number}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {trackedOrder.customer_name} • {trackedOrder.order_type.replace('_', ' ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={trackedOrder.status} />
                <StatusBadge value={trackedOrder.payment_status} />
                <button
                  type="button"
                  onClick={() => void refreshOrderStatus(activeOrderAuth)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{t.common.refresh}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 px-4 py-2 text-xs">
              {trackedOrder.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between py-2">
                  <span>
                    {it.quantity}×{' '}
                    {language === 'ta' && it.item_name_ta ? it.item_name_ta : it.item_name_en}
                  </span>
                  <span className="font-semibold">{formatInr(it.line_total_paise)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-2 font-bold text-slate-900">
                <span>{t.storefront.total}</span>
                <span>{formatInr(trackedOrder.total_paise)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTrackedOrder(null);
                setActiveOrderAuth(null);
              }}
              className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {t.storefront.newOrderBtn}
            </button>
          </section>
        )}

        {/* Menu & Cart Grid */}
        {!storefront.accepting_orders ? (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm font-medium text-amber-900">
            {t.storefront.ordersPaused}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            {/* Menu Column */}
            <div className="space-y-4 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    {t.storefront.menuTitle}
                  </h2>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-52">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.storefront.searchMenu}
                        className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setVegOnly((v) => !v)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        vegOnly
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {t.storefront.vegFilter}
                    </button>
                  </div>
                </div>

                {/* Category Filter Tabs */}
                {menu.categories.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        selectedCategory === 'all'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {t.storefront.allCategories}
                    </button>
                    {menu.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          selectedCategory === cat.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {language === 'ta' && cat.name_ta ? cat.name_ta : cat.name_en}
                      </button>
                    ))}
                  </div>
                )}

                {/* Menu Items List */}
                {filteredItems.length === 0 ? (
                  <p className="mt-6 text-center text-sm text-slate-500">
                    {t.storefront.emptyMenu}
                  </p>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {filteredItems.map((item) => {
                      const qty = cart[item.id] ?? 0;
                      const title =
                        language === 'ta' && item.name_ta ? item.name_ta : item.name_en;
                      const desc =
                        language === 'ta' && item.description_ta
                          ? item.description_ta
                          : item.description_en;

                      return (
                        <div
                          key={item.id}
                          className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
                        >
                          <div>
                            {item.image_url && (
                              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-amber-100/70 bg-[#F7F3EC]">
                                <img
                                  src={item.image_url}
                                  alt={title}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  loading="lazy"
                                />
                                <span
                                  className={`absolute top-3 right-3 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase shadow-xs backdrop-blur-xs ${
                                    item.is_veg
                                      ? 'bg-emerald-50/95 text-emerald-700 ring-1 ring-emerald-600/30'
                                      : 'bg-rose-50/95 text-rose-700 ring-1 ring-rose-600/30'
                                  }`}
                                >
                                  {item.is_veg ? 'VEG' : 'NON-VEG'}
                                </span>
                              </div>
                            )}

                            <div className="p-4 pb-0">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                                {!item.image_url && (
                                  <span
                                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                      item.is_veg
                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/30'
                                        : 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/30'
                                    }`}
                                  >
                                    {item.is_veg ? 'VEG' : 'NON-VEG'}
                                  </span>
                                )}
                              </div>
                              {desc && <p className="mt-1 text-xs text-slate-500">{desc}</p>}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between px-4 pb-4">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {formatInr(item.price_paise)}
                            </span>

                            {qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => adjustQty(item.id, 1)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>{t.storefront.addToCart}</span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => adjustQty(item.id, -1)}
                                  className="text-indigo-700 hover:text-indigo-900"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="min-w-4 text-center text-xs font-bold text-indigo-900">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustQty(item.id, 1)}
                                  className="text-indigo-700 hover:text-indigo-900"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Cart & Checkout Column */}
            <div>
              <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <ShoppingBag className="h-5 w-5 text-indigo-600" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {t.storefront.cartTitle}
                  </h2>
                </div>

                {orderError && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {orderError}
                  </div>
                )}

                {cartLines.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    {t.storefront.emptyCart}
                  </p>
                ) : (
                  <form onSubmit={handlePlaceOrder} className="mt-4 space-y-4">
                    <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                      {cartLines.map(({ item, quantity, lineTotalPaise }) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-800">
                              {language === 'ta' && item.name_ta ? item.name_ta : item.name_en}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {quantity} × {formatInr(item.price_paise)}
                            </p>
                          </div>
                          <span className="font-semibold text-slate-900">
                            {formatInr(lineTotalPaise)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1 border-t border-slate-100 pt-3 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>{t.storefront.subtotal}</span>
                        <span>{formatInr(subtotalPaise)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>{t.storefront.gstTax}</span>
                        <span>{formatInr(taxPaise)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-bold text-slate-900">
                        <span>{t.storefront.total}</span>
                        <span>{formatInr(totalPaise)}</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-slate-100 pt-3">
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={t.storefront.customerName}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="tel"
                        required
                        minLength={6}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder={t.storefront.customerPhone}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />

                      <div className="grid grid-cols-3 gap-1.5">
                        {(['dine_in', 'pickup', 'delivery'] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setOrderType(type)}
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                              orderType === type
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {type === 'dine_in'
                              ? t.storefront.dineIn
                              : type === 'pickup'
                                ? t.storefront.pickup
                                : t.storefront.delivery}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={tableOrAddress}
                        onChange={(e) => setTableOrAddress(e.target.value)}
                        placeholder={t.storefront.tableOrAddress}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t.storefront.notes}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />

                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-semibold text-slate-600">
                          {t.storefront.paymentMethod}
                        </p>
                        {storefront.razorpay_enabled && (
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs">
                            <input
                              type="radio"
                              name="paymentMethod"
                              checked={paymentMethod === 'razorpay'}
                              onChange={() => setPaymentMethod('razorpay')}
                            />
                            <span>{t.storefront.payRazorpay}</span>
                          </label>
                        )}
                        {storefront.accept_pay_at_counter && (
                          <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs">
                            <input
                              type="radio"
                              name="paymentMethod"
                              checked={paymentMethod === 'pay_at_counter'}
                              onChange={() => setPaymentMethod('pay_at_counter')}
                            />
                            <span>{t.storefront.payAtCounter}</span>
                          </label>
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        placing ||
                        (!storefront.razorpay_enabled && !storefront.accept_pay_at_counter)
                      }
                      className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {placing
                        ? t.storefront.placingOrder
                        : `${t.storefront.placeOrder} • ${formatInr(totalPaise)}`}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
