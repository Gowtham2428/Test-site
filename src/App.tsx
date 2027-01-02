import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ChevronDown, ChevronRight, Heart, Menu, Search, ShoppingBag, Star, User, X, Leaf, Truck, ShieldCheck, Sparkles, Minus, Plus, Trash2, SlidersHorizontal } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import './App.css'
import heroImage from './assets/hero.png'
import { api, backendConfigured, type ApiProduct } from './lib/api'
import { trackEvent, trackPageView, trackProductView, trackSearch } from './lib/analytics'
import AdminRoot from './admin/AdminRoot'


type ProductOption = { name:string; price?:number; stock?:number; unit?:string }
type Product = { id:number; name:string; slug:string; category:string; department:'Ingredients'|'Beauty'; price:number; originalPrice:number; rating:number; reviews:number; image:string; gallery:string[]; badge?:string; description:string; benefits:string[]; ingredients:string; usage:string; variants:Array<string|ProductOption>; stock:boolean; featured?:boolean; bestseller?:boolean; createdAt?:string }
const productPlaceholder='/product-placeholder.svg'
const categoryPlaceholder='/category-placeholder.svg'
const currentYear=new Date().getFullYear()
const productImageMap:Record<string,string>={
  'photo-1556228720-195a672e8a03':'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=82',
  'photo-1608571423902-eed4a5ad8108':'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=900&q=82',
  'photo-1600185365483-26d7a4cc7519':'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=82',
  'photo-1611073762722-7e8e3c0d6a9c':'https://images.unsplash.com/photo-1611073762722-7e8e3c0d6a9c?auto=format&fit=crop&w=900&q=82',
  'photo-1607006344380-b6775a0824b7':'https://images.unsplash.com/photo-1607006344380-b6775a0824b7?auto=format&fit=crop&w=900&q=82',
  'photo-1522337360788-8b13dee7a37e':'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=82',
  'photo-1518709268805-4e9042af9f23':'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=82',
  'photo-1556760544-74068565f05c':'https://images.unsplash.com/photo-1556760544-74068565f05c?auto=format&fit=crop&w=900&q=82',
  'photo-1611930022073-b7a4ba5fcccd':'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=82',
  'photo-1615485925600-97237c4fc1ec':'https://images.unsplash.com/photo-1615485925600-97237c4fc1ec?auto=format&fit=crop&w=900&q=82',
  'photo-1600857544200-b2f666a591ca':'https://images.unsplash.com/photo-1600857544200-b2f666a591ca?auto=format&fit=crop&w=900&q=82',
  'photo-1596462502278-27bfdc403348':'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=82',
  'photo-1515377905703-c4788e51af15':'https://images.unsplash.com/photo-1515377905703-c4788e51af15?auto=format&fit=crop&w=900&q=82',
  'photo-1598440947619-2c35fc9aa908':'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=900&q=82',
  'photo-1596755389378-c31d21fd1273':'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?auto=format&fit=crop&w=900&q=82',
  'photo-1556229010-6c3f2c9ca5f8':'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=900&q=82',
  'photo-1490750967868-88aa4486c946':'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=82',
  'photo-1515586000433-45406d8e6662':'https://images.unsplash.com/photo-1515586000433-45406d8e6662?auto=format&fit=crop&w=900&q=82',
  'photo-1608248543803-ba4f8c70ae0b':'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=82'
}
const img=(id:string)=>productImageMap[id]||productPlaceholder
function SafeImage({src,alt,category=false,className}:{src:string;alt:string;category?:boolean;className?:string}){const [source,setSource]=useState(src);useEffect(()=>setSource(src),[src]);return <img className={className} src={source} alt={alt} loading="lazy" decoding="async" onError={()=>setSource(category?categoryPlaceholder:productPlaceholder)}/>} 
let products:Product[]=[
 {id:1,name:'Rose & Hibiscus Face Polish',slug:'rose-hibiscus-face-polish',category:'Face Care',department:'Beauty',price:540,originalPrice:650,rating:4.9,reviews:128,image:img('photo-1556228720-195a672e8a03'),gallery:[img('photo-1556228720-195a672e8a03'),img('photo-1598440947619-2c35fc9aa908')],badge:'Bestseller',description:'A gentle botanical polish for a luminous, soft complexion.',benefits:['Brightens and smooths','Nourishes with rose petals','Suitable for sensitive skin'],ingredients:'Rose petal, hibiscus, oat powder, kaolin clay.',usage:'Mix one teaspoon with water or yoghurt. Massage gently and rinse.',variants:['50 g','100 g'],stock:true,featured:true,bestseller:true},
 {id:2,name:'Cold-Pressed Sweet Almond Oil',slug:'sweet-almond-oil',category:'Carrier Oils',department:'Ingredients',price:320,originalPrice:380,rating:4.8,reviews:86,image:img('photo-1608571423902-eed4a5ad8108'),gallery:[img('photo-1608571423902-eed4a5ad8108')],badge:'Pure',description:'Silky, nutrient-rich oil for skin, hair and custom blends.',benefits:['Softens dry skin','Adds shine to hair','Ideal DIY base'],ingredients:'100% sweet almond oil.',usage:'Apply a few drops directly or blend into a body oil.',variants:['100 ml','250 ml'],stock:true,featured:true,bestseller:true},
 {id:3,name:'Wildcrafted Amla Powder',slug:'wildcrafted-amla-powder',category:'Herbal Powders',department:'Ingredients',price:245,originalPrice:280,rating:4.9,reviews:214,image:img('photo-1600185365483-26d7a4cc7519'),gallery:[img('photo-1600185365483-26d7a4cc7519')],badge:'New',description:'Finely milled Indian gooseberry for radiant skin and stronger hair.',benefits:['Rich in vitamin C','Supports scalp care','Easy to blend'],ingredients:'100% dried amla fruit.',usage:'Mix with water, oil or a hair mask base.',variants:['100 g','250 g'],stock:true,featured:true},
 {id:4,name:'Lavender Essential Oil',slug:'lavender-essential-oil',category:'Essential Oils',department:'Ingredients',price:460,originalPrice:520,rating:4.7,reviews:64,image:img('photo-1611073762722-7e8e3c0d6a9c'),gallery:[img('photo-1611073762722-7e8e3c0d6a9c')],badge:'Calm',description:'Aromatic lavender oil for mindful rituals and home spa moments.',benefits:['Floral and calming','Perfect for diffusers','Great in diluted blends'],ingredients:'Lavandula angustifolia essential oil.',usage:'Always dilute before topical use. Add 2–3 drops to a diffuser.',variants:['10 ml','30 ml'],stock:true,featured:true},
 {id:5,name:'Sandalwood & Turmeric Soap',slug:'sandalwood-turmeric-soap',category:'Natural Soaps',department:'Beauty',price:190,originalPrice:220,rating:4.8,reviews:95,image:img('photo-1607006344380-b6775a0824b7'),gallery:[img('photo-1607006344380-b6775a0824b7')],badge:'Handmade',description:'A creamy, aromatic cleansing bar made for everyday rituals.',benefits:['Gentle cleanse','Earthy sandalwood aroma','Palm-oil free'],ingredients:'Coconut oil, olive oil, turmeric, sandalwood.',usage:'Lather between wet hands and rinse well.',variants:['100 g'],stock:true,bestseller:true},
 {id:6,name:'Botanical Hair Ritual Kit',slug:'botanical-hair-ritual-kit',category:'Beauty Kits',department:'Beauty',price:1190,originalPrice:1450,rating:4.9,reviews:57,image:img('photo-1522337360788-8b13dee7a37e'),gallery:[img('photo-1522337360788-8b13dee7a37e')],badge:'Save 18%',description:'A considered trio for healthier-looking, nourished hair.',benefits:['Amla scalp powder','Bhringraj oil blend','Wooden massage comb'],ingredients:'Amla, bhringraj, sesame oil, rosemary.',usage:'Follow the ritual card included in the kit.',variants:['One size'],stock:true,bestseller:true},
 {id:7,name:'Dried Rose Petals',slug:'dried-rose-petals',category:'Dried Herbs & Flowers',department:'Ingredients',price:210,originalPrice:250,rating:4.8,reviews:39,image:img('photo-1518709268805-4e9042af9f23'),gallery:[img('photo-1518709268805-4e9042af9f23')],badge:'Small batch',description:'Fragrant whole rose petals for teas, soaks and beauty making.',benefits:['Naturally fragrant','Great for infusions','Whole petals'],ingredients:'100% dried Rosa damascena petals.',usage:'Steep, infuse or add to a bath soak.',variants:['50 g','100 g'],stock:true},
 {id:8,name:'Aloe Vera Botanical Extract',slug:'aloe-vera-extract',category:'Herbal Extracts',department:'Ingredients',price:390,originalPrice:450,rating:4.6,reviews:48,image:img('photo-1556760544-74068565f05c'),gallery:[img('photo-1556760544-74068565f05c')],badge:'Maker favourite',description:'A versatile botanical extract for hydrating formulations.',benefits:['Refreshing feel','Formulation friendly','For skin and hair'],ingredients:'Aloe barbadensis leaf extract in vegetable glycerin.',usage:'Add to water-based formulations according to your recipe.',variants:['50 ml','100 ml'],stock:true},
 {id:9,name:'Calendula Body Butter',slug:'calendula-body-butter',category:'Body Care',department:'Beauty',price:650,originalPrice:760,rating:4.9,reviews:73,image:img('photo-1611930022073-b7a4ba5fcccd'),gallery:[img('photo-1611930022073-b7a4ba5fcccd')],badge:'New',description:'A rich, whipped butter for deeply comforted, supple skin.',benefits:['Deep moisture','Calendula infused','Non-greasy finish'],ingredients:'Shea butter, mango butter, calendula, jojoba oil.',usage:'Massage a small amount onto clean, damp skin.',variants:['100 g','200 g'],stock:true,featured:true},
 {id:10,name:'French Green Clay',slug:'french-green-clay',category:'Herbal Powders',department:'Ingredients',price:280,originalPrice:320,rating:4.7,reviews:31,image:img('photo-1615485925600-97237c4fc1ec'),gallery:[img('photo-1615485925600-97237c4fc1ec')],description:'Mineral-rich clay for fresh, balanced skin rituals.',benefits:['Mineral-rich','For clarifying masks','Fine texture'],ingredients:'100% French green clay.',usage:'Mix with hydrosol until smooth. Avoid metal utensils.',variants:['100 g','250 g'],stock:true},
 {id:11,name:'Coconut Melt & Pour Soap Base',slug:'coconut-soap-base',category:'Soap Bases & DIY Supplies',department:'Ingredients',price:520,originalPrice:600,rating:4.8,reviews:42,image:img('photo-1600857544200-b2f666a591ca'),gallery:[img('photo-1600857544200-b2f666a591ca')],badge:'DIY',description:'A smooth, creamy base for your next handmade soap project.',benefits:['Easy to melt','Creamy lather','Maker friendly'],ingredients:'Coconut oil, glycerin, plant-based surfactants.',usage:'Cut, melt gently, add botanicals and pour into moulds.',variants:['500 g','1 kg'],stock:true},
 {id:12,name:'Jasmine Hair & Body Mist',slug:'jasmine-hair-body-mist',category:'Body Care',department:'Beauty',price:480,originalPrice:550,rating:4.7,reviews:51,image:img('photo-1596462502278-27bfdc403348'),gallery:[img('photo-1596462502278-27bfdc403348')],description:'A light botanical mist with a soft jasmine finish.',benefits:['Instant refresh','Soft floral scent','Travel friendly'],ingredients:'Jasmine hydrosol, aloe vera, vegetable glycerin.',usage:'Mist over hair or body whenever you need a refresh.',variants:['100 ml'],stock:true},
 {id:13,name:'Bhringraj Hair Powder',slug:'bhringraj-hair-powder',category:'Herbal Powders',department:'Ingredients',price:260,originalPrice:300,rating:4.8,reviews:76,image:img('photo-1515377905703-c4788e51af15'),gallery:[img('photo-1515377905703-c4788e51af15')],badge:'Ayurvedic',description:'A traditional botanical powder for nourishing scalp rituals.',benefits:['Scalp-friendly','Rich botanical profile','Easy to mix'],ingredients:'100% dried bhringraj leaf powder.',usage:'Blend with water or oil and apply as a scalp mask.',variants:['100 g','250 g'],stock:true},
 {id:14,name:'Rosemary Essential Oil',slug:'rosemary-essential-oil',category:'Essential Oils',department:'Ingredients',price:420,originalPrice:490,rating:4.8,reviews:61,image:img('photo-1598440947619-2c35fc9aa908'),gallery:[img('photo-1598440947619-2c35fc9aa908')],description:'An invigorating herbal oil for hair and home rituals.',benefits:['Fresh herbal aroma','Popular in scalp blends','Diffuser friendly'],ingredients:'Rosmarinus officinalis leaf oil.',usage:'Dilute before topical use. Add to a carrier oil or diffuser.',variants:['10 ml','30 ml'],stock:true},
 {id:15,name:'Cold-Pressed Jojoba Oil',slug:'jojoba-carrier-oil',category:'Carrier Oils',department:'Ingredients',price:490,originalPrice:560,rating:4.9,reviews:84,image:img('photo-1600185365483-26d7a4cc7519'),gallery:[img('photo-1600185365483-26d7a4cc7519')],description:'A lightweight, versatile oil that complements every skin ritual.',benefits:['Lightweight feel','Great for facial blends','Long-lasting freshness'],ingredients:'100% Simmondsia chinensis seed oil.',usage:'Warm two drops between palms and press into clean skin.',variants:['50 ml','100 ml'],stock:true,bestseller:true},
 {id:16,name:'Saffron & Oat Cleansing Bar',slug:'saffron-oat-cleansing-bar',category:'Natural Soaps',department:'Beauty',price:240,originalPrice:280,rating:4.7,reviews:38,image:img('photo-1596755389378-c31d21fd1273'),gallery:[img('photo-1596755389378-c31d21fd1273')],badge:'Gentle',description:'A creamy oat bar with a warm saffron glow.',benefits:['Comforting cleanse','Creamy lather','For daily use'],ingredients:'Oat, saffron, olive oil, coconut oil.',usage:'Use on wet skin, then rinse thoroughly.',variants:['100 g'],stock:true},
 {id:17,name:'Neroli Face Cream',slug:'neroli-face-cream',category:'Face Care',department:'Beauty',price:780,originalPrice:890,rating:4.8,reviews:46,image:img('photo-1611930022073-b7a4ba5fcccd'),gallery:[img('photo-1611930022073-b7a4ba5fcccd')],badge:'New',description:'A soft botanical cream for a calm, dewy finish.',benefits:['Light daily moisture','Neroli aroma','Comforting finish'],ingredients:'Aloe, jojoba, shea, neroli hydrosol.',usage:'Apply a pea-sized amount after cleansing.',variants:['50 g'],stock:true,featured:true},
 {id:18,name:'Cedarwood Beard & Body Oil',slug:'cedarwood-body-oil',category:'Body Care',department:'Beauty',price:430,originalPrice:500,rating:4.6,reviews:29,image:img('photo-1556229010-6c3f2c9ca5f8'),gallery:[img('photo-1556229010-6c3f2c9ca5f8')],description:'A grounding, woodsy oil blend for skin and beard care.',benefits:['Softens dry skin','Warm cedar aroma','Non-sticky finish'],ingredients:'Jojoba, almond, cedarwood and vetiver oils.',usage:'Massage a few drops into clean, damp skin.',variants:['50 ml','100 ml'],stock:true},
 {id:19,name:'Hibiscus Flower Powder',slug:'hibiscus-flower-powder',category:'Herbal Powders',department:'Ingredients',price:290,originalPrice:340,rating:4.8,reviews:63,image:img('photo-1490750967868-88aa4486c946'),gallery:[img('photo-1490750967868-88aa4486c946')],badge:'Brightening',description:'Vibrant hibiscus powder for skin and hair masks.',benefits:['Naturally vibrant','For mask blends','Finely milled'],ingredients:'100% dried hibiscus flower powder.',usage:'Mix with yoghurt, aloe or your preferred mask base.',variants:['100 g','250 g'],stock:true},
 {id:20,name:'Chamomile Dried Flowers',slug:'chamomile-dried-flowers',category:'Dried Herbs & Flowers',department:'Ingredients',price:230,originalPrice:270,rating:4.9,reviews:44,image:img('photo-1515586000433-45406d8e6662'),gallery:[img('photo-1515586000433-45406d8e6662')],description:'Whole chamomile flowers for soothing infusions and baths.',benefits:['Soft floral aroma','Great for infusions','Whole flowers'],ingredients:'100% dried Matricaria chamomilla flowers.',usage:'Steep as tea or add to a warm bath.',variants:['50 g','100 g'],stock:true},
 {id:21,name:'DIY Botanical Bath Soak Kit',slug:'botanical-bath-soak-kit',category:'Beauty Kits',department:'Beauty',price:890,originalPrice:1050,rating:4.8,reviews:35,image:img('photo-1600857544200-b2f666a591ca'),gallery:[img('photo-1600857544200-b2f666a591ca')],badge:'Giftable',description:'Everything needed for a fragrant, slow evening at home.',benefits:['Rose and lavender blend','Reusable cotton pouch','Ritual card included'],ingredients:'Rose, lavender, epsom salt, oat and calendula.',usage:'Add two handfuls to warm bath water.',variants:['One size'],stock:true,featured:true},
 {id:22,name:'Calendula Herbal Extract',slug:'calendula-herbal-extract',category:'Herbal Extracts',department:'Ingredients',price:410,originalPrice:470,rating:4.7,reviews:27,image:img('photo-1596462502278-27bfdc403348'),gallery:[img('photo-1596462502278-27bfdc403348')],description:'A golden extract for gentle, comforting formulations.',benefits:['Soothing botanical','Easy to formulate','Maker staple'],ingredients:'Calendula officinalis extract in vegetable glycerin.',usage:'Add to creams, masks or water-based recipes.',variants:['50 ml','100 ml'],stock:true},
 {id:23,name:'Cocoa & Vanilla Lip Balm',slug:'cocoa-vanilla-lip-balm',category:'Face Care',department:'Beauty',price:180,originalPrice:220,rating:4.8,reviews:102,image:img('photo-1608248543803-ba4f8c70ae0b'),gallery:[img('photo-1608248543803-ba4f8c70ae0b')],badge:'Everyday',description:'A pocket-sized balm for soft, comforted lips.',benefits:['Plant wax based','Cocoa vanilla aroma','Travel friendly'],ingredients:'Cocoa butter, shea butter, candelilla wax, vanilla.',usage:'Glide over lips whenever they need moisture.',variants:['8 g'],stock:true,bestseller:true},
 {id:24,name:'Neem & Tulsi Face Mask',slug:'neem-tulsi-face-mask',category:'Face Care',department:'Beauty',price:360,originalPrice:420,rating:4.7,reviews:58,image:img('photo-1556228720-195a672e8a03'),gallery:[img('photo-1556228720-195a672e8a03')],badge:'Clarifying',description:'A fresh herbal mask for a clear, balanced-looking complexion.',benefits:['Fresh herbal blend','Powder-to-mask ritual','No added fragrance'],ingredients:'Neem, tulsi, green clay and oat powder.',usage:'Mix with water, apply for 8–10 minutes and rinse.',variants:['50 g','100 g'],stock:true,featured:true}
]
const legacyProducts=[...products]
function migrateStoredCart(nextProducts:Product[]){
  try{
    const stored=JSON.parse(localStorage.getItem('mipri-cart')||'[]')
    if(!Array.isArray(stored))return
    const migrated=stored.map((item:any)=>{
      const current=nextProducts.find((product)=>product.id===item?.id)
      if(current)return {id:current.id,qty:Math.max(1,Number(item.qty)||1)}
      const legacy=legacyProducts.find((product)=>product.id===item?.id)
      const replacement=legacy&&nextProducts.find((product)=>product.slug===legacy.slug)
      return replacement?{id:replacement.id,qty:Math.max(1,Number(item.qty)||1)}:null
    }).filter(Boolean)
    localStorage.setItem('mipri-cart',JSON.stringify(migrated))
    window.dispatchEvent(new Event('mipri-cart-sync'))
  }catch{}
}
function stableProductId(value:string):number{let hash=0;for(let index=0;index<value.length;index++)hash=((hash<<5)-hash)+value.charCodeAt(index)|0;return Math.abs(hash)||1}
function mapApiProduct(item:ApiProduct):Product{
  const images=(item.images||[]).filter(Boolean)
  const category=typeof item.category==='string'?item.category:item.category?.name||'Natural Ingredients'
  const variantRows=(item.variants||[]).map((variant)=>({name:variant.name,price:variant.price,stock:variant.stock,unit:variant.unit})).filter((variant)=>Boolean(variant.name))
  const variants=item.availableSizes?.length?item.availableSizes.map((name)=>({name,price:item.price,stock:item.stock})):variantRows.length?variantRows:[{name:'One size',price:item.price,stock:item.stock}]
  const originalPrice=item.originalPrice&&item.originalPrice>0?item.originalPrice:item.price
  return {id:stableProductId(item._id),name:item.name,slug:item.slug,category,department:item.productType==='finished-product'?'Beauty':'Ingredients',price:item.price,originalPrice,rating:item.averageRating||0,reviews:item.reviewCount||0,image:images[0]||productPlaceholder,gallery:images.length?images:[productPlaceholder],badge:item.isBestSeller?'Bestseller':item.isNew?'New':undefined,description:item.description||item.shortDescription||'',benefits:item.benefits||[],ingredients:(item.ingredients||[]).join(', '),usage:item.usageInstructions||'',variants,stock:item.stock>0,featured:item.isFeatured,bestseller:item.isBestSeller,createdAt:(item as ApiProduct & {createdAt?:string}).createdAt}
}
function optionName(option:string|ProductOption){return typeof option==='string'?option:option.name}
function optionPrice(product:Product, option:string|ProductOption|undefined){return typeof option==='object'&&option.price!==undefined?option.price:product.price}
function useStoreProducts(){
  const [catalog,setCatalog]=useState<Product[]>(products)
  useEffect(()=>{
    let cancelled=false
    const load=()=>api.products.list({limit:50,sort:'newest'}).then((items)=>{if(!cancelled){const nextProducts=items.map(mapApiProduct);migrateStoredCart(nextProducts);products=nextProducts;setCatalog(products)}}).catch(()=>{if(!cancelled)setCatalog(products)})
    void load()
    const refresh=()=>{void load()}
    window.addEventListener('mipri-products-sync',refresh)
    window.addEventListener('focus',refresh)
    return()=>{cancelled=true;window.removeEventListener('mipri-products-sync',refresh);window.removeEventListener('focus',refresh)}
  },[])
  void catalog
}
const categories=[['Herbal Powders','photo-1600185365483-26d7a4cc7519'],['Essential Oils','photo-1611073762722-7e8e3c0d6a9c'],['Carrier Oils','photo-1608571423902-eed4a5ad8108'],['Natural Extracts','photo-1556760544-74068565f05c'],['Dried Herbs & Flowers','photo-1518709268805-4e9042af9f23'],['Face & Body Care','photo-1556228720-195a672e8a03'],['Soaps & Bases','photo-1607006344380-b6775a0824b7'],['DIY Beauty Kits','photo-1522337360788-8b13dee7a37e']]
function useStored<T>(key:string, initial:T){const [value,setValue]=useState<T>(()=>{try{return JSON.parse(localStorage.getItem(key)||'')||initial}catch{return initial}});useEffect(()=>{localStorage.setItem(key,JSON.stringify(value));const sync=()=>{try{const next=JSON.parse(localStorage.getItem(key)||'');if(next)setValue(next)}catch{}};const eventName=key+'-sync';window.addEventListener(eventName,sync);return()=>window.removeEventListener(eventName,sync)},[key,value]);const update=(next:any)=>{const previous:any=value;const resolved=typeof next==='function'?next(previous):next;setValue(resolved);try{localStorage.setItem(key,JSON.stringify(resolved));window.dispatchEvent(new Event(key+'-sync'))}catch{}if(backendConfigured&&key==='mipri-cart'){const before=previous as {id:number;qty:number;variant?:string}[];const after=resolved as {id:number;qty:number;variant?:string}[];for(const item of after){const old=before.find(entry=>entry.id===item.id&&entry.variant===item.variant);const slug=products.find(product=>product.id===item.id)?.slug;if(slug&&!old)void api.cart.add({productId:slug,quantity:item.qty,variant:item.variant}).catch(()=>undefined);else if(slug&&old&&old.qty!==item.qty)void api.cart.update(slug,item.qty,item.variant).catch(()=>undefined)}for(const item of before){if(!after.some(entry=>entry.id===item.id&&entry.variant===item.variant)){const slug=products.find(product=>product.id===item.id)?.slug;if(slug)void api.cart.remove(slug,item.variant).catch(()=>undefined)}}}if(backendConfigured&&key==='mipri-wishlist'){const before=previous as number[];const after=resolved as number[];for(const id of after){if(!before.includes(id)){const slug=products.find(product=>product.id===id)?.slug;if(slug)void api.wishlist.add(slug).catch(()=>undefined)}}for(const id of before){if(!after.includes(id)){const slug=products.find(product=>product.id===id)?.slug;if(slug)void api.wishlist.remove(slug).catch(()=>undefined)}}}};return [value,update] as const}
function BackendStateSync(){useEffect(()=>{if(!backendConfigured)return;api.cart.get().then(result=>{const items=(result.data as any)?.cart?.items||[];const local=items.map((item:any)=>{const product=products.find(candidate=>candidate.slug===item.product?.slug);return product?{id:product.id,qty:item.quantity,variant:item.variant}:null}).filter(Boolean);localStorage.setItem('mipri-cart',JSON.stringify(local));window.dispatchEvent(new Event('mipri-cart-sync'))}).catch(()=>undefined);api.wishlist.get().then(result=>{const remote=(result.data as any)?.products||[];const local=remote.map((item:any)=>products.find(product=>product.slug===item.slug)?.id).filter((id:any)=>typeof id==='number');localStorage.setItem('mipri-wishlist',JSON.stringify(local));window.dispatchEvent(new Event('mipri-wishlist-sync'))}).catch(()=>undefined)},[]);return null}
function CheckoutRedirect(){const navigate=useNavigate();useEffect(()=>{const handle=(event:MouseEvent)=>{const target=event.target as HTMLElement|null;const button=target?.closest('button');if(button?.textContent?.includes('Proceed to checkout')){event.preventDefault();event.stopPropagation();navigate('/checkout')}};document.addEventListener('click',handle,true);return()=>document.removeEventListener('click',handle,true)},[navigate]);return null}
type SessionUser = { name: string; role?: string }
const SessionContext = createContext<{
  user: SessionUser | null
  setSession: (user: SessionUser | null) => void
  logout: () => Promise<void>
  signingOut: boolean
} | null>(null)

