import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { Category } from '../src/models/Category.js'
import { Product } from '../src/models/Product.js'
import { env } from '../src/config/env.js'

const categoryNames = ['Face Care', 'Body Care', 'Carrier Oils', 'Herbal Powders', 'Essential Oils', 'Natural Soaps', 'Beauty Kits', 'Dried Herbs & Flowers', 'Herbal Extracts', 'Soap Bases & DIY Supplies']
const products = [
  ['Rose & Hibiscus Face Polish', 'rose-hibiscus-face-polish', 'Face Care', 540, 650, 'finished-product', true, true], ['Cold-Pressed Sweet Almond Oil', 'sweet-almond-oil', 'Carrier Oils', 320, 380, 'raw-ingredient', true, true], ['Wildcrafted Amla Powder', 'wildcrafted-amla-powder', 'Herbal Powders', 245, 280, 'raw-ingredient', true, false], ['Lavender Essential Oil', 'lavender-essential-oil', 'Essential Oils', 460, 520, 'raw-ingredient', true, false], ['Sandalwood & Turmeric Soap', 'sandalwood-turmeric-soap', 'Natural Soaps', 190, 220, 'finished-product', false, true], ['Botanical Hair Ritual Kit', 'botanical-hair-ritual-kit', 'Beauty Kits', 1190, 1450, 'DIY-supply', false, true], ['Dried Rose Petals', 'dried-rose-petals', 'Dried Herbs & Flowers', 210, 250, 'raw-ingredient', false, false], ['Aloe Vera Botanical Extract', 'aloe-vera-extract', 'Herbal Extracts', 390, 450, 'raw-ingredient', false, false], ['Calendula Body Butter', 'calendula-body-butter', 'Body Care', 650, 760, 'finished-product', true, false], ['French Green Clay', 'french-green-clay', 'Herbal Powders', 280, 320, 'raw-ingredient', false, false], ['Coconut Melt & Pour Soap Base', 'coconut-soap-base', 'Soap Bases & DIY Supplies', 520, 600, 'DIY-supply', false, false], ['Jasmine Hair & Body Mist', 'jasmine-hair-body-mist', 'Body Care', 480, 550, 'finished-product', false, false], ['Bhringraj Hair Powder', 'bhringraj-hair-powder', 'Herbal Powders', 260, 300, 'raw-ingredient', false, false], ['Rosemary Essential Oil', 'rosemary-essential-oil', 'Essential Oils', 420, 490, 'raw-ingredient', false, false], ['Cold-Pressed Jojoba Oil', 'jojoba-carrier-oil', 'Carrier Oils', 490, 560, 'raw-ingredient', false, true], ['Saffron & Oat Cleansing Bar', 'saffron-oat-cleansing-bar', 'Natural Soaps', 240, 280, 'finished-product', false, false], ['Neroli Face Cream', 'neroli-face-cream', 'Face Care', 780, 890, 'finished-product', true, false], ['Cedarwood Beard & Body Oil', 'cedarwood-body-oil', 'Body Care', 430, 500, 'finished-product', false, false], ['Hibiscus Flower Powder', 'hibiscus-flower-powder', 'Herbal Powders', 290, 340, 'raw-ingredient', false, false], ['Chamomile Dried Flowers', 'chamomile-dried-flowers', 'Dried Herbs & Flowers', 230, 270, 'raw-ingredient', false, false], ['DIY Botanical Bath Soak Kit', 'botanical-bath-soak-kit', 'Beauty Kits', 890, 1050, 'DIY-supply', true, false], ['Calendula Herbal Extract', 'calendula-herbal-extract', 'Herbal Extracts', 410, 470, 'raw-ingredient', false, false], ['Cocoa & Vanilla Lip Balm', 'cocoa-vanilla-lip-balm', 'Face Care', 180, 220, 'finished-product', false, true], ['Neem & Tulsi Face Mask', 'neem-tulsi-face-mask', 'Face Care', 360, 420, 'finished-product', true, false],
] as const

async function seed() {
  if (env.NODE_ENV === 'production') throw new Error('The development seed cannot run in production')
  await connectDatabase()
  const categoryMap = new Map<string, string>()
  for (const [displayOrder, name] of categoryNames.entries()) {
    const slug = name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')
    const category = await Category.findOneAndUpdate({ slug }, { name, slug, displayOrder, isActive: true }, { upsert: true, new: true, setDefaultsOnInsert: true })
    categoryMap.set(name, category._id.toString())
  }
  for (const [name, slug, category, price, originalPrice, productType, isFeatured, isBestSeller] of products) {
    await Product.findOneAndUpdate({ slug }, { name, slug, sku: `MN-${slug.toUpperCase()}`, description: `${name} for thoughtful everyday botanical rituals.`, shortDescription: 'A considered Mipri Nature botanical essential.', category: categoryMap.get(category), productType, brand: 'Mipri Nature', images: ['http://localhost:5173/product-placeholder.svg'], price, originalPrice, stock: 25, lowStockThreshold: 5, availableSizes: ['One size'], ingredients: [], benefits: [], usageInstructions: 'Use according to the product label and patch test topical products first.', tags: [category.toLowerCase()], averageRating: 0, reviewCount: 0, isFeatured, isBestSeller, isNew: false, isActive: true }, { upsert: true, new: true, setDefaultsOnInsert: true })
  }
  console.log(`Seeded ${categoryNames.length} categories and ${products.length} products`)
  await disconnectDatabase()
}

seed().catch(async (error) => { console.error('Seed failed:', error); await disconnectDatabase(); process.exitCode = 1 })
