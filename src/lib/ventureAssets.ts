import coffeeShopImg from '../assets/images/coffee-shop.jpg';
import restaurantImg from '../assets/images/restaurant.jpg';
import retailImg from '../assets/images/retail.jpg';
import fitnessImg from '../assets/images/fitness.jpg';
import ecommerceImg from '../assets/images/ecommerce.jpg';
import workspaceImg from '../assets/images/workspace.jpg';
import digitalTwinCafeImg from '../assets/images/digital-twin-cafe.jpg';
import growthSummitImg from '../assets/images/growth-summit.jpg';
import type { BusinessType } from '../types/nexora';

export const VENTURE_IMAGES = {
  coffeeShop: coffeeShopImg,
  restaurant: restaurantImg,
  retail: retailImg,
  fitness: fitnessImg,
  ecommerce: ecommerceImg,
  workspace: workspaceImg,
  digitalTwinCafe: digitalTwinCafeImg,
  growthSummit: growthSummitImg,
} as const;

/**
 * Resolves a matching local Luxury Burgundy editorial photograph for any venture
 * industry, sector, title, or business type (supports English & Arabic keywords).
 */
export function resolveVentureImage(hint: {
  industry?: string;
  sector?: string;
  title?: string;
  businessType?: BusinessType;
}): string {
  const combined = `${hint.industry ?? ''} ${hint.sector ?? ''} ${hint.title ?? ''}`.toLowerCase();

  if (/(coffee|cafe|café|espresso|brew|beverage|قهوة|كافيه|إسبريسو)/.test(combined)) {
    return coffeeShopImg;
  }
  if (/(restaurant|food|meal|kitchen|bistro|nutrition|bakery|مطعم|طعام|وجبات|مطبخ|تغذية)/.test(combined)) {
    return restaurantImg;
  }
  if (/(fitness|gym|wellness|sport|health|pilates|لياقة|جيم|صحة|رياضة)/.test(combined)) {
    return fitnessImg;
  }
  if (/(retail|boutique|store|fashion|apparel|shop|تجارة|تجزئة|متجر|بوتيك)/.test(combined)) {
    return retailImg;
  }
  if (/(e-?commerce|content|digital|social|retainer|studio|tech|saas|software|تجارة إلكترونية|رقمي|محتوى|إلكترون|تقنية)/.test(combined)) {
    return ecommerceImg;
  }
  if (hint.businessType === 'Online') {
    return ecommerceImg;
  }
  if (hint.businessType === 'Physical') {
    return retailImg;
  }
  return workspaceImg;
}
