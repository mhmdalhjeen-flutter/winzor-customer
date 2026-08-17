import {
  Apple,
  Baby,
  BookOpen,
  Coffee,
  Croissant,
  Dumbbell,
  Flower2,
  Gamepad2,
  Gem,
  Gift,
  Home,
  Laptop,
  LayoutGrid,
  PawPrint,
  Pill,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wrench,
  Car,
  Scissors,
  Watch,
} from 'lucide-react';

/** Default when no name match and no valid category.icon */
export const FALLBACK_CATEGORY_ICON = Store;

const ALL_CHIP_ICON = LayoutGrid;

/** Ordered rules: first match wins (Arabic + common English fragments). */
const NAME_ICON_RULES = [
  { pattern: /بقال|سوبر|ماركت|grocery|supermarket/i, Icon: ShoppingBasket },
  { pattern: /ملابس|أزياء|موضة|فashion|clothing|textile/i, Icon: Shirt },
  { pattern: /إلكتر|الكتر|electronics|mobile|phone|tech/i, Icon: Smartphone },
  { pattern: /كمبيوتر|laptop|computer/i, Icon: Laptop },
  { pattern: /صيدل|pharmacy|دواء|medical|طب/i, Icon: Pill },
  { pattern: /مطعم|مطاعم|restaurant|food|وجبات|fast/i, Icon: UtensilsCrossed },
  { pattern: /مخب|bakery|bread|معجن/i, Icon: Croissant },
  { pattern: /قهو|كاف|coffee|cafe/i, Icon: Coffee },
  { pattern: /تجميل|مكياج|cosmetic|beauty|عطور|perfume/i, Icon: Sparkles },
  { pattern: /أثاث|اثاث|furniture|home decor|ديكور/i, Icon: Sofa },
  { pattern: /مجوهر|jewel|gold|فضة|silver/i, Icon: Gem },
  { pattern: /ساعات|watch/i, Icon: Watch },
  { pattern: /حلاق|barber|salon|صالون|scissor|coiff/i, Icon: Scissors },
  { pattern: /هدا|gift/i, Icon: Gift },
  { pattern: /رياض|sport|gym/i, Icon: Dumbbell },
  { pattern: /كتب|book|stationery|قرطاس/i, Icon: BookOpen },
  { pattern: /سيار|car|auto|motor/i, Icon: Car },
  { pattern: /ألعاب|العاب|game|toy/i, Icon: Gamepad2 },
  { pattern: /حيوان|pet|animal/i, Icon: PawPrint },
  { pattern: /زهر|flower|plant|نبات/i, Icon: Flower2 },
  { pattern: /خض|فاك|fruit|vegetable|produce/i, Icon: Apple },
  { pattern: /أطفال|baby|kids|children/i, Icon: Baby },
  { pattern: /بناء|hardware|عدد|tools|repair|صيان/i, Icon: Wrench },
  { pattern: /عقار|real estate|home|منزل/i, Icon: Home },
  { pattern: /متجر|store|shop|market|سوق/i, Icon: Store },
];

function isEmojiIcon(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u.test(trimmed)) return true;
  return trimmed.length <= 4 && !/^[a-zA-Z0-9_-]+$/.test(trimmed);
}

function isImageIcon(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return false;
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
}

export function resolveCategoryTypeIcon(category, { isAll = false } = {}) {
  if (isAll) return { type: 'lucide', Icon: ALL_CHIP_ICON };

  const iconField = category?.icon?.trim?.() || '';
  if (isImageIcon(iconField)) {
    return { type: 'image', value: iconField };
  }
  if (isEmojiIcon(iconField)) {
    return { type: 'emoji', value: iconField };
  }

  const name = String(category?.name || '').trim();
  for (const rule of NAME_ICON_RULES) {
    if (rule.pattern.test(name)) {
      return { type: 'lucide', Icon: rule.Icon };
    }
  }

  return { type: 'lucide', Icon: FALLBACK_CATEGORY_ICON };
}
