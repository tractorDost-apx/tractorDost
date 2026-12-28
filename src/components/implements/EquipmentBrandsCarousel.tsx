'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { getMediaUrl } from '@/lib/utils/image';

export interface BrandCarouselItem {
  id: number;
  name: string;
  logoUrl?: string | null;
}

interface EquipmentBrandsCarouselProps {
  brands: BrandCarouselItem[];
  selectedBrandId: number | '';
  loading?: boolean;
  onSelectBrand: (brandId: number | '') => void;
  title?: string;
  subtitle?: string;
  itemLabel?: string;
  ariaLabel?: string;
  viewAllHref?: string;
}

const SKELETON_COUNT = 8;

function getBrandInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function EquipmentBrandsCarousel({
  brands,
  selectedBrandId,
  loading = false,
  onSelectBrand,
  title = 'Explore Top Brands',
  subtitle = 'Discover the most trusted implement manufacturers in India.',
  itemLabel = 'implements',
  ariaLabel = 'Explore Top Implement Brands',
  viewAllHref,
}: EquipmentBrandsCarouselProps) {
  const brandScrollRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const [showAll, setShowAll] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [failedLogos, setFailedLogos] = useState<Record<number, boolean>>({});

  const checkBrandScroll = useCallback(() => {
    const el = brandScrollRef.current;
    if (!el || showAll) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, [showAll]);

  const scrollBrands = (direction: 'left' | 'right') => {
    const el = brandScrollRef.current;
    if (!el) return;
    const scrollAmount = el.clientWidth;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    checkBrandScroll();
    const el = brandScrollRef.current;
    window.addEventListener('resize', checkBrandScroll);

    let resizeObserver: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => checkBrandScroll());
      resizeObserver.observe(el);
    }

    return () => {
      window.removeEventListener('resize', checkBrandScroll);
      resizeObserver?.disconnect();
    };
  }, [brands, showAll, loading, checkBrandScroll]);

  // Keep URL-selected brand visible horizontally without scrolling the page vertically
  useEffect(() => {
    if (showAll || selectedBrandId === '') return;
    const container = brandScrollRef.current;
    const activeCard = cardRefs.current.get(Number(selectedBrandId));
    if (!container || !activeCard) return;

    const containerRect = container.getBoundingClientRect();
    const cardRect = activeCard.getBoundingClientRect();
    if (cardRect.left < containerRect.left) {
      container.scrollBy({
        left: cardRect.left - containerRect.left - 8,
        behavior: 'smooth',
      });
    } else if (cardRect.right > containerRect.right) {
      container.scrollBy({
        left: cardRect.right - containerRect.right + 8,
        behavior: 'smooth',
      });
    }
  }, [selectedBrandId, showAll, brands]);

  const handleLogoError = (brandId: number) => {
    setFailedLogos((prev) => (prev[brandId] ? prev : { ...prev, [brandId]: true }));
  };

  if (!loading && brands.length === 0) {
    return null;
  }

  const canExpand = !viewAllHref && brands.length > 8;
  const showViewAllAction = Boolean(viewAllHref) || canExpand || selectedBrandId !== '';

  const renderBrandCard = (brand: BrandCarouselItem, isCarouselItem: boolean) => {
    const isSelected = selectedBrandId !== '' && Number(selectedBrandId) === Number(brand.id);
    const hasValidLogo = Boolean(brand.logoUrl && !failedLogos[brand.id]);

    return (
      <button
        key={brand.id}
        ref={(node) => {
          if (node) {
            cardRefs.current.set(brand.id, node);
          } else {
            cardRefs.current.delete(brand.id);
          }
        }}
        type="button"
        aria-pressed={isSelected}
        title={`Filter ${itemLabel} by ${brand.name}`}
        onClick={() => onSelectBrand(brand.id)}
        className={`group flex cursor-pointer flex-col items-center gap-2.5 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none ${
          isCarouselItem
            ? 'w-[calc((100%-2*0.75rem)/3)] shrink-0 snap-start sm:w-[calc((100%-3*1rem)/4)] md:w-[calc((100%-5*1rem)/6)] lg:w-[calc((100%-7*1.25rem)/8)]'
            : 'w-full'
        }`}
      >
        {/* Edge-to-Edge Image Container (matches live homepage Explore Top Brands) */}
        <div
          className={`relative aspect-square w-full overflow-hidden rounded-2xl border shadow-xs transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-brand-green)] ${
            isSelected
              ? '-translate-y-0.5 border-[var(--color-brand-green)]/60 bg-[var(--color-brand-green)]/[0.05] shadow-lg ring-1 ring-[var(--color-brand-green)]/30 dark:border-[var(--color-brand-green)]/50 dark:bg-card'
              : 'border-[var(--border-subtle)] bg-white group-hover:border-[var(--color-brand-green)]/40 group-hover:shadow-lg dark:border-white/10 dark:bg-card'
          }`}
        >
          {hasValidLogo ? (
            <img
              src={getMediaUrl(brand.logoUrl)}
              alt={brand.name}
              loading="lazy"
              decoding="async"
              onError={() => handleLogoError(brand.id)}
              className="h-full w-full object-contain p-2.5 transition-transform duration-300 group-hover:scale-108"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--color-brand-green)]/15 to-[var(--color-brand-green)]/5 text-2xl font-black text-[var(--color-brand-green)]">
              {getBrandInitials(brand.name)}
            </div>
          )}
        </div>

        {/* Brand Name Below Image */}
        <span
          className={`line-clamp-1 w-full px-1 text-center text-xs font-black tracking-wider uppercase transition-colors ${
            isSelected
              ? 'text-[var(--color-brand-green)]'
              : 'text-foreground group-hover:text-[var(--color-brand-green)]'
          }`}
        >
          {brand.name}
        </span>
      </button>
    );
  };

  return (
    <section
      aria-label={ariaLabel}
      className="mb-6 flex flex-col gap-4 sm:mb-8 sm:gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 sm:px-2">
        <div className="flex flex-col gap-1 sm:gap-1.5">
          <h2 className="text-foreground text-2xl font-black tracking-tight sm:text-3xl md:text-4xl">
            {title}
          </h2>
          <p className="text-muted text-xs font-semibold sm:text-base">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {showViewAllAction &&
            (viewAllHref ? (
              <Link
                href={viewAllHref}
                className="flex shrink-0 items-center gap-1 text-xs font-bold tracking-wider text-[var(--color-brand-green)] uppercase transition-colors hover:text-[var(--color-brand-orange)] sm:gap-1.5 sm:text-sm"
              >
                View All <ChevronRight size={14} className="sm:size-4" />
              </Link>
            ) : (
              <button
                type="button"
                aria-expanded={canExpand ? showAll : undefined}
                onClick={() => {
                  if (canExpand) {
                    setShowAll((prev) => !prev);
                  } else {
                    onSelectBrand('');
                  }
                }}
                className="flex shrink-0 cursor-pointer items-center gap-1 text-xs font-bold tracking-wider text-[var(--color-brand-green)] uppercase transition-colors hover:text-[var(--color-brand-orange)] sm:gap-1.5 sm:text-sm"
              >
                {canExpand && showAll ? (
                  <>
                    Show Less <ChevronUp size={14} className="sm:size-4" />
                  </>
                ) : (
                  <>
                    View All <ChevronRight size={14} className="sm:size-4" />
                  </>
                )}
              </button>
            ))}

          {/* Desktop / Tablet Scroll Navigation Arrows */}
          {!showAll && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => scrollBrands('left')}
                disabled={!canScrollLeft}
                aria-label="Previous Brands"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 ${
                  canScrollLeft
                    ? 'text-foreground cursor-pointer border-black/10 bg-white shadow-xs hover:border-[var(--color-brand-green)] hover:bg-[var(--color-brand-green)] hover:text-white hover:shadow-md active:scale-95 dark:border-white/10 dark:bg-card'
                    : 'bg-foreground/5 text-muted cursor-not-allowed border-black/5 opacity-30 dark:border-white/5'
                }`}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollBrands('right')}
                disabled={!canScrollRight}
                aria-label="Next Brands"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-200 ${
                  canScrollRight
                    ? 'text-foreground cursor-pointer border-black/10 bg-white shadow-xs hover:border-[var(--color-brand-green)] hover:bg-[var(--color-brand-green)] hover:text-white hover:shadow-md active:scale-95 dark:border-white/10 dark:bg-card'
                    : 'bg-foreground/5 text-muted cursor-not-allowed border-black/5 opacity-30 dark:border-white/5'
                }`}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Scrolling Track / Expanded Grid */}
      {loading ? (
        <div className="no-scrollbar -mx-3.5 flex w-[calc(100%+1.75rem)] items-start gap-3 overflow-x-auto px-3.5 py-2 sm:mx-0 sm:w-full sm:gap-4 sm:px-0 lg:gap-5">
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <div
              key={i}
              className="flex w-[calc((100%-2*0.75rem)/3)] shrink-0 snap-start flex-col items-center gap-2.5 sm:w-[calc((100%-3*1rem)/4)] md:w-[calc((100%-5*1rem)/6)] lg:w-[calc((100%-7*1.25rem)/8)]"
            >
              <div className="bg-foreground/5 aspect-square w-full animate-pulse rounded-2xl" />
              <div className="bg-foreground/5 h-3.5 w-16 animate-pulse rounded-md" />
            </div>
          ))}
        </div>
      ) : showAll ? (
        <div className="grid grid-cols-3 gap-3 py-2 sm:grid-cols-4 sm:gap-4 md:grid-cols-6 lg:grid-cols-8 lg:gap-5">
          {brands.map((brand) => renderBrandCard(brand, false))}
        </div>
      ) : (
        <div
          ref={brandScrollRef}
          onScroll={checkBrandScroll}
          className="no-scrollbar -mx-3.5 flex w-[calc(100%+1.75rem)] snap-x snap-mandatory items-start gap-3 overflow-x-auto overscroll-x-contain scroll-pl-3.5 scroll-pr-3.5 px-3.5 py-2 sm:mx-0 sm:w-full sm:gap-4 sm:scroll-pl-0 sm:scroll-pr-0 sm:px-0 lg:gap-5"
        >
          {brands.map((brand) => renderBrandCard(brand, true))}
          {/* End spacer for mobile scroll so the last item has right padding */}
          <div className="pointer-events-none w-3.5 shrink-0 sm:hidden" aria-hidden="true" />
        </div>
      )}
    </section>
  );
}

export default EquipmentBrandsCarousel;
