'use client';

import React, { use, useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Wrench,
  Search,
  ChevronRight,
  Globe,
  Gauge,
  Layers,
  Weight,
  FileText,
  SlidersHorizontal,
  Check,
  Landmark,
} from 'lucide-react';
import { equipmentBrandAPI, EquipmentBrand } from '@/lib/api/equipmentBrands';
import { implementAPI, Implement, getImplementCoverUrl } from '@/lib/api/implements';
import { implementFamilyAPI, ImplementFamily } from '@/lib/api/implementFamilies';
import { TractorLoader } from '@/components/ui/TractorLoader';
import { formatImplementFamilyName } from '@/lib/utils/implement-family-format';
import { getMediaUrl } from '@/lib/utils/image';
import { unslugify } from '@/lib/utils/slug';

export default function SingleImplementBrandPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const rawSlug = decodeURIComponent(resolvedParams.slug);

  const [brand, setBrand] = useState<EquipmentBrand | null>(null);
  const [implementsList, setImplementsList] = useState<Implement[]>([]);
  const [families, setFamilies] = useState<ImplementFamily[]>([]);
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | ''>('');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let isMounted = true;

    async function loadBrandAndImplements() {
      try {
        setLoading(true);
        setLogoFailed(false);
        setSelectedFamilyId('');

        const brandsRes = await equipmentBrandAPI.getAllEquipmentBrands({
          limit: 100,
          isActive: 'true',
        });

        let matchedBrand: EquipmentBrand | undefined;
        if (brandsRes.success && brandsRes.data) {
          const payload = brandsRes.data as unknown as {
            data?: EquipmentBrand[];
            brands?: EquipmentBrand[];
          };
          const list = Array.isArray(brandsRes.data)
            ? brandsRes.data
            : payload.data || payload.brands || [];
          const normalized = rawSlug.trim().toLowerCase();
          matchedBrand = list.find(
            (b) =>
              b.slug?.toLowerCase() === normalized ||
              b.name?.toLowerCase() === normalized ||
              String(b.id) === normalized
          );
        }

        if (!isMounted) return;

        if (matchedBrand) {
          setBrand(matchedBrand);
          const [implRes, famRes] = await Promise.all([
            implementAPI.getAllImplements({
              brandId: matchedBrand.id,
              limit: 100,
            }),
            implementFamilyAPI
              .getAllImplementFamilies({
                brandId: matchedBrand.id,
                isActive: true,
                limit: 100,
              })
              .catch(() => null),
          ]);

          if (!isMounted) return;

          if (implRes.success && implRes.data) {
            setImplementsList(implRes.data.data || implRes.data.implements || []);
          } else {
            setImplementsList([]);
          }

          if (famRes?.success && famRes.data) {
            setFamilies(famRes.data.data || []);
          } else {
            setFamilies([]);
          }
        } else {
          setBrand(null);
          setFamilies([]);
          const fallbackRes = await implementAPI.getAllImplements({
            search: unslugify(rawSlug),
            limit: 100,
          });
          if (isMounted && fallbackRes.success && fallbackRes.data) {
            setImplementsList(fallbackRes.data.data || fallbackRes.data.implements || []);
          }
        }
      } catch (err) {
        console.error('Error loading implement brand page:', err);
        if (isMounted) {
          setImplementsList([]);
          setFamilies([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadBrandAndImplements();
    return () => {
      isMounted = false;
    };
  }, [rawSlug]);

  const displayName = brand?.name || unslugify(rawSlug);

  const filteredImplements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return implementsList.filter((item) => {
      if (selectedFamilyId !== '' && Number(item.familyId ?? item.family?.id) !== Number(selectedFamilyId)) {
        return false;
      }
      if (!q) return true;
      return (
        item.modelName?.toLowerCase().includes(q) ||
        item.category?.name?.toLowerCase().includes(q) ||
        item.usageType?.toLowerCase().includes(q)
      );
    });
  }, [implementsList, searchQuery, selectedFamilyId]);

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

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <TractorLoader />
      </div>
    );
  }

  return (
    <div className="animate-fade-in mx-auto max-w-[1440px] space-y-6 px-3.5 pt-0 pb-20 sm:space-y-8 sm:px-6 sm:pt-1 lg:px-8 lg:pt-2">
      {/* Breadcrumb */}
      <nav className="text-muted flex flex-wrap items-center gap-2 text-xs font-bold">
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
        <ChevronRight size={12} />
        <Link
          href="/implements/brands"
          className="transition-colors hover:text-[var(--color-brand-green)]"
        >
          Brands
        </Link>
        <ChevronRight size={12} />
        <span className="text-foreground">{displayName}</span>
      </nav>

      {/* Brand Hero Banner */}
      <div className="relative overflow-hidden rounded-[24px] border border-black/10 bg-gradient-to-br from-emerald-500/10 via-white/80 to-amber-500/10 p-4 shadow-lg backdrop-blur-xl sm:rounded-3xl sm:p-8 md:p-10 dark:border-white/10 dark:from-emerald-950/40 dark:via-[#111713]/90 dark:to-amber-950/30 dark:shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[var(--color-brand-green)]/20 blur-[90px] dark:bg-[var(--color-brand-green)]/25" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-60 w-60 rounded-full bg-[var(--color-brand-orange)]/15 blur-[80px] dark:bg-[var(--color-brand-orange)]/20" />

        <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="flex w-full flex-col items-center gap-4 text-center sm:w-auto sm:flex-row sm:items-start sm:gap-5 sm:text-left">
            <div className="implement-image-stage flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-black/10 p-3 shadow-md sm:h-28 sm:w-28 dark:border-white/10">
              {brand?.logoUrl && !logoFailed ? (
                <img
                  src={getMediaUrl(brand.logoUrl)}
                  alt={displayName}
                  onError={() => setLogoFailed(true)}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-[var(--color-brand-green)]/15 to-[var(--color-brand-green)]/5 text-4xl font-black text-[var(--color-brand-green)]">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="text-foreground text-2xl font-black tracking-tight sm:text-3xl lg:text-4xl">
                  {displayName} Implements
                </h1>
                <span className="rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-brand-green)]">
                  {implementsList.length} {implementsList.length === 1 ? 'Model' : 'Models'}
                </span>
              </div>
              <p className="text-muted mt-2 max-w-2xl text-xs leading-relaxed font-medium sm:text-sm">
                Explore all {displayName} agricultural implements in India. Compare tractor HP
                compatibility, working width, specifications, and latest price ranges.
              </p>
              {brand?.country && (
                <div className="text-muted mt-3 flex flex-wrap items-center justify-center gap-4 text-xs font-bold sm:justify-start">
                  <span className="flex items-center gap-1.5">
                    <Globe size={13} className="text-[var(--color-brand-green)]" /> Origin:{' '}
                    {brand.country}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-3 md:w-auto md:justify-end">
            <Link
              href={brand ? `/implements?brand=${brand.slug}` : '/implements'}
              className="text-foreground inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white/80 px-4 py-2.5 text-xs font-bold transition-all hover:bg-black/5 active:scale-95 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
            >
              <SlidersHorizontal size={14} className="text-[var(--color-brand-green)]" />
              <span>Filter Catalog</span>
            </Link>
            <Link
              href="/loan/implement"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-brand-green)] px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:bg-[var(--color-brand-green-dark)] active:scale-95"
            >
              <Landmark size={14} />
              <span>Implement Loan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Brand Families / Series Strip */}
      {families.length > 0 && (
        <div className="flex flex-col gap-3 rounded-[24px] border border-black/8 bg-white/85 p-4 shadow-sm backdrop-blur-xl sm:rounded-[2rem] sm:p-5 dark:border-white/10 dark:bg-[#121814]/90">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
              <Layers size={17} />
            </div>
            <h2 className="text-foreground text-sm font-black sm:text-base">
              {displayName} Series &amp; Families
            </h2>
            <span className="rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-[11px] font-black text-[var(--color-brand-green)]">
              {families.length} Series
            </span>
          </div>

          <div className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 sm:mx-0 sm:w-full sm:px-0">
            <button
              type="button"
              onClick={() => setSelectedFamilyId('')}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black whitespace-nowrap transition-all ${
                selectedFamilyId === ''
                  ? 'bg-[var(--color-brand-green)] text-white shadow-md'
                  : 'text-foreground/80 border border-black/8 bg-black/[0.02] hover:bg-black/5 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/10'
              }`}
            >
              <span>All Models</span>
              {selectedFamilyId === '' && <Check size={13} strokeWidth={2.5} />}
            </button>
            {families.map((family) => {
              const isSelected = Number(selectedFamilyId) === Number(family.id);
              return (
                <button
                  key={family.id}
                  type="button"
                  onClick={() => setSelectedFamilyId(isSelected ? '' : family.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black whitespace-nowrap transition-all ${
                    isSelected
                      ? 'bg-[var(--color-brand-green)] text-white shadow-md'
                      : 'text-foreground/80 border border-black/8 bg-black/[0.02] hover:border-[var(--color-brand-green)]/40 hover:bg-black/5 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/10'
                  }`}
                >
                  <span>{formatImplementFamilyName(family.name)}</span>
                  {isSelected && <Check size={13} strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <h2 className="text-foreground text-lg font-black">
          All {displayName} Models ({filteredImplements.length})
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="text-muted absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${displayName} models...`}
            className="bg-card/80 text-foreground placeholder:text-muted w-full rounded-xl border border-black/10 py-2.5 pr-4 pl-10 text-xs font-bold focus:border-[var(--color-brand-green)] focus:outline-none dark:border-white/10"
          />
        </div>
      </div>

      {/* Implements Grid */}
      {filteredImplements.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 p-8 text-center sm:rounded-3xl sm:p-12 dark:border-white/10">
          <Wrench size={40} className="text-muted mb-3 opacity-40" />
          <p className="text-foreground text-sm font-black">
            No {displayName} implements found
          </p>
          <p className="text-muted mt-1 text-xs font-medium">
            {searchQuery.trim() || selectedFamilyId !== ''
              ? 'Try clearing your search or series filter.'
              : 'Check back soon or browse all implement brands.'}
          </p>
          <Link
            href="/implements/brands"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-green)] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--color-brand-green-dark)]"
          >
            Browse All Brands
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredImplements.map((item) => {
            const primaryImage = getImplementCoverUrl(item);
            const priceFormatted = formatPrice(item.priceMin, item.priceMax);

            return (
              <div
                key={item.id}
                className="group spatial-card bg-background relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-[var(--border-subtle)] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--color-brand-green)]/40 hover:shadow-xl dark:border-white/10"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-black tracking-[0.18em] text-[var(--color-brand-green)] uppercase">
                      {displayName}
                    </span>
                    <span className="bg-foreground/5 text-muted shrink-0 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase">
                      {item.category?.name || 'Implement'}
                    </span>
                  </div>

                  <Link
                    href={`/implements/${item.slug || item.id}`}
                    className="implement-image-stage relative mb-4 flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] p-3"
                  >
                    {primaryImage ? (
                      <img
                        src={primaryImage}
                        alt={item.modelName}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-108"
                      />
                    ) : (
                      <Wrench
                        className="text-foreground/20 h-16 w-16 transition-transform duration-500 group-hover:scale-108"
                        strokeWidth={1.2}
                      />
                    )}
                  </Link>

                  <Link href={`/implements/${item.slug || item.id}`}>
                    <h3 className="text-foreground line-clamp-1 text-lg font-black tracking-tight transition-colors group-hover:text-[var(--color-brand-green)]">
                      {item.modelName}
                    </h3>
                  </Link>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                    {(item.compatibleHpMin || item.compatibleHpMax) && (
                      <span className="bg-foreground/5 text-foreground flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1">
                        <Gauge size={12} className="text-[var(--color-brand-green)]" />
                        {item.compatibleHpMin && item.compatibleHpMax
                          ? `${item.compatibleHpMin}-${item.compatibleHpMax} HP`
                          : item.compatibleHpMin
                            ? `>= ${item.compatibleHpMin} HP`
                            : `<= ${item.compatibleHpMax} HP`}
                      </span>
                    )}
                    {item.workingWidthFt && (
                      <span className="bg-foreground/5 text-foreground rounded-lg border border-[var(--border-subtle)] px-2 py-1">
                        {item.workingWidthFt} Ft
                      </span>
                    )}
                    {item.weightKg && (
                      <span className="bg-foreground/5 text-foreground flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1">
                        <Weight size={11} className="text-blue-500" />
                        {item.weightKg} kg
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-[var(--border-subtle)] pt-3.5">
                  <div className="mb-3">
                    <p className="text-muted text-[10px] font-bold tracking-wider uppercase">
                      Estimated Price
                    </p>
                    <p className="text-foreground text-base font-black tracking-tight">
                      {priceFormatted}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/implements/${item.slug || item.id}`}
                      className="flex-1 rounded-xl bg-[var(--color-brand-green)] py-2 text-center text-xs font-bold text-white transition-all hover:bg-[var(--color-brand-green-dark)] active:scale-95"
                    >
                      View Details
                    </Link>
                    {item.brochureUrl && (
                      <a
                        href={item.brochureUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Download Brochure"
                        className="text-foreground bg-foreground/5 hover:bg-foreground/10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] transition-colors"
                      >
                        <FileText size={14} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
