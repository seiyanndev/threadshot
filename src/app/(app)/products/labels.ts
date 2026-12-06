import type { ImageAngle, ProductCategory } from "@/lib/constants";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  "t-shirt": "T-shirt",
  shirt: "Shirt",
  polo: "Polo",
  jersey: "Jersey",
  hoodie: "Hoodie",
  "zip-hoodie": "Zip hoodie",
  sweater: "Sweater",
  crewneck: "Crewneck",
  cardigan: "Cardigan",
  jacket: "Jacket",
  windbreaker: "Windbreaker",
  coat: "Coat",
  vest: "Vest",
  jeans: "Jeans",
  pants: "Pants",
  shorts: "Shorts",
  skirt: "Skirt",
  dress: "Dress",
  sneakers: "Sneakers",
  shoes: "Shoes",
  boots: "Boots",
  bag: "Bag",
  backpack: "Backpack",
  hat: "Hat",
  accessory: "Accessory",
  other: "Other",
};

/** The picker's groups, in the order a reseller sorts a haul. */
export const CATEGORY_GROUPS: Array<{ label: string; items: ProductCategory[] }> = [
  {
    label: "Tops",
    items: ["t-shirt", "shirt", "polo", "jersey", "hoodie", "zip-hoodie", "sweater", "crewneck", "cardigan"],
  },
  { label: "Outerwear", items: ["jacket", "windbreaker", "coat", "vest"] },
  { label: "Bottoms", items: ["jeans", "pants", "shorts", "skirt"] },
  { label: "Dresses", items: ["dress"] },
  { label: "Shoes", items: ["sneakers", "shoes", "boots"] },
  { label: "Bags", items: ["bag", "backpack"] },
  { label: "Accessories and other", items: ["hat", "accessory", "other"] },
];

export const ANGLE_LABELS: Record<ImageAngle, string> = {
  front: "Front",
  back: "Back",
  side: "Side",
  top: "Top",
  sole: "Sole",
  detail: "Detail",
  tag: "Tag",
  flaw: "Flaw",
};
