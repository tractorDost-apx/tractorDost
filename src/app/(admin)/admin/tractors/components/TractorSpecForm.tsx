'use client';

import React from 'react';
import {
  TractorSpec,
  CoolingType,
  SteeringType,
  BrakeType,
  ClutchType,
  HydraulicsType,
  PtoType,
  GearboxType,
  ParkingBrakeType,
  DisplayType,
} from '@/lib/api/tractors';
import NumberStepper from '@/components/ui/NumberStepper';
import {
  SPEC_MANDATORY_LABELS,
  SPEC_NUMBER_RULES,
  SpecErrors,
  specTextMax,
} from '@/lib/validators/tractor-form.schema';

interface TractorSpecFormProps {
  spec: Partial<TractorSpec>;
  onChange: (field: keyof TractorSpec, value: any) => void;
  touched?: Record<string, boolean>;
  errors?: SpecErrors;
}

type SpecValue = string | number | boolean | null | undefined;
type ValueHandler = (name: keyof TractorSpec, value: SpecValue) => void;

interface FieldProps {
  label: string;
  name: keyof TractorSpec;
  spec: Partial<TractorSpec>;
  onValueChange: ValueHandler;
  required?: boolean;
  touched?: Record<string, boolean>;
  errors?: SpecErrors;
}

const SectionTitle = ({ title }: { title: string }) => (
  <h3 className="text-foreground mt-8 mb-4 border-b border-[var(--border-subtle)] pb-2 text-lg font-black">
    {title}
  </h3>
);

const FieldLabel = ({ label, required }: { label: string; required: boolean }) => (
  <label className="text-foreground/60 flex items-center text-[11px] font-extrabold tracking-wider uppercase">
    {label}
    {required && <span className="ml-1 text-red-500">*</span>}
  </label>
);

const FieldError = ({ message }: { message?: string }) =>
  message ? (
    <p className="animate-fade-in text-[11px] font-semibold text-red-500">{message}</p>
  ) : null;

const InputField = ({
  label,
  name,
  type = 'text',
  spec,
  onValueChange,
  required,
  touched,
  errors,
  placeholder,
}: FieldProps & { type?: 'text' | 'number'; placeholder?: string }) => {
  const value = spec[name] as string | number | null | undefined;
  const error = touched?.[`spec_${name}`] ? errors?.[name] : undefined;
  const isRequired = !!required || name in SPEC_MANDATORY_LABELS;
  const rule = SPEC_NUMBER_RULES[name];

  return (
    <div className="flex w-full flex-col gap-1.5">
      <FieldLabel label={label} required={isRequired} />
      {type === 'number' && rule ? (
        <NumberStepper
          name={name}
          label={label}
          value={value}
          onValueChange={(next) => onValueChange(name, next)}
          min={rule.kind === 'int' ? rule.min : 0.1}
          max={rule.max}
          step={rule.kind === 'int' ? 1 : 0.1}
          integer={rule.kind === 'int'}
          invalid={!!error}
        />
      ) : (
        <input
          type={type}
          name={name}
          value={value ?? ''}
          onChange={(e) =>
            onValueChange(
              name,
              type === 'number'
                ? e.target.value === ''
                  ? null
                  : Number(e.target.value)
                : e.target.value || null
            )
          }
          maxLength={type === 'text' ? specTextMax(name) : undefined}
          aria-invalid={!!error}
          placeholder={placeholder ?? 'Not specified'}
          className={`bg-foreground/5 text-foreground focus:bg-background w-full rounded-xl border px-4 py-3 text-sm font-bold transition-all focus:ring-2 ${
            error
              ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
              : 'border-transparent focus:border-[var(--color-brand-green)]/50 focus:ring-[var(--color-brand-green)]/20'
          }`}
        />
      )}
      <FieldError message={error} />
    </div>
  );
};

