/**
 * Formats an Implement Family name for frontend display by replacing underscores
 * with spaces while preserving capitalization and leaving original database values
 * and URL slugs unchanged.
 */
export function formatImplementFamilyName(name?: string | null): string {
  if (!name) return '';
  return name.replace(/_+/g, ' ');
}
