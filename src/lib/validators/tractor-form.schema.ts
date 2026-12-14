import type { TractorSpec } from '@/lib/api/tractors';

// Frontend mirror of the backend limits for the admin tractor form. The backend stays the
// authority; keep these rules in step with:
//   BACKEND/src/module/catalog/tractor/tractor.validation.ts
//   BACKEND/src/module/catalog/tractorSpecs/tractorSpecs.validation.ts
//   BACKEND/src/shared/utils/zodFields.ts  (int: whole number, min 1 unless stated; decimal: > 0)

const INT_MAX = 2_147_483_647;
const NUMERIC_TEXT = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const VIDEO_URL = /^https?:\/\/\S+$/i;

// ---------------------------------------------------------------------------
// Number helpers
// ---------------------------------------------------------------------------

export interface NumberRule {
  kind: 'int' | 'decimal';
  label: string;
  /** Lowest accepted value. Ints: inclusive. Decimals: 0, meaning the value must be greater than 0. */
  min: number;
  max: number;
}

const wholeNumber = (label: string, min: number, max: number): NumberRule => ({
  kind: 'int',
  label,
  min,
  max,
});

const decimalNumber = (label: string, max: number): NumberRule => ({
  kind: 'decimal',
  label,
  min: 0,
  max,
});

const isBlank = (value: unknown) =>
  value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

/** null = blank; NaN = present but not a number. Numeric strings (e.g. "305.00" from the API) are accepted. */
export function parseNumeric(value: unknown): number | null {
  if (isBlank(value)) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const text = value.trim().replace(/,/g, '');
    return NUMERIC_TEXT.test(text) ? Number(text) : Number.NaN;
  }
  return Number.NaN;
}

export function numericFieldError(rule: NumberRule, value: unknown): string | undefined {
  const n = parseNumeric(value);
  if (n === null) return undefined;
  if (Number.isNaN(n)) return `${rule.label} must be a number`;
  if (n < 0) return `${rule.label} cannot be negative`;
  if (rule.kind === 'int' && !Number.isInteger(n)) return `${rule.label} must be a whole number`;
  if (rule.kind === 'decimal' && n <= rule.min) return `${rule.label} must be greater than 0`;
  if (rule.kind === 'int' && n < rule.min) return `${rule.label} must be at least ${rule.min}`;
  if (n > rule.max) return `${rule.label} must be at most ${rule.max.toLocaleString('en-IN')}`;
  return undefined;
}

// ---------------------------------------------------------------------------
// Technical specifications
// ---------------------------------------------------------------------------

/** Numeric spec fields and their backend bounds, keyed by TractorSpec field. */
export const SPEC_NUMBER_RULES: Partial<Record<keyof TractorSpec, NumberRule>> = {
  engineCc: wholeNumber('Engine CC', 1, 20000),
  cylinders: wholeNumber('Cylinders', 1, 16),
  ratedRpm: wholeNumber('Rated RPM', 1, 10000),
  maxTorqueNm: decimalNumber('Max Torque (Nm)', 999999.99),
  engineOilCapacityL: decimalNumber('Engine Oil Capacity (L)', 999.99),
  forwardGears: wholeNumber('Forward Gears', 1, 99),
  reverseGears: wholeNumber('Reverse Gears', 1, 99),
  maxSpeedFwdKmph: decimalNumber('Max Speed Fwd (Kmph)', 999.99),
  maxSpeedRevKmph: decimalNumber('Max Speed Rev (Kmph)', 999.99),
  ptoHp: wholeNumber('PTO HP', 1, 1000),
  ptoRpm: wholeNumber('PTO RPM', 1, 10000),
  liftingCapacityKg: wholeNumber('Lifting Capacity (Kg)', 1, 100000),
  pumpFlowRateLpm: decimalNumber('Pump Flow Rate (Lpm)', 9999.99),
  auxHydraulicPorts: wholeNumber('Aux Hydraulic Ports', 0, 50),
  overallLengthMm: decimalNumber('Overall Length (Mm)', 99999999.99),
  overallWidthMm: decimalNumber('Overall Width (Mm)', 99999999.99),
  overallHeightMm: decimalNumber('Overall Height (Mm)', 99999999.99),
  groundClearanceMm: wholeNumber('Ground Clearance (Mm)', 1, 5000),
  turningRadiusM: decimalNumber('Turning Radius (M)', 999.99),
  totalWeightKg: wholeNumber('Total Weight (Kg)', 1, 100000),
  fuelTankCapacityL: wholeNumber('Fuel Tank Capacity (L)', 1, 2000),
  fuelConsumptionLph: decimalNumber('Fuel Consumption (Lph)', 999.99),
  batteryVoltage: wholeNumber('Battery Voltage', 1, 1000),
  batteryAh: wholeNumber('Battery Ah', 1, 10000),
  alternatorAmps: wholeNumber('Alternator Amps', 1, 1000),
  warrantyYears: wholeNumber('Warranty Years', 1, 50),
  warrantyHours: wholeNumber('Warranty Hours', 1, INT_MAX),
  firstServiceHours: wholeNumber('First Service Hours', 1, INT_MAX),
  regularServiceIntervalH: wholeNumber('Regular Service Interval (H)', 1, INT_MAX),
  oilChangeIntervalH: wholeNumber('Oil Change Interval (H)', 1, INT_MAX),
  annualServiceCostEstimate: decimalNumber('Annual Service Cost Estimate', 99999999.99),
  batteryCapacityKwh: decimalNumber('Battery Capacity (Kwh)', 999999.99),
  motorKw: decimalNumber('Motor Kw', 999999.99),
  chargingTimeHours: decimalNumber('Charging Time (Hours)', 99.99),
  rangePerChargeKm: wholeNumber('Range Per Charge (Km)', 1, 10000),
};

