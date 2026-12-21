'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { implementAPI, Implement } from '@/lib/api/implements';
import { implementCategoryAPI, ImplementCategory } from '@/lib/api/implementCategories';
import { equipmentBrandAPI, EquipmentBrand } from '@/lib/api/equipmentBrands';
import { implementFamilyAPI, ImplementFamily } from '@/lib/api/implementFamilies';
import { Plus, Search, Edit2, Trash2, Wrench, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import Pagination from '@/components/shared/Pagination';
import ImplementBulkImport from '@/components/admin/implement-bulk-import/implement-bulk-import';
import { toast } from '@/components/ui/toast';

type SortOption = 'newest' | 'priceLowHigh' | 'priceHighLow' | 'modelName';
type StatusFilter = '' | 'true' | 'false';

interface ImplementFilters {
  search: string;
  categoryId: string;
  brandId: string;
  familyId: string;
  usageType: string;
  status: StatusFilter;
  hpMin: string;
  hpMax: string;
  priceMin: string;
  priceMax: string;
  sortBy: SortOption;
}

const DEFAULT_FILTERS: ImplementFilters = {
  search: '',
  categoryId: '',
  brandId: '',
  familyId: '',
  usageType: '',
  status: '',
  hpMin: '',
  hpMax: '',
  priceMin: '',
  priceMax: '',
  sortBy: 'newest',
};

/** Same usage values the public implements page filters on. The backend matches usageType exactly. */
const USAGE_OPTIONS = ['Land Preparation', 'Tillage', 'Seeding & Planting', 'Harvesting'];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'Newest First' },
  { value: 'priceLowHigh', label: 'Price: Low to High' },
  { value: 'priceHighLow', label: 'Price: High to Low' },
  { value: 'modelName', label: 'Model Name A-Z' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

/** Filters that narrow the results. Sort order is not counted as a filter. */
const NARROWING_KEYS = (Object.keys(DEFAULT_FILTERS) as (keyof ImplementFilters)[]).filter(
  (key) => key !== 'sortBy',
);

/** Empty input becomes undefined so the param is omitted. Negative or non-numeric values are dropped too, since the backend rejects them. */
function toNonNegativeNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function isInvertedRange(min: string, max: string): boolean {
  const lo = toNonNegativeNumber(min);
  const hi = toNonNegativeNumber(max);
  return lo !== undefined && hi !== undefined && lo > hi;
}

const inputClass =
  'bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-3 py-2.5 text-sm font-bold focus:bg-background focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50';
const selectClass = `${inputClass} cursor-pointer [&>option]:bg-background`;
const labelClass = 'text-muted mb-1.5 block text-[11px] font-black tracking-wider uppercase';

/**
 * The list is left for the edit page and comes back on a fresh mount, so the listing state is kept in
 * sessionStorage and restored on mount. That covers saving, cancelling, the back arrow and browser back.
 */
const LIST_STATE_KEY = 'admin-implements-list-state';
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface ListState {
  filters: ImplementFilters;
  page: number;
  limit: number;
}

type TextFilterKey = Exclude<keyof ImplementFilters, 'status' | 'sortBy'>;

const isStatusFilter = (value: unknown): value is StatusFilter =>
  STATUS_OPTIONS.some((option) => option.value === value);
const isSortOption = (value: unknown): value is SortOption =>
  SORT_OPTIONS.some((option) => option.value === value);

/** Returns the saved listing state, or null when nothing usable is saved. Each value is validated; bad ones fall back to defaults. */
function readSavedListState(): ListState | null {
  try {
    const raw = window.sessionStorage.getItem(LIST_STATE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { filters?: unknown; page?: unknown; limit?: unknown };
    const savedFilters = (
      saved.filters && typeof saved.filters === 'object' ? saved.filters : {}
    ) as Partial<Record<keyof ImplementFilters, unknown>>;

    const text = (key: TextFilterKey): string =>
      typeof savedFilters[key] === 'string' ? (savedFilters[key] as string) : DEFAULT_FILTERS[key];

    const filters: ImplementFilters = {
      search: text('search'),
      categoryId: text('categoryId'),
      brandId: text('brandId'),
      familyId: text('familyId'),
      usageType: text('usageType'),
      status: isStatusFilter(savedFilters.status) ? savedFilters.status : '',
      hpMin: text('hpMin'),
      hpMax: text('hpMax'),
      priceMin: text('priceMin'),
      priceMax: text('priceMax'),
      sortBy: isSortOption(savedFilters.sortBy) ? savedFilters.sortBy : 'newest',
    };

    const page =
      typeof saved.page === 'number' && Number.isInteger(saved.page) && saved.page >= 1 ? saved.page : 1;
    const limit =
      typeof saved.limit === 'number' && PAGE_SIZE_OPTIONS.includes(saved.limit) ? saved.limit : 10;

    return { filters, page, limit };
  } catch {
    return null;
  }
}

interface FilterFieldProps {
  id: string;
  label: string;
  children: React.ReactNode;
}

function FilterField({ id, label, children }: FilterFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
    </div>
  );
}

export default function ImplementsPage() {
  const [implementsList, setImplementsList] = useState<Implement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ImplementFilters>(DEFAULT_FILTERS);
  /** Filter fields are hidden or shown with the toggle; they stay mounted so typed values are kept */
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  /** False until the saved listing state has been restored; nothing is fetched or saved before that */
  const [listStateReady, setListStateReady] = useState(false);

  const [categories, setCategories] = useState<ImplementCategory[]>([]);
  const [brands, setBrands] = useState<EquipmentBrand[]>([]);
  /** Families are stored with the brand they were loaded for, so a stale list is never shown after a brand change */
  const [familyOptions, setFamilyOptions] = useState<{ brandId: string; items: ImplementFamily[] }>({
    brandId: '',
    items: [],
  });
  const families = filters.brandId && familyOptions.brandId === filters.brandId ? familyOptions.items : [];

  /** Each fetch gets an id; only the newest response is applied, so slow older responses can't overwrite newer results. */
  const latestRequestId = useRef(0);

  const fetchImplements = useCallback(async () => {
    const requestId = ++latestRequestId.current;
    setLoading(true);
    try {
      const response = await implementAPI.getAllImplements({
        page,
        limit,
        search: filters.search.trim() || undefined,
        categoryId: toNonNegativeNumber(filters.categoryId),
        brandId: toNonNegativeNumber(filters.brandId),
        familyId: toNonNegativeNumber(filters.familyId),
        usageType: filters.usageType || undefined,
        isActive: filters.status || undefined,
        hpMin: toNonNegativeNumber(filters.hpMin),
        hpMax: toNonNegativeNumber(filters.hpMax),
        priceMin: toNonNegativeNumber(filters.priceMin),
        priceMax: toNonNegativeNumber(filters.priceMax),
        sortBy: filters.sortBy,
      });
      if (requestId !== latestRequestId.current) return;
      if (response.success) {
        const payload = response.data;
        setImplementsList(payload.data);
        setTotalPages(payload.pagination?.totalPages || 1);
        setTotalCount(payload.pagination?.total || 0);
      }
    } catch (error) {
      if (requestId === latestRequestId.current) {
        console.error('Failed to fetch implements', error);
      }
    } finally {
      if (requestId === latestRequestId.current) setLoading(false);
    }
  }, [filters, page, limit]);

  // Restore the listing state the admin had before opening an edit page. Runs once on mount, before the first fetch.
  useEffect(() => {
    const saved = readSavedListState();
    if (saved) {
      setFilters(saved.filters);
      setPage(saved.page);
      setLimit(saved.limit);
    }
    setListStateReady(true);
  }, []);

  // Keep the current listing state so it can be restored when the admin comes back to this page.
  useEffect(() => {
    if (!listStateReady) return;
    try {
      const state: ListState = { filters, page, limit };
      window.sessionStorage.setItem(LIST_STATE_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable (e.g. blocked): the listing still works, it just won't be restored
    }
  }, [listStateReady, filters, page, limit]);

  // Debounced so typing in the search and number inputs doesn't fire a request per keystroke.
  useEffect(() => {
    if (!listStateReady) return;
    const delayDebounceFn = setTimeout(() => {
      fetchImplements();
    }, 350);

    return () => clearTimeout(delayDebounceFn);
  }, [fetchImplements, listStateReady]);

  // Dropdown options. Categories use the flat active list; the paginated list would cap at 20.
  useEffect(() => {
    const loadFilterOptions = async () => {
      try {
        const [categoryRes, brandRes] = await Promise.all([
          implementCategoryAPI.getAllActiveCategoriesFlat(),
          equipmentBrandAPI.getAllEquipmentBrands({ limit: 100 }),
        ]);
        if (categoryRes.success) setCategories(categoryRes.data);
        if (brandRes.success) setBrands(brandRes.data.data);
      } catch (error) {
        console.error('Failed to load filter options', error);
      }
    };
    loadFilterOptions();
  }, []);

  // Families belong to one brand, so the family list is loaded for the selected brand only.
  useEffect(() => {
    if (!filters.brandId) return;
    const brandId = filters.brandId;
    let cancelled = false;
    implementFamilyAPI
      .getAllImplementFamilies({ brandId: Number(brandId), limit: 100 })
      .then((res) => {
        if (!cancelled) setFamilyOptions({ brandId, items: res.data.data });
      })
      .catch((error) => {
        if (!cancelled) console.error('Failed to load families', error);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.brandId]);

  /** Any filter change goes back to page 1 */
  const updateFilters = (patch: Partial<ImplementFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const clearFilters = () => {
    updateFilters({ ...DEFAULT_FILTERS, sortBy: filters.sortBy });
  };

  const activeFilterCount = NARROWING_KEYS.filter((key) => filters[key].trim() !== '').length;

  const categoryLabel = (category: ImplementCategory): string => {
    const parent = category.parentId
      ? categories.find((c) => c.id === category.parentId)
      : undefined;
    return parent ? `${parent.name} › ${category.name}` : category.name;
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this implement?')) {
      try {
        await implementAPI.deleteImplement(id);
        toast.success('Implement deleted successfully');
        fetchImplements();
      } catch (error) {
        toast.error('Failed to delete implement.');
      }
    }
  };

  const formatPrice = (price: number | null | undefined) => {
    if (!price) return 'N/A';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div className="animate-fade-in flex h-full w-full flex-col gap-4 sm:gap-5 pb-6">
      {/* Header section */}
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-foreground text-3xl font-black tracking-tight">Implement Catalog</h1>
          <p className="text-muted mt-1 text-sm font-bold">
            Manage all implements, categories, and pricing details.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ImplementBulkImport onImported={() => fetchImplements()} />
          <Link
            href="/admin/implements/new"
            className="spatial-button flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm whitespace-nowrap shadow-lg"
          >
            <Plus size={16} /> Add New Implement
          </Link>
        </div>
      </div>

      {/* Stats and Search */}
      <div className="glass-panel flex flex-col items-center justify-between gap-4 rounded-2xl p-4 md:flex-row">
        <div className="flex w-full items-center gap-4 text-sm font-bold md:w-auto">
          <div className="flex items-center gap-2 rounded-xl bg-[var(--color-brand-green)]/10 px-4 py-2 text-[var(--color-brand-green)]">
            <Wrench size={18} />
            {activeFilterCount > 0 ? 'Matching' : 'Total'} Implements: {totalCount}
          </div>
        </div>

      </div>

      {/* Filters: search, collapsible toggle, clear */}
      <div className="glass-panel flex flex-col gap-4 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="implement-filter-fields"
            className="text-foreground hover:bg-foreground/5 flex items-center gap-2 rounded-full px-3 py-2 text-sm font-black transition-colors"
          >
            <SlidersHorizontal size={16} />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[var(--color-brand-green)]/15 px-2 py-0.5 text-[11px] text-[var(--color-brand-green)]">
                {activeFilterCount} active
              </span>
            )}
            <ChevronDown
              size={16}
              className={`text-muted transition-transform duration-200 ${filtersOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <div className="group relative min-w-[220px] flex-1">
            <div className="text-muted pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 transition-colors group-focus-within:text-[var(--color-brand-green)]">
              <Search size={16} />
            </div>
            <input
              type="text"
              aria-label="Search implements"
              placeholder="Search by name, brand, family or category..."
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              className="bg-foreground/5 text-foreground placeholder:text-muted focus:bg-background w-full rounded-full border border-transparent py-2.5 pr-4 pl-10 text-sm font-medium transition-all focus:border-[var(--color-brand-green)]/50 focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            disabled={activeFilterCount === 0}
            className="text-muted flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors hover:text-[var(--color-brand-orange)] disabled:pointer-events-none disabled:opacity-40"
          >
            <X size={14} /> Clear all
          </button>
        </div>

        <div
          id="implement-filter-fields"
          className={`grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${filtersOpen ? 'grid' : 'hidden'}`}
        >
          <FilterField id="filter-category" label="Category">
            <select
              id="filter-category"
              className={selectClass}
              value={filters.categoryId}
              onChange={(e) => updateFilters({ categoryId: e.target.value })}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField id="filter-brand" label="Brand">
            <select
              id="filter-brand"
              className={selectClass}
              value={filters.brandId}
              onChange={(e) => updateFilters({ brandId: e.target.value, familyId: '' })}
            >
              <option value="">All Brands</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField id="filter-family" label="Family">
            <select
              id="filter-family"
              className={selectClass}
              value={filters.familyId}
              disabled={!filters.brandId}
              onChange={(e) => updateFilters({ familyId: e.target.value })}
            >
              <option value="">
                {filters.brandId ? 'All Families' : 'Select a brand first'}
              </option>
              {families.map((family) => (
                <option key={family.id} value={family.id}>
                  {family.name}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField id="filter-usage" label="Usage Type">
            <select
              id="filter-usage"
              className={selectClass}
              value={filters.usageType}
              onChange={(e) => updateFilters({ usageType: e.target.value })}
            >
              <option value="">All Usages</option>
              {USAGE_OPTIONS.map((usage) => (
                <option key={usage} value={usage}>
                  {usage}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField id="filter-status" label="Status">
            <select
              id="filter-status"
              className={selectClass}
              value={filters.status}
              onChange={(e) => updateFilters({ status: e.target.value as StatusFilter })}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField id="filter-sort" label="Sort By">
            <select
              id="filter-sort"
              className={selectClass}
              value={filters.sortBy}
              onChange={(e) => updateFilters({ sortBy: e.target.value as SortOption })}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FilterField>

          <div className="flex flex-col">
            <span className={labelClass}>Compatible HP Range</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                aria-label="Minimum compatible HP"
                placeholder="Min HP"
                value={filters.hpMin}
                onChange={(e) => updateFilters({ hpMin: e.target.value })}
                className={inputClass}
              />
              <span className="text-muted text-xs font-bold">to</span>
              <input
                type="number"
                min={0}
                aria-label="Maximum compatible HP"
                placeholder="Max HP"
                value={filters.hpMax}
                onChange={(e) => updateFilters({ hpMax: e.target.value })}
                className={inputClass}
              />
            </div>
            {isInvertedRange(filters.hpMin, filters.hpMax) && (
              <p className="mt-1 text-[11px] font-bold text-red-500">Min HP is greater than max HP</p>
            )}
          </div>

          <div className="flex flex-col">
            <span className={labelClass}>Price Range (₹)</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                aria-label="Minimum price"
                placeholder="Min ₹"
                value={filters.priceMin}
                onChange={(e) => updateFilters({ priceMin: e.target.value })}
                className={inputClass}
              />
              <span className="text-muted text-xs font-bold">to</span>
              <input
                type="number"
                min={0}
                aria-label="Maximum price"
                placeholder="Max ₹"
                value={filters.priceMax}
                onChange={(e) => updateFilters({ priceMax: e.target.value })}
                className={inputClass}
              />
            </div>
            {isInvertedRange(filters.priceMin, filters.priceMax) && (
              <p className="mt-1 text-[11px] font-bold text-red-500">Min price is greater than max price</p>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel flex flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-foreground/5 text-muted text-[11px] font-black tracking-wider uppercase">
              <tr>
                <th className="px-6 py-4">Implement Name</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Weight/Width</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Price Range</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-foreground/5 divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-muted px-6 py-12 text-center font-bold">
                    Loading implements...
                  </td>
                </tr>
              ) : implementsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-muted px-6 py-12 text-center font-bold">
                    {activeFilterCount > 0
                      ? 'No implements match the current filters.'
                      : 'No implements found.'}
                  </td>
                </tr>
              ) : (
                implementsList.map((item) => (
                  <tr key={item.id} className="hover:bg-foreground/5 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {/* Cover image (first gallery image, else the video thumbnail); empty box when there is none */}
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white">
                          {item.images?.[0]?.url || item.videoThumbnailUrl ? (
                            <img
                              src={item.images?.[0]?.url || item.videoThumbnailUrl || ''}
                              alt={item.modelName}
                              loading="lazy"
                              className="h-full w-full object-contain p-1"
                            />
                          ) : null}
                        </div>
                        <div>
                          <div className="text-foreground text-base font-bold">
                            {item.brand?.name} {item.modelName}
                          </div>
                          <div
                            className="text-muted max-w-[150px] truncate text-xs sm:max-w-[200px]"
                            title={item.slug}
                          >
                            {item.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-foreground/80 px-6 py-4 font-bold">
                      {item.category?.name || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-foreground/80 text-xs font-bold">
                          {item.weightKg ? `${item.weightKg} kg` : '-'}
                        </span>
                        <span className="text-muted text-[10px] font-black tracking-wider uppercase">
                          {item.workingWidthFt ? `${item.workingWidthFt} ft` : '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${item.isActive ? 'bg-[var(--color-brand-green)]' : 'bg-red-500'}`}
                        />
                        <span className="text-muted text-xs font-bold">
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td className="text-foreground/80 px-6 py-4 font-bold">
                      {item.priceMin ? (
                        <span>
                          {formatPrice(item.priceMin)} - {formatPrice(item.priceMax)}
                        </span>
                      ) : (
                        <span className="text-muted">Not Set</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/implements/${item.id}`}
                          className="text-foreground/70 rounded-xl p-2 transition-colors hover:bg-[var(--color-brand-orange)]/10 hover:text-[var(--color-brand-orange)]"
                        >
                          <Edit2 size={16} />
                        </Link>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-foreground/70 rounded-xl p-2 transition-colors hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
          page={page}
          limit={limit}
          totalCount={totalCount}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={(l) => {
            setLimit(l);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
