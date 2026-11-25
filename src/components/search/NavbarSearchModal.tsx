'use client';

import React, { useState, useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  X,
  Tractor as TractorIcon,
  Sparkles,
  TrendingUp,
  Clock,
  ArrowRight,
  Gauge,
  Zap,
  Loader2,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { tractorAPI, Tractor } from '@/lib/api/tractors';
import { Brand } from '@/lib/api/brands';

interface NavbarSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  brands?: Brand[];
}

const POPULAR_SEARCHES = [
  { label: 'Mahindra 575 DI', type: 'model', query: 'Mahindra 575' },
  { label: 'Swaraj 855 FE', type: 'model', query: 'Swaraj 855' },
  { label: 'Sonalika DI 745', type: 'model', query: 'Sonalika 745' },
  { label: 'John Deere 5310', type: 'model', query: 'John Deere 5310' },
  { label: '4WD Tractors', type: 'filter', href: '/tractors?drive=FOUR_WD' },
  { label: 'Under 5 Lakh', type: 'filter', href: '/tractors?price=under5' },
  { label: '40 - 50 HP', type: 'filter', href: '/tractors?hp=30to50' },
  { label: 'Mini Tractors', type: 'filter', query: 'Mini' },
];

const POPULAR_BRANDS = [
  'Mahindra',
  'Swaraj',
  'Sonalika',
  'Massey Ferguson',
  'John Deere',
  'Eicher',
  'Kubota',
  'Farmtrac',
];