function SessionProvider({children}:{children:React.ReactNode}) {
  const [user,setUser] = useState<SessionUser | null>(null)
  const [signingOut,setSigningOut] = useState(false)
  const revision = useRef(0)
  const navigate = useNavigate()
  const location = useLocation()
  function setSession(value: SessionUser | null) {
    revision.current++
    setUser(value)
  }
  useEffect(()=>{
    const sync = async () => {
      const id = ++revision.current
      try {
        const result = await api.auth.me()
        if (id === revision.current) setUser((result.data as {user:SessionUser}).user)
      } catch {
        if (id === revision.current) setUser(null)
      }
    }
    if (backendConfigured) void sync()
    window.addEventListener('mipri-auth-sync',sync)
    return ()=>{revision.current++; window.removeEventListener('mipri-auth-sync',sync)}
  },[])
  async function logout() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await api.auth.logout()
      setSession(null)
      if (/^\/(account|orders|admin|checkout)(\/|$)/.test(location.pathname)) navigate('/login',{replace:true})
      toast.success('Signed out')
    } catch {
      toast.error('Could not sign out. Please try again.')
    } finally { setSigningOut(false) }
  }
  return <SessionContext.Provider value={{user,setSession,logout,signingOut}}>{children}</SessionContext.Provider>
}

