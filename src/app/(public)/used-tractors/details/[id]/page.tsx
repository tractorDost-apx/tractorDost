'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Calendar,
  Clock,
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
  Wrench,
  AlertCircle,
  Share2,
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  Zap,
  Cpu,
  Layers,
  Fuel,
  Gauge,
  FileCheck,
  Store,
  MessageCircle,
  Loader2,
  ArrowLeft,
  Star,
  IndianRupee,
  Eye,
  Copy,
  Check,
  Tractor as TractorIcon,
  ClipboardCheck,
  Settings2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { usedTractorListingAPI } from '@/lib/api/used-listings';
import { usedTractorEnquiryAPI } from '@/lib/api/used-enquiries';
import { formatINR } from '@/lib/utils/format-currency';
import { formatDate } from '@/lib/utils/format-date';
import { TractorLoader } from '@/components/ui/TractorLoader';
import type { UsedTractorListing, ConditionGrade } from '@/types/models/used-listing';

type SpecTab = 'all' | 'non-technical' | 'technical';

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.888 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

const formatEnum = (val: string | undefined | null): string => {
  if (!val) return '';
  if (val === 'TWO_WD') return '2WD';
  if (val === 'FOUR_WD') return '4WD';
  return val
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (l) => l.toUpperCase());
};

