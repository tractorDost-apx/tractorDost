'use client';

import React, { useState, useEffect, useMemo, Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  Search,
  ChevronRight,
  X,
  Grid3X3,
  List,
  ChevronLeft,
  Wrench,
  FileText,
  Sparkles,
  AlertCircle,
  Gauge,
  Weight,
  Layers,
  ArrowUpDown,
  Zap,
  SlidersHorizontal,
  RotateCcw,
  Check,
} from 'lucide-react';
import { implementAPI, Implement } from '@/lib/api/implements';
import { equipmentBrandAPI, EquipmentBrand } from '@/lib/api/equipmentBrands';
import { implementCategoryAPI, ImplementCategory } from '@/lib/api/implementCategories';
import { implementFamilyAPI, ImplementFamily } from '@/lib/api/implementFamilies';
import { formatImplementFamilyName } from '@/lib/utils/implement-family-format';
import { parseAdditionalSpecs } from './[id]/ImplementDetailsClient';

const IMPLEMENT_HP_OPTIONS = [
  { value: '', label: 'Any HP', shortLabel: 'Any HP', desc: 'All tractor HP ranges' },
  { value: 'under30', label: 'Under 30 HP', shortLabel: '< 30 HP', desc: 'Mini & Compact Tractors' },
  { value: '30to50', label: '30 - 50 HP', shortLabel: '30-50 HP', desc: 'All-Rounder Utility' },
  { value: 'over50', label: 'Above 50 HP', shortLabel: '> 50 HP', desc: 'Heavy Duty Implements' },
] as const;

const IMPLEMENT_USAGE_OPTIONS = [
  { value: '', label: 'All Usages' },
  { value: 'Land Preparation', label: 'Land Preparation' },
  { value: 'Tillage', label: 'Tillage' },
  { value: 'Seeding & Planting', label: 'Seeding & Planting' },
  { value: 'Harvesting', label: 'Harvesting' },
] as const;

const IMPLEMENT_PRICE_OPTIONS = [
  { value: '', label: 'Any Price', shortLabel: 'Any Price' },
  { value: 'under50k', label: 'Under ₹ 50,000', shortLabel: '< ₹50,000' },
  { value: '50kto1L', label: '₹ 50,000 - ₹ 1 Lakh', shortLabel: '₹50k - 1 Lakh' },
  { value: '1Lto2L', label: '₹ 1 Lakh - ₹ 2 Lakh', shortLabel: '₹1L - ₹2L' },
  { value: 'over2L', label: 'Above ₹ 2 Lakh', shortLabel: '> ₹2 Lakh' },
] as const;

const IMPLEMENT_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'priceLowHigh', label: 'Price: Low to High' },
  { value: 'priceHighLow', label: 'Price: High to Low' },
  { value: 'modelName', label: 'Model Name A-Z' },
] as const;

type SortOption = 'newest' | 'priceLowHigh' | 'priceHighLow' | 'modelName';

const VALID_SORT_OPTIONS: readonly SortOption[] = [
  'newest',
  'priceLowHigh',
  'priceHighLow',
  'modelName',
];

function ImplementsListingContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL Query Parameters (Single Source of Truth)
  const brandQuery = searchParams.get('brand');
  const categoryQuery = searchParams.get('category');
  const familyQuery = searchParams.get('family');
  const searchQueryParam = searchParams.get('search') || '';
  const selectedHp = searchParams.get('hp') || '';
  const selectedUsage = searchParams.get('usage') || '';
  const selectedPrice = searchParams.get('price') || '';
  const rawSort = searchParams.get('sort') || 'newest';
  const sortBy: SortOption = VALID_SORT_OPTIONS.includes(rawSort as SortOption)
    ? (rawSort as SortOption)
    : 'newest';
  const parsedPage = parseInt(searchParams.get('page') || '1', 10);
  const page = !isNaN(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const viewMode: 'grid' | 'list' = searchParams.get('view') === 'list' ? 'list' : 'grid';

  // Data States
  const [implementsList, setImplementsList] = useState<Implement[]>([]);
  const [equipmentBrands, setEquipmentBrands] = useState<EquipmentBrand[]>([]);
  const [categories, setCategories] = useState<ImplementCategory[]>([]);
  const [familiesResult, setFamiliesResult] = useState<{
    brandId: number;
    items: ImplementFamily[];
  } | null>(null);
  const [metadataLoaded, setMetadataLoaded] = useState(false);

  // UI & Loading States
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Local input state for responsive typing synced with URL search param
  const [searchQuery, setSearchQuery] = useState(searchQueryParam);
  const [prevSearchParam, setPrevSearchParam] = useState(searchQueryParam);
  if (prevSearchParam !== searchQueryParam) {
    setPrevSearchParam(searchQueryParam);
    setSearchQuery(searchQueryParam);
  }

  // Mobile modals state (matches /tractors pattern)
  const [showMobileFilterModal, setShowMobileFilterModal] = useState(false);
  const [showMobileSortModal, setShowMobileSortModal] = useState(false);
  const [brandSearchInput, setBrandSearchInput] = useState('');

  const [totalPages, setTotalPages] = useState(1);
  const [totalImplements, setTotalImplements] = useState(0);

  // Derive selected brand, category, and family directly from URL + loaded metadata
  const { selectedBrand, activeBrandDetails, invalidBrandSlug, waitingForBrand } = useMemo(() => {
    if (!brandQuery) {
      return {
        selectedBrand: '' as const,
        activeBrandDetails: null,
        invalidBrandSlug: null,
        waitingForBrand: false,
      };
    }

    if (!metadataLoaded && equipmentBrands.length === 0) {
      return {
        selectedBrand: '' as const,
        activeBrandDetails: null,
        invalidBrandSlug: null,
        waitingForBrand: true,
      };
    }

    const normalizedBrandQuery = brandQuery.trim().toLowerCase();
    const matchedBrand = equipmentBrands.find(
      (b) =>
        b.slug.toLowerCase() === normalizedBrandQuery || String(b.id) === normalizedBrandQuery
    );

    if (matchedBrand) {
      return {
        selectedBrand: matchedBrand.id,
        activeBrandDetails: matchedBrand,
        invalidBrandSlug: null,
        waitingForBrand: false,
      };
    }

    const numericId = /^\d+$/.test(brandQuery.trim()) ? parseInt(brandQuery.trim(), 10) : NaN;
    if (!isNaN(numericId) && equipmentBrands.length === 0) {
      return {
        selectedBrand: numericId,
        activeBrandDetails: null,
        invalidBrandSlug: null,
        waitingForBrand: false,
      };
    }

    return {
      selectedBrand: '' as const,
      activeBrandDetails: null,
      invalidBrandSlug: brandQuery,
      waitingForBrand: false,
    };
  }, [brandQuery, equipmentBrands, metadataLoaded]);

  const selectedCategory = useMemo<number | ''>(() => {
    if (!categoryQuery) return '';
    const normalized = categoryQuery.trim().toLowerCase();
    const matchedCat = categories.find(
      (c) => c.slug.toLowerCase() === normalized || String(c.id) === categoryQuery
    );
    return matchedCat ? matchedCat.id : '';
  }, [categoryQuery, categories]);

  const selectedFamily = useMemo<number | ''>(() => {
    if (!familyQuery) return '';
    const parsedFamily = parseInt(familyQuery, 10);
    return !isNaN(parsedFamily) ? parsedFamily : '';
  }, [familyQuery]);

  const families = useMemo(
    () =>
      selectedBrand !== '' && familiesResult?.brandId === Number(selectedBrand)
        ? familiesResult.items
        : [],
    [selectedBrand, familiesResult]
  );

  const loadingFamilies =
    selectedBrand !== '' && familiesResult?.brandId !== Number(selectedBrand);

  // Lock body scroll when mobile modals are active
  useEffect(() => {
    if (showMobileFilterModal || showMobileSortModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showMobileFilterModal, showMobileSortModal]);

  // Escape key closes mobile modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMobileFilterModal(false);
        setShowMobileSortModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Helper to update URL query parameters without reloading
  const updateUrlParams = useCallback(
    (newParams: Record<string, string | number | null | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(newParams).forEach(([key, value]) => {
        if (
          value === null ||
          value === undefined ||
          value === '' ||
          (value === 1 && key === 'page')
        ) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });

      const queryString = params.toString();
      router.replace(`${pathname}${queryString ? `?${queryString}` : ''}`, { scroll: false });
    },
    [searchParams, pathname, router]
  );

  // 2. Fetch Brands and Categories metadata
  useEffect(() => {
    let isMounted = true;
    const fetchMetadata = async () => {
      try {
        const [brandsRes, categoriesRes] = await Promise.all([
          equipmentBrandAPI.getAllEquipmentBrands({ limit: 100, isActive: 'true' }),
          implementCategoryAPI.getAllActiveCategoriesFlat(),
        ]);

        if (isMounted) {
          if (brandsRes.success && brandsRes.data) {
            const loadedBrands = Array.isArray(brandsRes.data)
              ? brandsRes.data
              : (brandsRes.data as { data?: EquipmentBrand[] }).data || [];
            setEquipmentBrands(loadedBrands);
          }

          if (categoriesRes.success && categoriesRes.data) {
            setCategories(categoriesRes.data || []);
          }
        }
      } catch (err) {
        console.error('Failed to load implement metadata:', err);
      } finally {
        if (isMounted) setMetadataLoaded(true);
      }
    };
    fetchMetadata();
    return () => {
      isMounted = false;
    };
  }, []);

  // 3. Auto-resolve family's brand if ?family= is given without ?brand=
  useEffect(() => {
    if (brandQuery || !familyQuery) return;
    const parsedFamily = parseInt(familyQuery, 10);
    if (isNaN(parsedFamily)) return;

    let isMounted = true;
    const resolveFamilyBrand = async () => {
      try {
        const famRes = await implementFamilyAPI.getImplementFamilyById(parsedFamily);
        if (isMounted && famRes.success && famRes.data) {
          const familyData = famRes.data;
          const matchedBrand = equipmentBrands.find((b) => b.id === familyData.brandId);
          updateUrlParams({
            brand: matchedBrand ? matchedBrand.slug : familyData.brandId,
            family: familyData.id,
          });
        }
      } catch (err) {
        console.error('Failed to resolve implement family by ID:', err);
      }
    };

    resolveFamilyBrand();
    return () => {
      isMounted = false;
    };
  }, [brandQuery, familyQuery, equipmentBrands, updateUrlParams]);

  // 3.5 Fetch Implement Families when a Brand is selected
  useEffect(() => {
    if (selectedBrand === '') return;

    const brandId = Number(selectedBrand);
    let isMounted = true;
    const fetchFamilies = async () => {
      try {
        const res = await implementFamilyAPI.getAllImplementFamilies({
          brandId,
          isActive: true,
          limit: 100,
        });
        if (isMounted) {
          setFamiliesResult({
            brandId,
            items: res.success && res.data ? res.data.data || [] : [],
          });
        }
      } catch (err) {
        console.error('Failed to load implement families:', err);
        if (isMounted) {
          setFamiliesResult({ brandId, items: [] });
        }
      }
    };

    fetchFamilies();
    return () => {
      isMounted = false;
    };
  }, [selectedBrand]);

  // 4. Fetch Implements based on combined active criteria
  useEffect(() => {
    if (waitingForBrand) return;
    if (categoryQuery && !metadataLoaded) return;

    let isMounted = true;
    const fetchImplementsData = async () => {
      setLoading(true);
      setApiError(null);

      try {
        const params: NonNullable<Parameters<typeof implementAPI.getAllImplements>[0]> = {
          page,
          limit: 12,
          search: searchQuery,
          sortBy,
        };

        if (selectedBrand !== '') params.brandId = selectedBrand;
        if (selectedCategory !== '') params.categoryId = selectedCategory;
        if (selectedFamily !== '') params.familyId = selectedFamily;

        // HP Range logic
        if (selectedHp === 'under30') {
          params.hpMax = 30;
        } else if (selectedHp === '30to50') {
          params.hpMin = 30;
          params.hpMax = 50;
        } else if (selectedHp === 'over50') {
          params.hpMin = 50;
        }

        // Price Range logic
        if (selectedPrice === 'under50k') {
          params.priceMax = 50000;
        } else if (selectedPrice === '50kto1L') {
          params.priceMin = 50000;
          params.priceMax = 100000;
        } else if (selectedPrice === '1Lto2L') {
          params.priceMin = 100000;
          params.priceMax = 200000;
        } else if (selectedPrice === 'over2L') {
          params.priceMin = 200000;
        }

        if (selectedUsage !== '') {
          params.usageType = selectedUsage;
        }

        const res = await implementAPI.getAllImplements(params);

        if (isMounted) {
          if (res.success && res.data) {
            const payload = res.data;
            const items = payload.data || [];
            const pagination = payload.pagination || {
              total: payload.totalCount || items.length,
              page: payload.currentPage || page,
              totalPages: payload.totalPages || 1,
            };

            setImplementsList(items);
            setTotalPages(pagination.totalPages || 1);
            setTotalImplements(pagination.total || 0);
          } else {
            setImplementsList([]);
            setTotalPages(1);
            setTotalImplements(0);
          }
        }
      } catch (err: unknown) {
        console.error('Failed to load implements:', err);
        if (isMounted) {
          const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
          setApiError(
            apiErr?.response?.data?.message || apiErr?.message || 'Failed to fetch implements.'
          );
          setImplementsList([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      fetchImplementsData();
    }, 350);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [
    page,
    searchQuery,
    selectedBrand,
    selectedCategory,
    selectedFamily,
    selectedHp,
    selectedUsage,
    selectedPrice,
    sortBy,
    waitingForBrand,
    categoryQuery,
    metadataLoaded,
  ]);

  const activeFiltersCount = useMemo(() => {
    return [
      selectedBrand !== '',
      selectedFamily !== '',
      selectedCategory !== '',
      selectedHp !== '',
      selectedUsage !== '',
      selectedPrice !== '',
      searchQuery.trim() !== '',
    ].filter(Boolean).length;
  }, [
    selectedBrand,
    selectedFamily,
    selectedCategory,
    selectedHp,
    selectedUsage,
    selectedPrice,
    searchQuery,
  ]);

  const currentSortLabel = useMemo(() => {
    return IMPLEMENT_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || 'Newest First';
  }, [sortBy]);

  // Brand & Family Selection Handlers
  const handleSelectBrand = (brandId: number | '') => {
    const nextBrand = selectedBrand === brandId ? '' : brandId;
    const matched =
      nextBrand !== '' ? equipmentBrands.find((b) => b.id === Number(nextBrand)) || null : null;
    updateUrlParams({
      brand: matched ? matched.slug : nextBrand !== '' ? nextBrand : null,
      family: null,
      page: 1,
    });
  };

  const handleSelectFamily = (familyId: number | '') => {
    const nextFamily = selectedFamily === familyId ? '' : familyId;
    updateUrlParams({
      family: nextFamily !== '' ? nextFamily : null,
      page: 1,
    });
  };

  // Price Formatter Helper
  const formatPrice = (min?: number | null, max?: number | null) => {
    if (!min && !max) return 'Price on Request';

    const formatValue = (val: number) => {
      if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} Lakh`;
      return `₹ ${val.toLocaleString('en-IN')}`;
    };

    if (min && max && min !== max) {
      return `${formatValue(min)} - ${formatValue(max)}`;
    }
    return formatValue(min || max || 0);
  };

  // Helper to safely render dynamic additionalSpecs JSON on cards
  const renderDynamicSpecs = (additionalSpecs?: Record<string, unknown> | null) => {
    if (!additionalSpecs || typeof additionalSpecs !== 'object') return null;

    const grouped = parseAdditionalSpecs(additionalSpecs);
    const allSpecs = grouped.flatMap((g) => g.specs);

    if (allSpecs.length === 0) return null;

    return (
      <div className="mt-2 flex flex-wrap gap-1.5">
        {allSpecs.slice(0, 4).map((spec, idx) => (
          <span
            key={idx}
            className="bg-foreground/5 text-muted inline-flex max-w-[170px] items-center gap-1 truncate rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-bold"
            title={`${spec.name}: ${spec.value}${spec.unit ? ` ${spec.unit}` : ''}`}
          >
            <span className="truncate opacity-60">{spec.name}:</span>
            <span className="text-foreground truncate font-extrabold">
              {spec.value}
              {spec.unit ? ` ${spec.unit}` : ''}
            </span>
          </span>
        ))}
      </div>
    );
  };

  // Filter Reset Handler
  const handleResetFilters = () => {
    setSearchQuery('');
    router.replace(pathname, { scroll: false });
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      updateUrlParams({ page: newPage });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="animate-fade-in mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-3.5 pt-0 sm:pt-1 lg:pt-2 pb-24 sm:px-6 lg:px-8">
      {/* BREADCRUMBS */}
      <nav className="text-muted mb-6 flex items-center gap-2 text-xs font-bold">
        <Link href="/" className="transition-colors hover:text-[var(--color-brand-green)]">
          Home
        </Link>
        <ChevronRight size={12} />
        <Link
          href="/implements"
          className="transition-colors hover:text-[var(--color-brand-green)]"
        >
          Implements
        </Link>
        {activeBrandDetails && (
          <>
            <ChevronRight size={12} />
            <span className="text-foreground">{activeBrandDetails.name}</span>
          </>
        )}
      </nav>

      {/* INVALID BRAND SLUG WARNING */}
      {invalidBrandSlug && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-600 dark:text-amber-400">
          <div className="flex items-center gap-3">
            <AlertCircle size={20} className="shrink-0" />
            <p className="text-sm font-bold">
              Brand <span className="font-black underline">&quot;{invalidBrandSlug}&quot;</span> was not found
              in our catalog. Showing all available implements.
            </p>
          </div>
          <button
            onClick={handleResetFilters}
            className="shrink-0 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-black tracking-wider uppercase transition-colors hover:bg-amber-500/30"
          >
            Reset Brand Filter
          </button>
        </div>
      )}

      {/* HERO SECTION (Matches /tractors compact & responsive styling) */}
      {activeBrandDetails ? (
        <div className="relative mb-5 sm:mb-8 md:mb-10 overflow-hidden rounded-[24px] sm:rounded-[30px] md:rounded-[2.5rem] border border-black/10 dark:border-white/10 bg-gradient-to-br from-emerald-500/10 via-white/80 to-amber-500/10 dark:from-emerald-950/40 dark:via-[#111713]/90 dark:to-amber-950/30 p-4 sm:p-6 md:p-10 lg:p-12 shadow-lg dark:shadow-2xl backdrop-blur-xl">
          {/* Ambient Glows */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 sm:h-96 w-72 sm:w-96 rounded-full bg-[var(--color-brand-green)]/20 dark:bg-[var(--color-brand-green)]/25 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-60 sm:h-80 w-60 sm:w-80 rounded-full bg-[var(--color-brand-orange)]/15 dark:bg-[var(--color-brand-orange)]/20 blur-[80px]" />

          <div className="relative z-10 flex flex-col items-center gap-4 sm:gap-6 md:flex-row md:items-start">
            {/* Brand Logo Box */}
            <div className="group relative flex h-20 w-20 sm:h-28 sm:w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl md:rounded-[2rem] border border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#151c17] p-3 sm:p-4 shadow-md md:h-40 md:w-40">
              {activeBrandDetails.logoUrl ? (
                <img
                  src={activeBrandDetails.logoUrl}
                  alt={activeBrandDetails.name}
                  className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <span className="text-foreground/30 text-3xl sm:text-4xl md:text-5xl font-black">
                  {activeBrandDetails.name.charAt(0)}
                </span>
              )}
            </div>

            {/* Brand Details */}
            <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
              <div className="mb-1.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 md:justify-start">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-black tracking-wider text-[var(--color-brand-green)] uppercase">
                  <Sparkles size={11} className="sm:size-[12px]" /> Equipment Partner
                </span>
                {activeBrandDetails.country && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-bold text-foreground/80 uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-brand-orange)]" />
                    {activeBrandDetails.country}
                  </span>
                )}
              </div>

              <h1 className="text-foreground text-2xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                {activeBrandDetails.name} Implements
              </h1>

              <p className="text-muted text-xs sm:text-base font-medium leading-relaxed sm:text-lg line-clamp-2 md:line-clamp-none mt-2">
                Explore high-performance {activeBrandDetails.name} agricultural implements engineered for maximum durability, field efficiency, and crop yield.
              </p>

              <div className="mt-3 sm:mt-5 flex items-center gap-2.5 sm:gap-3">
                <span className="rounded-full bg-[var(--color-brand-green)] px-3 py-0.5 sm:px-3.5 sm:py-1 text-[11px] sm:text-xs font-black text-white shadow-sm">
                  {totalImplements} Models Available
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectBrand('')}
                  className="inline-flex items-center gap-1 rounded-full border border-black/10 dark:border-white/10 bg-white/80 dark:bg-white/10 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-bold text-foreground/80 hover:bg-black/5 dark:hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X size={12} className="sm:size-[13px]" /> View All Brands
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative mb-5 sm:mb-8 md:mb-10 overflow-hidden rounded-[24px] sm:rounded-[30px] md:rounded-[2.5rem] border border-black/10 dark:border-white/10 bg-gradient-to-br from-emerald-500/10 via-white/80 to-amber-500/10 dark:from-emerald-950/40 dark:via-[#111713]/90 dark:to-amber-950/30 p-4 sm:p-6 md:p-10 lg:p-12 shadow-lg dark:shadow-2xl backdrop-blur-xl">
          {/* Ambient Glows */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 sm:h-96 w-72 sm:w-96 rounded-full bg-[var(--color-brand-green)]/20 dark:bg-[var(--color-brand-green)]/25 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-60 sm:h-80 w-60 sm:w-80 rounded-full bg-[var(--color-brand-orange)]/15 dark:bg-[var(--color-brand-orange)]/20 blur-[80px]" />

          <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:gap-6 lg:flex-row lg:items-center">
            {/* Left Content */}
            <div className="flex w-full max-w-3xl flex-col gap-2 sm:gap-3">
              {/* Top Row: Official Badge + Mobile Metric Pill */}
              <div className="flex w-full items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 sm:px-3.5 sm:py-1 text-[10px] sm:text-xs font-black tracking-wider text-[var(--color-brand-green)] uppercase">
                  <Wrench size={11} className="sm:size-[13px]" /> Agricultural Machinery Catalog
                </div>
                {/* Mobile-only compact metric pill */}
                <span className="inline-flex lg:hidden items-center gap-1 rounded-full bg-[var(--color-brand-green)]/15 border border-[var(--color-brand-green)]/30 px-2.5 py-0.5 text-[10.5px] font-black text-[var(--color-brand-green)] shrink-0">
                  <Wrench size={12} /> {totalImplements} Implements
                </span>
              </div>

              <h1 className="text-foreground text-2xl font-black tracking-tight sm:text-4xl lg:text-5xl leading-tight">
                Explore{' '}
                <span className="bg-gradient-to-r from-[var(--color-brand-green)] via-emerald-600 to-[var(--color-brand-orange)] bg-clip-text text-transparent">
                  Farm Implements
                </span>
              </h1>

              <p className="text-muted text-xs sm:text-base font-medium leading-relaxed sm:text-lg line-clamp-2 md:line-clamp-none">
                Discover top-rated rotavators, cultivators, plows, threshers, and specialized farm
                machinery to enhance your farming output.
              </p>

              {/* Quick Filter Shortcuts (Horizontal scrollable edge-to-edge on mobile, wrapping on desktop) */}
              <div className="mt-1 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 max-w-full w-[calc(100%+2rem)] -mx-4 px-4 sm:w-full sm:mx-0 sm:px-0 sm:flex-wrap scroll-smooth overscroll-x-contain">
                <span className="text-muted text-[10px] sm:text-xs font-bold tracking-wider uppercase shrink-0">
                  Quick Filters:
                </span>
                <button
                  type="button"
                  onClick={() => {
                  const next = selectedPrice === 'under50k' ? '' : 'under50k';
                  updateUrlParams({ price: next || null, page: 1 });
                }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                    selectedPrice === 'under50k'
                      ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                      : 'border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Zap size={12} className="text-amber-500 shrink-0" /> Under ₹50,000</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                  const next = selectedHp === 'under30' ? '' : 'under30';
                  updateUrlParams({ hp: next || null, page: 1 });
                }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                    selectedHp === 'under30'
                      ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                      : 'border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Gauge size={12} className="text-blue-500 shrink-0" /> Under 30 HP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                  const next = selectedHp === '30to50' ? '' : '30to50';
                  updateUrlParams({ hp: next || null, page: 1 });
                }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                    selectedHp === '30to50'
                      ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                      : 'border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><SlidersHorizontal size={12} className="text-emerald-500 shrink-0" /> 30-50 HP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                  const next = selectedUsage === 'Land Preparation' ? '' : 'Land Preparation';
                  updateUrlParams({ usage: next || null, page: 1 });
                }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                    selectedUsage === 'Land Preparation'
                      ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                      : 'border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Wrench size={12} className="text-[var(--color-brand-green)] shrink-0" /> Land Prep</span>
                </button>
              </div>
            </div>

            {/* Right Metric Box: Shown on Desktop, seamlessly complements layout */}
            <div className="z-10 hidden lg:flex shrink-0 items-center gap-4 rounded-3xl border border-black/8 dark:border-white/10 bg-white/80 dark:bg-[#151c17]/90 p-5 shadow-lg backdrop-blur-md">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
                <Wrench size={32} strokeWidth={1.8} />
              </div>
              <div className="flex flex-col">
                <span className="text-3xl font-black tracking-tight text-foreground">
                  {totalImplements}
                </span>
                <span className="text-muted text-[10px] font-black tracking-widest uppercase">
                  Implements Found
                </span>
                <span className="mt-0.5 text-[11px] font-bold text-[var(--color-brand-green)]">
                  ✓ Certified Machinery
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== BRAND SERIES & IMPLEMENT FAMILIES STRIP ===================== */}
      {selectedBrand !== '' && (loadingFamilies || families.length > 0) && (
        <div className="animate-fade-in mb-6 flex flex-col gap-3 rounded-[24px] sm:rounded-[2rem] border border-black/8 dark:border-white/10 bg-white/85 dark:bg-[#121814]/90 p-4 sm:p-5 shadow-sm backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
                <Layers size={17} />
              </div>
              <h2 className="text-sm sm:text-base font-black text-foreground">
                {activeBrandDetails?.name
                  ? `${activeBrandDetails.name} Series & Families`
                  : 'Implement Families'}
              </h2>
              {families.length > 0 && (
                <span className="rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-[11px] font-black text-[var(--color-brand-green)]">
                  {families.length} Series
                </span>
              )}
            </div>

            {selectedFamily !== '' && (
              <button
                type="button"
                onClick={() => handleSelectFamily('')}
                className="text-xs font-bold text-muted hover:text-[var(--color-brand-orange)] transition-colors underline underline-offset-2 cursor-pointer"
              >
                View All {activeBrandDetails?.name || ''} Models
              </button>
            )}
          </div>

          {/* Horizontal Scrollable Families Pills (Touch-optimized Edge-to-Edge) */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 w-[calc(100%+2rem)] -mx-4 px-4 sm:w-full sm:mx-0 sm:px-0 scroll-smooth overscroll-x-contain">
            {loadingFamilies ? (
              <div className="flex items-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-9 w-28 animate-pulse rounded-full bg-black/5 dark:bg-white/5 shrink-0"
                  />
                ))}
              </div>
            ) : families.length > 0 ? (
              <>
                {/* All Models Pill */}
                <button
                  type="button"
                  onClick={() => handleSelectFamily('')}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                    selectedFamily === ''
                      ? 'bg-[var(--color-brand-green)] text-white shadow-md shadow-[var(--color-brand-green)]/20 ring-2 ring-[var(--color-brand-green)]/40'
                      : 'border border-black/8 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span>All {activeBrandDetails?.name || 'Brand'} Models</span>
                  {selectedFamily === '' && <Check size={13} strokeWidth={2.5} />}
                </button>

                {/* Individual Implement Families */}
                {families.map((family) => {
                  const isSelected =
                    selectedFamily !== '' && Number(selectedFamily) === Number(family.id);
                  const implementCount = family.implements?.length;
                  return (
                    <button
                      key={family.id}
                      type="button"
                      onClick={() => handleSelectFamily(family.id)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[var(--color-brand-green)] text-white shadow-md shadow-[var(--color-brand-green)]/20 ring-2 ring-[var(--color-brand-green)]/40'
                          : 'border border-black/8 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10 hover:border-[var(--color-brand-green)]/40'
                      }`}
                    >
                      {family.logoUrl && (
                        <img
                          src={family.logoUrl}
                          alt=""
                          className="h-4 w-4 object-contain rounded-full bg-white/80"
                        />
                      )}
                      <span>{formatImplementFamilyName(family.name)}</span>
                      {implementCount !== undefined && implementCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-black/5 dark:bg-white/10 text-muted'
                          }`}
                        >
                          {implementCount}
                        </span>
                      )}
                      {isSelected && <Check size={13} strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* ===================== HORIZONTAL FILTERS CARD (Desktop) ===================== */}
      <div className="animate-fade-in mb-6 hidden lg:flex flex-col gap-4 rounded-[2rem] border border-black/8 dark:border-white/10 bg-white/90 dark:bg-[#121814]/90 p-5 shadow-sm backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
              <SlidersHorizontal size={16} />
            </div>
            <h3 className="text-base font-black tracking-tight text-foreground">
              Filter {activeBrandDetails?.name ? `${activeBrandDetails.name} ` : ''}Implements
            </h3>
            {activeFiltersCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-brand-green)] px-1.5 text-[10px] font-black text-white">
                {activeFiltersCount}
              </span>
            )}
          </div>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-xs font-bold text-[var(--color-brand-orange)] transition-colors hover:underline cursor-pointer"
            >
              <RotateCcw size={12} /> Clear All Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 xl:grid-cols-6 gap-3.5 items-end">
          {/* 1. Search Model */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Search Model
            </span>
            <div className="relative">
              <Search size={14} className="text-muted absolute top-1/2 left-3 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  activeBrandDetails?.name
                    ? `Search ${activeBrandDetails.name} model...`
                    : 'Rotavator, Cultivator...'
                }
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  updateUrlParams({ search: val, page: 1 });
                }}
                className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] py-2 pr-8 pl-8 text-xs font-bold text-foreground placeholder:text-muted/60 focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    updateUrlParams({ search: null, page: 1 });
                  }}
                  className="text-muted hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* 2. Brand */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Brand
            </span>
            <select
              value={selectedBrand}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  handleSelectBrand('');
                } else {
                  const id = parseInt(val, 10);
                  if (!isNaN(id)) handleSelectBrand(id);
                }
              }}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-2 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none cursor-pointer transition-all"
            >
              <option value="" className="bg-background text-foreground">
                All Brands
              </option>
              {equipmentBrands.map((brand) => (
                <option key={brand.id} value={brand.id} className="bg-background text-foreground">
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Category */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Category
            </span>
            <select
              value={selectedCategory}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  updateUrlParams({ category: null, page: 1 });
                } else {
                  const id = parseInt(val, 10);
                  const matched = categories.find((c) => c.id === id);
                  updateUrlParams({ category: matched ? matched.slug : val, page: 1 });
                }
              }}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-2 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none cursor-pointer transition-all"
            >
              <option value="" className="bg-background text-foreground">
                All Categories
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id} className="bg-background text-foreground">
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Compatible HP */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Compatible HP
            </span>
            <select
              value={selectedHp}
              onChange={(e) => {
                const val = e.target.value;
                updateUrlParams({ hp: val || null, page: 1 });
              }}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-2 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none cursor-pointer transition-all"
            >
              {IMPLEMENT_HP_OPTIONS.map((hp) => (
                <option key={hp.value} value={hp.value} className="bg-background text-foreground">
                  {hp.label}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Usage Type */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Usage Type
            </span>
            <select
              value={selectedUsage}
              onChange={(e) => {
                const val = e.target.value;
                updateUrlParams({ usage: val || null, page: 1 });
              }}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-2 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none cursor-pointer transition-all"
            >
              {IMPLEMENT_USAGE_OPTIONS.map((usage) => (
                <option
                  key={usage.value}
                  value={usage.value}
                  className="bg-background text-foreground"
                >
                  {usage.label}
                </option>
              ))}
            </select>
          </div>

          {/* 6. Budget / Price Range */}
          <div className="flex flex-col gap-1.5">
            <span className="text-muted text-[10px] font-black tracking-widest uppercase">
              Budget / Price
            </span>
            <select
              value={selectedPrice}
              onChange={(e) => {
                const val = e.target.value;
                updateUrlParams({ price: val || null, page: 1 });
              }}
              className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-2 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)] focus:ring-2 focus:ring-[var(--color-brand-green)]/20 focus:outline-none cursor-pointer transition-all"
            >
              {IMPLEMENT_PRICE_OPTIONS.map((price) => (
                <option
                  key={price.value}
                  value={price.value}
                  className="bg-background text-foreground"
                >
                  {price.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ===================== MOBILE QUICK FILTERS STRIP (Sticky & True Edge-to-Edge) ===================== */}
      <div className="sticky top-[4.25rem] sm:top-[4.75rem] z-20 w-[calc(100%+1.75rem)] -mx-3.5 px-3.5 py-2 mb-4 bg-background/95 dark:bg-[#0c100e]/95 backdrop-blur-xl border-b border-[var(--border-subtle)] shadow-xs flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain lg:hidden">
        {/* All Filters Button */}
        <button
          type="button"
          onClick={() => setShowMobileFilterModal(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/10 dark:border-white/15 bg-white/95 dark:bg-[#151c17] px-3.5 py-2 text-xs font-black text-foreground shadow-sm backdrop-blur-md active:scale-95 transition-all cursor-pointer"
        >
          <SlidersHorizontal size={14} className="text-[var(--color-brand-green)]" />
          <span>Filters</span>
          {activeFiltersCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-brand-green)] px-1 text-[10px] font-black text-white">
              {activeFiltersCount}
            </span>
          )}
        </button>

        {/* Quick HP Pills */}
        {IMPLEMENT_HP_OPTIONS.filter((hp) => hp.value !== '').map((hp) => {
          const isSelected = selectedHp === hp.value;
          return (
            <button
              key={hp.value}
              type="button"
              onClick={() => {
                const next = isSelected ? '' : hp.value;
                updateUrlParams({ hp: next || null, page: 1 });
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                  : 'border border-black/8 dark:border-white/10 bg-white/80 dark:bg-white/5 text-foreground/80'
              }`}
            >
              <span>{hp.shortLabel}</span>
              {isSelected && <X size={12} strokeWidth={2.5} />}
            </button>
          );
        })}

        {/* Quick Price Pills */}
        {IMPLEMENT_PRICE_OPTIONS.filter((p) => p.value !== '').map((price) => {
          const isSelected = selectedPrice === price.value;
          return (
            <button
              key={price.value}
              type="button"
              onClick={() => {
                const next = isSelected ? '' : price.value;
                updateUrlParams({ price: next || null, page: 1 });
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                  : 'border border-black/8 dark:border-white/10 bg-white/80 dark:bg-white/5 text-foreground/80'
              }`}
            >
              <span>{price.shortLabel}</span>
              {isSelected && <X size={12} strokeWidth={2.5} />}
            </button>
          );
        })}

        {/* Clear Filter pill if active */}
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-500/10 px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-500/20 transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={12} /> Clear
          </button>
        )}
        <div className="w-2 shrink-0" aria-hidden="true" />
      </div>

      {/* ===================== MAIN LISTING AREA (Full Width, No Sidebar) ===================== */}
      <div className="flex w-full flex-col gap-6">
        {/* Top Bar Actions & Filters Display */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[1.75rem] border border-black/8 dark:border-white/10 bg-white/85 dark:bg-[#121814]/90 p-4 shadow-sm backdrop-blur-xl">
          <div className="flex flex-col gap-1.5">
            <p className="text-muted text-sm font-bold">
              Showing <span className="font-black text-foreground">{implementsList.length}</span>{' '}
              results{' '}
              {totalImplements > 0 && (
                <span>
                  of{' '}
                  <span className="font-black text-[var(--color-brand-green)]">
                    {totalImplements}
                  </span>
                </span>
              )}
            </p>

            {/* Active Filter Chips */}
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {searchQuery !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-0.5 text-xs font-bold text-foreground">
                    &quot;{searchQuery}&quot;
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        updateUrlParams({ search: null, page: 1 });
                      }}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedBrand !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {equipmentBrands.find((b) => Number(b.id) === Number(selectedBrand))?.name ||
                      'Brand'}
                    <button
                      type="button"
                      onClick={() => handleSelectBrand('')}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedFamily !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {formatImplementFamilyName(
                      families.find((f) => Number(f.id) === Number(selectedFamily))?.name
                    ) || 'Series'}
                    <button
                      type="button"
                      onClick={() => handleSelectFamily('')}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedCategory !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {categories.find((c) => Number(c.id) === Number(selectedCategory))?.name ||
                      'Category'}
                    <button
                      type="button"
                      onClick={() => {
                        updateUrlParams({ category: null, page: 1 });
                      }}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedHp !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {IMPLEMENT_HP_OPTIONS.find((opt) => opt.value === selectedHp)?.shortLabel ||
                      selectedHp}
                    <button
                      type="button"
                      onClick={() => {
                        updateUrlParams({ hp: null, page: 1 });
                      }}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedUsage !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {selectedUsage}
                    <button
                      type="button"
                      onClick={() => {
                        updateUrlParams({ usage: null, page: 1 });
                      }}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                {selectedPrice !== '' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-xs font-bold text-[var(--color-brand-green)]">
                    {IMPLEMENT_PRICE_OPTIONS.find((opt) => opt.value === selectedPrice)
                      ?.shortLabel || selectedPrice}
                    <button
                      type="button"
                      onClick={() => {
                        updateUrlParams({ price: null, page: 1 });
                      }}
                      className="hover:text-[var(--color-brand-orange)] cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-muted hover:text-foreground ml-1 text-xs font-bold underline underline-offset-2 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            )}
          </div>

          {/* Right Controls: Sort & View Mode */}
          <div className="flex items-center gap-3">
            {/* Sort Control */}
            <div className="flex items-center gap-1.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.04] px-3 py-1.5">
              <ArrowUpDown size={14} className="text-muted shrink-0" />
              <select
                suppressHydrationWarning
                value={sortBy}
                onChange={(e) => {
                  const newSort = e.target.value as SortOption;
                  updateUrlParams({ sort: newSort, page: 1 });
                }}
                className="bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
              >
                {IMPLEMENT_SORT_OPTIONS.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    className="bg-background text-foreground"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* View Switcher */}
            <div className="flex items-center rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-1">
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => {
                  updateUrlParams({ view: 'grid' });
                }}
                className={`rounded-lg p-1.5 transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
                title="Grid View"
              >
                <Grid3X3 size={17} />
              </button>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => {
                  updateUrlParams({ view: 'list' });
                }}
                className={`rounded-lg p-1.5 transition-all cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
                title="List View"
              >
                <List size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* API ERROR STATE */}
        {apiError && (
          <div className="flex flex-col items-center gap-3 rounded-[2rem] border border-red-500/20 bg-red-500/10 p-6 text-center text-red-600 dark:text-red-400">
            <AlertCircle size={32} />
            <h4 className="text-lg font-black">Failed to Load Implements</h4>
            <p className="max-w-md text-sm font-medium">{apiError}</p>
            <button
              type="button"
              onClick={() => updateUrlParams({ page })}
              className="mt-2 rounded-xl bg-red-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition-colors hover:bg-red-600 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {/* LOADING SKELETON */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-foreground/5 flex h-[420px] animate-pulse flex-col justify-between rounded-[2.5rem] p-6"
              >
                <div className="bg-foreground/10 mb-4 h-44 w-full rounded-2xl" />
                <div className="space-y-3">
                  <div className="bg-foreground/10 h-4 w-1/3 rounded-md" />
                  <div className="bg-foreground/10 h-6 w-3/4 rounded-md" />
                  <div className="bg-foreground/10 h-4 w-1/2 rounded-md" />
                </div>
                <div className="bg-foreground/10 mt-4 h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : implementsList.length === 0 ? (
          /* EMPTY STATE */
          <div className="bg-foreground/5 my-4 flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-dashed border-[var(--border-subtle)] p-6 sm:p-10 md:p-14 text-center">
            <Wrench
              size={36}
              className="text-muted mb-3 sm:mb-4 opacity-30 sm:size-12"
              strokeWidth={1.2}
            />
            <h3 className="text-foreground mb-1.5 sm:mb-2 text-lg sm:text-2xl font-black">
              No implements found
            </h3>
            <p className="text-muted max-w-sm text-xs sm:text-sm font-medium">
              We couldn&apos;t find any implements matching your current filter choices or search query.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 sm:mt-6 rounded-xl bg-[var(--color-brand-green)] px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-bold text-white shadow-[var(--color-brand-green)]/30 shadow-lg sm:shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          /* IMPLEMENTS PRESENTATION GRID / LIST */
          <div
            className={`grid gap-6 ${
              viewMode === 'grid'
                ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                : 'grid-cols-1'
            }`}
          >
            {implementsList.map((item) => {
              const primaryImage = item.videoThumbnailUrl || item.brand?.logoUrl || null;
              const priceFormatted = formatPrice(item.priceMin, item.priceMax);

              if (viewMode === 'list') {
                return (
                  <Link
                    key={item.id}
                    href={`/implements/${item.slug || item.id}`}
                    className="spatial-card group bg-background relative flex flex-col gap-6 overflow-hidden rounded-[2.5rem] p-6 transition-all duration-300 hover:border-[var(--color-brand-green)]/40 hover:shadow-xl sm:flex-row"
                  >
                    {/* Media Preview Box */}
                    <div className="group/img relative flex h-48 w-full shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] border border-[var(--border-subtle)] bg-white dark:bg-white p-4 sm:w-64">
                      {item.brand?.name && (
                        <div className="bg-background/80 text-foreground absolute top-3 left-3 z-10 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[9px] font-black tracking-wider uppercase backdrop-blur-md">
                          {item.brand.name}
                        </div>
                      )}
                      {primaryImage ? (
                        <img
                          src={primaryImage}
                          alt={item.modelName}
                          className="relative z-0 h-full w-full object-contain transition-transform duration-500 group-hover/img:scale-110"
                        />
                      ) : (
                        <Wrench
                          className="text-foreground/20 h-16 w-16 transition-all duration-500 group-hover/img:scale-110"
                          strokeWidth={1}
                        />
                      )}
                    </div>

                    {/* Content Info */}
                    <div className="flex flex-1 flex-col py-1">
                      <div className="mb-2 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-black tracking-[0.2em] text-[var(--color-brand-green)] uppercase">
                            {item.category?.name || 'Implement'}
                          </p>
                          <h3 className="text-foreground mt-1 text-2xl font-black tracking-tight transition-colors group-hover:text-[var(--color-brand-green)]">
                            {item.modelName}
                          </h3>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-muted mb-1 text-[11px] font-bold tracking-wider uppercase">
                            Estimated Price
                          </p>
                          <p className="text-foreground text-xl font-black tracking-tight sm:text-2xl">
                            {priceFormatted}
                          </p>
                        </div>
                      </div>

                      {item.description && (
                        <p className="text-muted mb-3 line-clamp-2 max-w-xl text-xs leading-relaxed font-medium">
                          {item.description}
                        </p>
                      )}

                      {/* Dynamic Specification Badges */}
                      {renderDynamicSpecs(item.additionalSpecs)}

                      {/* Bottom Meta & Actions */}
                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                        {(item.compatibleHpMin || item.compatibleHpMax) && (
                          <span className="bg-foreground/5 flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-bold">
                            <Gauge size={14} className="text-[var(--color-brand-green)]" />
                            {item.compatibleHpMin && item.compatibleHpMax
                              ? `${item.compatibleHpMin} - ${item.compatibleHpMax} HP`
                              : item.compatibleHpMin
                                ? `>= ${item.compatibleHpMin} HP`
                                : `<= ${item.compatibleHpMax} HP`}
                          </span>
                        )}

                        {item.workingWidthFt && (
                          <span className="bg-foreground/5 flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-bold">
                            <Layers size={14} className="text-[var(--color-brand-orange)]" />
                            {item.workingWidthFt} Ft Width
                          </span>
                        )}

                        {item.weightKg && (
                          <span className="bg-foreground/5 flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-bold">
                            <Weight size={14} className="text-blue-500" />
                            {item.weightKg} Kg
                          </span>
                        )}

                        {item.usageType && (
                          <span className="rounded-xl border border-[var(--color-brand-green)]/20 bg-[var(--color-brand-green)]/10 px-3 py-1.5 text-xs font-bold text-[var(--color-brand-green)]">
                            {item.usageType}
                          </span>
                        )}

                        <div className="ml-auto flex items-center gap-2">
                          {item.brochureUrl && (
                            <a
                              href={item.brochureUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-foreground/5 hover:bg-foreground/10 text-foreground rounded-xl p-2 transition-colors"
                              title="Download Brochure"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <FileText size={16} />
                            </a>
                          )}

                          <span className="flex items-center gap-2 rounded-xl border border-[var(--color-brand-green)]/20 bg-[var(--color-brand-green)]/10 px-4 py-2.5 text-xs font-black tracking-widest text-[var(--color-brand-green)] uppercase transition-colors group-hover:text-[var(--color-brand-orange)]">
                            Details <ChevronRight size={14} strokeWidth={3} />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              }

              // Grid Card Presentation
              return (
                <Link
                  key={item.id}
                  href={`/implements/${item.slug || item.id}`}
                  className="spatial-card group bg-background relative flex flex-1 cursor-pointer flex-col justify-between overflow-hidden rounded-[2.5rem] border border-[var(--border-subtle)] p-5 transition-all duration-500 hover:-translate-y-2 hover:border-[var(--color-brand-green)]/40 hover:shadow-[0_20px_40px_-10px_rgba(74,118,53,0.15)]"
                >
                  <div>
                    {/* Top Brand & Category Badges */}
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-black tracking-[0.2em] text-[var(--color-brand-green)] uppercase">
                        {item.brand?.name || 'Equipment'}
                      </span>
                      <span className="bg-foreground/5 text-muted shrink-0 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[10px] font-extrabold tracking-wider uppercase">
                        {item.category?.name || 'Implement'}
                      </span>
                    </div>

                    {/* Media Image Container */}
                    <div className="group/img relative mb-5 flex h-48 w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white dark:bg-white p-4">
                      {primaryImage ? (
                        <img
                          src={primaryImage}
                          alt={item.modelName}
                          className="relative z-0 h-full w-full object-contain transition-transform duration-500 group-hover/img:scale-110"
                        />
                      ) : (
                        <Wrench
                          className="text-foreground/20 h-20 w-20 transition-all duration-500 group-hover/img:scale-110"
                          strokeWidth={1}
                        />
                      )}

                      {item.brochureUrl && (
                        <a
                          href={item.brochureUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-background/80 text-foreground absolute top-3 right-3 z-10 rounded-xl border border-[var(--border-subtle)] p-2 shadow-sm backdrop-blur-md transition-colors hover:text-[var(--color-brand-green)]"
                          title="Download Brochure"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText size={14} />
                        </a>
                      )}
                    </div>

                    {/* Content Section */}
                    <div className="flex flex-col gap-2 px-1">
                      <h3 className="text-foreground line-clamp-1 text-xl font-black tracking-tight transition-colors group-hover:text-[var(--color-brand-green)]">
                        {item.modelName}
                      </h3>

                      {/* Specifications Pills */}
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                        {(item.compatibleHpMin || item.compatibleHpMax) && (
                          <span className="bg-foreground/5 text-foreground flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1">
                            <Gauge size={12} className="text-[var(--color-brand-green)]" />
                            {item.compatibleHpMin && item.compatibleHpMax
                              ? `${item.compatibleHpMin}-${item.compatibleHpMax} HP`
                              : item.compatibleHpMin
                                ? `>= ${item.compatibleHpMin} HP`
                                : `<= ${item.compatibleHpMax} HP`}
                          </span>
                        )}
                        {item.workingWidthFt && (
                          <span className="bg-foreground/5 text-foreground rounded-lg border border-[var(--border-subtle)] px-2.5 py-1">
                            {item.workingWidthFt} Ft
                          </span>
                        )}
                        {item.weightKg && (
                          <span className="bg-foreground/5 text-foreground rounded-lg border border-[var(--border-subtle)] px-2.5 py-1">
                            {item.weightKg} kg
                          </span>
                        )}
                      </div>

                      {/* Dynamic Specifications */}
                      {renderDynamicSpecs(item.additionalSpecs)}
                    </div>
                  </div>

                  {/* Pricing & CTA */}
                  <div className="mt-6 flex items-end justify-between border-t border-[var(--border-subtle)] pt-4">
                    <div>
                      <p className="text-muted mb-0.5 text-[10px] font-black tracking-wider uppercase">
                        Estimated Price
                      </p>
                      <p className="text-foreground text-lg font-black tracking-tight md:text-xl">
                        {priceFormatted}
                      </p>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand-green)] text-white shadow-[var(--color-brand-green)]/30 shadow-lg transition-transform group-hover:scale-110 group-hover:rotate-12">
                      <ChevronRight size={18} strokeWidth={3} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div className="mt-12 mb-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 1}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                page === 1
                  ? 'bg-foreground/5 text-muted cursor-not-allowed'
                  : 'bg-background border border-[var(--border-subtle)] hover:border-[var(--color-brand-green)] hover:text-[var(--color-brand-green)] hover:shadow-lg cursor-pointer'
              }`}
            >
              <ChevronLeft size={18} strokeWidth={3} />
            </button>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                if (totalPages > 7) {
                  if (pageNum !== 1 && pageNum !== totalPages && Math.abs(page - pageNum) > 1) {
                    if (pageNum === 2 || pageNum === totalPages - 1)
                      return (
                        <span key={pageNum} className="text-muted px-1">
                          ...
                        </span>
                      );
                    return null;
                  }
                }

                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    className={`h-11 w-11 rounded-full text-xs font-black transition-all cursor-pointer ${
                      page === pageNum
                        ? 'scale-105 bg-[var(--color-brand-green)] text-white shadow-[var(--color-brand-green)]/30 shadow-lg'
                        : 'text-muted hover:bg-foreground/5 hover:text-foreground bg-transparent'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handlePageChange(page + 1)}
              disabled={page === totalPages}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                page === totalPages
                  ? 'bg-foreground/5 text-muted cursor-not-allowed'
                  : 'bg-background border border-[var(--border-subtle)] hover:border-[var(--color-brand-green)] hover:text-[var(--color-brand-green)] hover:shadow-lg cursor-pointer'
              }`}
            >
              <ChevronRight size={18} strokeWidth={3} />
            </button>
          </div>
        )}
      </div>

      {/* ===================== MOBILE FILTER MODAL (DRAWER / BOTTOM SHEET) ===================== */}
      {showMobileFilterModal && (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end lg:hidden animate-fade-in">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm -z-10"
            onClick={() => setShowMobileFilterModal(false)}
          />
          <div className="relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[2.25rem] border-t border-black/10 dark:border-white/10 bg-background shadow-2xl animate-slide-up">
            {/* Grab Handle */}
            <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-foreground/20" />

            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-black/5 dark:border-white/5 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
                  <SlidersHorizontal size={16} />
                </div>
                <h3 className="text-lg font-black tracking-tight text-foreground">Filters</h3>
                {activeFiltersCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-brand-green)] px-1.5 text-[10px] font-black text-white">
                    {activeFiltersCount}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline px-2 py-1 cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMobileFilterModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/5 text-muted hover:text-foreground cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Filter Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
              {/* SECTION 0: Search Model */}
              <div className="space-y-2">
                <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                  Search Model
                </span>
                <div className="relative">
                  <Search size={14} className="text-muted absolute top-1/2 left-3 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Rotavator, Cultivator..."
                    value={searchQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchQuery(val);
                      updateUrlParams({ search: val, page: 1 });
                    }}
                    className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-foreground/[0.03] py-2.5 pr-8 pl-9 text-xs font-bold text-foreground focus:outline-none focus:border-[var(--color-brand-green)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        updateUrlParams({ search: null, page: 1 });
                      }}
                      className="text-muted absolute top-1/2 right-2.5 -translate-y-1/2"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* SECTION 1: Series / Family (when brand selected & has families) */}
              {selectedBrand !== '' && families.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                      {activeBrandDetails?.name || 'Brand'} Series / Family
                    </span>
                    {selectedFamily !== '' && (
                      <button
                        type="button"
                        onClick={() => handleSelectFamily('')}
                        className="text-[11px] font-bold text-[var(--color-brand-orange)]"
                      >
                        Clear Family
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectFamily('')}
                      className={`flex items-center justify-between rounded-xl p-3 text-left text-xs font-bold transition-all cursor-pointer ${
                        selectedFamily === ''
                          ? 'border-2 border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]'
                          : 'border border-black/8 dark:border-white/10 bg-foreground/[0.02] text-foreground/80'
                      }`}
                    >
                      <span>All Models</span>
                      {selectedFamily === '' && (
                        <Check size={14} className="text-[var(--color-brand-green)]" />
                      )}
                    </button>

                    {families.map((family) => {
                      const isSelected =
                        selectedFamily !== '' && Number(selectedFamily) === Number(family.id);
                      const implementCount = family.implements?.length;
                      return (
                        <button
                          key={family.id}
                          type="button"
                          onClick={() => handleSelectFamily(family.id)}
                          className={`flex items-center justify-between rounded-xl p-3 text-left text-xs font-bold transition-all cursor-pointer ${
                            isSelected
                              ? 'border-2 border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] shadow-sm'
                              : 'border border-black/8 dark:border-white/10 bg-foreground/[0.02] text-foreground/80'
                          }`}
                        >
                          <div className="flex flex-col truncate pr-1">
                            <span className="truncate">
                              {formatImplementFamilyName(family.name)}
                            </span>
                            {implementCount !== undefined && implementCount > 0 && (
                              <span className="text-[10px] text-muted font-normal">
                                {implementCount} Models
                              </span>
                            )}
                          </div>
                          {isSelected && (
                            <Check size={14} className="text-[var(--color-brand-green)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 2: Compatible HP */}
              <div className="space-y-2.5">
                <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                  Compatible HP Range
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {IMPLEMENT_HP_OPTIONS.map((hp) => {
                    const isSelected = selectedHp === hp.value;
                    return (
                      <button
                        key={hp.value}
                        type="button"
                        onClick={() => {
                          const next = isSelected && hp.value !== '' ? '' : hp.value;
                          updateUrlParams({ hp: next || null, page: 1 });
                        }}
                        className={`flex flex-col rounded-xl p-3 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-2 border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] shadow-sm'
                            : 'border border-black/8 dark:border-white/10 bg-foreground/[0.02] text-foreground/80'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-black">{hp.label}</span>
                          {isSelected && (
                            <Check size={14} className="text-[var(--color-brand-green)]" />
                          )}
                        </div>
                        <span className="text-[10px] text-muted mt-0.5">{hp.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 3: Category */}
              {categories.length > 0 && (
                <div className="space-y-2.5">
                  <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                    Category
                  </span>
                  <div className="custom-scrollbar max-h-40 overflow-y-auto space-y-1 pr-1">
                    <button
                      type="button"
                      onClick={() => {
                        updateUrlParams({ category: null, page: 1 });
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer ${
                        selectedCategory === ''
                          ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                          : 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>All Categories</span>
                      {selectedCategory === '' && <Check size={13} strokeWidth={2.5} />}
                    </button>

                    {categories.map((cat) => {
                      const isSelected =
                        selectedCategory !== '' && Number(selectedCategory) === Number(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            const next = isSelected ? '' : cat.id;
                            updateUrlParams({ category: next !== '' ? cat.slug : null, page: 1 });
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                              : 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          {isSelected && <Check size={13} strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION 4: Usage Type */}
              <div className="space-y-2.5">
                <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                  Usage Type
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {IMPLEMENT_USAGE_OPTIONS.map((usage) => {
                    const isSelected = selectedUsage === usage.value;
                    return (
                      <button
                        key={usage.value}
                        type="button"
                        onClick={() => {
                          const next = isSelected && usage.value !== '' ? '' : usage.value;
                          updateUrlParams({ usage: next || null, page: 1 });
                        }}
                        className={`flex items-center justify-between rounded-xl p-3 text-left text-xs font-black transition-all cursor-pointer ${
                          isSelected
                            ? 'border-2 border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] shadow-sm'
                            : 'border border-black/8 dark:border-white/10 bg-foreground/[0.02] text-foreground/80'
                        }`}
                      >
                        <span className="truncate">{usage.label}</span>
                        {isSelected && (
                          <Check size={14} className="text-[var(--color-brand-green)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 5: Budget / Price Range */}
              <div className="space-y-2.5">
                <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                  Budget / Price Range
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {IMPLEMENT_PRICE_OPTIONS.map((price) => {
                    const isSelected = selectedPrice === price.value;
                    return (
                      <button
                        key={price.value}
                        type="button"
                        onClick={() => {
                          const next = isSelected && price.value !== '' ? '' : price.value;
                          updateUrlParams({ price: next || null, page: 1 });
                        }}
                        className={`flex items-center justify-between rounded-xl p-3 text-left text-xs font-black transition-all cursor-pointer ${
                          isSelected
                            ? 'border-2 border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] shadow-sm'
                            : 'border border-black/8 dark:border-white/10 bg-foreground/[0.02] text-foreground/80'
                        }`}
                      >
                        <span>{price.label}</span>
                        {isSelected && (
                          <Check size={14} className="text-[var(--color-brand-green)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SECTION 6: Brand Filter */}
              <div className="space-y-2.5">
                <span className="text-muted text-[11px] font-black tracking-widest uppercase">
                  Brand Selection
                </span>
                <div className="relative">
                  <Search size={14} className="text-muted absolute top-1/2 left-3 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search brand..."
                    value={brandSearchInput}
                    onChange={(e) => setBrandSearchInput(e.target.value)}
                    className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-foreground/[0.03] py-2 pr-8 pl-9 text-xs font-bold text-foreground focus:outline-none focus:border-[var(--color-brand-green)]"
                  />
                  {brandSearchInput && (
                    <button
                      type="button"
                      onClick={() => setBrandSearchInput('')}
                      className="text-muted absolute top-1/2 right-2.5 -translate-y-1/2"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="custom-scrollbar max-h-40 overflow-y-auto space-y-1 pr-1">
                  <button
                    type="button"
                    onClick={() => handleSelectBrand('')}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer ${
                      selectedBrand === ''
                        ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                        : 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span>All Brands</span>
                    {selectedBrand === '' && <Check size={13} strokeWidth={2.5} />}
                  </button>

                  {equipmentBrands
                    .filter(
                      (b) =>
                        !brandSearchInput ||
                        b.name.toLowerCase().includes(brandSearchInput.toLowerCase())
                    )
                    .map((b) => {
                      const isSelected =
                        selectedBrand !== '' && Number(selectedBrand) === Number(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSelectBrand(isSelected ? '' : b.id)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                              : 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="truncate">{b.name}</span>
                          {isSelected && <Check size={13} strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Sticky Action Footer */}
            <div className="flex shrink-0 items-center gap-3 border-t border-black/10 dark:border-white/10 bg-background/95 backdrop-blur-md p-4">
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex-1 rounded-full border border-black/10 dark:border-white/15 bg-foreground/5 py-3 text-xs font-black text-foreground hover:bg-foreground/10 transition-colors cursor-pointer"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setShowMobileFilterModal(false)}
                className="flex-[2] rounded-full bg-[var(--color-brand-green)] py-3 text-xs font-black text-white shadow-lg shadow-[var(--color-brand-green)]/25 hover:bg-[var(--color-brand-green-dark)] transition-all cursor-pointer"
              >
                Apply Filters ({totalImplements} Implements)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MOBILE SORT MODAL ===================== */}
      {showMobileSortModal && (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end lg:hidden animate-fade-in">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm -z-10"
            onClick={() => setShowMobileSortModal(false)}
          />
          <div className="relative flex w-full flex-col overflow-hidden rounded-t-[2.25rem] border-t border-black/10 dark:border-white/10 bg-background shadow-2xl animate-slide-up p-5 space-y-4">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-foreground/20" />
            <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
              <h3 className="text-base font-black text-foreground">Sort Implements</h3>
              <button
                type="button"
                onClick={() => setShowMobileSortModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/5 text-muted hover:text-foreground cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-1">
              {IMPLEMENT_SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updateUrlParams({ sort: opt.value, page: 1 });
                    setShowMobileSortModal(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl p-3 text-xs font-bold transition-all cursor-pointer ${
                    sortBy === opt.value
                      ? 'bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] font-black'
                      : 'text-foreground/80 hover:bg-foreground/5'
                  }`}
                >
                  <span>{opt.label}</span>
                  {sortBy === opt.value && (
                    <Check size={14} className="text-[var(--color-brand-green)]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== MOBILE FLOATING ACTION BAR ===================== */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full border border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#151c17]/95 px-5 py-2.5 shadow-2xl backdrop-blur-xl lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileFilterModal(true)}
          className="flex items-center gap-1.5 text-xs font-black text-foreground hover:text-[var(--color-brand-green)] transition-colors cursor-pointer"
        >
          <SlidersHorizontal size={15} className="text-[var(--color-brand-green)]" />
          <span>Filters</span>
          {activeFiltersCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-brand-green)] px-1 text-[10px] font-black text-white">
              {activeFiltersCount}
            </span>
          )}
        </button>

        <span className="h-4 w-px bg-foreground/15" />

        <button
          type="button"
          onClick={() => setShowMobileSortModal(true)}
          className="flex items-center gap-1.5 text-xs font-black text-foreground hover:text-[var(--color-brand-green)] transition-colors cursor-pointer"
        >
          <ArrowUpDown size={14} className="text-muted" />
          <span className="max-w-[120px] truncate">{currentSortLabel}</span>
        </button>
      </div>
    </div>
  );
}

export default function ImplementsListingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--color-brand-green)] border-t-transparent"></div>
        </div>
      }
    >
      <ImplementsListingContent />
    </Suspense>
  );
}