function SignOutButton({className}:{className:string}) {
  const {logout,signingOut} = useContext(SessionContext)!
  return <button type="button" className={className} disabled={signingOut} onClick={logout}>{signingOut?'Signing out…':'Sign out'}</button>
}

function SessionBadge(){
  const {user} = useContext(SessionContext)!
  if(!user)return <Link to="/login" className="session-sign-in" aria-label="Sign in"><User size={17}/><span>Sign in</span></Link>;return <div className="session-badge"><Link to="/account" className="session-name" aria-label={`Account for ${user.name}`} title={user.name}><User size={17}/><span>{user.name}</span></Link>{user.role==='admin'&&<Link to="/admin" className="admin-link">Admin</Link>}</div>}
function Header({cartCount,wishlistCount}:{cartCount:number;wishlistCount:number}){const [menu,setMenu]=useState(false);const [search,setSearch]=useState(false);const [query,setQuery]=useState('');const location=useLocation();const navigate=useNavigate();const menuButton=useRef<HTMLButtonElement>(null)
useEffect(()=>{setMenu(false);setSearch(false)},[location.pathname])
const submit=(e:React.FormEvent)=>{e.preventDefault();navigate(`/search?q=${encodeURIComponent(query)}`);setSearch(false);setMenu(false)};const navLink=(to:string,label:string,icon?:boolean)=><Link className={location.pathname===to||location.pathname.startsWith(to+'/')?'active':''} to={to} onClick={()=>setMenu(false)}>{label}{icon&&<ChevronDown size={14}/>}</Link>;return <><div className="announcement">Free shipping on orders over ₹999 <span>✦</span> Thoughtfully made in small batches</div><header className="header" onKeyDown={e=>{if(menu&&e.key==="Escape"){setMenu(false);menuButton.current?.focus()}}}><div className="nav-wrap"><button ref={menuButton} aria-controls="store-menu" className="icon-button mobile-only" onClick={()=>{setSearch(false);setMenu(!menu)}} aria-expanded={menu} aria-label={menu?'Close menu':'Open menu'}>{menu?<X/>:<Menu/>}</button><Link to="/" className="logo" onClick={()=>setMenu(false)}><span className="logo-mark"><Leaf size={18}/></span><span>Mipri <i>Nature</i></span></Link><nav id="store-menu" className={menu?'nav open':'nav'} aria-label="Primary navigation">{navLink('/','Home')}{navLink('/collections/beauty','Beauty & Personal Care',true)}{navLink('/collections/ingredients','Natural Ingredients',true)}{navLink('/about','About Us')}{navLink('/contact','Contact')}</nav><div className="actions"><button className="icon-button" onClick={()=>{setMenu(false);setSearch(!search)}} aria-label="Search"><Search/></button><SessionBadge/><Link to="/wishlist" className="icon-button wishlist-icon" aria-label="Wishlist"><Heart/><b>{wishlistCount}</b></Link><Link to="/cart" className="icon-button cart-icon" aria-label="Cart"><ShoppingBag/><b>{cartCount}</b></Link></div></div></header><AnimatePresence>{search&&<motion.form initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} onSubmit={submit} className="search-bar"><Search size={20}/><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search botanical rituals, ingredients..."/><button type="button" onClick={()=>setSearch(false)} aria-label="Close search"><X size={20}/></button></motion.form>}</AnimatePresence></>}
function Footer(){
  const instagramUrl = import.meta.env.VITE_INSTAGRAM_URL?.trim()
  return <footer><div className="footer-main"><div className="footer-brand"><Link to="/" className="logo"><span className="logo-mark"><Leaf size={18}/></span><span>Mipri <i>Nature</i></span></Link><p>Botanical essentials for a more considered everyday ritual.</p><div className="social">{instagramUrl && <a href={instagramUrl} aria-label="Mipri Nature on Instagram"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg></a>}<a href={"https://wa.me/?text="+encodeURIComponent(window.location.origin)} target="_blank" rel="noopener noreferrer" aria-label="Share Mipri Nature on WhatsApp"><MessageCircle aria-hidden="true"/> WhatsApp</a></div></div><div><h4>Shop</h4><Link to="/collections/beauty">Beauty & Personal Care</Link><Link to="/collections/ingredients">Natural Ingredients</Link><Link to="/wishlist">Wishlist</Link></div><div><h4>About</h4><Link to="/about">Our Story</Link><Link to="/contact">Contact Us</Link><Link to="/faq">FAQs</Link><Link to="/shipping-policy">Shipping & Returns</Link></div></div><div className="footer-bottom"><span>© {currentYear} Mipri Nature. Made with intention.</span><nav aria-label="Store policies"><Link to="/privacy-policy">Privacy</Link> · <Link to="/terms-and-conditions">Terms</Link> · <Link to="/return-policy">Returns &amp; refunds</Link></nav></div></footer>}
function ProductCard({product}:{product:Product}){const [wish,setWish]=useStored<number[]>('mipri-wishlist',[]);const [cart,setCart]=useStored<{id:number;qty:number}[]>('mipri-cart',[]);const [adding,setAdding]=useState(false);const wished=wish.includes(product.id);const discount=Math.max(0,Math.round((1-product.price/product.originalPrice)*100));const add=()=>{if(adding)return;setAdding(true);setCart([...cart.filter(x=>x.id!==product.id),{id:product.id,qty:(cart.find(x=>x.id===product.id)?.qty||0)+1}]);window.setTimeout(()=>{setAdding(false);toast.success('Added to your ritual',{description:product.name})},350)};return <motion.article whileHover={{y:-5}} className="product-card"><div className="product-image"><Link to={`/products/${product.slug}`}><SafeImage src={product.image} alt={product.name}/></Link>{product.badge&&<span className="badge">{product.badge}</span>}{discount>0&&<span className="discount-badge">Save {discount}%</span>}<button className={wished?'wish active':'wish'} onClick={()=>setWish(wished?wish.filter(x=>x!==product.id):[...wish,product.id])} aria-label={wished?`Remove ${product.name} from wishlist`:`Save ${product.name}`}><Heart size={18} fill={wished?'currentColor':'none'}/></button><button className={adding?'quick-add is-loading':'quick-add'} onClick={add} disabled={adding} aria-busy={adding}>{adding?'Adding…':'Add to cart'} {!adding&&<Plus size={15}/>}</button></div><div className="product-info"><div className="rating"><Star size={13} fill="currentColor"/> {product.rating} <span>({product.reviews})</span></div><Link to={`/products/${product.slug}`} className="product-name">{product.name}</Link><div className="price"><strong>₹{product.price.toLocaleString('en-IN')}</strong>{discount>0&&<del>₹{product.originalPrice.toLocaleString('en-IN')}</del>}</div></div></motion.article>}
function SectionTitle({eyebrow,title,action}:{eyebrow:string;title:string;action?:string}){return <div className="section-title"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action&&<Link className="text-link" to={action}>View all <ArrowRight size={16}/></Link>}</div>}
function Home(){const bestSellers = products.filter(product => product.bestseller)
  const hasBeauty = products.some(product => product.department === 'Beauty')
  return <main><section className="hero" style={{backgroundImage:`linear-gradient(90deg,rgba(25,58,43,.95),rgba(25,58,43,.7) 44%,rgba(25,58,43,.08)),url(${heroImage})`}}><div className="hero-copy"><span className="eyebrow light">Botanical essentials · Since 2020</span><h1>Nature's goodness,<br/><em>your everyday ritual.</em></h1><p>Thoughtfully made skincare and ingredients for rituals that bring you back to yourself.</p><div className="hero-actions"><Link className="button button-light" to={hasBeauty ? "/collections/beauty" : "/collections/all"}>{hasBeauty ? "Shop beauty" : "Shop all products"} <ArrowRight size={17}/></Link><Link className="button button-outline" to="/collections/ingredients">Explore ingredients</Link></div></div><div className="hero-note"><span>01</span><div></div><span>Pure · Plant-led · Personal</span></div></section><section className="trust-row"><div><Truck/><span><b>Free shipping</b> on orders ₹999+</span></div><div><Leaf/><span><b>Plant-led</b> & thoughtfully sourced</span></div><div><ShieldCheck/><span><b>Made in small</b> mindful batches</span></div></section><section className="section container categories"><SectionTitle eyebrow="Find your ritual" title="Shop by category"/><div className="category-grid">{categories.map(([name,id])=><Link to={`/collections/${name.toLowerCase().replaceAll(' ','-')}`} className="category-card" key={name}><SafeImage src={img(id)} alt="" category/><div><span>{name}</span><ArrowRight size={16}/></div></Link>)}</div></section><section className="split-story"><div className="story-image"><SafeImage src={img('photo-1490750967868-88aa4486c946')} alt="Botanical leaves" category/></div><div className="story-copy"><span className="eyebrow">The Mipri way</span><h2>Pure ingredients.<br/><em>Natural living.</em></h2><p>We believe the most beautiful rituals are the ones that feel like you. Our collection brings together honest botanicals, considered formulas and the quiet joy of making time for yourself.</p><Link className="text-link" to="/about">Our story <ArrowRight size={16}/></Link></div></section>{bestSellers.length > 0 && <section className="section container"><SectionTitle eyebrow="Loved by you" title="Best sellers" action="/collections/bestsellers"/><div className="product-grid">{bestSellers.slice(0,4).map(p=><ProductCard product={p} key={p.id}/>)}</div></section>}<section className="quote-band"><Sparkles size={25}/><p>“The beautiful middle ground between a daily essential and a little act of self-care.”</p><span>— The Mipri journal</span></section><section className="section container"><SectionTitle eyebrow="Made for makers" title="Ingredients for your next idea" action="/collections/ingredients"/><div className="maker-grid"><div className="maker-copy"><h3>Start with something<br/><em>good and simple.</em></h3><p>From whole dried petals to finely milled powders, find the building blocks for your own botanical practice.</p><Link className="button button-dark" to="/collections/ingredients">Shop ingredients <ArrowRight size={16}/></Link></div><div className="maker-image"><SafeImage src={img('photo-1608571423902-eed4a5ad8108')} alt="Botanical oils" category/></div></div></section><section className="newsletter-band"><span className="eyebrow">A little note from nature</span><h2>Good things, occasionally.</h2><p>Join for ritual inspiration, new arrivals and a gentle nudge to slow down.</p><div className="newsletter large"><input aria-label="Email address" placeholder="Your email address"/><button onClick={()=>toast.success('Welcome to the Mipri circle ✦')}>Subscribe <ArrowRight size={16}/></button></div></section></main>}
function Collection(){
  const { slug } = useParams()
  return <CollectionView key={slug} slug={slug}/>
}
function CollectionView({slug}:{slug?:string}){const isBeauty=slug==='beauty'||slug==='beauty-personal-care';const title=isBeauty?'Beauty & Personal Care':slug==='ingredients'?'Natural Ingredients':slug==='bestsellers'?'Best sellers':slug==='all'?'All products':slug?.replaceAll('-',' ')||'All collections';const categoryOptions=[...new Set(products.map(p=>p.category))];const [sort,setSort]=useState('featured');const [department,setDepartment]=useState<'all'|'Beauty'|'Ingredients'>(isBeauty?'Beauty':slug==='ingredients'?'Ingredients':'all');const [category,setCategory]=useState('all');const [priceRange,setPriceRange]=useState('all');const [minRating,setMinRating]=useState('all');const [inStockOnly,setInStockOnly]=useState(false);const [mobileFilters,setMobileFilters]=useState(false);const list=products.filter(p=>{const departmentMatch=department==='all'||p.department===department;const categoryMatch=category==='all'||p.category===category;const priceMatch=priceRange==='all'||(priceRange==='under-300'&&p.price<300)||(priceRange==='300-600'&&p.price>=300&&p.price<=600)||(priceRange==='over-600'&&p.price>600);const ratingMatch=minRating==='all'||p.rating>=Number(minRating);return departmentMatch&&categoryMatch&&priceMatch&&ratingMatch&&(!inStockOnly||p.stock)&&(slug!=='bestsellers'||p.bestseller)});const filtered=list.sort((a,b)=>sort==='price-low'?a.price-b.price:sort==='price-high'?b.price-a.price:sort==='rating'?b.rating-a.rating:sort==='newest'?(b.createdAt||'').localeCompare(a.createdAt||''):Number(Boolean(b.featured))-Number(Boolean(a.featured)));const clearFilters=()=>{setDepartment(isBeauty?'Beauty':'all');setCategory('all');setPriceRange('all');setMinRating('all');setInStockOnly(false)};const activeFilters=[...(department!=='all'?[{label:department,clear:()=>setDepartment('all')}]:[]),...(category!=='all'?[{label:category,clear:()=>setCategory('all')}]:[]),...(priceRange!=='all'?[{label:priceRange==='under-300'?'Under ₹300':priceRange==='300-600'?'₹300–₹600':'Over ₹600',clear:()=>setPriceRange('all')}]:[]),...(minRating!=='all'?[{label:`${minRating}+ stars`,clear:()=>setMinRating('all')}]:[]),...(inStockOnly?[{label:'In stock',clear:()=>setInStockOnly(false)}]:[])];const filterPanel=<><div className="filter-group"><h4>Department</h4>{[['all','All products'],['Beauty','Beauty & Care'],['Ingredients','Natural Ingredients']].map(([value,label])=><button className={department===value?'selected':''} key={value} onClick={()=>setDepartment(value as 'all'|'Beauty'|'Ingredients')}>{label}</button>)}</div><div className="filter-group"><h4>Category</h4>{categoryOptions.map(option=><button className={category===option?'selected':''} key={option} onClick={()=>setCategory(category===option?'all':option)}>{option}</button>)}</div><label className="filter-select-label">Price range<select value={priceRange} onChange={e=>setPriceRange(e.target.value)}><option value="all">Any price</option><option value="under-300">Under ₹300</option><option value="300-600">₹300–₹600</option><option value="over-600">Over ₹600</option></select></label><label className="filter-select-label">Customer rating<select value={minRating} onChange={e=>setMinRating(e.target.value)}><option value="all">Any rating</option><option value="4.5">4.5+ stars</option><option value="4.8">4.8+ stars</option><option value="4.9">4.9 stars</option></select></label><label className="stock-filter"><input type="checkbox" checked={inStockOnly} onChange={e=>setInStockOnly(e.target.checked)}/> In stock only</label><button className="clear-filters" onClick={clearFilters}>Clear all</button></>;return <main><section className="collection-hero"><div className="container"><span className="eyebrow">Explore the collection</span><h1>{title}</h1><p>Plant-led essentials, made with intention for every kind of ritual.</p></div></section><section className="section container"><div className="crumb"><Link to="/">Home</Link> <ChevronRight size={14}/> Collections <ChevronRight size={14}/> <span>{title}</span></div><div className="collection-toolbar"><span><b>{filtered.length}</b> of {products.length} pieces</span><div className="toolbar-actions"><button className="filter-button" onClick={()=>setMobileFilters(true)}><SlidersHorizontal size={16}/> Filters{activeFilters.length>0&&<span className="filter-count">{activeFilters.length}</span>}</button><label className="sort-label">Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="price-low">Price: Low to high</option><option value="price-high">Price: High to low</option><option value="rating">Top rated</option><option value="newest">Newest</option></select></label></div></div>{activeFilters.length>0&&<div className="active-filters" aria-label="Active filters">{activeFilters.map(filter=><button key={filter.label} onClick={filter.clear}>{filter.label}<X size={13}/></button>)}<button className="clear-chip" onClick={clearFilters}>Clear all</button></div>}<div className="collection-layout"><aside className="desktop-filters" aria-label="Product filters">{filterPanel}</aside><div className="collection-results">{filtered.length?<div className="product-grid collection-grid">{filtered.map(p=><ProductCard product={p} key={p.id}/>)}</div>:<div className="empty filter-empty"><SlidersHorizontal size={38}/><h2>No pieces match those filters.</h2><p>Try widening your price range or clearing one of the selected filters.</p><button className="button button-dark" onClick={clearFilters}>Clear all filters</button></div>}</div></div></section>{mobileFilters&&<div className="filter-drawer-backdrop" onClick={()=>setMobileFilters(false)}><aside className="filter-drawer" onClick={e=>e.stopPropagation()} aria-label="Mobile product filters"><div className="drawer-heading"><h2>Filter products</h2><button className="icon-button" onClick={()=>setMobileFilters(false)} aria-label="Close filters"><X/></button></div>{filterPanel}<button className="button button-dark full" onClick={()=>setMobileFilters(false)}>Show {filtered.length} products</button></aside></div>}</main>}
function ProductDetails(){return <ProductDetailsWithVariants/> /*const {slug}=useParams();const product=products.find(p=>p.slug===slug)||products[0];const [selected,setSelected]=useState(product.gallery[0]);const [qty,setQty]=useState(1);const [cart,setCart]=useStored<{id:number;qty:number}[]>('mipri-cart',[]);useEffect(()=>{trackProductView(undefined, product.slug)},[product.slug]);const add=()=>{setCart([...cart.filter(x=>x.id!==product.id),{id:product.id,qty:(cart.find(x=>x.id===product.id)?.qty||0)+qty}]);trackEvent('add_to_cart',{productSlug:product.slug,quantity:qty,value:product.price});toast.success('Added to your ritual',{description:product.name})};return <main><div className="container product-detail"><div className="gallery"><div className="thumbs">{product.gallery.map(g=><button className={selected===g?'selected':''} onClick={()=>setSelected(g)} key={g}><SafeImage src={g} alt=""/></button>)}</div><div className="main-image"><SafeImage src={selected} alt={product.name}/></div></div><div className="detail-copy"><span className="eyebrow">{product.category}</span><h1>{product.name}</h1><div className="detail-rating"><span className="stars">★★★★★</span> {product.rating} · {product.reviews} reviews</div><div className="detail-price"><strong>₹{product.price.toLocaleString('en-IN')}</strong><del>₹{product.originalPrice.toLocaleString('en-IN')}</del><span>Save {Math.round((1-product.price/product.originalPrice)*100)}%</span></div><p className="lead">{product.description}</p><div className="detail-rule"/><label>Choose size <span>{product.variants[0]}</span></label><div className="variants">{product.variants.map(v=><button key={v}>{v}</button>)}</div><div className="buy-row"><div className="quantity"><button onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Decrease quantity"><Minus size={15}/></button><span>{qty}</span><button onClick={()=>setQty(qty+1)} aria-label="Increase quantity"><Plus size={15}/></button></div><button className="button button-dark grow" onClick={add}>Add to cart <ShoppingBag size={17}/></button><button className="icon-button outline-icon" aria-label="Save product"><Heart/></button></div><div className="detail-benefits"><div><Truck size={18}/><span>Ships in 1–2 working days</span></div><div><ShieldCheck size={18}/><span>Secure, thoughtful packaging</span></div></div><details open><summary>Benefits & ingredients <ChevronDown size={17}/></summary><p>{product.benefits.join(' · ')}<br/><br/>{product.ingredients}</p></details><details><summary>How to use <ChevronDown size={17}/></summary><p>{product.usage}</p></details></div></div><section className="section container"><SectionTitle eyebrow="You may also like" title="Complete the ritual"/><div className="product-grid">{products.filter(p=>p.id!==product.id).slice(0,4).map(p=><ProductCard product={p} key={p.id}/>)}</div></section></main>*/}
function SearchPage(){const q=new URLSearchParams(useLocation().search).get('q')||'';useEffect(()=>{if(q)trackSearch(q)},[q]);const result=products.filter(p=>`${p.name} ${p.category} ${p.department}`.toLowerCase().includes(q.toLowerCase()));return <main><section className="collection-hero small"><div className="container"><span className="eyebrow">Search results</span><h1>{q?`Results for “${q}”`:'What are you looking for?'}</h1><p>{result.length} botanical essentials found</p></div></section><section className="section container">{result.length?<div className="product-grid">{result.map(p=><ProductCard product={p} key={p.id}/>)}</div>:<div className="empty"><Search size={38}/><h2>Nothing found just yet.</h2><p>Try a different word or explore our collections.</p><Link className="button button-dark" to="/collections/ingredients">Explore ingredients</Link></div>}</section></main>}
function CartPage({wishlist=false}:{wishlist?:boolean}){const [cart,setCart]=useStored<{id:number;qty:number;variant?:string}[]>('mipri-cart',[]);const [wish]=useStored<number[]>('mipri-wishlist',[]);const list:any[]=wishlist?products.filter(p=>wish.includes(p.id)):cart.map(item=>{const product=products.find(p=>p.id===item.id);if(!product)return null;const option=product.variants.find(v=>optionName(v)===item.variant);return {...product,qty:item.qty,variant:item.variant,unitPrice:optionPrice(product,option)}}).filter(Boolean);const subtotal=wishlist?0:list.reduce((sum,item)=>sum+item.unitPrice*item.qty,0);const change=(item:any,amount:number)=>setCart(cart.map(entry=>entry.id===item.id&&entry.variant===item.variant?{...entry,qty:Math.max(1,entry.qty+amount)}:entry));return <main><section className="collection-hero small"><div className="container"><span className="eyebrow">Your personal shelf</span><h1>{wishlist?'Wishlist':'Your cart'}</h1><p>{wishlist?list.length+' saved pieces':cart.reduce((s,x)=>s+x.qty,0)+' pieces in your ritual'}</p></div></section><section className="section container">{list.length?<div className={wishlist?'product-grid':'cart-layout'}>{wishlist?list.map(p=><ProductCard product={p} key={p.id}/>):<><div className="cart-items">{list.map(item=><div className="cart-item" key={item.id+'-'+(item.variant||'default')}><SafeImage src={item.image} alt={item.name}/><div className="cart-item-copy"><Link to={'/products/'+item.slug}>{item.name}</Link><span>{item.category}{item.variant?' · '+item.variant:''}</span><div className="quantity"><button onClick={()=>change(item,-1)} aria-label={'Decrease quantity of '+item.name}><Minus size={14}/></button><span>{item.qty}</span><button onClick={()=>change(item,1)} aria-label={'Increase quantity of '+item.name}><Plus size={14}/></button></div></div><strong>₹{(item.unitPrice*item.qty).toLocaleString('en-IN')}</strong><button className="remove" onClick={()=>setCart(cart.filter(entry=>!(entry.id===item.id&&entry.variant===item.variant)))} aria-label={'Remove '+item.name}><Trash2 size={17}/></button></div>)}</div><aside className="order-summary"><h3>Order summary</h3><div><span>Subtotal</span><b>₹{subtotal.toLocaleString('en-IN')}</b></div><div><span>Shipping</span><span className="muted">Calculated at checkout</span></div><hr/><div className="total"><span>Total</span><b>₹{subtotal.toLocaleString('en-IN')}</b></div><button className="button button-dark full" onClick={()=>toast.success('Checkout is coming soon — your cart is saved.')}>Proceed to checkout <ArrowRight size={16}/></button><Link className="continue" to="/collections/beauty">Continue shopping</Link></aside></>}</div>:<div className="empty"><ShoppingBag size={40}/><h2>{wishlist?'A little space for future favourites.':'Your cart is waiting.'}</h2><p>{wishlist?'Save the pieces that feel like you.':'Add something lovely to begin your ritual.'}</p><Link className="button button-dark" to="/collections/beauty">Explore the shop <ArrowRight size={16}/></Link></div>}</section></main>}
function InfoPage({type}:{type:string}){const content:Record<string,[string,string]>={about:['Our story','Mipri Nature began with a simple belief: good skincare should feel like a return to what is essential. We work with plant-led ingredients, small makers and a slower approach to personal care.'],contact:['Say hello','Have a question about an ingredient, an order or starting your own ritual? We would love to hear from you. Write to hello@miprinature.in and we will be in touch within two working days.'],faq:['Frequently asked questions','Our products are made in small batches. Store powders and oils in a cool, dry place. Always patch test new skincare and dilute essential oils before topical use.'],'shipping-policy':['Shipping & returns','Orders over ₹999 ship free across India. Most orders leave our studio within 1–2 working days. If something is not quite right, contact us within 7 days of delivery.'],'return-policy':['Returns & exchanges','Unused, unopened products can be considered for return within 7 days. Please contact our care team with your order details.'],'privacy-policy':['Privacy policy','We only collect the information needed to fulfil orders and improve your experience. We do not sell personal information.'],'terms-and-conditions':['Terms & conditions','By using Mipri Nature, you agree to shop thoughtfully and provide accurate information for deliveries and communications.']};const [title,text]=content[type]||content.about;return <main><section className="collection-hero small"><div className="container"><span className="eyebrow">Mipri Nature</span><h1>{title}</h1></div></section><section className="prose container"><p>{text}</p><h3>Made for everyday rituals</h3><p>Our collections are designed to be useful, beautiful and easy to understand. If you need more help, our care team is always happy to guide you.</p>{type==='contact'&&<form className="contact-form" onSubmit={e=>{e.preventDefault();toast.success('Thank you — we will be in touch.')}}><input required placeholder="Your name"/><input required type="email" placeholder="Email address"/><textarea required placeholder="How can we help?" rows={5}/><button className="button button-dark" type="submit">Send message <ArrowRight size={16}/></button></form>}</section></main>}
function Auth({mode}:{mode:string}){const title=mode==='register'?'Create your account':mode==='forgot'?'Reset your password':'Welcome back';return <main className="auth-page"><div className="auth-card"><span className="eyebrow">Mipri Nature</span><h1>{title}</h1><p>{mode==='register'?'Keep your rituals, favourites and orders in one place.':mode==='forgot'?'Enter your email and we will send a reset link.':'Your rituals are better together.'}</p><form onSubmit={e=>{e.preventDefault();toast.success(mode==='forgot'?'Reset link sent ✦':'This demo form is ready for backend connection.')}}>{mode!=='forgot'&&mode!=='login'&&<input required placeholder="Full name"/>}<input required type="email" placeholder="Email address"/>{mode!=='forgot'&&<input required type="password" placeholder="Password"/>}<button className="button button-dark full">{mode==='register'?'Create account':mode==='forgot'?'Send reset link':'Sign in'} <ArrowRight size={16}/></button></form><div className="auth-links">{mode==='login'&&<Link to="/forgot-password">Forgot password?</Link>}<Link to={mode==='register'?'/login':'/register'}>{mode==='register'?'Already have an account? Sign in':'New here? Create an account'}</Link></div></div></main>}
void Auth
function RouteEffects(){const location=useLocation();useEffect(()=>{window.scrollTo({top:0,behavior:'smooth'});if(!location.pathname.startsWith('/admin'))trackPageView(location.pathname)},[location.pathname]);return <><BackendStateSync/><CheckoutRedirect/></>}
function App(){useStoreProducts();const [cart]=useStored<{id:number;qty:number}[]>('mipri-cart',[]);const [wish]=useStored<number[]>('mipri-wishlist',[]);return <BrowserRouter><SessionProvider><RouteEffects/><Header cartCount={cart.reduce((s,x)=>s+x.qty,0)} wishlistCount={wish.length}/><Routes><Route path="/" element={<Home/>}/><Route path="/collections/:slug" element={<Collection/>}/><Route path="/products/:slug" element={<ProductDetails/>}/><Route path="/search" element={<SearchPage/>}/><Route path="/cart" element={<CartPage/>}/><Route path="/checkout" element={<CheckoutGate/>}/><Route path="/account" element={<AccountPage/>}/><Route path="/account/account-settings" element={<AccountPage view="profile"/>}/>
    <Route path="/account/change-password" element={<AccountPage view="password"/>}/>
    <Route path="/account/orders" element={<OrdersPage/>}/>
    <Route path="/account/invoices" element={<OrdersPage invoices/>}/>
    <Route path="/account/invoices/:id" element={<InvoicePage/>}/>
    <Route path="/orders" element={<OrdersPage/>}/><Route path="/admin/*" element={<AdminRoot/>}/><Route path="/wishlist" element={<CartPage wishlist/>}/><Route path="/login" element={<BackendAuth mode="login"/>}/><Route path="/register" element={<BackendAuth mode="register"/>}/><Route path="/forgot-password" element={<BackendAuth mode="forgot"/>}/><Route path="/:type" element={<InfoPage type={window.location.pathname.slice(1)}/>}/></Routes><Footer/><Toaster position="bottom-right" richColors/></SessionProvider></BrowserRouter>}
function BackendAuth({mode}:{mode:string}){const navigate=useNavigate();const {user,setSession}=useContext(SessionContext)!;const title=mode==='register'?'Create your account':mode==='forgot'?'Reset your password':'Welcome back';const [busy,setBusy]=useState(false);const [error,setError]=useState('');const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();setError('');setBusy(true);const form=new FormData(e.currentTarget);try{if(backendConfigured){const result=mode==='register'?await api.auth.register({name:String(form.get('name')||''),email:String(form.get('email')||''),password:String(form.get('password')||'')}):mode==='forgot'?await api.auth.forgotPassword(String(form.get('email')||'')):await api.auth.login({email:String(form.get('email')||''),password:String(form.get('password')||'')});toast.success(mode==='forgot'?'Reset request sent':mode==='register'?'Account created':'Signed in successfully');if(mode!=='forgot')setSession((result.data as {user:SessionUser}).user);if(mode!=='forgot'){const next=new URLSearchParams(window.location.search).get('next');if(next==='/checkout')navigate('/checkout',{replace:true});else if(next&&next.startsWith('/admin'))window.location.assign(next)}}else toast.success(mode==='forgot'?'Reset link sent ✦':'This demo form is ready for backend connection.')}catch(error){setError(error instanceof Error?error.message:'Unable to complete this request')}finally{setBusy(false)}};if(mode==='login'&&user)return <main className="auth-page">
    <section className="auth-card">
      <span className="eyebrow">Signed in</span>
      <h1>Welcome, {user.name}</h1>
      <Link to="/account">View my account</Link>
      <SignOutButton className="button button-dark full"/>
    </section>
  </main>
  return <main className="auth-page"><div className="auth-card"><span className="eyebrow">Mipri Nature</span><h1>{title}</h1><p>{mode==='register'?'Keep your rituals, favourites and orders in one place.':mode==='forgot'?'Enter your email and we will send a reset link.':'Your rituals are better together.'}</p><form onSubmit={submit}>{mode!=='forgot'&&mode!=='login'&&<input required name="name" placeholder="Full name"/>}<input required name="email" type="email" placeholder="Email address"/>{mode!=='forgot'&&<input required name="password" type="password" placeholder="Password"/>}{error&&<p className="form-error" role="alert">{error}</p>}<button disabled={busy} className={busy?'button button-dark full is-loading':'button button-dark full'}>{busy?'Working…':mode==='register'?'Create account':mode==='forgot'?'Send reset link':'Sign in'} {!busy&&<ArrowRight size={16}/>}</button></form><div className="auth-links">{mode==='login'&&<Link to="/forgot-password">Forgot password?</Link>}<Link to={mode==='register'?'/login':'/register'}>{mode==='register'?'Already have an account? Sign in':'New here? Create an account'}</Link></div></div></main>}