/** Text spec fields longer than the default 200-character backend limit. */
const SPEC_TEXT_MAX: Partial<Record<keyof TractorSpec, number>> = {
  steeringType: 100,
  digitalDisplay: 100,
  wheelbaseMm: 50,
  frontTyreSize: 50,
  rearTyreSize: 50,
};

export const specTextMax = (name: keyof TractorSpec): number => SPEC_TEXT_MAX[name] ?? 200;

/** Fields the backend requires before a spec record can be saved. Shown with * in the form. */
export const SPEC_MANDATORY_LABELS: Partial<Record<keyof TractorSpec, string>> = {
  cylinders: 'Cylinders',
  liftingCapacityKg: 'Lifting Capacity (Kg)',
  brakeType: 'Brake Type',
};

export type SpecErrors = Partial<Record<keyof TractorSpec, string>>;

/** True when the user has entered any spec value; the spec is then saved and mandatory fields apply. */
export function hasSpecData(spec: Partial<TractorSpec> | null | undefined): boolean {
  return Object.entries(spec ?? {}).some(
    ([key, value]) => key !== 'id' && key !== 'tractorId' && !isBlank(value)
  );
}

const humanize = (key: string) =>
  key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

export function validateTractorSpec(
  spec: Partial<TractorSpec> | null | undefined,
  context: { tractorHp?: number | null } = {}
): SpecErrors {
  const values: Partial<TractorSpec> = spec ?? {};
  const errors: SpecErrors = {};

  for (const [key, rule] of Object.entries(SPEC_NUMBER_RULES) as [
    keyof TractorSpec,
    NumberRule,
  ][]) {
    const error = numericFieldError(rule, values[key]);
    if (error) errors[key] = error;
  }

  // Mandatory fields only apply once spec data is being saved.
  if (hasSpecData(values)) {
    for (const [key, label] of Object.entries(SPEC_MANDATORY_LABELS) as [
      keyof TractorSpec,
      string,
    ][]) {
      if (isBlank(values[key])) errors[key] = `${label} is required`;
    }
  }

  for (const [key, value] of Object.entries(values) as [keyof TractorSpec, unknown][]) {
    if (typeof value === 'string' && !(key in SPEC_NUMBER_RULES)) {
      const max = specTextMax(key);
      if (value.length > max) errors[key] = `${humanize(key)} must be at most ${max} characters`;
    }
  }

  // Backend rule: PTO HP cannot exceed the tractor's HP (checked against the value being saved).
  const tractorHp = parseNumeric(context.tractorHp);
  const ptoHp = parseNumeric(values.ptoHp);
  if (!errors.ptoHp && tractorHp !== null && tractorHp > 0 && ptoHp !== null && ptoHp > tractorHp) {
    errors.ptoHp = `PTO HP (${ptoHp}) cannot be more than the tractor's HP (${tractorHp})`;
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Basic info, SEO and pricing
// ---------------------------------------------------------------------------

export interface StatePriceInput {
  state?: string | null;
  exShowroom?: number | string | null;
  rtoCharges?: number | string | null;
  insuranceEst?: number | string | null;
  dealerCharges?: number | string | null;
}

export interface TractorBasicsInput {
  brandId?: number | null;
  modelName?: string | null;
  slug?: string | null;
  categoryIds?: number[] | null;
  hp?: number | string | null;
  videoUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  metaKeywords?: string | null;
  exShowroomPriceMin?: number | string | null;
  exShowroomPriceMax?: number | string | null;
  priceByState?: StatePriceInput[] | null;
}

export type TractorFormField = keyof TractorBasicsInput;
export type TractorFormErrors = Partial<Record<TractorFormField, string>>;

/** Which tab of the admin tractor form each field lives on, so submit can jump to the first problem. */
export const TRACTOR_FORM_FIELD_TAB: Record<TractorFormField, 'basic' | 'seo' | 'pricing'> = {
  brandId: 'basic',
  modelName: 'basic',
  slug: 'basic',
  categoryIds: 'basic',
  hp: 'basic',
  videoUrl: 'seo',
  seoTitle: 'seo',
  seoDescription: 'seo',
  metaKeywords: 'seo',
  exShowroomPriceMin: 'pricing',
  exShowroomPriceMax: 'pricing',
  priceByState: 'pricing',
};

const HP_RULE = wholeNumber('HP', 1, 1000);
const PRICE_RULE_MIN = decimalNumber('Ex-Showroom Price (Min)', 9999999999.99);
const PRICE_RULE_MAX = decimalNumber('Ex-Showroom Price (Max)', 9999999999.99);

function validateStatePrices(prices: StatePriceInput[] | null | undefined): string | undefined {
  for (const price of prices ?? []) {
    const state = price.state || 'this state';
    const exShowroom = parseNumeric(price.exShowroom);
    if (exShowroom === null || Number.isNaN(exShowroom) || exShowroom <= 0) {
      return `Invalid pricing for ${state}: Ex-showroom price must be greater than 0.`;
    }
    const charges = [price.rtoCharges, price.insuranceEst, price.dealerCharges].map(parseNumeric);
    if (charges.some((charge) => charge !== null && charge < 0)) {
      return `Invalid pricing for ${state}: Additional charges cannot be negative.`;
    }
  }
  return undefined;
}

export function validateTractorBasics(values: TractorBasicsInput): TractorFormErrors {
  const errors: TractorFormErrors = {};
  const modelName = values.modelName?.trim() ?? '';
  const slug = values.slug?.trim() ?? '';
  const videoUrl = values.videoUrl?.trim() ?? '';

  if (!values.brandId) errors.brandId = 'Brand is required';

  if (!modelName) errors.modelName = 'Model Name is required';
  else if (modelName.length > 150) errors.modelName = 'Model name must be at most 150 characters';

  if (!slug) errors.slug = 'Slug is required';
  else if (slug.length > 160) errors.slug = 'Slug must be at most 160 characters';
  else if (!/[a-z0-9]/i.test(slug)) errors.slug = 'Slug must contain letters or numbers';

  if (!values.categoryIds?.length) errors.categoryIds = 'Select at least one category';

  const hpError = numericFieldError(HP_RULE, values.hp);
  if (hpError) errors.hp = hpError;

  if (videoUrl && (videoUrl.length > 2048 || !VIDEO_URL.test(videoUrl))) {
    errors.videoUrl = 'Video link must be a valid http(s) link';
  }
  if ((values.seoTitle?.length ?? 0) > 60)
    errors.seoTitle = 'SEO title must be at most 60 characters';
  if ((values.seoDescription?.length ?? 0) > 160) {
    errors.seoDescription = 'SEO description must be at most 160 characters';
  }
  if ((values.metaKeywords?.length ?? 0) > 1000) {
    errors.metaKeywords = 'Meta keywords must be at most 1000 characters';
  }

  const minError = numericFieldError(PRICE_RULE_MIN, values.exShowroomPriceMin);
  const maxError = numericFieldError(PRICE_RULE_MAX, values.exShowroomPriceMax);
  if (minError) errors.exShowroomPriceMin = minError;
  if (maxError) errors.exShowroomPriceMax = maxError;
  const min = parseNumeric(values.exShowroomPriceMin);
  const max = parseNumeric(values.exShowroomPriceMax);
  if (!minError && !maxError && min !== null && max !== null && min > max) {
    errors.exShowroomPriceMin =
      'Minimum ex-showroom price cannot be greater than maximum ex-showroom price.';
  }

  const priceError = validateStatePrices(values.priceByState);
  if (priceError) errors.priceByState = priceError;

  return errors;
}
