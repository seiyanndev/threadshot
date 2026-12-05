import type { ImageAngle, ProductCategory } from "@/lib/constants";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  hoodie: "Hoodie",
  "zip-hoodie": "Zip hoodie",
  sweater: "Sweater",
  crewneck: "Crewneck",
  windbreaker: "Windbreaker",
  jacket: "Jacket",
  other: "Other",
};

export const ANGLE_LABELS: Record<ImageAngle, string> = {
  front: "Front",
  back: "Back",
  side: "Side",
  detail: "Detail",
};