const formatOrdinal = (val: number | undefined | null): string => {
  if (!val || val <= 1) return '1st';
  const mod100 = val % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${val}th`;
  const mod10 = val % 10;
  if (mod10 === 1) return `${val}st`;
  if (mod10 === 2) return `${val}nd`;
  if (mod10 === 3) return `${val}rd`;
  return `${val}th`;
};

const getCleanModelTitle = (brandName?: string | null, modelName?: string | null): string => {
  if (!modelName) return brandName || '';
  if (!brandName) return modelName;
  const b = brandName.trim();
  const m = modelName.trim();
  if (m.toLowerCase().startsWith(b.toLowerCase())) return m;
  return `${b} ${m}`;
};

const formatUrgency = (urgency?: string | null): string => {
  if (urgency === 'FIFTEEN_DAYS') return 'Urgent (Within 15 Days)';
  if (urgency === 'THIRTY_DAYS') return 'Within 30 Days';
  return 'Standard / Flexible';
};

const conditionTone = (grade?: ConditionGrade | string | null) => {
  switch (grade) {
    case 'EXCELLENT':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
    case 'GOOD':
      return 'border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]';
    case 'FAIR':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
    case 'POOR':
      return 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400';
    default:
      return 'border-[var(--border-subtle)] bg-foreground/5 text-foreground';
  }
};

const scoreTone = (score: number) => {
  if (score >= 80) return 'bg-emerald-500';
  if (score >= 60) return 'bg-[var(--color-brand-green)]';
  if (score >= 40) return 'bg-amber-500';
  return 'bg-red-500';
};

export default function UsedTractorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const unwrappedParams = React.use(params);
  const [tractor, setTractor] = useState<UsedTractorListing | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [activeTab, setActiveTab] = useState<SpecTab>('all');
  const [expandAllState, setExpandAllState] = useState<'default' | 'all' | 'none'>('default');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const shareDropdownRef = useRef<HTMLDivElement>(null);

  const loading = loadedId !== unwrappedParams.id;

  // EMI Calculator State
  const [downPayment, setDownPayment] = useState<number>(0);
  const [tenureYears, setTenureYears] = useState<number>(4);
  const [interestRate, setInterestRate] = useState<number>(12.0);

  // Enquiry Form State
  const [enquiryForm, setEnquiryForm] = useState({
    name: '',
    mobile: '',
    offerPrice: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    usedTractorListingAPI
      .getListingById(unwrappedParams.id)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setTractor(res.data);
          setActiveImage(0);
          const price = Number(res.data.askingPrice || 0);
          if (price > 0) {
            setDownPayment(Math.round(price * 0.25));
          }
        } else {
          setTractor(null);
        }
        setLoadedId(unwrappedParams.id);
      })
      .catch(() => {
        if (!cancelled) {
          setTractor(null);
          setLoadedId(unwrappedParams.id);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [unwrappedParams.id]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (shareDropdownRef.current && !shareDropdownRef.current.contains(event.target as Node)) {
        setIsShareOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsShareOpen(false);
    };
    if (isShareOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside, { passive: true });
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isShareOpen]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getLocationAsync = async () => {
    return new Promise<{
      latitude: number | null;
      longitude: number | null;
      city: string;
      state: string;
      country: string;
      pincode: string;
      zone: string;
    }>((resolve) => {
      const empty = {
        latitude: null,
        longitude: null,
        city: '',
        state: '',
        country: '',
        pincode: '',
        zone: '',
      };
      if (!navigator.geolocation) {
        resolve(empty);
        return;
      }

      const timeout = setTimeout(() => resolve(empty), 10000);

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          clearTimeout(timeout);
          const { latitude, longitude } = position.coords;
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
              { signal: controller.signal }
            );
            clearTimeout(timeoutId);
            const data = await response.json();
            const addressData = data.address || {};
            resolve({
              latitude,
              longitude,
              city: addressData.city || addressData.town || addressData.village || '',
              state: addressData.state || '',
              country: addressData.country || '',
              pincode: addressData.postcode || '',
              zone: addressData.region || '',
            });
          } catch {
            resolve({ ...empty, latitude, longitude });
          }
        },
        () => {
          clearTimeout(timeout);
          resolve(empty);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 }
      );
    });
  };

  const handleEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tractor) return;

    setIsSubmitting(true);
    setEnquiryError(null);

    const cleanMobile = enquiryForm.mobile.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setEnquiryError('Please enter a valid 10-digit mobile number.');
      setIsSubmitting(false);
      return;
    }

    const messageParts = [
      enquiryForm.message.trim() ||
        `I am interested in this ${tractor.yearOfManufacture} ${tractor.tractorBrand} ${tractor.tractorModel}.`,
      enquiryForm.offerPrice ? `Buyer's price offer: ₹${enquiryForm.offerPrice}` : '',
    ].filter(Boolean);

    try {
      const locationData = await getLocationAsync();
      const res = await usedTractorEnquiryAPI.createEnquiry({
        listingId: tractor.id,
        name: enquiryForm.name.trim(),
        mobile: cleanMobile,
        message: messageParts.join('\n'),
        ...(locationData.longitude && { longitude: locationData.longitude }),
        ...(locationData.latitude && { latitude: locationData.latitude }),
        ...(locationData.city && { city: locationData.city }),
        ...(locationData.state && { state: locationData.state }),
        ...(locationData.country && { country: locationData.country }),
        ...(locationData.pincode && { pincode: locationData.pincode }),
        ...(locationData.zone && { zone: locationData.zone }),
      });

      if (res.success) {
        setSubmitted(true);
      } else {
        setEnquiryError(res.message || 'Failed to submit enquiry.');
      }
    } catch {
      setEnquiryError('Network error. Unable to submit enquiry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!tractor) return;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const modelName = getCleanModelTitle(tractor.tractorBrand, tractor.tractorModel);
    const text = [
      `*${tractor.yearOfManufacture} ${modelName}*`,
      `*Price:* ${formatINR(tractor.askingPrice)}${tractor.negotiable ? ' (Negotiable)' : ''}`,
      `*Ownership:* ${formatOrdinal(tractor.ownership)} Owner${tractor.hoursUsed ? ` • ${tractor.hoursUsed} hrs` : ''}`,
      `*Location:* ${tractor.district}, ${tractor.state}`,
      tractor.isCertified ? '*Status:* TractorDost Certified' : '',
      '',
      'Check full condition, technical specs & seller details:',
      url,
    ]
      .filter(Boolean)
      .join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setIsShareOpen(false);
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => {
        setCopiedLink(false);
        setIsShareOpen(false);
      }, 1500);
    } catch {
      setIsShareOpen(false);
    }
  };

  const implementRecommendations = useMemo(() => {
    const power = tractor?.tractor?.hp;
    if (!power) return [];
    if (power >= 60) {
      return [
        { name: 'Rotavator', spec: '7 to 8 Feet (48 - 54 Blades)', tag: 'High Output' },
        { name: 'Hydraulic Reversible MB Plough', spec: '3 to 4 Bottom Reversible', tag: 'Recommended' },
        { name: 'Heavy Duty Cultivator', spec: '11 to 13 Tynes Spring Loaded', tag: 'Best Match' },
        { name: 'Commercial Trolley / Trailer', spec: '10 to 14 Ton Tandem Axle', tag: 'Haulage' },
      ];
    }
    if (power >= 45) {
      return [
        { name: 'Rotavator', spec: '6 to 7 Feet (42 - 48 Blades)', tag: 'Recommended' },
        { name: 'MB Plough', spec: '2 to 3 Bottom Reversible', tag: 'Popular' },
        { name: 'Spring Loaded Cultivator', spec: '9 to 11 Tynes', tag: 'Best Match' },
        { name: 'Tractor Trolley', spec: '6 to 8 Ton Hydraulic Tipping', tag: 'Haulage' },
      ];
    }
    return [
      { name: 'Rotavator', spec: '4 to 5.5 Feet (30 - 36 Blades)', tag: 'Recommended' },
      { name: 'Cultivator', spec: '7 to 9 Tynes Rigid / Spring', tag: 'Best Match' },
      { name: 'Seed Drill', spec: '9 Row Seed Cum Fertilizer', tag: 'Precision' },
      { name: 'Tipping Trailer', spec: '3 to 5 Ton Single Axle', tag: 'Haulage' },
    ];
  }, [tractor?.tractor?.hp]);

  if (loading) {
    return (
      <div className="bg-background flex min-h-screen items-center justify-center">
        <TractorLoader className="text-[var(--color-brand-green)]" size={64} />
      </div>
    );
  }

  if (!tractor) {
    return (
      <div className="bg-background flex min-h-screen flex-col items-center justify-center px-4 text-center">
        <TractorIcon className="text-muted mb-4 h-16 w-16 opacity-30" />
        <h1 className="mb-2 text-2xl sm:text-3xl font-black text-foreground">Tractor Not Found</h1>
        <p className="text-muted text-sm mb-6 max-w-md">
          This used tractor listing may have been sold, paused, or removed by the seller.
        </p>
        <Link
          href="/used-tractors"
          className="bg-[var(--color-brand-green)] text-white rounded-xl px-6 py-2.5 font-bold text-sm shadow-md hover:opacity-90 transition-opacity"
        >
          Explore Other Used Tractors
        </Link>
      </div>
    );
  }

  const mediaList = tractor.media || [];
  const activeMediaUrl = mediaList[activeImage]?.url || null;
  const cleanModel = getCleanModelTitle(tractor.tractorBrand, tractor.tractorModel);
  const fullTitle = `${tractor.yearOfManufacture} ${cleanModel}`;
  const catalogTractor = tractor.tractor || null;
  const spec = catalogTractor?.spec || null;
  const latestInspection = tractor.inspections?.[0] || null;
  const dealer = tractor.seller?.dealer || null;

  const askingPrice = Number(tractor.askingPrice || 0);
  const marketPrice = tractor.estimatedMarketPrice ? Number(tractor.estimatedMarketPrice) : null;
  const estimatedSavings = marketPrice && marketPrice > askingPrice ? marketPrice - askingPrice : null;

  // Used tractor EMI calculation
  const loanAmount = Math.max(0, askingPrice - downPayment);
  const monthlyRate = interestRate / 12 / 100;
  const totalMonths = tenureYears * 12;
  const calculatedEmi =
    askingPrice > 0 && totalMonths > 0
      ? monthlyRate > 0
        ? Math.round(
            (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) /
              (Math.pow(1 + monthlyRate, totalMonths) - 1)
          )
        : Math.round(loanAmount / totalMonths)
      : 0;

  const hasInspectionScores =
    latestInspection &&
    (latestInspection.overallScore != null ||
      latestInspection.engineScore != null ||
      latestInspection.tyreScore != null ||
      latestInspection.hydraulicsScore != null ||
      latestInspection.clutchScore != null ||
      latestInspection.bodyScore != null);

  const hasAnyTechSpecs = Boolean(
    catalogTractor?.hp ||
      catalogTractor?.driveType ||
      catalogTractor?.fuelType ||
      catalogTractor?.emissionNorm ||
      catalogTractor?.modelCode ||
      (spec &&
        Object.entries(spec).some(
          ([key, value]) =>
            key !== 'id' &&
            key !== 'tractorId' &&
            value !== null &&
            value !== undefined &&
            value !== '' &&
            value !== false &&
            (!Array.isArray(value) || value.length > 0)
        ))
  );

  const locationLine = [tractor.villageCity, tractor.district, tractor.state]
    .filter(Boolean)
    .join(', ');

  const quickHighlights = [
    {
      icon: <Calendar size={17} />,
      label: 'Mfg Year',
      value: String(tractor.yearOfManufacture),
      color: 'text-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10',
    },
    {
      icon: <Clock size={17} />,
      label: 'Hours Run',
      value: tractor.hoursUsed != null ? `${tractor.hoursUsed.toLocaleString('en-IN')} hrs` : 'Not Specified',
      color: 'text-blue-500 bg-blue-500/10',
    },
    {
      icon: <UserIcon size={17} />,
      label: 'Ownership',
      value: `${formatOrdinal(tractor.ownership)} Owner`,
      color: 'text-purple-500 bg-purple-500/10',
    },
    {
      icon: <Wrench size={17} />,
      label: 'Condition',
      value: formatEnum(tractor.conditionGrade) || 'Good',
      color: 'text-amber-500 bg-amber-500/10',
    },
    ...(catalogTractor?.hp
      ? [
          {
            icon: <Zap size={17} />,
            label: 'Engine Power',
            value: `${catalogTractor.hp} HP`,
            color: 'text-[var(--color-brand-green)] bg-[var(--color-brand-green)]/10',
          },
        ]
      : []),
    ...(catalogTractor?.driveType
      ? [
          {
            icon: <TractorIcon size={17} />,
            label: 'Drive Type',
            value: formatEnum(catalogTractor.driveType),
            color: 'text-[var(--color-brand-orange)] bg-[var(--color-brand-orange)]/10',
          },
        ]
      : []),
    {
      icon: <FileCheck size={17} />,
      label: 'RC Status',
      value: tractor.rcAvailable ? 'RC Available' : 'RC Unavailable',
      color: tractor.rcAvailable
        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
        : 'text-muted bg-foreground/5',
    },
    {
      icon: <ShieldCheck size={17} />,
      label: 'Loan Status',
      value: tractor.loanClearanceStatus === 'UNDER_HYPOTHECATION' ? 'Hypothecated' : 'Loan Clear',
      color:
        tractor.loanClearanceStatus === 'UNDER_HYPOTHECATION'
          ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10'
          : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
  ];

  const conditionBreakdown = [
    {
      label: 'Engine Health',
      value: tractor.engineConditionPct != null ? `${tractor.engineConditionPct}%` : 'Not Rated',
      pct: tractor.engineConditionPct ?? null,
      grade: null as ConditionGrade | null,
    },
    {
      label: 'Tyres Condition',
      value: tractor.tyreCondition ? formatEnum(tractor.tyreCondition) : 'Not Rated',
      pct: null,
      grade: tractor.tyreCondition ?? null,
    },
    {
      label: 'Hydraulics',
      value: tractor.hydraulicsCondition ? formatEnum(tractor.hydraulicsCondition) : 'Not Rated',
      pct: null,
      grade: tractor.hydraulicsCondition ?? null,
    },
    {
      label: 'Clutch & Gear',
      value: tractor.clutchCondition ? formatEnum(tractor.clutchCondition) : 'Not Rated',
      pct: null,
      grade: tractor.clutchCondition ?? null,
    },
    {
      label: 'Body & Chassis',
      value: tractor.bodyCondition ? formatEnum(tractor.bodyCondition) : 'Not Rated',
      pct: null,
      grade: tractor.bodyCondition ?? null,
    },
  ];

  return (
    <div className="bg-background min-h-screen pb-24 lg:pb-16">
      {/* Breadcrumb Bar */}
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 pt-2 pb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)]/50">
        <nav
          aria-label="Breadcrumb"
          className="text-muted flex items-center gap-1.5 text-xs font-semibold overflow-x-auto no-scrollbar min-w-0"
        >
          <Link href="/" className="hover:text-foreground shrink-0 transition-colors">
            Home
          </Link>
          <ChevronRight size={12} className="shrink-0 opacity-50" />
          <Link href="/used-tractors" className="hover:text-foreground shrink-0 transition-colors">
            Used Tractors
          </Link>
          {tractor.state && (
            <>
              <ChevronRight size={12} className="shrink-0 opacity-50" />
              <Link
                href={`/used-tractors/${encodeURIComponent(tractor.state.toLowerCase().replace(/\s+/g, '-'))}`}
                className="hover:text-foreground shrink-0 transition-colors"
              >
                {tractor.state}
              </Link>
            </>
          )}
          <ChevronRight size={12} className="shrink-0 opacity-50" />
          <span className="text-foreground font-bold truncate max-w-[180px] sm:max-w-none">
            {cleanModel}
          </span>
        </nav>

        <Link
          href="/used-tractors"
          className="text-muted hover:text-foreground bg-background/80 inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-bold shadow-2xs transition-colors"
        >
          <ArrowLeft size={12} />
          <span>All Used Tractors</span>
        </Link>
      </div>

      {/* Sticky Section Jump Tabs */}
      <div className="sticky top-[4.5rem] sm:top-[4.85rem] md:top-[5.25rem] z-30 border-b border-[var(--border-subtle)] bg-background/95 backdrop-blur-xl py-2 mb-6 shadow-xs">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'section-gallery', label: 'Photos' },
            { id: 'section-highlights', label: 'Overview' },
            { id: 'section-condition', label: 'Condition & Inspection' },
            { id: 'section-paperwork', label: 'Paperwork Status' },
            { id: 'section-specs', label: 'Technical Specs' },
            ...(askingPrice > 0 ? [{ id: 'section-emi', label: 'EMI Estimator' }] : []),
            { id: 'enquiry-form-section', label: 'Contact Seller' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => scrollToSection(tab.id)}
              className="shrink-0 rounded-full bg-foreground/[0.04] hover:bg-[var(--color-brand-green)] hover:text-white px-3 py-1.5 text-[11px] sm:text-xs font-bold text-muted transition-all cursor-pointer whitespace-nowrap"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-7 px-3.5 sm:px-6 lg:px-8 lg:grid-cols-12">
        {/* LEFT COLUMN: Gallery, Overview, Condition, Paperwork, Technical Specs */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. MEDIA GALLERY */}
          <div
            id="section-gallery"
            className="spatial-panel overflow-hidden rounded-[2rem] border border-[var(--border-subtle)] p-3 sm:p-4 scroll-mt-32"
          >
            <div className="group relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl bg-black/95 border border-[var(--border-subtle)]">
              {/* Top-left Badges */}
              <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
                {tractor.isCertified && (
                  <div className="flex items-center gap-1.5 rounded-full bg-[var(--color-brand-green)] px-3 py-1 text-[11px] font-black tracking-wider text-white uppercase shadow-lg">
                    <ShieldCheck size={13} /> Certified
                  </div>
                )}
                {tractor.boostType && (
                  <div className="flex items-center gap-1 rounded-full bg-[var(--color-brand-orange)] px-2.5 py-1 text-[10px] font-black tracking-wider text-white uppercase shadow-lg">
                    <Sparkles size={11} /> Featured
                  </div>
                )}
              </div>

              {/* Top-right Share Button */}
              <div className="absolute top-3 right-3 z-20" ref={shareDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsShareOpen(!isShareOpen)}
                  aria-label="Share listing"
                  className="bg-background/90 text-foreground flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] shadow-md backdrop-blur-md transition-all hover:bg-[var(--color-brand-green)] hover:text-white cursor-pointer"
                >
                  <Share2 size={15} />
                </button>

                {isShareOpen && (
                  <div className="bg-background/95 border-[var(--border-subtle)] absolute top-11 right-0 z-50 w-60 rounded-2xl border p-2 shadow-2xl backdrop-blur-xl">
                    <div className="text-muted border-b border-[var(--border-subtle)] px-3 py-1.5 text-[10px] font-black tracking-widest uppercase">
                      Share Tractor
                    </div>
                    <div className="mt-1 flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left text-xs font-bold text-foreground hover:bg-emerald-500/10 cursor-pointer"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <WhatsAppIcon className="h-4 w-4" />
                        </span>
                        Share on WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left text-xs font-bold text-foreground hover:bg-foreground/5 cursor-pointer"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground/10 text-foreground">
                          {copiedLink ? <Check size={14} className="text-[var(--color-brand-green)]" /> : <Copy size={14} />}
                        </span>
                        {copiedLink ? 'Link Copied!' : 'Copy Listing Link'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeMediaUrl ? (
                <img
                  src={activeMediaUrl}
                  alt={fullTitle}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-zinc-400">
                  <ImageIcon size={48} className="stroke-[1.5]" />
                  <span className="mt-2 text-xs font-medium">No Photos Uploaded Yet</span>
                </div>
              )}

              {mediaList.length > 1 && (
                <div className="absolute bottom-3 right-3 z-10 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                  {activeImage + 1} / {mediaList.length}
                </div>
              )}
            </div>

            {mediaList.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pt-3 pb-1 no-scrollbar scroll-smooth">
                {mediaList.map((img, idx) => (
                  <button
                    key={img.id ?? idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`relative h-16 w-24 flex-shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                      activeImage === idx
                        ? 'border-[var(--color-brand-green)] ring-2 ring-[var(--color-brand-green)]/20'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt={`View ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. OVERVIEW TITLE & KEY HIGHLIGHTS */}
          <div
            id="section-highlights"
            className="spatial-panel rounded-[2rem] border border-[var(--border-subtle)] p-5 sm:p-7 scroll-mt-32"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="rounded-full bg-[var(--color-brand-orange)]/10 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[var(--color-brand-orange)] uppercase">
                    {tractor.tractorBrand}
                  </span>
                  <span className="text-muted text-[11px] font-bold">
                    Listing #{tractor.id}
                  </span>
                  {tractor.viewsCount > 0 && (
                    <span className="text-muted flex items-center gap-1 text-[11px] font-semibold">
                      <Eye size={12} /> {tractor.viewsCount.toLocaleString('en-IN')} views
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-foreground">
                  {fullTitle}
                </h1>

                <div className="text-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-bold text-xs sm:text-sm">
                  <span className="flex items-center gap-1.5">
                    <MapPin size={15} className="text-[var(--color-brand-green)] shrink-0" />
                    {locationLine}
                    {tractor.pincode ? ` - ${tractor.pincode}` : ''}
                  </span>
                  <span className="text-muted/80 text-xs font-semibold">
                    Posted {formatDate(tractor.publishedAt || tractor.createdAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {tractor.conditionGrade && (
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-black uppercase ${conditionTone(
                      tractor.conditionGrade
                    )}`}
                  >
                    {formatEnum(tractor.conditionGrade)} Condition
                  </span>
                )}
                {tractor.negotiable && (
                  <span className="rounded-full border border-[var(--color-brand-green)]/30 bg-[var(--color-brand-green)]/10 px-3 py-1 text-xs font-bold text-[var(--color-brand-green)]">
                    Negotiable
                  </span>
                )}
                {tractor.financeAvailable && (
                  <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600 dark:text-purple-400">
                    Loan Available
                  </span>
                )}
                {tractor.urgency === 'FIFTEEN_DAYS' && (
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                    Urgent Sale
                  </span>
                )}
              </div>
            </div>

            {/* Key Customer Highlights Matrix */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {quickHighlights.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-background rounded-2xl border border-[var(--border-subtle)] p-3.5 flex items-center gap-3 shadow-2xs"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted text-[10px] font-bold uppercase tracking-wider truncate">
                      {item.label}
                    </p>
                    <p className="text-xs sm:text-sm font-black text-foreground truncate">
                      {item.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. DETAILS SECTION TABS */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-foreground">
                  Condition, Specifications & Buyer Details
                </h2>
                <p className="text-muted text-xs font-semibold mt-0.5">
                  Complete condition report, legal readiness status & factory technical specs
                </p>
              </div>

              <div className="flex gap-1 rounded-xl border border-[var(--border-subtle)] bg-foreground/[0.03] p-1">
                {(
                  [
                    { key: 'all', label: 'All Details' },
                    { key: 'non-technical', label: 'Condition & Legal' },
                    { key: 'technical', label: 'Technical Specs' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      activeTab === tab.key
                        ? 'bg-[var(--color-brand-green)] text-white shadow-sm'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* A. CONDITION, INSPECTION, USAGE & PAPERWORK STATUS */}
            {(activeTab === 'all' || activeTab === 'non-technical') && (
              <div className="space-y-6">
                {/* Physical Condition Breakdown */}
                <div
                  id="section-condition"
                  className="spatial-panel rounded-[2rem] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5 scroll-mt-32"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                        <Wrench size={17} />
                      </span>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-foreground">
                          Tractor Condition Assessment
                        </h3>
                        <p className="text-muted text-[11px] font-semibold">
                          Mechanical & physical health across key components
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-black uppercase ${conditionTone(
                        tractor.conditionGrade
                      )}`}
                    >
                      Overall: {formatEnum(tractor.conditionGrade) || 'Good'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {conditionBreakdown.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-background p-3.5 flex flex-col justify-between gap-2"
                      >
                        <span className="text-muted text-[10px] font-bold uppercase tracking-wider">
                          {item.label}
                        </span>
                        <div>
                          <span
                            className={`inline-block rounded-lg px-2 py-0.5 text-xs font-black ${
                              item.grade
                                ? conditionTone(item.grade)
                                : 'bg-foreground/5 text-foreground'
                            }`}
                          >
                            {item.value}
                          </span>
                          {item.pct != null && (
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                              <div
                                className={`h-full rounded-full ${scoreTone(item.pct)}`}
                                style={{ width: `${Math.min(100, Math.max(0, item.pct))}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Field Inspection Report Scores (when inspected; no private doc links) */}
                  {latestInspection && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-foreground/[0.02] p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ClipboardCheck size={16} className="text-[var(--color-brand-green)]" />
                          <h4 className="text-xs font-black uppercase tracking-wider text-foreground">
                            Inspection Verification Status
                          </h4>
                        </div>
                        <div className="flex items-center gap-2">
                          {latestInspection.overallScore != null && (
                            <span className="rounded-full bg-[var(--color-brand-green)] px-2.5 py-0.5 text-[11px] font-black text-white">
                              Overall Score: {latestInspection.overallScore}/100
                            </span>
                          )}
                          <span className="rounded-full border border-[var(--border-subtle)] bg-background px-2.5 py-0.5 text-[10px] font-bold text-muted uppercase">
                            {formatEnum(latestInspection.status)}
                          </span>
                        </div>
                      </div>

                      {hasInspectionScores ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          {[
                            { label: 'Engine', score: latestInspection.engineScore },
                            { label: 'Tyres', score: latestInspection.tyreScore },
                            { label: 'Hydraulics', score: latestInspection.hydraulicsScore },
                            { label: 'Clutch', score: latestInspection.clutchScore },
                            { label: 'Body', score: latestInspection.bodyScore },
                          ]
                            .filter((s) => s.score != null)
                            .map((s) => (
                              <div
                                key={s.label}
                                className="rounded-xl border border-[var(--border-subtle)] bg-background p-3 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-muted font-bold">{s.label}</span>
                                  <span className="text-foreground font-black">{s.score}/100</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                                  <div
                                    className={`h-full rounded-full ${scoreTone(s.score!)}`}
                                    style={{ width: `${Math.min(100, Math.max(0, s.score!))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                        </div>
                      ) : (
                        <p className="text-muted text-xs font-medium">
                          {latestInspection.status === 'PENDING' || latestInspection.status === 'ASSIGNED'
                            ? 'Physical field inspection is scheduled / in progress.'
                            : 'Inspection record is attached to this listing.'}
                        </p>
                      )}

                      {latestInspection.inspectorNotes && (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-background p-3 text-xs">
                          <span className="text-muted font-bold block mb-0.5">Inspector Remarks:</span>
                          <p className="text-foreground font-medium leading-relaxed">
                            {latestInspection.inspectorNotes}
                          </p>
                        </div>
                      )}

                      {(latestInspection.inspectedAt || latestInspection.certifiedAt) && (
                        <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-muted">
                          {latestInspection.inspectedAt && (
                            <span>Inspected on: {formatDate(latestInspection.inspectedAt)}</span>
                          )}
                          {latestInspection.certifiedAt && (
                            <span className="text-[var(--color-brand-green)] font-bold">
                              Certified on: {formatDate(latestInspection.certifiedAt)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Seller Description & Declared Repairs */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-background p-4 space-y-1.5">
                      <h4 className="text-xs font-black uppercase tracking-wider text-muted">
                        Seller Description & Highlights
                      </h4>
                      <p className="text-foreground/90 text-xs sm:text-sm leading-relaxed whitespace-pre-line font-medium">
                        {tractor.description?.trim() || 'No additional remarks provided by the seller.'}
                      </p>
                    </div>

                    <div
                      className={`rounded-2xl border p-4 space-y-1.5 ${
                        tractor.majorRepairs
                          ? 'border-amber-500/25 bg-amber-500/5'
                          : 'border-[var(--border-subtle)] bg-background'
                      }`}
                    >
                      <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                        <ShieldAlert size={14} /> Declared Repairs / Service History
                      </h4>
                      <p className="text-foreground/90 text-xs sm:text-sm leading-relaxed whitespace-pre-line font-medium">
                        {tractor.majorRepairs?.trim() || 'No major repairs or engine overhauls declared by seller.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Usage & Paperwork Readiness Status (NO Owner Document Files) */}
                <div
                  id="section-paperwork"
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2 scroll-mt-32"
                >
                  {/* Usage & Ownership */}
                  <div className="spatial-panel rounded-2xl border border-[var(--border-subtle)] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                        <Clock size={15} />
                      </span>
                      <h3 className="text-sm font-black uppercase tracking-wider text-foreground">
                        Usage & Ownership History
                      </h3>
                    </div>
                    <ul className="space-y-2.5 text-xs">
                      <InfoRow label="Manufacturing Year" value={String(tractor.yearOfManufacture)} />
                      <InfoRow label="Ownership" value={`${formatOrdinal(tractor.ownership)} Hand`} />
                      <InfoRow
                        label="Meter Reading"
                        value={
                          tractor.hoursUsed != null
                            ? `${tractor.hoursUsed.toLocaleString('en-IN')} Hours`
                            : 'Not Specified'
                        }
                      />
                      <InfoRow label="Location" value={`${locationLine}${tractor.pincode ? ` (${tractor.pincode})` : ''}`} />
                      <InfoRow label="Selling Urgency" value={formatUrgency(tractor.urgency)} />
                      <InfoRow
                        label="Verification"
                        value={tractor.isCertified ? 'TractorDost Certified' : 'Verified Listing'}
                        highlight
                      />
                    </ul>
                  </div>

                  {/* Paperwork & Legal Status (Status flags only — owner documents stay private) */}
                  <div className="spatial-panel rounded-2xl border border-[var(--border-subtle)] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                        <FileCheck size={15} />
                      </span>
                      <h3 className="text-sm font-black uppercase tracking-wider text-foreground">
                        Paperwork & Finance Status
                      </h3>
                    </div>
                    <ul className="space-y-2.5 text-xs">
                      <InfoRow
                        label="Registration (RC Book)"
                        value={tractor.rcAvailable ? 'Available' : 'Not Available'}
                        highlight={tractor.rcAvailable}
                      />
                      <InfoRow
                        label="Insurance Validity"
                        value={
                          tractor.insuranceValidity
                            ? `Valid till ${formatDate(tractor.insuranceValidity)}`
                            : 'Expired / Not Available'
                        }
                      />
                      <InfoRow
                        label="Loan / Hypothecation"
                        value={
                          tractor.loanClearanceStatus === 'UNDER_HYPOTHECATION'
                            ? 'Under Hypothecation'
                            : 'Clear (No Active Loan)'
                        }
                        highlight={tractor.loanClearanceStatus !== 'UNDER_HYPOTHECATION'}
                      />
                      <InfoRow
                        label="Finance / EMI Assistance"
                        value={tractor.financeAvailable ? 'Available via Dealership' : 'Self-Arranged'}
                      />
                      <InfoRow label="RTO Region" value={`${tractor.district}, ${tractor.state}`} />
                    </ul>
                    <p className="text-muted rounded-xl bg-foreground/[0.03] px-3 py-2 text-[11px] font-medium leading-snug">
                      Owner documents (RC copy, Insurance, Loan NOC) are kept private and verified in person during inspection or purchase.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* B. ALL TECHNICAL SPECIFICATIONS (Factory & Model Specs) */}
            {(activeTab === 'all' || activeTab === 'technical') && (
              <div
                id="section-specs"
                className="spatial-panel rounded-[2rem] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-5 scroll-mt-32"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                      <Cpu size={17} />
                    </span>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-foreground">
                        Complete Technical Specifications
                      </h3>
                      <p className="text-muted text-[11px] font-semibold">
                        {catalogTractor
                          ? `Factory specifications for ${getCleanModelTitle(
                              catalogTractor.brand?.name || tractor.tractorBrand,
                              catalogTractor.modelName || tractor.tractorModel
                            )}`
                          : 'Model mechanical & technical specifications'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {catalogTractor?.slug && (
                      <Link
                        href={`/tractors/${catalogTractor.slug}`}
                        className="rounded-lg border border-[var(--border-subtle)] bg-background px-2.5 py-1 text-xs font-bold text-foreground hover:border-[var(--color-brand-green)] transition-colors"
                      >
                        View New Model →
                      </Link>
                    )}
                    {hasAnyTechSpecs && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandAllState((prev) => (prev === 'all' ? 'none' : 'all'))
                        }
                        className="rounded-lg bg-foreground/[0.05] px-2.5 py-1 text-xs font-bold text-[var(--color-brand-green)] hover:underline cursor-pointer"
                      >
                        {expandAllState === 'all' ? 'Collapse All' : 'Expand All'}
                      </button>
                    )}
                  </div>
                </div>

                {hasAnyTechSpecs ? (
                  <div key={expandAllState} className="flex flex-col gap-3">
                    <AccordionSection
                      title="Engine & Performance"
                      icon={<Zap size={14} />}
                      defaultOpen={expandAllState === 'all' ? true : expandAllState === 'none' ? false : true}
                    >
                      <SpecRow
                        label="Engine Power (HP)"
                        value={catalogTractor?.hp ? `${catalogTractor.hp} HP` : undefined}
                      />
                      <SpecRow label="Fuel Type" value={formatEnum(catalogTractor?.fuelType)} />
                      <SpecRow label="Emission Norm" value={formatEnum(catalogTractor?.emissionNorm)} />
                      <SpecRow label="Model Code" value={catalogTractor?.modelCode} />
                      <SpecRow
                        label="Engine Displacement"
                        value={spec?.engineCc ? `${spec.engineCc} CC` : undefined}
                      />
                      <SpecRow label="Number of Cylinders" value={spec?.cylinders} />
                      <SpecRow
                        label="Rated RPM"
                        value={spec?.ratedRpm ? `${spec.ratedRpm} RPM` : undefined}
                      />
                      <SpecRow
                        label="Max Torque"
                        value={spec?.maxTorqueNm ? `${spec.maxTorqueNm} Nm` : undefined}
                      />
                      <SpecRow label="Cooling System" value={formatEnum(spec?.coolingType)} />
                      <SpecRow label="Aspiration" value={spec?.aspiration} />
                      <SpecRow label="Air Filter Type" value={spec?.airFilterType} />
                      <SpecRow
                        label="Fuel Injection Type"
                        value={spec?.fuelInjectionType?.replace(/_/g, ' ')}
                      />
                      <SpecRow label="Governor Type" value={spec?.governorType} />
                      <SpecRow
                        label="Engine Oil Capacity"
                        value={spec?.engineOilCapacityL ? `${spec.engineOilCapacityL} L` : undefined}
                      />
                    </AccordionSection>

                    <AccordionSection
                      title="Transmission & Gearbox"
                      icon={<Gauge size={14} />}
                      defaultOpen={expandAllState === 'all' ? true : expandAllState === 'none' ? false : true}
                    >
                      <SpecRow label="Drive Type" value={formatEnum(catalogTractor?.driveType)} />
                      <SpecRow label="Gearbox Type" value={formatEnum(spec?.gearboxType)} />
                      <SpecRow label="Clutch Type" value={formatEnum(spec?.clutchType)} />
                      <SpecRow
                        label="Gears (Fwd + Rev)"
                        value={
                          spec?.forwardGears || spec?.reverseGears
                            ? `${spec?.forwardGears || 0} Forward + ${spec?.reverseGears || 0} Reverse`
                            : undefined
                        }
                      />
                      <SpecRow
                        label="Max Forward Speed"
                        value={spec?.maxSpeedFwdKmph ? `${spec.maxSpeedFwdKmph} km/h` : undefined}
                      />
                      <SpecRow
                        label="Max Reverse Speed"
                        value={spec?.maxSpeedRevKmph ? `${spec.maxSpeedRevKmph} km/h` : undefined}
                      />
                      <SpecRow label="Creeper Gear" value={spec?.hasCreeper} />
                      <SpecRow label="Shuttle Shift" value={spec?.hasShuttle} />
                      <SpecRow label="Differential Lock" value={spec?.differentialLock} />
                    </AccordionSection>

                    <AccordionSection
                      title="Power Take Off (PTO)"
                      icon={<Settings2 size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow label="PTO Type" value={formatEnum(spec?.ptoType)} />
                      <SpecRow label="PTO Power" value={spec?.ptoHp ? `${spec.ptoHp} HP` : undefined} />
                      <SpecRow label="PTO RPM" value={spec?.ptoRpm ? `${spec.ptoRpm} RPM` : undefined} />
                      <SpecRow label="PTO RPM Options" value={spec?.ptoRpmOptions} />
                      <SpecRow label="PTO Shaft Type" value={spec?.ptoShaftType?.replace(/_/g, ' ')} />
                    </AccordionSection>

                    <AccordionSection
                      title="Hydraulics & Lifting"
                      icon={<Layers size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow label="Hydraulics Type" value={formatEnum(spec?.hydraulicsType)} />
                      <SpecRow
                        label="Lifting Capacity"
                        value={spec?.liftingCapacityKg ? `${spec.liftingCapacityKg} Kg` : undefined}
                      />
                      <SpecRow
                        label="Pump Flow Rate"
                        value={spec?.pumpFlowRateLpm ? `${spec.pumpFlowRateLpm} LPM` : undefined}
                      />
                      <SpecRow label="3-Point Linkage Category" value={spec?.linkageCategory} />
                      <SpecRow label="Aux Hydraulic Ports" value={spec?.auxHydraulicPorts} />
                    </AccordionSection>

                    <AccordionSection
                      title="Steering & Brakes"
                      icon={<Wrench size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow label="Steering Type" value={formatEnum(spec?.steeringType)} />
                      <SpecRow label="Brake System" value={formatEnum(spec?.brakeType)} />
                      <SpecRow label="Parking Brake" value={formatEnum(spec?.parkingBrake)} />
                      <SpecRow label="Suspended Pedal" value={spec?.suspendedPedal} />
                      <SpecRow label="Steering / Seat" value={spec?.steeringSeat} />
                    </AccordionSection>

                    <AccordionSection
                      title="Dimensions & Weight"
                      icon={<TractorIcon size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow
                        label="Overall Length"
                        value={spec?.overallLengthMm ? `${spec.overallLengthMm} mm` : undefined}
                      />
                      <SpecRow
                        label="Overall Width"
                        value={spec?.overallWidthMm ? `${spec.overallWidthMm} mm` : undefined}
                      />
                      <SpecRow
                        label="Overall Height"
                        value={spec?.overallHeightMm ? `${spec.overallHeightMm} mm` : undefined}
                      />
                      <SpecRow
                        label="Wheelbase"
                        value={spec?.wheelbaseMm ? `${spec.wheelbaseMm} mm` : undefined}
                      />
                      <SpecRow
                        label="Ground Clearance"
                        value={spec?.groundClearanceMm ? `${spec.groundClearanceMm} mm` : undefined}
                      />
                      <SpecRow
                        label="Turning Radius"
                        value={spec?.turningRadiusM ? `${spec.turningRadiusM} m` : undefined}
                      />
                      <SpecRow
                        label="Total Tractor Weight"
                        value={spec?.totalWeightKg ? `${spec.totalWeightKg} Kg` : undefined}
                      />
                    </AccordionSection>

                    <AccordionSection
                      title="Tyres & Wheels"
                      icon={<Gauge size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow label="Front Tyre Size" value={spec?.frontTyreSize} />
                      <SpecRow label="Rear Tyre Size" value={spec?.rearTyreSize} />
                      <SpecRow label="Tyre Type" value={spec?.tyreType} />
                    </AccordionSection>

                    <AccordionSection
                      title="Fuel & Electrical"
                      icon={<Fuel size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow
                        label="Fuel Tank Capacity"
                        value={spec?.fuelTankCapacityL ? `${spec.fuelTankCapacityL} Litres` : undefined}
                      />
                      <SpecRow
                        label="Fuel Consumption"
                        value={spec?.fuelConsumptionLph ? `${spec.fuelConsumptionLph} L/hr` : undefined}
                      />
                      <SpecRow
                        label="Battery Voltage"
                        value={spec?.batteryVoltage ? `${spec.batteryVoltage} V` : undefined}
                      />
                      <SpecRow
                        label="Battery Capacity"
                        value={spec?.batteryAh ? `${spec.batteryAh} Ah` : undefined}
                      />
                      <SpecRow
                        label="Alternator"
                        value={spec?.alternatorAmps ? `${spec.alternatorAmps} Amps` : undefined}
                      />
                    </AccordionSection>

                    {(catalogTractor?.fuelType === 'ELECTRIC' ||
                      spec?.batteryCapacityKwh ||
                      spec?.motorKw ||
                      spec?.chargingTimeHours ||
                      spec?.rangePerChargeKm) && (
                      <AccordionSection
                        title="Electric Drive Specifications"
                        icon={<Zap size={14} />}
                        defaultOpen={expandAllState === 'all'}
                      >
                        <SpecRow
                          label="Battery Capacity"
                          value={spec?.batteryCapacityKwh ? `${spec.batteryCapacityKwh} kWh` : undefined}
                        />
                        <SpecRow label="Motor Power" value={spec?.motorKw ? `${spec.motorKw} kW` : undefined} />
                        <SpecRow
                          label="Charging Time"
                          value={spec?.chargingTimeHours ? `${spec.chargingTimeHours} Hours` : undefined}
                        />
                        <SpecRow
                          label="Range per Charge"
                          value={spec?.rangePerChargeKm ? `${spec.rangePerChargeKm} km` : undefined}
                        />
                      </AccordionSection>
                    )}

                    <AccordionSection
                      title="Maintenance & Service Intervals"
                      icon={<Wrench size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow
                        label="Original Factory Warranty (Years)"
                        value={spec?.warrantyYears ? `${spec.warrantyYears} Years` : undefined}
                      />
                      <SpecRow
                        label="Original Factory Warranty (Hours)"
                        value={spec?.warrantyHours ? `${spec.warrantyHours} Hours` : undefined}
                      />
                      <SpecRow
                        label="First Service Interval"
                        value={spec?.firstServiceHours ? `${spec.firstServiceHours} Hours` : undefined}
                      />
                      <SpecRow
                        label="Regular Service Interval"
                        value={
                          spec?.regularServiceIntervalH ? `${spec.regularServiceIntervalH} Hours` : undefined
                        }
                      />
                      <SpecRow
                        label="Oil Change Interval"
                        value={spec?.oilChangeIntervalH ? `${spec.oilChangeIntervalH} Hours` : undefined}
                      />
                      <SpecRow label="Fuel Pump" value={spec?.fuelPump} />
                      <SpecRow label="Recommended Engine Oil" value={spec?.engineOilSpec} />
                      <SpecRow label="Coolant Type" value={spec?.coolantType} />
                      <SpecRow
                        label="Est. Annual Service Cost"
                        value={
                          spec?.annualServiceCostEstimate
                            ? formatINR(Number(spec.annualServiceCostEstimate))
                            : undefined
                        }
                      />
                    </AccordionSection>

                    <AccordionSection
                      title="Comfort & Tech Features"
                      icon={<Sparkles size={14} />}
                      defaultOpen={expandAllState === 'all'}
                    >
                      <SpecRow label="AC Cabin" value={spec?.hasAcCabin} />
                      <SpecRow label="GPS" value={spec?.hasGps} />
                      <SpecRow label="TPMS" value={spec?.hasTpms} />
                      <SpecRow label="Connectivity" value={spec?.connectivity} />
                      <SpecRow label="Digital Display" value={formatEnum(spec?.digitalDisplay)} />
                    </AccordionSection>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-background p-5 text-center">
                    <p className="text-foreground text-sm font-bold">
                      Factory specification sheet is not linked for this model yet.
                    </p>
                    <p className="text-muted text-xs mt-1">
                      Use the enquiry form to ask the seller for exact engine, PTO, or tyre specifications.
                    </p>
                  </div>
                )}

                {/* Compatible Implements when HP is known */}
                {implementRecommendations.length > 0 && (
                  <div className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm sm:text-base font-black text-foreground">
                          Compatible Farm Implements ({catalogTractor?.hp} HP)
                        </h4>
                        <p className="text-muted text-[11px] font-semibold">
                          Recommended machinery matched to this tractor&apos;s power output
                        </p>
                      </div>
                      <Link
                        href="/implements"
                        className="text-xs font-bold text-[var(--color-brand-green)] hover:underline shrink-0"
                      >
                        Browse Implements →
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {implementRecommendations.map((imp) => (
                        <div
                          key={imp.name}
                          className="rounded-xl border border-[var(--border-subtle)] bg-background p-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-black text-foreground">{imp.name}</p>
                            <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                              {imp.spec}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[var(--color-brand-green)]/10 px-2 py-0.5 text-[10px] font-bold text-[var(--color-brand-green)]">
                            {imp.tag}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Price Card, Seller/Dealer Info, EMI Estimator & Enquiry Form */}
        <div className="relative lg:col-span-4">
          <div className="lg:sticky lg:top-28 space-y-5">
            {/* 1. Pricing Box */}
            <div className="bg-foreground text-background relative overflow-hidden rounded-[2rem] p-6 sm:p-7 shadow-2xl">
              <div className="pointer-events-none absolute top-0 right-0 h-32 w-32 rounded-full bg-[var(--color-brand-green)] opacity-20 blur-[50px]" />

              <div className="mb-2">
                <span className="text-background/60 text-[11px] font-bold tracking-widest uppercase">
                  Asking Price
                </span>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <h2 className="text-3xl sm:text-4xl font-black">{formatINR(askingPrice)}</h2>
                  {tractor.negotiable && (
                    <span className="rounded-md bg-background/15 px-2 py-0.5 text-[10px] font-black tracking-wider uppercase">
                      Negotiable
                    </span>
                  )}
                </div>
              </div>

              {marketPrice && (
                <div className="border-background/10 mt-4 flex items-center justify-between gap-3 border-t pt-4">
                  <div className="flex items-center gap-2.5">
                    <TrendingUp size={18} className="text-[var(--color-brand-green)] shrink-0" />
                    <div>
                      <p className="text-background/60 text-[11px] font-bold">Estimated Market Value</p>
                      <p className="text-sm font-black">{formatINR(marketPrice)}</p>
                    </div>
                  </div>
                  {estimatedSavings && (
                    <span className="rounded-full bg-[var(--color-brand-green)] px-2.5 py-1 text-[10px] font-black text-white">
                      Save {formatINR(estimatedSavings)}
                    </span>
                  )}
                </div>
              )}

              <div className="border-background/10 mt-4 border-t pt-4 text-xs space-y-1.5">
                <span className="text-background/60 font-semibold block">Tractor Location:</span>
                <p className="font-bold flex items-start gap-1.5">
                  <MapPin size={14} className="text-[var(--color-brand-green)] shrink-0 mt-0.5" />
                  <span>
                    {locationLine}
                    {tractor.pincode ? ` - ${tractor.pincode}` : ''}
                  </span>
                </p>
              </div>
            </div>

            {/* 2. Seller / Dealership Details */}
            <div className="spatial-panel rounded-[2rem] border border-[var(--border-subtle)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                    {dealer ? <Store size={18} /> : <UserIcon size={18} />}
                  </div>
                  <div>
                    <p className="text-muted text-[10px] font-bold uppercase tracking-wider">
                      {dealer ? 'Verified Dealership' : 'Seller Information'}
                    </p>
                    <h3 className="text-sm font-black text-foreground">
                      {dealer?.businessName || tractor.seller?.fullName || 'Verified Seller'}
                    </h3>
                  </div>
                </div>
                {(dealer?.isCertified || tractor.isCertified) && (
                  <span className="rounded-full bg-[var(--color-brand-green)]/10 px-2.5 py-0.5 text-[10px] font-black text-[var(--color-brand-green)]">
                    Certified
                  </span>
                )}
              </div>

              {dealer && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-background p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted font-semibold">Dealer Type</span>
                    <span className="text-foreground font-bold">{formatEnum(dealer.dealerType)}</span>
                  </div>
                  {dealer.reviewsCount > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted font-semibold">Rating</span>
                      <span className="text-foreground font-black flex items-center gap-1">
                        <Star size={12} className="fill-amber-400 text-amber-400" />
                        {dealer.rating.toFixed(1)} ({dealer.reviewsCount} reviews)
                      </span>
                    </div>
                  )}
                  {dealer.address && (
                    <p className="text-muted text-[11px] pt-1 border-t border-[var(--border-subtle)]">
                      {dealer.address}, {dealer.district}, {dealer.state}
                    </p>
                  )}
                </div>
              )}

              {tractor.seller?.maskedMobile && (
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="text-muted font-semibold">Contact Number</span>
                  <span className="text-foreground font-black tracking-wide">
                    {tractor.seller.maskedMobile}
                  </span>
                </div>
              )}
            </div>

            {/* 3. Interactive Used Tractor Loan / EMI Estimator */}
            {askingPrice > 0 && (
              <div
                id="section-emi"
                className="spatial-panel rounded-[2rem] border border-blue-500/20 p-5 space-y-3.5 scroll-mt-32"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                      <IndianRupee size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-foreground">Used Tractor EMI Estimator</h3>
                      <p className="text-muted text-[10px] font-semibold">
                        {tractor.financeAvailable ? 'Dealership finance available' : 'Indicative bank loan estimate'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-blue-500/5 border border-blue-500/15 p-3">
                  <div>
                    <span className="text-[10px] font-bold text-muted uppercase block">Est. EMI</span>
                    <span className="text-lg font-black text-[var(--color-brand-green)]">
                      {formatINR(calculatedEmi)}
                      <span className="text-[10px] font-normal text-muted">/mo</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-muted uppercase block">Loan Amount</span>
                    <span className="text-sm font-black text-foreground">{formatINR(loanAmount)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted font-bold">Down Payment</span>
                    <span className="text-foreground font-black">
                      {formatINR(downPayment)} ({Math.round((downPayment / askingPrice) * 100)}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={Math.round(askingPrice * 0.1)}
                    max={Math.round(askingPrice * 0.6)}
                    step={5000}
                    value={downPayment}
                    onChange={(e) => setDownPayment(Number(e.target.value))}
                    className="w-full accent-[var(--color-brand-green)] cursor-pointer h-1.5 bg-foreground/10 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[2, 3, 4, 5].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setTenureYears(yr)}
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                        tenureYears === yr
                          ? 'bg-[var(--color-brand-green)] text-white'
                          : 'bg-foreground/[0.04] text-muted hover:text-foreground'
                      }`}
                    >
                      {yr} Yr
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted font-bold">Interest Rate (% p.a.)</span>
                    <span className="text-foreground font-black">{interestRate}%</span>
                  </div>
                  <input
                    type="range"
                    min={9.5}
                    max={16.5}
                    step={0.5}
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value))}
                    className="w-full accent-[var(--color-brand-orange)] cursor-pointer h-1.5 bg-foreground/10 rounded-lg"
                  />
                </div>
              </div>
            )}

            {/* 4. Buyer Enquiry Form */}
            <div
              id="enquiry-form-section"
              className="spatial-panel rounded-[2rem] border border-[var(--border-subtle)] p-6 shadow-sm scroll-mt-32"
            >
              <div className="flex items-center gap-2.5 mb-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green)]">
                  <MessageCircle size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-foreground">Contact Verified Seller</h3>
                  <p className="text-muted text-[11px]">Schedule inspection & negotiate price</p>
                </div>
              </div>

              {submitted ? (
                <div className="py-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 mb-3">
                    <CheckCircle2 size={28} />
                  </div>
                  <h4 className="text-base font-black text-foreground">Inquiry Sent Successfully!</h4>
                  <p className="text-muted text-xs mt-1">
                    The seller has received your details and will contact you shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleEnquiry} className="space-y-3.5">
                  {enquiryError && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
                      <AlertCircle size={15} />
                      <span>{enquiryError}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-foreground block text-xs font-bold mb-1">Your Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Patel"
                      value={enquiryForm.name}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
                      className="bg-background w-full rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)]/50 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-foreground block text-xs font-bold mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={enquiryForm.mobile}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, mobile: e.target.value })}
                      className="bg-background w-full rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)]/50 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-foreground block text-xs font-bold mb-1">
                      Your Offer Price (₹){' '}
                      <span className="text-muted text-[10px] font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      step={5000}
                      placeholder={`Asking: ${formatINR(askingPrice)}`}
                      value={enquiryForm.offerPrice}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, offerPrice: e.target.value })}
                      className="bg-background w-full rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)]/50 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-foreground block text-xs font-bold mb-1">
                      Message <span className="text-muted text-[10px] font-normal">(Optional)</span>
                    </label>
                    <textarea
                      placeholder="Ask about test drive, service history, or delivery..."
                      value={enquiryForm.message}
                      onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })}
                      className="bg-background w-full rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-bold text-foreground focus:border-[var(--color-brand-green)]/50 focus:outline-none resize-none"
                      rows={3}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-[var(--color-brand-green)] hover:opacity-90 text-white flex w-full items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-black shadow-lg shadow-[var(--color-brand-green)]/20 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Sending Enquiry...
                      </>
                    ) : (
                      <>
                        <MessageCircle size={15} /> Submit Buyer Inquiry
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="bg-background/95 fixed bottom-0 left-0 right-0 z-40 flex w-full items-center justify-between border-t border-[var(--border-subtle)] p-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.08)] backdrop-blur-xl lg:hidden">
        <div className="flex flex-col min-w-0 pr-2">
          <span className="text-muted text-[10px] font-bold tracking-widest uppercase">
            Asking Price
          </span>
          <span className="text-base sm:text-lg leading-tight font-black text-[var(--color-brand-green)] truncate">
            {formatINR(askingPrice)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            aria-label="Share on WhatsApp"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 cursor-pointer"
          >
            <WhatsAppIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('enquiry-form-section')}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--color-brand-green)] px-5 py-2.5 text-xs sm:text-sm font-black text-white shadow-lg transition-colors hover:bg-[var(--color-brand-orange)] active:scale-95 cursor-pointer"
          >
            <MessageCircle size={15} /> Contact Seller
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)]/50 pb-2 last:border-b-0 last:pb-0">
      <span className="text-muted font-semibold">{label}</span>
      <span
        className={`text-right font-black ${
          highlight ? 'text-[var(--color-brand-green)]' : 'text-foreground'
        }`}
      >
        {value}
      </span>
    </li>
  );
}

function AccordionSection({
  title,
  icon,
  children,
  defaultOpen = false,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  // Skip rendering empty specification sections when no child SpecRow produces output
  const hasVisibleRows = React.Children.toArray(children).some((child) => {
    if (!React.isValidElement<{ value?: unknown }>(child)) return false;
    const val = child.props?.value;
    return val !== undefined && val !== null && val !== '' && val !== 'null';
  });

  if (!hasVisibleRows) return null;

  return (
    <div className="overflow-hidden rounded-xl sm:rounded-2xl border border-[var(--border-subtle)] shadow-2xs transition-all duration-300">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="bg-foreground/[0.03] hover:bg-foreground/[0.06] flex w-full items-center justify-between px-4 py-3 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          {icon && <span className="text-[var(--color-brand-green)]">{icon}</span>}
          <h4 className="text-xs font-black tracking-wider uppercase text-foreground">{title}</h4>
        </div>
        <ChevronRight
          size={14}
          className={`text-muted transition-transform duration-300 ${isOpen ? 'rotate-90' : ''}`}
        />
      </button>
      <div
        className={`grid transition-all duration-300 ease-in-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="divide-foreground/5 bg-background flex flex-col divide-y overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}

function SpecRow({ label, value }: { label: string; value: unknown }) {
  if (value === undefined || value === null || value === '' || value === 'null') return null;
  let displayValue = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  if (typeof value === 'string' && displayValue.includes('_')) {
    displayValue = displayValue
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase());
  }
  return (
    <div className="hover:bg-foreground/[0.02] flex items-center justify-between gap-4 px-4 py-2.5 transition-colors">
      <span className="text-muted text-xs font-bold">{label}</span>
      <span className="text-foreground text-right text-xs font-black">{displayValue}</span>
    </div>
  );
}
