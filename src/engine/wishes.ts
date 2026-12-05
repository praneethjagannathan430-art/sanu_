export const MAX_WISH_LENGTH = 500;
export const TOTAL_TREASURES_COUNT = 14;

export function sanitizeWishText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, MAX_WISH_LENGTH);
}

export function isValidWishText(raw: string): boolean {
  const cleaned = sanitizeWishText(raw);
  return cleaned.length >= 1 && cleaned.length <= MAX_WISH_LENGTH;
}

export function generateWishId(
  nowMs: number = Date.now(),
  randSuffix: string = Math.random().toString(36).slice(2, 8),
): string {
  const safeSuffix = randSuffix.replace(/[^a-zA-Z0-9_-]/g, '') || 'wish';
  return `wish_${Math.max(0, Math.floor(nowMs))}_${safeSuffix}`.slice(0, 128);
}

export function hasUnlockedAllTreasuresGift(
  collectedIds: readonly string[],
  totalRequired: number = TOTAL_TREASURES_COUNT,
): boolean {
  return new Set(collectedIds).size >= totalRequired;
}

export const MASTER_GIFT_CARD = {
  badge: '14 / 14 Treasures Collected',
  title: "Cherry's Golden Crown & Companion Keepsake",
  subtitle: 'A special birthday reward for Sania — January 16, 2027',
  highlights: [
    {
      label: 'Golden Crown & Bell Collar',
      detail: 'Cherry now wears a golden star crown and warm crimson bell collar in every world.',
    },
    {
      label: 'Sweetest Companion Keepsake',
      detail: 'For Sania & Cherry (born October 22, named by her dad) — from quiet rainy mornings to sunny walks and bedtime cuddles.',
    },
    {
      label: 'Celebration Dance Unlocked',
      detail: 'Press Celebrate Anytime to watch Sania cheer and Cherry spin joyfully with golden sparkles.',
    },
  ],
} as const;