const SelectField = ({
  label,
  name,
  options,
  spec,
  onValueChange,
  required,
  touched,
  errors,
}: FieldProps & { options: readonly string[] }) => {
  const value = spec[name] as string | null | undefined;
  const selectOptions = Array.from(new Set([...options, ...(value ? [String(value)] : [])]));
  const error = touched?.[`spec_${name}`] ? errors?.[name] : undefined;
  const isRequired = !!required || name in SPEC_MANDATORY_LABELS;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <FieldLabel label={label} required={isRequired} />
      <select
        name={name}
        value={value || ''}
        onChange={(e) => onValueChange(name, e.target.value || null)}
        aria-invalid={!!error}
        className={`bg-foreground/5 text-foreground focus:bg-background w-full appearance-none rounded-xl border px-4 py-3 text-sm font-bold transition-all focus:ring-2 ${
          error
            ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
            : 'border-transparent focus:border-[var(--color-brand-green)]/50 focus:ring-[var(--color-brand-green)]/20'
        }`}
      >
        <option value="">Not Specified</option>
        {selectOptions.map((opt) => (
          <option key={opt} value={opt}>
            {opt.replace(/_/g, ' ')}
          </option>
        ))}
      </select>
      <FieldError message={error} />
    </div>
  );
};

const CheckboxField = ({
  label,
  name,
  spec,
  onValueChange,
}: {
  label: string;
  name: keyof TractorSpec;
  spec: Partial<TractorSpec>;
  onValueChange: ValueHandler;
}) => (
  <label className="bg-foreground/5 flex cursor-pointer items-center gap-3 rounded-xl p-4">
    <input
      type="checkbox"
      name={name}
      checked={!!spec[name]}
      onChange={(e) => onValueChange(name, e.target.checked)}
      className="bg-background h-5 w-5 rounded border-[var(--border-brand)] text-[var(--color-brand-green)] focus:ring-[var(--color-brand-green)]"
    />
    <span className="text-sm font-bold">{label}</span>
  </label>
);

