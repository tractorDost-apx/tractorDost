'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Search, ChevronRight, Globe, Wrench, Star } from 'lucide-react';
import { equipmentBrandAPI, EquipmentBrand } from '@/lib/api/equipmentBrands';
import { getMediaUrl } from '@/lib/utils/image';

export default function ImplementBrandsListingPage() {
  const [brands, setBrands] = useState<EquipmentBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [failedLogos, setFailedLogos] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let isMounted = true;
    const fetchBrands = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await equipmentBrandAPI.getAllEquipmentBrands({
          limit: 100,
          isActive: 'true',
        });
        if (isMounted) {
          if (res.success && res.data) {
            const payload = res.data as unknown as {
              data?: EquipmentBrand[];
              brands?: EquipmentBrand[];
            };
            const list = Array.isArray(res.data)
              ? res.data
              : payload.data || payload.brands || [];
            setBrands(list);
          } else {
            setBrands([]);
          }
        }
      } catch (err) {
        console.error('Failed to load implement brands', err);
        if (isMounted) {
          setError('Failed to load implement brands. Please try again.');
          setBrands([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchBrands();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (brand) =>
        brand.name.toLowerCase().includes(q) ||
        brand.country?.toLowerCase().includes(q)
    );
  }, [brands, searchQuery]);

  const handleLogoError = (brandId: number) => {
    setFailedLogos((prev) => (prev[brandId] ? prev : { ...prev, [brandId]: true }));
  };

  return (
    <div className="animate-fade-in mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-3.5 pt-0 pb-24 sm:px-6 sm:pt-1 lg:px-8 lg:pt-2">
      {/* BREADCRUMBS */}
      <nav className="text-muted mb-4 flex items-center gap-2 text-xs font-bold sm:mb-6">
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
        <span className="text-foreground">Brands</span>
      </nav>

      {/* HEADER / HERO SECTION (Matches /brands and /implements design) */}
      <div className="relative mb-5 overflow-hidden rounded-[24px] border border-black/10 bg-gradient-to-br from-emerald-500/10 via-white/80 to-amber-500/10 p-4 shadow-lg backdrop-blur-xl sm:mb-8 sm:rounded-[30px] sm:p-6 md:mb-10 md:rounded-[2.5rem] md:p-10 lg:p-12 dark:border-white/10 dark:from-emerald-950/40 dark:via-[#111713]/90 dark:to-amber-950/30 dark:shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[var(--color-brand-green)]/20 blur-[90px] sm:h-96 sm:w-96 dark:bg-[var(--color-brand-green)]/25" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-60 w-60 rounded-full bg-[var(--color-brand-orange)]/15 blur-[80px] sm:h-80 sm:w-80 dark:bg-[var(--color-brand-orange)]/20" />

        <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:gap-6 lg:flex-row lg:items-center">
          <div className="flex w-full max-w-3xl flex-col gap-2 sm:gap-3">
            {/* Top Row: Badge + Mobile Metric Pill */}
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[var(--color-brand-green)] uppercase sm:px-3.5 sm:py-1 sm:text-xs">
                <Star size={11} className="fill-current sm:size-[13px]" /> Leading Manufacturers
              </span>
              {/* Mobile-only compact metric pill */}
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/15 px-2.5 py-0.5 text-[10.5px] font-black text-[var(--color-brand-green)] lg:hidden">
                <Wrench size={12} /> {brands.length} Brands
              </span>
            </div>

            <h1 className="text-foreground text-2xl leading-tight font-black tracking-tight sm:text-4xl lg:text-5xl">
              Explore{' '}
              <span className="bg-gradient-to-r from-[var(--color-brand-green)] via-emerald-600 to-[var(--color-brand-orange)] bg-clip-text text-transparent">
                Implement Brands
              </span>
            </h1>

            <p className="text-muted line-clamp-2 text-xs leading-relaxed font-medium sm:text-base sm:text-lg md:line-clamp-none">
              Discover the most trusted agricultural implement and equipment manufacturers in India.
              Explore rotavators, cultivators, ploughs, seeders, and harvesting attachments by brand.
            </p>
          </div>

          {/* Desktop Right Metric Box */}
          <div className="z-10 hidden shrink-0 items-center gap-4 rounded-3xl border border-black/8 bg-white/80 p-5 shadow-lg backdrop-blur-md lg:flex dark:border-white/10 dark:bg-[#151c17]/90">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-brand-green)]/15 text-[var(--color-brand-green)]">
              <Wrench size={30} strokeWidth={1.8} />
            </div>
            <div className="flex flex-col">
              <span className="text-foreground text-3xl font-black tracking-tight">
                {brands.length}
              </span>
              <span className="text-muted text-[10px] font-black tracking-widest uppercase">
                Brands Found
              </span>
              <span className="mt-0.5 text-[11px] font-bold text-[var(--color-brand-green)]">
                ✓ Verified Equipment Brands
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div className="mb-8 flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted text-sm font-bold">
          Showing <span className="text-foreground">{filteredBrands.length}</span> of{' '}
          <span className="text-foreground">{brands.length}</span> brands
        </p>
        <div className="relative w-full md:w-96">
          <Search size={20} className="text-muted absolute top-1/2 left-4 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search implement brands..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-background w-full rounded-[1.5rem] border border-[var(--border-subtle)] py-3.5 pr-4 pl-12 text-sm font-bold shadow-sm transition-all focus:border-[var(--color-brand-green)]/50 focus:shadow-[0_4px_20px_rgba(74,118,53,0.1)] focus:outline-none sm:text-base dark:border-white/10"
          />
        </div>
      </div>

      {/* ERROR STATE */}
      {error && (
        <div className="mb-8 rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-center text-sm font-bold text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* BRANDS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="bg-foreground/5 h-64 animate-pulse rounded-[2rem]" />
          ))}
        </div>
      ) : filteredBrands.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center sm:py-16">
          <div className="bg-foreground/5 mb-3 flex h-14 w-14 items-center justify-center rounded-full sm:mb-4 sm:h-20 sm:w-20">
            <Search className="text-muted h-6 w-6 sm:h-9 sm:w-9" />
          </div>
          <h3 className="text-foreground mb-1.5 text-lg font-black sm:text-2xl">No brands found</h3>
          <p className="text-muted max-w-sm text-xs leading-relaxed font-medium sm:text-sm">
            {searchQuery.trim()
              ? `We couldn't find any implement brands matching "${searchQuery}". Try a different search term.`
              : 'No active implement brands are available right now.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredBrands.map((brand) => {
            const hasValidLogo = Boolean(brand.logoUrl && !failedLogos[brand.id]);

            return (
              <Link
                key={brand.id}
                href={`/implements/brands/${brand.slug}`}
                className="group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border border-black/8 bg-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[var(--color-brand-green)]/40 hover:shadow-xl dark:border-white/10 dark:bg-[#151c18]"
              >
                {/* Logo Stage */}
                <div className="relative flex h-48 w-full items-center justify-center overflow-hidden border-b border-black/5 bg-white p-3 sm:h-52 sm:p-4 dark:border-white/5 dark:bg-card">
                  {hasValidLogo ? (
                    <img
                      src={getMediaUrl(brand.logoUrl)}
                      alt={brand.name}
                      loading="lazy"
                      decoding="async"
                      onError={() => handleLogoError(brand.id)}
                      className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-108 sm:p-3"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[var(--color-brand-green)]/20 bg-gradient-to-br from-[var(--color-brand-green)]/15 to-[var(--color-brand-green)]/5 text-4xl font-black text-[var(--color-brand-green)] shadow-xs transition-transform duration-300 group-hover:scale-110">
                      {brand.name.charAt(0)}
                    </div>
                  )}
                </div>

                {/* Brand Info */}
                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <h3 className="text-foreground mb-3 line-clamp-1 text-xl font-black transition-colors group-hover:text-[var(--color-brand-green)]">
                    {brand.name}
                  </h3>

                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {brand.country && (
                      <span className="text-muted bg-foreground/5 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold">
                        <Globe size={12} /> {brand.country}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                    <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-brand-green)] uppercase">
                      <Wrench size={14} /> View Implements
                    </span>
                    <div className="bg-foreground/5 flex h-8 w-8 items-center justify-center rounded-full transition-colors group-hover:bg-[var(--color-brand-green)] group-hover:text-white">
                      <ChevronRight size={16} />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
