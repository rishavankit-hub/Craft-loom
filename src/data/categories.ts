import type {
  ArtworkPreset,
  PricingUnit,
  ProductCategory,
  ProductFormFactor,
} from '../types.ts';

export interface CategoryMeta {
  id: ProductCategory;
  label: string;
  shortDesc: string;
  defaultFormFactor: ProductFormFactor;
  defaultArtwork: ArtworkPreset;
  defaultUnit: PricingUnit;
  isArt: boolean;
}

export const PRODUCT_CATEGORIES: CategoryMeta[] = [
  {
    id: 'doodles',
    label: 'Doodles',
    shortDesc: 'Fun ink doodles, zentangles & line art',
    defaultFormFactor: 'Doodle Art',
    defaultArtwork: 'art_doodle',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'paintings',
    label: 'Paintings',
    shortDesc: 'Canvas, watercolor & acrylic paintings',
    defaultFormFactor: 'Painting',
    defaultArtwork: 'art_painting',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'sketches',
    label: 'Sketches',
    shortDesc: 'Pencil drawings, charcoal & portraits',
    defaultFormFactor: 'Pencil Sketch',
    defaultArtwork: 'art_sketch',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'art_craft',
    label: 'Resin & Decor',
    shortDesc: 'Resin trays, candles & wall decor',
    defaultFormFactor: 'Resin Craft',
    defaultArtwork: 'craft_resin_tray',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'clay_pottery',
    label: 'Clay & Pottery',
    shortDesc: 'Handmade mugs, planters & clay art',
    defaultFormFactor: 'Clay & Pottery',
    defaultArtwork: 'art_pottery',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'paper_craft',
    label: 'Paper & Cards',
    shortDesc: 'Handmade cards, origami & journals',
    defaultFormFactor: 'Paper Craft',
    defaultArtwork: 'art_paper_craft',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'textile_art',
    label: 'Embroidery & Thread',
    shortDesc: 'Hoop embroidery, crochet & macrame',
    defaultFormFactor: 'Embroidery & Thread',
    defaultArtwork: 'art_embroidery',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'digital_prints',
    label: 'Posters & Prints',
    shortDesc: 'Wall posters, stickers & art prints',
    defaultFormFactor: 'Poster / Print',
    defaultArtwork: 'art_poster_print',
    defaultUnit: 'per_piece',
    isArt: true,
  },
  {
    id: 'flower',
    label: 'Flower Craft',
    shortDesc: 'Pressed petals & dried flowers for crafts',
    defaultFormFactor: 'Pressed Petals',
    defaultArtwork: 'botanical_marigold',
    defaultUnit: 'per_kg',
    isArt: true,
  },
  {
    id: 'food',
    label: 'Dried Foods',
    shortDesc: 'Sun-dried veggies, herbs & kitchen packs',
    defaultFormFactor: 'Slices',
    defaultArtwork: 'photo_tomatoes',
    defaultUnit: 'per_kg',
    isArt: false,
  },
  {
    id: 'pantry',
    label: 'Pantry',
    shortDesc: 'Ready-to-cook dried jars & blends',
    defaultFormFactor: 'Curated Pack',
    defaultArtwork: 'photo_tomatoes',
    defaultUnit: 'per_kg',
    isArt: false,
  },
];

export const CATEGORY_MAP: Record<ProductCategory, CategoryMeta> = PRODUCT_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ProductCategory, CategoryMeta>,
);

export function getCategoryLabel(category: ProductCategory): string {
  return CATEGORY_MAP[category]?.label ?? 'Art & Craft';
}

export function isArtCategory(category: ProductCategory): boolean {
  return CATEGORY_MAP[category]?.isArt ?? true;
}
