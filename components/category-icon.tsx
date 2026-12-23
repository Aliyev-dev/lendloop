import {
  Leaf,
  Package,
  Tent,
  Utensils,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/convex/validators";

const ICONS: Record<Category, LucideIcon> = {
  "power tools": Zap,
  "hand tools": Wrench,
  garden: Leaf,
  kitchen: Utensils,
  camping: Tent,
  other: Package,
};

export function CategoryIcon({ category }: { category: Category }) {
  const Icon = ICONS[category];
  return (
    <span className="bg-sunken text-muted rounded-control grid size-10 shrink-0 place-items-center">
      <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
    </span>
  );
}
