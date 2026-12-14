import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderPlus, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { formatInr } from '@/lib/validation';
import type { MenuCategory, MenuItem } from '@/types/database';

export function MenuPage() {
  const { activeRestaurant } = useAuth();
  const { t, language } = useLanguage();

  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Category form
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameTa, setCatNameTa] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  // Item form
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemNameTa, setItemNameTa] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descTa, setDescTa] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [priceInr, setPriceInr] = useState('150');
  const [isVeg, setIsVeg] = useState(true);
  const [savingItem, setSavingItem] = useState(false);

  const loadMenu = useCallback(async () => {
    if (!activeRestaurant) {
      setCategories([]);
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [{ data: catData, error: catErr }, { data: itemData, error: itemErr }] =
        await Promise.all([
          supabase
            .from('menu_categories')
            .select('*')
            .eq('restaurant_id', activeRestaurant.id)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
          supabase
            .from('menu_items')
            .select('*')
            .eq('restaurant_id', activeRestaurant.id)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
        ]);

      if (catErr) setError(catErr.message);
      if (itemErr) setError(itemErr.message);
      setCategories(catData ?? []);
      setItems(itemData ?? []);
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    setSavingCat(true);
    setError(null);
    try {
      const { error: insErr } = await supabase.from('menu_categories').insert({
        restaurant_id: activeRestaurant.id,
        name_en: catNameEn.trim(),
        name_ta: catNameTa.trim(),
        sort_order: categories.length + 1,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setCatNameEn('');
      setCatNameTa('');
      await loadMenu();
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setError(null);
    const { error: delErr } = await supabase
      .from('menu_categories')
      .delete()
      .eq('id', categoryId);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadMenu();
  };

  const handleCreateItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    const numericInr = Number(priceInr);
    if (Number.isNaN(numericInr) || numericInr < 0) {
      setError('Enter a valid INR price.');
      return;
    }

    setSavingItem(true);
    setError(null);
    try {
      const { error: insErr } = await supabase.from('menu_items').insert({
        restaurant_id: activeRestaurant.id,
        category_id: itemCategoryId || null,
        name_en: itemNameEn.trim(),
        name_ta: itemNameTa.trim(),
        description_en: descEn.trim(),
        description_ta: descTa.trim(),
        image_url: imageUrl.trim(),
        price_paise: Math.round(numericInr * 100),
        is_veg: isVeg,
        is_available: true,
        sort_order: items.length + 1,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setItemNameEn('');
      setItemNameTa('');
      setDescEn('');
      setDescTa('');
      setImageUrl('');
      setPriceInr('150');
      await loadMenu();
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    setError(null);
    const { error: updErr } = await supabase
      .from('menu_items')
      .update({ is_available: !item.is_available })
      .eq('id', item.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await loadMenu();
  };

  const handleDeleteItem = async (itemId: string) => {
    setError(null);
    const { error: delErr } = await supabase.from('menu_items').delete().eq('id', itemId);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadMenu();
  };

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <DashboardShell mode="owner">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-bold text-slate-900">{t.menu.title}</h2>
          <p className="mt-1 text-xs text-slate-500">{t.menu.subtitle}</p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Category Creation */}
          <form
            onSubmit={handleCreateCategory}
            className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800 uppercase">
              <FolderPlus className="h-4 w-4 text-indigo-600" />
              <span>{t.menu.addCategory}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder={t.menu.categoryNameEn}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={catNameTa}
                onChange={(e) => setCatNameTa(e.target.value)}
                placeholder={t.menu.categoryNameTa}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingCat || !activeRestaurant}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingCat ? t.common.saving : t.menu.addCategory}
              </button>
            </div>

            {categories.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    <span>
                      {language === 'ta' && cat.name_ta ? cat.name_ta : cat.name_en}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(cat.id)}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label={`Remove category ${cat.name_en}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </form>

          {/* Menu Item Creation */}
          <form
            onSubmit={handleCreateItem}
            className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-800 uppercase">
              <Plus className="h-4 w-4 text-indigo-600" />
              <span>{t.menu.addItem}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                required
                value={itemNameEn}
                onChange={(e) => setItemNameEn(e.target.value)}
                placeholder={t.menu.itemNameEn}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={itemNameTa}
                onChange={(e) => setItemNameTa(e.target.value)}
                placeholder={t.menu.itemNameTa}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={itemCategoryId}
                onChange={(e) => setItemCategoryId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">{t.menu.uncategorized}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {language === 'ta' && cat.name_ta ? cat.name_ta : cat.name_en}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                placeholder={t.menu.descEn}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={descTa}
                onChange={(e) => setDescTa(e.target.value)}
                placeholder={t.menu.descTa}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={t.menu.imageUrl}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:col-span-2 lg:col-span-2"
              />
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  required
                  min="0"
                  step="0.5"
                  value={priceInr}
                  onChange={(e) => setPriceInr(e.target.value)}
                  placeholder={t.menu.priceInr}
                  className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={isVeg}
                    onChange={(e) => setIsVeg(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>{t.menu.vegOnly}</span>
                </label>
                <button
                  type="submit"
                  disabled={savingItem || !activeRestaurant}
                  className="ml-auto rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingItem ? t.common.saving : t.menu.addItem}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Menu Items Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Dish</th>
                  <th className="px-4 py-3 font-semibold">{t.menu.category}</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">{t.common.status}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      {t.common.loading}
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      {t.common.noData}
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const cat = item.category_id ? categoryMap.get(item.category_id) : undefined;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200/60 bg-[#FFFDF9] shadow-xs">
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.name_en}
                                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-110"
                                  loading="lazy"
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-slate-300" />
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900">{item.name_en}</p>
                              {item.name_ta && (
                                <p className="text-[11px] text-slate-500">{item.name_ta}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {cat
                            ? language === 'ta' && cat.name_ta
                              ? cat.name_ta
                              : cat.name_en
                            : t.menu.uncategorized}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              item.is_veg
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {item.is_veg ? t.menu.vegOnly : t.menu.nonVeg}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {formatInr(item.price_paise)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            value={item.is_available ? 'active' : 'suspended'}
                            label={item.is_available ? t.menu.available : t.menu.unavailable}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleAvailable(item)}
                              className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {item.is_available ? t.menu.unavailable : t.menu.available}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteItem(item.id)}
                              className="rounded border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              {t.common.delete}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