function CheckoutPage(){const [busy,setBusy]=useState(false);const [error,setError]=useState('');const navigate=useNavigate();const loadRazorpay=()=>new Promise<boolean>(resolve=>{const existing=document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');if(existing){resolve(Boolean((window as any).Razorpay));return}const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.onload=()=>resolve(Boolean((window as any).Razorpay));script.onerror=()=>resolve(false);document.body.appendChild(script)});const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();setBusy(true);setError('');const form=new FormData(e.currentTarget);try{if(!backendConfigured){setError('Connect the backend before placing an order');return}const paymentMethod=String(form.get('paymentMethod'));const result=await api.orders.create({shippingAddress:{name:String(form.get('name')),line1:String(form.get('line1')),city:String(form.get('city')),state:String(form.get('state')),postalCode:String(form.get('postalCode')),country:'India'},paymentMethod,couponCode:String(form.get('couponCode')||'')||undefined});const order=(result.data as any).order;if(paymentMethod==='razorpay'){const payment=await api.payments.createOrder(order._id);if(!payment.data.keyId||!(await loadRazorpay()))throw new Error('Razorpay is not configured yet');await new Promise<void>((resolve,reject)=>{const Razorpay=(window as any).Razorpay;const checkout=new Razorpay({key:payment.data.keyId,amount:payment.data.amount,currency:payment.data.currency,name:'Mipri Nature',description:'Botanical essentials',order_id:payment.data.orderId,handler:async(response:any)=>{try{await api.payments.verify({orderId:order._id,razorpayOrderId:response.razorpay_order_id,razorpayPaymentId:response.razorpay_payment_id,razorpaySignature:response.razorpay_signature});resolve()}catch(error){reject(error)}},modal:{ondismiss:()=>reject(new Error('Payment was cancelled'))}});checkout.open()})}toast.success('Order placed successfully');navigate('/orders')}catch(error){setError(error instanceof Error?error.message:'Unable to create order')}finally{setBusy(false)}};return <main className="auth-page"><div className="auth-card checkout-card"><span className="eyebrow">Mipri Nature</span><h1>Complete your order</h1><p>Enter your delivery details and choose a payment method.</p><form onSubmit={submit} className="contact-form"><input required name="name" placeholder="Full name"/><input required name="line1" placeholder="Address"/><input required name="city" placeholder="City"/><input required name="state" placeholder="State"/><input required name="postalCode" placeholder="Postal code"/><input name="couponCode" placeholder="Coupon code (optional)" autoCapitalize="characters"/><select name="paymentMethod" defaultValue="cod"><option value="cod">Cash on delivery</option><option value="razorpay">Razorpay payment</option></select>{error&&<p className="form-error" role="alert">{error}</p>}<button disabled={busy} className={busy?'button button-dark full is-loading':'button button-dark full'}>{busy?'Placing order…':'Place order'} {!busy&&<ArrowRight size={16}/>}</button></form></div></main>}
function CheckoutGate(){
  const navigate=useNavigate()
  const [ready,setReady]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    async function prepare(){
      try { await api.auth.me() }
      catch {
        if(active){
          const cart=JSON.parse(localStorage.getItem('mipri-cart')||'[]') as Array<{id:number;qty:number;variant?:string}>
          sessionStorage.setItem('mipri-guest-checkout',JSON.stringify(cart.flatMap(item=>{
            const product=products.find(candidate=>candidate.id===item.id)
            return product?[{slug:product.slug,qty:item.qty,variant:item.variant}]:[]
          })))
          navigate('/account?next=/checkout',{replace:true})
        }
        return
      }
      if(!active)return
      try {
        if(sessionStorage.getItem('mipri-guest-checkout')){
          const local=JSON.parse(sessionStorage.getItem('mipri-guest-checkout')!)
          const result=await api.cart.get()
          const remote=(result.data as {cart:{items:{product:{slug:string};variant?:string;quantity:number}[]}}).cart.items
          for(const item of local){
            const existing=remote.find(entry=>entry.product.slug===item.slug && entry.variant===item.variant)
            if(!existing) await api.cart.add({productId:item.slug,quantity:item.qty,variant:item.variant})
            else if(existing.quantity<item.qty) await api.cart.update(item.slug,item.qty,item.variant)
          }
          sessionStorage.removeItem('mipri-guest-checkout')
        }
        if(active)setReady(true)
      }catch(err){if(active)setError(err instanceof Error?err.message:'Unable to prepare your cart')}
    }
    void prepare()
    return ()=>{active=false}
  },[navigate])
  return ready?<CheckoutPage/>:<main className="auth-page"><div role="status">{error||'Checking your account…'} {error&&<Link to="/cart">Return to cart</Link>}</div></main>
}

type Invoice = {
  orderNumber:string;createdAt:string;paymentStatus:string
  subtotal:number;discount:number;shippingCharge:number;tax:number;totalAmount:number
  items:Array<{name:string;variant?:string;quantity:number;price:number}>
}
function InvoicePage(){
  const {id}=useParams()
  const [invoice,setInvoice]=useState<Invoice|null>(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    setInvoice(null)
    setError('')
    api.orders.get(id!).then(result=>{if(active)setInvoice(result.data as Invoice)})
      .catch(err=>{if(active)setError(err.message)})
    return ()=>{active=false}
  },[id])
  const money=(amount:number)=>amount.toLocaleString('en-IN',{style:'currency',currency:'INR'})
  return <main className="auth-page"><article className="auth-card">
    <Link to="/account/invoices">Back to invoices</Link>
    {invoice?<><h1>Invoice</h1><p>Mipri Nature · {invoice.orderNumber}</p>
      <p>{new Date(invoice.createdAt).toLocaleDateString('en-IN')} · Payment {invoice.paymentStatus}</p>
      {invoice.items.map((item,index)=><p key={index}>{item.name} {item.variant} · {item.quantity} × {money(item.price)} = {money(item.quantity*item.price)}</p>)}
      <hr/><p>Subtotal {money(invoice.subtotal)}</p><p>Discount {money(invoice.discount)}</p>
      <p>Shipping {money(invoice.shippingCharge)}</p><p>Tax {money(invoice.tax)}</p><strong>Total {money(invoice.totalAmount)}</strong>
    </>:<p role="status">{error||'Loading invoice…'}</p>}
  </article></main>
}
function AccountPage({view='overview'}:{view?:'overview'|'profile'|'password'}){
  const returnQuery=new URLSearchParams(useLocation().search).get('next')==='/checkout'?'?next=/checkout':''
  const {setSession,signingOut} = useContext(SessionContext)!
  const navigate = useNavigate()
  const [user,setUser] = useState<(SessionUser & {email:string;phone?:string}) | null>(null)
  const [pending,setPending] = useState<'load'|'profile'|'password'|null>('load')
  const [error,setError] = useState('')
  const [saved,setSaved] = useState(false)
  const [section,setSection] = useState('profile')
  useEffect(()=>{
    let active=true
    api.auth.me().then(result=>{
      if(active) setUser((result.data as {user:NonNullable<typeof user>}).user)
    }).catch(err=>{
      if(active) setError(err.message)
    }).finally(()=>{if(active)setPending(null)})
    return ()=>{active=false}
  },[])
  async function submit(event:React.FormEvent<HTMLFormElement>,action:'profile'|'password'){
    event.preventDefault()
    if(pending || signingOut)return
    const form=new FormData(event.currentTarget)
    setSection(action)
    setError('')
    setSaved(false)
    setPending(action)
    try {
      if(action==='profile'){
        const result=await api.auth.updateProfile({name:String(form.get('name')).trim(),phone:String(form.get('phone')).trim()})
        const updated=(result.data as {user:NonNullable<typeof user>}).user
        setUser(updated)
        setSession(updated)
        setSaved(true)
          toast.success('Profile saved')
          navigate('/account',{replace:true})
      }else{
        await api.auth.changePassword({currentPassword:String(form.get('currentPassword')),newPassword:String(form.get('newPassword'))})
        setSession(null)
        navigate('/login',{replace:true})
        toast.success('Password changed. Sign in with your new password.')
      }
    }catch(err){
      setError(err instanceof Error?err.message:'Unable to save changes. Please try again.')
    }finally{setPending(null)}
  }
  const disabled=Boolean(pending)||signingOut
  return <main className="auth-page"><div className="auth-card account-card">
    <span className="eyebrow">Your account</span>
    {pending==='load'?<p>Loading your account…</p>:!user?<><h1>Your account</h1><p>Sign in or create an account to continue.</p><Link className="button button-dark full" to={'/register'+returnQuery}>Create account</Link><Link className="button button-dark full" to={'/login'+returnQuery}>Sign in</Link></>:<>
      {view==='overview'?<><h1>Welcome, {user.name}</h1>
        <nav aria-label="Account management">{[
          ['/account/account-settings','Account settings'],['/account/change-password','Change password'],
          ['/account/orders','My orders'],['/account/invoices','Invoices']
        ].map(([path,label])=><Link className="button button-dark full" key={path} to={path}>{label}</Link>)}</nav></>:
        <><Link to="/account">Back to account</Link><h1>{view==='profile'?'Account settings':'Change password'}</h1></>}
      {view==='profile'&&<form onSubmit={e=>submit(e,'profile')} onChange={()=>setSaved(false)}>
        <label>Full name<input required minLength={2} maxLength={100} name="name" defaultValue={user.name} autoComplete="name"/></label>
        <label>Phone<input type="tel" maxLength={30} name="phone" defaultValue={user.phone} autoComplete="tel"/></label>
        <label>Email address<input value={user.email} readOnly/></label>
        {section==='profile'&&error&&<p role="alert">{error}</p>}
        {saved&&<p role="status">Profile saved.</p>}
        <button disabled={disabled} className="button button-dark full">{pending==='profile'?'Saving…':'Save profile'}</button>
      </form>}
      {view==='password'&&<form onSubmit={e=>submit(e,'password')}>
        <label>Current password<input required name="currentPassword" type="password" autoComplete="current-password"/></label>
        <label>New password (at least 8 characters)<input required name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128}/></label>
        {section==='password'&&error&&<p role="alert">{error}</p>}
        <button disabled={disabled} className="button button-dark full">{pending==='password'?'Changing…':'Change password'}</button>
      </form>}
    </>}
    {user&&view==='overview'&&<SignOutButton className="session-logout full"/>}
  </div></main>
}
function OrdersPage({invoices=false}:{invoices?:boolean}){const [orders,setOrders]=useState<any[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const load=()=>{setLoading(true);api.orders.mine().then(result=>setOrders((result.data as any[])||[])).catch(error=>setError(error instanceof Error?error.message:'Please sign in to view orders')).finally(()=>setLoading(false))};useEffect(load,[]);const cancel=async(orderId:string)=>{try{await api.orders.cancel(orderId,'Customer requested cancellation');toast.success('Order cancelled');load()}catch(error){toast.error(error instanceof Error?error.message:'Unable to cancel order')}};return <main><section className="collection-hero small"><div className="container"><span className="eyebrow">Your account</span><h1>{invoices?'Invoices':'My orders'}</h1><p>Track your Mipri Nature purchases.</p></div></section><section className="section container">{loading?<div className="empty"><p>Loading your orders…</p></div>:error?<div className="empty"><p>{error}</p><Link className="button button-dark" to="/login">Sign in <ArrowRight size={16}/></Link></div>:orders.length===0?<div className="empty"><ShoppingBag size={40}/><h2>No orders yet.</h2><p>Your next botanical ritual is waiting.</p><Link className="button button-dark" to="/collections/beauty">Explore beauty <ArrowRight size={16}/></Link></div>:<div className="orders-list">{orders.map(order=><article className="order-card" key={order._id}><div className="order-card-heading"><div><span className="eyebrow">{order.orderNumber}</span><h2>₹{Number(order.totalAmount).toLocaleString('en-IN')}</h2></div><span className="order-status">{order.orderStatus}</span></div><p>{new Date(order.createdAt).toLocaleDateString('en-IN')} · Payment {order.paymentStatus}</p><p>{order.trackingNumber && <>Tracking number <strong>{order.trackingNumber}</strong> · </>}<Link to={`/account/invoices/${order._id}`}>View invoice</Link></p><div className="order-items">{order.items.map((item:any)=><div key={`${order._id}-${item.product}-${item.variant??""}`}>{item.name} {item.variant} × {item.quantity}
      {!invoices && !['Cancelled','Returned'].includes(order.orderStatus) &&
        (order.paymentStatus==='Paid' || (order.paymentMethod==='cod' && order.orderStatus==='Delivered' && order.paymentStatus==='Pending')) &&
        <PurchaseReview productId={item.product} name={item.name}/>}
    </div>)}</div>{['Pending','Confirmed'].includes(order.orderStatus)&&<button className="button button-outline" onClick={()=>cancel(order._id)}>Cancel order</button>}</article>)}</div>}</section></main>}

export default App

function ProductDetailsWithVariants(){
  const {slug}=useParams()
  const product=products.find((item)=>item.slug===slug)||products[0]
  const [photo,setPhoto]=useState<string>()
  const touch=useRef<number|null>(null)
  const images=[...new Set(product.gallery)]
  const index=Math.max(0,images.indexOf(photo??''))
  const selected=images[index]
  const move=(step:number)=>setPhoto(images[(index+step+images.length)%images.length])
  const [selectedOption,setSelectedOption]=useState<string|undefined>(product.variants[0]?optionName(product.variants[0]):undefined)
  const [qty,setQty]=useState(1)
  const [cart,setCart]=useStored<{id:number;qty:number;variant?:string}[]>('mipri-cart',[])
  const [wish,setWish]=useStored<number[]>('mipri-wishlist',[])
  const currentOption=product.variants.find((option)=>optionName(option)===selectedOption)
  const currentPrice=optionPrice(product,currentOption)
  const wished=wish.includes(product.id)
  const add=()=>{const existing=cart.find((item)=>item.id===product.id&&item.variant===selectedOption);setCart([...cart.filter((item)=>!(item.id===product.id&&item.variant===selectedOption)),{id:product.id,variant:selectedOption,qty:(existing?.qty||0)+qty}]);trackEvent('add_to_cart',{productSlug:product.slug,quantity:qty,value:currentPrice});toast.success('Added to your ritual',{description:product.name})}
  const toggleWishlist=()=>setWish(wished?wish.filter((id)=>id!==product.id):[...wish,product.id])
  useEffect(()=>{setPhoto(undefined);setSelectedOption(product.variants[0]?optionName(product.variants[0]):undefined);setQty(1);trackProductView(undefined,product.slug)},[product.slug,product.image])
  return <main><div className="container product-detail"><section className="gallery" aria-label="Product photos" onKeyDown={e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
  }}>
    <div className="main-image" onTouchStart={e=>{touch.current=e.touches[0].clientX}}
      onTouchEnd={e=>{
        if(touch.current===null)return
        const dx=e.changedTouches[0].clientX-touch.current
        if(Math.abs(dx)>50)move(dx>0?-1:1)
        touch.current=null
      }}>
      <SafeImage key={selected} src={selected} alt={product.name}/>
      {images.length>1&&<>
        <button className="photo-arrow previous" aria-label="Previous photo" onClick={()=>move(-1)}><ChevronRight/></button>
        <button className="photo-arrow next" aria-label="Next photo" onClick={()=>move(1)}><ChevronRight/></button>
        <span className="photo-count" aria-live="polite">{index+1} / {images.length}</span>
      </>}
    </div>
    {images.length>1&&<div className="thumbs">{images.map((image,i)=>
      <button key={image} aria-label={'View photo '+(i+1)} aria-pressed={i===index} className={i===index?'selected':''} onClick={()=>setPhoto(image)}>
        <SafeImage src={image} alt=""/>
      </button>)}</div>}
  </section><div className="detail-copy"><span className="eyebrow">{product.category}</span><h1>{product.name}</h1><div className="detail-rating"><span className="stars">★★★★★</span> {product.rating} · {product.reviews} reviews</div><div className="detail-price"><strong>₹{currentPrice.toLocaleString('en-IN')}</strong>{product.originalPrice>currentPrice&&<del>₹{product.originalPrice.toLocaleString('en-IN')}</del>}</div><p className="lead">{product.description}</p>{product.variants.length>0&&<><div className="detail-rule"/><label>Choose quantity <span>{selectedOption||'Select a size'}</span></label><div className="variants">{product.variants.map((option)=><button className={optionName(option)===selectedOption?'selected':''} onClick={()=>setSelectedOption(optionName(option))} key={optionName(option)}>{optionName(option)}</button>)}</div></>}<div className="buy-row"><div className="quantity"><button onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Decrease quantity"><Minus size={15}/></button><span>{qty}</span><button onClick={()=>setQty(qty+1)} aria-label="Increase quantity"><Plus size={15}/></button></div><button className="button button-dark grow" onClick={add}>Add to cart <ShoppingBag size={17}/></button><button className={wished?'icon-button outline-icon active':'icon-button outline-icon'} onClick={toggleWishlist} aria-label={wished?'Remove product from wishlist':'Save product to wishlist'}><Heart fill={wished?'currentColor':'none'}/></button></div><details open><summary>Benefits & ingredients <ChevronDown size={17}/></summary><p>{product.benefits.join(' · ')}<br/><br/>{product.ingredients}</p></details><details><summary>How to use <ChevronDown size={17}/></summary><p>{product.usage}</p></details></div></div><section className="section container"><SectionTitle eyebrow="You may also like" title="Complete the ritual"/><div className="product-grid">{products.filter((item)=>item.id!==product.id).slice(0,4).map((item)=><ProductCard product={item} key={item.id}/>)}</div></section></main>
}
import { MessageCircle } from 'lucide-react'
import PurchaseReview from './PurchaseReview'
