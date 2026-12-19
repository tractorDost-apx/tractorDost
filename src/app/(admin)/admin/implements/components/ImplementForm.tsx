'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { implementAPI, Implement, ImplementCategory, EquipmentBrand } from '@/lib/api/implements';
import { implementCategoryAPI } from '@/lib/api/implementCategories';
import { equipmentBrandAPI } from '@/lib/api/equipmentBrands';
import { mediaAPI, Media } from '@/lib/api/media';
import { useRouter } from 'next/navigation';
import { Save, ArrowLeft, Upload, FileText, Video, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { TractorLoader } from '@/components/ui/TractorLoader';
import Link from 'next/link';
import { toast } from '@/components/ui/toast';
import { validateImageFile } from '@/lib/utils/file-validation';

type IntegerField = 'compatibleHpMin' | 'compatibleHpMax' | 'weightKg';
type DecimalField = 'workingWidthFt' | 'priceMin' | 'priceMax';
type NumericField = IntegerField | DecimalField;

const INTEGER_FIELDS: IntegerField[] = ['compatibleHpMin', 'compatibleHpMax', 'weightKg'];
const DECIMAL_FIELDS: DecimalField[] = ['workingWidthFt', 'priceMin', 'priceMax'];

const NUMERIC_FIELD_LABELS: Record<NumericField, string> = {
  compatibleHpMin: 'Compatible HP (min)',
  compatibleHpMax: 'Compatible HP (max)',
  weightKg: 'Weight (kg)',
  workingWidthFt: 'Working width (ft)',
  priceMin: 'Min price',
  priceMax: 'Max price',
};

// Only digits are accepted (plus one decimal point for decimal fields). A minus sign, plus sign or exponent
// can never be typed or pasted into these fields, so every numeric value the form sends is 0 or more.
const INTEGER_INPUT_PATTERN = /^\d*$/;
const DECIMAL_INPUT_PATTERN = /^\d*\.?\d*$/;

// Client-side cap per implement; the server accepts up to 10 files per upload request
const MAX_IMPLEMENT_IMAGES = 10;

const byGalleryOrder = (a: Media, b: Media) => a.sortOrder - b.sortOrder || a.id - b.id;

const isIntegerField = (name: string): name is IntegerField =>
  (INTEGER_FIELDS as string[]).includes(name);
const isNumericField = (name: string): name is NumericField =>
  isIntegerField(name) || (DECIMAL_FIELDS as string[]).includes(name);

/** Stops keys that cannot start a non-negative number. The decimal point is also blocked for whole-number fields. */
function blockInvalidNumberKeys(integer: boolean) {
  return (e: React.KeyboardEvent<HTMLInputElement>) => {
    const blocked = ['-', '+', 'e', 'E'];
    if (integer) blocked.push('.', ',');
    if (blocked.includes(e.key)) e.preventDefault();
  };
}

/** Returns the first problem in the numeric fields, or null when they are all valid. */
function findNumericError(data: Record<string, unknown>): string | null {
  for (const name of [...INTEGER_FIELDS, ...DECIMAL_FIELDS]) {
    const raw = data[name];
    if (raw === '' || raw === null || raw === undefined) continue;
    const text = String(raw);
    const label = NUMERIC_FIELD_LABELS[name];
    const pattern = isIntegerField(name) ? INTEGER_INPUT_PATTERN : DECIMAL_INPUT_PATTERN;
    if (!pattern.test(text)) {
      return isIntegerField(name)
        ? `${label} must be a whole number, 0 or more.`
        : `${label} must be 0 or more.`;
    }
    if (!Number.isFinite(Number(text)) || Number(text) < 0) {
      return `${label} must be 0 or more.`;
    }
  }

  const range: [string, string, string][] = [
    ['compatibleHpMin', 'compatibleHpMax', 'Compatible HP min cannot be greater than max.'],
    ['priceMin', 'priceMax', 'Min price cannot be greater than max price.'],
  ];
  for (const [minKey, maxKey, message] of range) {
    const min = data[minKey];
    const max = data[maxKey];
    if (min === '' || max === '' || min == null || max == null) continue;
    if (Number(min) > Number(max)) return message;
  }
  return null;
}

interface ImplementFormProps {
  initialData?: Implement;
  isEditing?: boolean;
}

export default function ImplementForm({ initialData, isEditing = false }: ImplementFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<ImplementCategory[]>([]);
  const [brands, setBrands] = useState<EquipmentBrand[]>([]);

  const [formData, setFormData] = useState({
    categoryId: initialData?.categoryId || '',
    brandId: initialData?.brandId || '',
    modelName: initialData?.modelName || '',
    slug: initialData?.slug || '',
    compatibleHpMin: initialData?.compatibleHpMin || '',
    compatibleHpMax: initialData?.compatibleHpMax || '',
    workingWidthFt: initialData?.workingWidthFt || '',
    weightKg: initialData?.weightKg || '',
    usageType: initialData?.usageType || '',
    priceMin: initialData?.priceMin || '',
    priceMax: initialData?.priceMax || '',
    description: initialData?.description || '',
    seoTitle: initialData?.seoTitle || '',
    seoDescription: initialData?.seoDescription || '',
    isActive: initialData?.isActive ?? true,
  });

  const [brochureFile, setBrochureFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  // Implement gallery: saved images load from the media table; new picks are staged and uploaded on save
  const [existingImages, setExistingImages] = useState<Media[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState<number | null>(null);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [imageDragActive, setImageDragActive] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Local previews of staged images; each object URL is released when the staged list changes or the form unmounts
  const newImagePreviews = useMemo(
    () => newImageFiles.map((file) => URL.createObjectURL(file)),
    [newImageFiles]
  );
  useEffect(() => {
    return () => newImagePreviews.forEach((url) => URL.revokeObjectURL(url));
  }, [newImagePreviews]);

  useEffect(() => {
    if (!isEditing || !initialData?.id) return;
    const fetchImages = async () => {
      setImagesLoading(true);
      try {
        const res = await mediaAPI.getAllMedia({
          targetType: 'IMPLEMENT',
          targetId: initialData.id,
          limit: 100,
        });
        if (res.success) {
          setExistingImages([...(res.data.data ?? [])].sort(byGalleryOrder));
        }
      } catch (error: unknown) {
        console.error('Failed to fetch implement images', error);
      } finally {
        setImagesLoading(false);
      }
    };
    fetchImages();
  }, [isEditing, initialData?.id]);

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [catRes, brandRes] = await Promise.all([
          implementCategoryAPI.getAllImplementCategories(),
          equipmentBrandAPI.getAllEquipmentBrands(),
        ]);
        if (catRes.success) {
          const payload = catRes.data as any;
          setCategories(payload.data || payload || []);
        }
        if (brandRes.success) {
          const payload = brandRes.data as any;
          setBrands(payload.data || payload || []);
        }
      } catch (error) {
        console.error('Failed to fetch metadata:', error);
      }
    };
    fetchMetadata();
  }, []);

  // Auto-generate slug from modelName and brand if not editing
  useEffect(() => {
    if (!isEditing && formData.modelName) {
      const selectedBrand = brands.find((b) => b.id.toString() === formData.brandId.toString());
      const brandStr = selectedBrand ? selectedBrand.name + ' ' : '';
      const slugBase = `${brandStr}${formData.modelName}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      setFormData((prev) => ({ ...prev, slug: slugBase }));
    }
  }, [formData.modelName, formData.brandId, isEditing, brands]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
      return;
    }
    if (isNumericField(name)) {
      const pattern = isIntegerField(name) ? INTEGER_INPUT_PATTERN : DECIMAL_INPUT_PATTERN;
      // Ignore the change when it is not a non-negative number (for example a pasted "-5")
      if (!pattern.test(value)) return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<File | null>>
  ) => {
    if (e.target.files && e.target.files[0]) {
      setter(e.target.files[0]);
    }
  };

  /** Stages picked or dropped images. Each file is checked for type and size, and the total is capped. */
  const handleNewImages = (picked: FileList | File[] | null) => {
    const files = picked ? Array.from(picked) : [];
    if (files.length === 0) return;

    const room = MAX_IMPLEMENT_IMAGES - existingImages.length - newImageFiles.length;
    if (room <= 0) {
      toast.error(`An implement can have up to ${MAX_IMPLEMENT_IMAGES} images.`);
      return;
    }

    const accepted: File[] = [];
    for (const file of files) {
      const check = validateImageFile(file);
      if (!check.valid) {
        toast.error(check.error || `"${file.name}" is not a valid image.`);
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length > room) {
      toast.error(`Only ${room} more image(s) fit. The limit is ${MAX_IMPLEMENT_IMAGES} per implement.`);
    }
    if (accepted.length > 0) {
      setNewImageFiles((prev) => [...prev, ...accepted.slice(0, room)]);
    }
  };

  const handleRemoveNewImage = (index: number) => {
    setNewImageFiles((prev) => prev.filter((_, i) => i !== index));
  };

  /** Deletes a saved image at once, as the tractor photo manager does */
  const handleDeleteImage = async (item: Media) => {
    if (!window.confirm('Delete this image? It will be removed from storage immediately.')) return;
    setDeletingImageId(item.id);
    try {
      const res = await mediaAPI.deleteMedia(item.id);
      if (res.success) {
        setExistingImages((prev) => prev.filter((m) => m.id !== item.id));
        toast.success('Image deleted');
      } else {
        toast.error('Failed to delete the image.');
      }
    } catch (error: unknown) {
      console.error('Failed to delete implement image', error);
      toast.error('Failed to delete the image.');
    } finally {
      setDeletingImageId(null);
    }
  };

  /** Uploads staged images for one implement. The server numbers them from startOrder, after the saved ones. */
  const uploadImplementImages = async (implementId: number, files: File[], startOrder: number) => {
    const form = new FormData();
    form.append('targetType', 'IMPLEMENT');
    form.append('targetId', String(implementId));
    form.append('mediaType', 'image');
    form.append('sortOrder', String(startOrder));
    files.forEach((file) => form.append('file', file));

    const res = await mediaAPI.createMedia(form);
    if (!res.success) {
      throw new Error('Image upload failed');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numericError = findNumericError(formData);
    if (numericError) {
      toast.error(numericError);
      return;
    }
    setLoading(true);

    try {
      const submitData = new FormData();

      // Append string data
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== '' && value !== null && value !== undefined) {
          submitData.append(key, String(value));
        }
      });

      // Append files
      if (brochureFile) submitData.append('brochure', brochureFile);
      if (videoFile) submitData.append('video', videoFile);
      if (thumbnailFile) submitData.append('videoThumbnail', thumbnailFile);

      let implementId: number;
      if (isEditing && initialData) {
        await implementAPI.updateImplement(initialData.id, submitData);
        implementId = initialData.id;
        toast.success('Implement updated successfully');
      } else {
        const created = await implementAPI.createImplement(submitData);
        implementId = created.data.id;
        toast.success('Implement created successfully');
      }

      if (newImageFiles.length > 0) {
        try {
          const nextOrder = existingImages.reduce((max, m) => Math.max(max, m.sortOrder + 1), 0);
          await uploadImplementImages(implementId, newImageFiles, nextOrder);
          setNewImageFiles([]);
        } catch (imageError: unknown) {
          console.error('Failed to upload implement images', imageError);
          toast.error('The implement was saved, but the images could not be uploaded. Please try again.');
          // A new implement opens its edit page so the images can be added there; an edit stays here with the picks kept
          if (!isEditing) router.replace(`/admin/implements/${implementId}`);
          return;
        }
      }

      router.push('/admin/implements');
      router.refresh();
    } catch (error: any) {
      console.error(error);
      // Server validation errors list the field in error.error[].path; show that field's label with the message
      const issue = Array.isArray(error?.response?.data?.error) ? error.response.data.error[0] : undefined;
      const field = typeof issue?.path?.[0] === 'string' ? issue.path[0] : undefined;
      const label = field && isNumericField(field) ? NUMERIC_FIELD_LABELS[field] : undefined;
      toast.error(
        issue?.message
          ? label
            ? `${label}: ${issue.message}`
            : issue.message
          : error?.response?.data?.message || 'Failed to save implement. Check console for details.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in flex h-full w-full flex-col gap-6 pb-12">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/implements"
          className="bg-foreground/5 hover:bg-foreground/10 rounded-full p-2 transition-colors"
        >
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-foreground text-3xl font-black tracking-tight">
            {isEditing ? 'Edit Implement' : 'Add New Implement'}
          </h1>
          <p className="text-muted mt-1 text-sm font-bold">
            {isEditing
              ? 'Update the details of the implement below.'
              : 'Fill in the details to list a new implement.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6">
          <h2 className="text-foreground border-foreground/5 border-b pb-2 text-lg font-black">
            Basic Details
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Brand
              </label>
              <select
                name="brandId"
                value={formData.brandId}
                onChange={handleChange}
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              >
                <option value="">No Brand</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Category *
              </label>
              <select
                name="categoryId"
                value={formData.categoryId}
                onChange={handleChange}
                required
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Model Name *
              </label>
              <input
                type="text"
                name="modelName"
                value={formData.modelName}
                onChange={handleChange}
                required
                placeholder="e.g. Rotavator 5000"
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Slug *
              </label>
              <input
                type="text"
                name="slug"
                value={formData.slug}
                onChange={handleChange}
                required
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6">
          <h2 className="text-foreground border-foreground/5 border-b pb-2 text-lg font-black">
            Technical Specifications
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Compatible HP Range (Min - Max)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  name="compatibleHpMin"
                  min={0}
                  step={1}
                  onKeyDown={blockInvalidNumberKeys(true)}
                  value={formData.compatibleHpMin}
                  onChange={handleChange}
                  placeholder="Min HP"
                  className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
                />
                <input
                  type="number"
                  name="compatibleHpMax"
                  min={0}
                  step={1}
                  onKeyDown={blockInvalidNumberKeys(true)}
                  value={formData.compatibleHpMax}
                  onChange={handleChange}
                  placeholder="Max HP"
                  className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Working Width (ft)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                onKeyDown={blockInvalidNumberKeys(false)}
                name="workingWidthFt"
                value={formData.workingWidthFt}
                onChange={handleChange}
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Weight (kg)
              </label>
              <input
                type="number"
                name="weightKg"
                min={0}
                step={1}
                onKeyDown={blockInvalidNumberKeys(true)}
                value={formData.weightKg}
                onChange={handleChange}
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Usage Type
              </label>
              <input
                type="text"
                name="usageType"
                value={formData.usageType}
                onChange={handleChange}
                placeholder="e.g. Land Preparation"
                className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6">
          <h2 className="text-foreground border-foreground/5 border-b pb-2 text-lg font-black">
            Pricing & Status
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
                Price Range (₹ Min - Max)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  name="priceMin"
                  min={0}
                  step="0.01"
                  onKeyDown={blockInvalidNumberKeys(false)}
                  value={formData.priceMin}
                  onChange={handleChange}
                  placeholder="Min Price"
                  className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
                />
                <input
                  type="number"
                  name="priceMax"
                  min={0}
                  step="0.01"
                  onKeyDown={blockInvalidNumberKeys(false)}
                  value={formData.priceMax}
                  onChange={handleChange}
                  placeholder="Max Price"
                  className="bg-foreground/5 text-foreground w-full rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isActive"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
                className="bg-foreground/10 h-5 w-5 rounded border-transparent text-[var(--color-brand-green)] focus:ring-[var(--color-brand-green)]"
              />
              <label htmlFor="isActive" className="text-foreground text-sm font-bold">
                Active Listing (Visible to Users)
              </label>
            </div>
          </div>
        </div>

        <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6">
          <h2 className="text-foreground border-foreground/5 border-b pb-2 text-lg font-black">
            Description & Media
          </h2>

          <div>
            <label className="text-muted mb-2 block text-xs font-bold tracking-wider uppercase">
              Detailed Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              className="bg-foreground/5 text-foreground custom-scrollbar w-full resize-none rounded-xl border border-transparent px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[var(--color-brand-green)]/30 focus:outline-none"
            ></textarea>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Brochure Upload */}
            <div className="bg-foreground/[0.01] hover:bg-foreground/[0.03] group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-6 transition-colors">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => handleFileChange(e, setBrochureFile)}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
              <div className="text-muted flex flex-col items-center gap-2 transition-colors group-hover:text-[var(--color-brand-green)]">
                <FileText size={28} />
                <div className="text-center">
                  <p className="text-foreground text-sm font-bold">Upload Brochure</p>
                  <p className="mt-1 text-[10px] font-medium tracking-wider uppercase">
                    {brochureFile ? brochureFile.name : 'PDF (Max 10MB)'}
                  </p>
                </div>
              </div>
            </div>

            {/* Video Upload */}
            <div className="bg-foreground/[0.01] hover:bg-foreground/[0.03] group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-6 transition-colors">
              <input
                type="file"
                accept="video/mp4, video/webm"
                onChange={(e) => handleFileChange(e, setVideoFile)}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
              <div className="text-muted flex flex-col items-center gap-2 transition-colors group-hover:text-[var(--color-brand-orange)]">
                <Video size={28} />
                <div className="text-center">
                  <p className="text-foreground text-sm font-bold">Upload Video</p>
                  <p className="mt-1 text-[10px] font-medium tracking-wider uppercase">
                    {videoFile ? videoFile.name : 'MP4/WebM (Max 50MB)'}
                  </p>
                </div>
              </div>
            </div>

            {/* Video Thumbnail Upload */}
            <div className="bg-foreground/[0.01] hover:bg-foreground/[0.03] group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-subtle)] p-6 transition-colors">
              <input
                type="file"
                accept="image/jpeg, image/png, image/webp"
                onChange={(e) => handleFileChange(e, setThumbnailFile)}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
              <div className="text-muted flex flex-col items-center gap-2 transition-colors group-hover:text-[var(--color-brand-green)]">
                <ImageIcon size={28} />
                <div className="text-center">
                  <p className="text-foreground text-sm font-bold">Video Thumbnail</p>
                  <p className="mt-1 text-[10px] font-medium tracking-wider uppercase">
                    {thumbnailFile ? thumbnailFile.name : 'JPG/PNG (Max 5MB)'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Implement Images: several photos; the first saved one is the cover */}
          <div className="border-foreground/5 flex flex-col gap-4 border-t pt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-foreground text-sm font-black">Implement Images</h3>
                <p className="text-muted mt-1 text-xs font-bold">
                  The first image is the cover. JPG, PNG or WebP, up to 5MB each.
                </p>
              </div>
              <span className="bg-foreground/10 text-foreground rounded-full px-2.5 py-0.5 text-xs font-black">
                {existingImages.length + newImageFiles.length}/{MAX_IMPLEMENT_IMAGES}
              </span>
            </div>

            {imagesLoading && existingImages.length === 0 && (
              <div className="flex h-24 items-center justify-center">
                <TractorLoader size={28} className="text-[var(--color-brand-green)]" />
              </div>
            )}

            {existingImages.length + newImageFiles.length > 0 && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {existingImages.map((item, idx) => (
                  <div
                    key={item.id}
                    className="group bg-foreground/5 relative aspect-square overflow-hidden rounded-xl border border-[var(--border-subtle)]"
                  >
                    <img
                      src={item.url}
                      alt={`Implement image ${idx + 1}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {idx === 0 && (
                      <span className="absolute top-2 left-2 rounded bg-[var(--color-brand-green)] px-1.5 py-0.5 text-[9px] font-black tracking-wider text-white uppercase">
                        Cover
                      </span>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        disabled={deletingImageId === item.id}
                        onClick={() => handleDeleteImage(item)}
                        title="Delete this image"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white transition-transform hover:scale-110 disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}

                {newImageFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="group bg-foreground/5 relative aspect-square overflow-hidden rounded-xl border border-dashed border-[var(--color-brand-green)]"
                  >
                    <img
                      src={newImagePreviews[idx]}
                      alt={`New image ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-white uppercase">
                      New
                    </span>
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleRemoveNewImage(idx)}
                        title="Remove from upload"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white transition-transform hover:scale-110"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div
              role="button"
              tabIndex={0}
              onClick={() => imageInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') imageInputRef.current?.click();
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setImageDragActive(true);
              }}
              onDragLeave={() => setImageDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setImageDragActive(false);
                handleNewImages(e.dataTransfer.files);
              }}
              className={`group flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                imageDragActive
                  ? 'border-[var(--color-brand-green)] bg-[var(--color-brand-green)]/5'
                  : 'border-[var(--border-brand)] bg-foreground/5 hover:border-[var(--color-brand-green)] hover:bg-[var(--color-brand-green)]/5'
              }`}
            >
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg, image/png, image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleNewImages(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="bg-background flex h-14 w-14 items-center justify-center rounded-full shadow-md transition-transform group-hover:scale-110">
                <Upload size={24} className="text-[var(--color-brand-green)]" />
              </div>
              <div>
                <p className="text-foreground text-sm font-black">
                  Click to browse or drag and drop images here
                </p>
                <p className="text-muted mt-1 text-xs font-medium">
                  {newImageFiles.length > 0
                    ? `${newImageFiles.length} new image(s) will be uploaded when you save`
                    : 'JPG, PNG, WEBP · Max 5MB per image'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={loading}
            className="spatial-button flex items-center gap-2 rounded-full px-8 py-3 text-sm font-black shadow-lg disabled:opacity-50"
          >
            {loading ? <TractorLoader size={20} /> : <Save size={18} />}
            {isEditing ? 'Save Changes' : 'Create Implement'}
          </button>
        </div>
      </form>
    </div>
  );
}
