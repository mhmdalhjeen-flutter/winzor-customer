import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoreCategoryImageMap,
  pickFirstCategoryItemImage,
  STORE_CATEGORY_FALLBACK_IMAGE,
} from '../src/utils/storeCategoryImages.js';

describe('storeCategoryImages', () => {
  it('picks first offer image in section order', () => {
    const sections = [{
      categoryId: 'cat1',
      categoryName: 'مشروبات',
      offers: [
        { _id: 'o1', title: 'Coca', image: 'https://res.cloudinary.com/demo/image/upload/coca.jpg', isActive: true },
        { _id: 'o2', title: 'Pepsi', image: 'https://res.cloudinary.com/demo/image/upload/pepsi.jpg', isActive: true },
      ],
      products: [],
    }];

    const map = buildStoreCategoryImageMap(sections);
    assert.match(map.get('cat1'), /coca\.jpg/);
  });

  it('falls back to next item when first has no image', () => {
    const items = [
      { item: { _id: 'o1', title: 'No img', isActive: true }, itemType: 'offer' },
      { item: { _id: 'o2', title: 'Pepsi', image: 'https://res.cloudinary.com/demo/image/upload/pepsi.jpg', isActive: true }, itemType: 'offer' },
    ];
    const url = pickFirstCategoryItemImage(items);
    assert.match(url, /pepsi\.jpg/);
  });

  it('uses product image when no offers have images', () => {
    const sections = [{
      categoryId: 'cat2',
      categoryName: 'حلويات',
      offers: [],
      products: [
        { _id: 'p1', name: 'كيك', image: 'https://res.cloudinary.com/demo/image/upload/cake.jpg', isActive: true },
      ],
    }];

    const map = buildStoreCategoryImageMap(sections);
    assert.match(map.get('cat2'), /cake\.jpg/);
  });

  it('uses fallback when no valid images exist', () => {
    const sections = [{
      categoryId: 'empty',
      categoryName: 'فارغ',
      offers: [{ _id: 'o1', title: 'X', isActive: true }],
      products: [],
    }];

    const map = buildStoreCategoryImageMap(sections);
    assert.equal(map.get('empty'), STORE_CATEGORY_FALLBACK_IMAGE);
  });
});