export default function TractorSpecForm({ spec, onChange, touched, errors }: TractorSpecFormProps) {
  const setValue: ValueHandler = (name, value) => onChange(name, value);

  return (
    <div className="animate-fade-in flex flex-col gap-2">
      <h2 className="text-foreground mb-2 text-2xl font-black">Technical Specifications</h2>
      <p className="text-muted mb-4 text-xs">
        Fields marked with <span className="font-bold text-red-500">*</span> are mandatory.
      </p>

      <SectionTitle title="Engine Details" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Engine CC"
          name="engineCc"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Cylinders"
          name="cylinders"
          type="number"
          spec={spec}
          onValueChange={setValue}
          required
          touched={touched} errors={errors}
        />
        <InputField
          label="Rated RPM"
          name="ratedRpm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Max Torque (Nm)"
          name="maxTorqueNm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <SelectField
          label="Cooling Type"
          name="coolingType"
          options={Object.values(CoolingType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Aspiration"
          name="aspiration"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Air Filter Type"
          name="airFilterType"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Fuel Injection Type"
          name="fuelInjectionType"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Engine Oil Capacity (L)"
          name="engineOilCapacityL"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Transmission" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <SelectField
          label="Gearbox Type"
          name="gearboxType"
          options={Object.values(GearboxType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <SelectField
          label="Clutch Type"
          name="clutchType"
          options={Object.values(ClutchType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Forward Gears"
          name="forwardGears"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Reverse Gears"
          name="reverseGears"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Max Speed Fwd (Kmph)"
          name="maxSpeedFwdKmph"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Max Speed Rev (Kmph)"
          name="maxSpeedRevKmph"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        <CheckboxField
          label="Has Creeper"
          name="hasCreeper"
          spec={spec}
          onValueChange={setValue}
        />
        <CheckboxField
          label="Has Shuttle"
          name="hasShuttle"
          spec={spec}
          onValueChange={setValue}
        />
        <CheckboxField
          label="Differential Lock"
          name="differentialLock"
          spec={spec}
          onValueChange={setValue}
        />
      </div>

      <SectionTitle title="PTO (Power Take-Off)" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <SelectField
          label="PTO Type"
          name="ptoType"
          options={Object.values(PtoType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="PTO HP"
          name="ptoHp"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="PTO RPM"
          name="ptoRpm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="PTO RPM Options"
          name="ptoRpmOptions"
          placeholder="e.g. 540 / 1000"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="PTO Shaft Type"
          name="ptoShaftType"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Hydraulics" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <SelectField
          label="Hydraulics Type"
          name="hydraulicsType"
          options={Object.values(HydraulicsType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Lifting Capacity (Kg)"
          name="liftingCapacityKg"
          type="number"
          spec={spec}
          onValueChange={setValue}
          required
          touched={touched} errors={errors}
        />
        <InputField
          label="Pump Flow Rate (Lpm)"
          name="pumpFlowRateLpm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Linkage Category"
          name="linkageCategory"
          placeholder="e.g. CAT II"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Aux Hydraulic Ports"
          name="auxHydraulicPorts"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Steering & Brakes" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <SelectField
          label="Steering Type"
          name="steeringType"
          options={[
            ...Object.values(SteeringType),
            'MECHANICAL / HYDRAULIC_POWER',
            'POWER / MECHANICAL',
          ]}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <SelectField
          label="Brake Type"
          name="brakeType"
          options={Object.values(BrakeType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <SelectField
          label="Parking Brake"
          name="parkingBrake"
          options={Object.values(ParkingBrakeType)}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <InputField
          label="Suspended Pedal"
          name="suspendedPedal"
          placeholder="e.g. Yes"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Steering Seat"
          name="steeringSeat"
          placeholder="e.g. Adjustable"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Dimensions" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Overall Length (Mm)"
          name="overallLengthMm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Overall Width (Mm)"
          name="overallWidthMm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Overall Height (Mm)"
          name="overallHeightMm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Wheelbase (Mm)"
          name="wheelbaseMm"
          type="text"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Ground Clearance (Mm)"
          name="groundClearanceMm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Turning Radius (M)"
          name="turningRadiusM"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Total Weight (Kg)"
          name="totalWeightKg"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Tyres" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Front Tyre Size"
          name="frontTyreSize"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Rear Tyre Size"
          name="rearTyreSize"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Tyre Type"
          name="tyreType"
          placeholder="e.g. Bias / Radial"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Fuel & Electrical" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Fuel Tank Capacity (L)"
          name="fuelTankCapacityL"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Fuel Consumption (Lph)"
          name="fuelConsumptionLph"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Battery Voltage"
          name="batteryVoltage"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Battery Ah"
          name="batteryAh"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Alternator Amps"
          name="alternatorAmps"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Maintenance & Service" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Warranty Years"
          name="warrantyYears"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Warranty Hours"
          name="warrantyHours"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="First Service Hours"
          name="firstServiceHours"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Regular Service Interval (H)"
          name="regularServiceIntervalH"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Oil Change Interval (H)"
          name="oilChangeIntervalH"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Fuel Pump"
          name="fuelPump"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Engine Oil Spec"
          name="engineOilSpec"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Coolant Type"
          name="coolantType"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Annual Service Cost Estimate"
          name="annualServiceCostEstimate"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Electric Tractor (If Applicable)" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <InputField
          label="Battery Capacity (Kwh)"
          name="batteryCapacityKwh"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Motor Kw"
          name="motorKw"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Charging Time (Hours)"
          name="chargingTimeHours"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <InputField
          label="Range Per Charge (Km)"
          name="rangePerChargeKm"
          type="number"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>

      <SectionTitle title="Optional Features" />
      <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-3">
        <CheckboxField label="AC Cabin" name="hasAcCabin" spec={spec} onValueChange={setValue} />
        <CheckboxField label="GPS Enabled" name="hasGps" spec={spec} onValueChange={setValue} />
        <CheckboxField label="TPMS" name="hasTpms" spec={spec} onValueChange={setValue} />
      </div>
      <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <InputField
          label="Connectivity"
          name="connectivity"
          placeholder="e.g. Bluetooth, App-connected"
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
        <SelectField
          label="Digital Display"
          name="digitalDisplay"
          options={[
            ...Object.values(DisplayType),
            'ANALOG / DIGITAL',
          ]}
          spec={spec}
          onValueChange={setValue}
          touched={touched} errors={errors}
        />
      </div>
    </div>
  );
}
