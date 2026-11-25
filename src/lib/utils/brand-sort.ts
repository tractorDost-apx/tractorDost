export interface MinimalBrand {
  id: number;
  name?: string | null;
  sortOrder?: number | null;
  [key: string]: any;
}

/**
 * Sorts brands strictly according to their assigned `sortOrder` ascending,
 * matching the order in 'Explore Top Brands' and the database.
 */
export function sortBrandsBySequence<T extends MinimalBrand>(brands: T[]): T[] {
  if (!brands || brands.length === 0) return [];
  return [...brands].sort((a, b) => {
    const orderA = a.sortOrder ?? 0;
    const orderB = b.sortOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return (a.id ?? 0) - (b.id ?? 0);
  });
}

/**
 * Sorts tractors by Brand sequence (based on brand `sortOrder`).
 * Tractors of the 1st brand appear first, then 2nd brand, etc.
 * Within each brand, featured tractors and newer tractors appear first.
 */
export function sortTractorsByBrandSequence<T extends Record<string, any>>(
  tractors: T[],
  brands?: MinimalBrand[]
): T[] {
  if (!tractors || tractors.length === 0) return [];

  // Build brand lookup map if brands array is provided
  const brandMap = new Map<number, MinimalBrand>();
  if (brands && brands.length > 0) {
    brands.forEach((b) => brandMap.set(b.id, b));
  }

  return [...tractors].sort((a, b) => {
    // 1. Get brand sort order for a
    const brandA = a.brand?.id
      ? brandMap.get(a.brand.id) || a.brand
      : a.brandId
      ? brandMap.get(a.brandId)
      : a.brand;
    const orderA = brandA?.sortOrder ?? 9999;

    // Get brand sort order for b
    const brandB = b.brand?.id
      ? brandMap.get(b.brand.id) || b.brand
      : b.brandId
      ? brandMap.get(b.brandId)
      : b.brand;
    const orderB = brandB?.sortOrder ?? 9999;

    if (orderA !== orderB) {
      return orderA - orderB;
    }

    // 2. Brand Name as secondary tie breaker
    const nameA = brandA?.name || '';
    const nameB = brandB?.name || '';
    if (nameA && nameB && nameA.toLowerCase() !== nameB.toLowerCase()) {
      return nameA.localeCompare(nameB);
    }

    // 3. Featured status
    const featA = a.isFeatured ? 1 : 0;
    const featB = b.isFeatured ? 1 : 0;
    if (featA !== featB) {
      return featB - featA;
    }

    // 4. Creation date / newest
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) {
      return timeB - timeA;
    }

    return (b.id ?? 0) - (a.id ?? 0);
  });
}

/**
 * Interleaves tractors across brands in a round-robin manner according
 * to the brand sequence. (Used for homepage showcase sections).
 */
export function arrangeTractorsRoundRobinByBrandSequence<T extends Record<string, any>>(
  tractorsList: T[],
  orderedBrands: MinimalBrand[],
  options: {
    sortBy?: 'featured' | 'popular' | 'latest' | 'upcoming';
  } = {}
): T[] {
  if (!tractorsList || tractorsList.length === 0) return [];
  if (!orderedBrands || orderedBrands.length === 0) return tractorsList;

  const { sortBy = 'featured' } = options;

  const brandById = new Map<number, MinimalBrand>();
  const brandByName = new Map<string, MinimalBrand>();
  orderedBrands.forEach((b) => {
    brandById.set(b.id, b);
    if (b.name) {
      brandByName.set(b.name.trim().toLowerCase(), b);
    }
  });

  const brandBuckets = new Map<number, T[]>();
  orderedBrands.forEach((b) => brandBuckets.set(b.id, []));
  const unmappedTractors: T[] = [];

  for (const t of tractorsList) {
    let matchedBrand: MinimalBrand | undefined;
    if (t.brandId && brandById.has(t.brandId)) {
      matchedBrand = brandById.get(t.brandId);
    } else if (t.brand?.id && brandById.has(t.brand.id)) {
      matchedBrand = brandById.get(t.brand.id);
    } else if (t.brand?.name) {
      matchedBrand = brandByName.get(t.brand.name.trim().toLowerCase());
    }

    if (matchedBrand) {
      brandBuckets.get(matchedBrand.id)?.push(t);
    } else {
      unmappedTractors.push(t);
    }
  }

  // Sort within each bucket
  orderedBrands.forEach((b) => {
    const bucket = brandBuckets.get(b.id);
    if (bucket && bucket.length > 1) {
      bucket.sort((a, bItem) => {
        if (sortBy === 'latest') {
          const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const dateB = bItem.createdAt ? new Date(bItem.createdAt).getTime() : 0;
          if (dateA !== dateB) return dateB - dateA;
          return (bItem.id || 0) - (a.id || 0);
        }

        if (sortBy === 'upcoming') {
          if (a.expectedLaunchDate && bItem.expectedLaunchDate) {
            return new Date(a.expectedLaunchDate).getTime() - new Date(bItem.expectedLaunchDate).getTime();
          }
          if (a.expectedLaunchDate && !bItem.expectedLaunchDate) return -1;
          if (!a.expectedLaunchDate && bItem.expectedLaunchDate) return 1;
          return (bItem.id || 0) - (a.id || 0);
        }

        if (sortBy === 'popular') {
          const scoreA = (a.viewsCount || 0) + (a.leadsCount || 0) * 2;
          const scoreB = (bItem.viewsCount || 0) + (bItem.leadsCount || 0) * 2;
          if (scoreA !== scoreB) return scoreB - scoreA;
          if (a.isFeatured !== bItem.isFeatured) return a.isFeatured ? -1 : 1;
          return (a.id || 0) - (bItem.id || 0);
        }

        // 'featured'
        if (a.isFeatured !== bItem.isFeatured) return a.isFeatured ? -1 : 1;
        const scoreA = (a.viewsCount || 0) + (a.leadsCount || 0) * 2;
        const scoreB = (bItem.viewsCount || 0) + (bItem.leadsCount || 0) * 2;
        if (scoreA !== scoreB) return scoreB - scoreA;
        const aHasImg = a.media && a.media.length > 0 ? 1 : 0;
        const bHasImg = bItem.media && bItem.media.length > 0 ? 1 : 0;
        if (aHasImg !== bHasImg) return bHasImg - aHasImg;
        return (a.id || 0) - (bItem.id || 0);
      });
    }
  });

  const result: T[] = [];
  let hasMore = true;
  let round = 0;

  while (hasMore) {
    hasMore = false;
    for (const b of orderedBrands) {
      const bucket = brandBuckets.get(b.id);
      if (bucket && round < bucket.length) {
        result.push(bucket[round]);
        if (round + 1 < bucket.length) {
          hasMore = true;
        }
      }
    }
    round++;
  }

  if (unmappedTractors.length > 0) {
    result.push(...unmappedTractors);
  }

  return result;
}