export function NavbarSearchModal({ isOpen, onClose, brands = [] }: NavbarSearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Tractor[]>([]);
  const [matchingBrands, setMatchingBrands] = useState<Brand[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('td_recent_searches');
      if (stored) {
        setRecentSearches(JSON.parse(stored).slice(0, 5));
      }
    } catch {
      // ignore localStorage errors
    }
  }, [isOpen]);

  const saveRecentSearch = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      const updated = [trimmed, ...recentSearches.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('td_recent_searches', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('td_recent_searches');
    } catch {
      // ignore
    }
  };

  // Lock body scroll and focus input when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
      setQuery('');
      setResults([]);
      setMatchingBrands([]);
    }
  }, [isOpen]);

  // Global Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setMatchingBrands([]);
      setIsLoading(false);
      return;
    }

    // Filter matching brands locally
    const lower = trimmed.toLowerCase();
    const matchedB = brands.filter((b) => b.name.toLowerCase().includes(lower)).slice(0, 4);
    setMatchingBrands(matchedB);

    setIsLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await tractorAPI.getAllTractors({
          search: trimmed,
          limit: 6,
          isActive: 'true',
        });
        if (res.success && res.data) {
          const list = (res.data.data || (res.data as any).tractors || []) as Tractor[];
          setResults(list);
        } else {
          setResults([]);
        }
      } catch (err) {
        console.error('Navbar search error:', err);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query, brands]);

  const handleSubmit = (searchVal?: string) => {
    const q = (searchVal !== undefined ? searchVal : query).trim();
    if (!q) return;
    saveRecentSearch(q);
    onClose();
    router.push(`/tractors?search=${encodeURIComponent(q)}`);
  };

  const handleSelectTractor = (tractor: Tractor) => {
    saveRecentSearch(tractor.modelName);
    onClose();
    router.push(`/tractors/${tractor.id}`);
  };

  const handleSelectBrand = (brand: Brand) => {
    saveRecentSearch(brand.name);
    onClose();
    router.push(`/tractors?brand=${brand.id}`);
  };

  const formatPrice = (price: number | null | undefined) => {
    if (!price) return 'Price on Request';
    if (price >= 100000) return `₹ ${(price / 100000).toFixed(2)} Lakh`;
    return `₹ ${price.toLocaleString()}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-3 pt-12 sm:p-6 sm:pt-20">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity duration-300 animate-fadeIn"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-black/10 dark:border-white/10 bg-white/95 dark:bg-[#111613]/95 shadow-2xl backdrop-blur-2xl transition-all duration-300 animate-scaleUp flex flex-col max-h-[85vh]">
        {/* Header / Input Field */}
        <div className="relative flex items-center border-b border-black/5 dark:border-white/10 px-4 py-3.5 sm:px-5">
          <Search size={20} className="text-[var(--color-brand-green)] shrink-0 mr-3" strokeWidth={2.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Search tractors, brands, HP (e.g. Mahindra, Swaraj 855, 50 HP)..."
            className="w-full bg-transparent text-sm sm:text-base font-semibold text-foreground placeholder:text-muted/70 focus:outline-none"
          />

          {isLoading ? (
            <Loader2 size={18} className="animate-spin text-muted shrink-0 mr-2" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/5 dark:bg-white/10 text-muted hover:text-foreground transition-colors"
            >
              <X size={13} />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-xl bg-black/5 dark:bg-white/10 px-2 py-1 text-[11px] font-bold text-muted hover:text-foreground transition-colors"
          >
            <span>ESC</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto px-4 py-4 sm:px-5 space-y-5">
          {/* 1. If Query has typed */}
          {query.trim() ? (
            <>
              {/* Matching Brands */}
              {matchingBrands.length > 0 && (
                <div>
                  <p className="text-[11px] font-black tracking-wider text-muted uppercase mb-2">
                    Brands Matching &quot;{query}&quot;
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {matchingBrands.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBrand(b)}
                        className="flex items-center gap-2 rounded-xl border border-black/5 dark:border-white/10 bg-foreground/[0.03] hover:bg-[var(--color-brand-green)]/10 hover:border-[var(--color-brand-green)]/30 px-3 py-1.5 transition-all text-xs font-bold text-foreground hover:text-[var(--color-brand-green)]"
                      >
                        {b.logoUrl ? (
                          <img src={b.logoUrl} alt={b.name} className="h-4 w-auto object-contain" />
                        ) : null}
                        <span>{b.name}</span>
                        {b.totalModels > 0 && (
                          <span className="text-[10px] text-muted">({b.totalModels})</span>
                        )}
                        <ChevronRight size={13} className="text-muted/60" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Tractors List */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-[11px] font-black tracking-wider text-muted uppercase">
                    Tractors ({results.length})
                  </p>
                  {results.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSubmit()}
                      className="text-xs font-bold text-[var(--color-brand-green)] hover:underline flex items-center gap-1"
                    >
                      <span>View all</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>

                {isLoading && results.length === 0 ? (
                  <div className="flex items-center justify-center py-10 text-muted gap-2 text-sm">
                    <Loader2 size={18} className="animate-spin text-[var(--color-brand-green)]" />
                    <span>Searching tractors...</span>
                  </div>
                ) : results.length > 0 ? (
                  <div className="divide-y divide-black/5 dark:divide-white/5">
                    {results.map((tractor) => {
                      const primaryImage =
                        tractor.media && tractor.media.length > 0
                          ? tractor.media.find((m: any) => m.isPrimary)?.url || tractor.media[0].url
                          : null;

                      return (
                        <div
                          key={tractor.id}
                          onClick={() => handleSelectTractor(tractor)}
                          className="group flex cursor-pointer items-center justify-between py-2.5 px-2 rounded-2xl hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-12 w-14 sm:h-14 sm:w-16 shrink-0 items-center justify-center rounded-xl border border-black/5 dark:border-white/10 bg-white dark:bg-white p-1 overflow-hidden">
                              {primaryImage ? (
                                <img
                                  src={primaryImage}
                                  alt={tractor.modelName}
                                  className="h-full w-full object-contain group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <TractorIcon size={22} className="text-[var(--color-brand-green)]/70" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase text-[var(--color-brand-green)]">
                                  {tractor.brand?.name || 'Tractor'}
                                </span>
                                {tractor.driveType && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10 text-muted">
                                    {tractor.driveType === 'FOUR_WD' ? '4WD' : '2WD'}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-bold text-foreground group-hover:text-[var(--color-brand-green)] transition-colors">
                                {tractor.modelName}
                              </h4>
                              <div className="flex items-center gap-2 mt-0.5 text-xs text-muted">
                                {tractor.hp ? <span>{tractor.hp} HP</span> : null}
                                {tractor.hp && <span>•</span>}
                                <span className="font-semibold text-foreground">
                                  {formatPrice(tractor.exShowroomPriceMin)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-muted group-hover:text-[var(--color-brand-green)] transition-colors">
                            <span className="hidden sm:inline text-xs font-semibold">View</span>
                            <ChevronRight size={16} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : !isLoading ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-bold text-foreground">No tractors found for &quot;{query}&quot;</p>
                    <p className="text-xs text-muted mt-1">
                      Try searching with brand names like Mahindra, Swaraj, or horsepower like 50 HP
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSubmit()}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-brand-green)] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--color-brand-green-dark)] transition-all"
                    >
                      <Search size={12} />
                      <span>Search anyway</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            /* 2. If Query is empty: Show Recent & Popular */
            <>
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-muted uppercase">
                      <Clock size={13} />
                      <span>Recent Searches</span>
                    </p>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[11px] font-semibold text-muted hover:text-red-500 transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setQuery(item);
                          handleSubmit(item);
                        }}
                        className="flex items-center gap-1.5 rounded-full border border-black/5 dark:border-white/10 bg-foreground/[0.03] px-3 py-1 text-xs font-semibold text-foreground hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                      >
                        <Clock size={11} className="text-muted" />
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Popular Searches */}
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-muted uppercase mb-2">
                  <TrendingUp size={13} className="text-[var(--color-brand-orange)]" />
                  <span>Trending & Popular Searches</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (item.href) {
                          onClose();
                          router.push(item.href);
                        } else if (item.query) {
                          setQuery(item.query);
                          handleSubmit(item.query);
                        }
                      }}
                      className="rounded-full border border-black/5 dark:border-white/10 bg-foreground/[0.03] hover:border-[var(--color-brand-green)]/40 hover:bg-[var(--color-brand-green)]/10 hover:text-[var(--color-brand-green)] px-3 py-1.5 text-xs font-bold text-foreground transition-all"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Popular Brands */}
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-black tracking-wider text-muted uppercase mb-2">
                  <Sparkles size={13} className="text-[var(--color-brand-green)]" />
                  <span>Top Brands</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {POPULAR_BRANDS.map((brandName, idx) => {
                    const matched = brands.find((b) => b.name.toLowerCase() === brandName.toLowerCase());
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (matched) {
                            handleSelectBrand(matched);
                          } else {
                            handleSubmit(brandName);
                          }
                        }}
                        className="flex items-center gap-2 rounded-xl border border-black/5 dark:border-white/10 bg-foreground/[0.02] hover:bg-[var(--color-brand-green)]/10 hover:border-[var(--color-brand-green)]/30 p-2 text-left transition-all group"
                      >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)] font-black text-xs">
                          {brandName.charAt(0)}
                        </div>
                        <span className="truncate text-xs font-bold text-foreground group-hover:text-[var(--color-brand-green)]">
                          {brandName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-black/5 dark:border-white/10 bg-foreground/[0.02] px-4 py-2.5 sm:px-5 text-[11px] text-muted">
          <div className="flex items-center gap-2">
            <span>Press</span>
            <kbd className="rounded border border-black/10 dark:border-white/20 bg-background px-1.5 py-0.5 font-mono text-[10px] font-bold">
              Enter ↵
            </kbd>
            <span>to search all</span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (query.trim()) {
                handleSubmit();
              } else {
                onClose();
                router.push('/tractors');
              }
            }}
            className="font-bold text-[var(--color-brand-green)] hover:underline flex items-center gap-1"
          >
            <span>Explore All Tractors</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
