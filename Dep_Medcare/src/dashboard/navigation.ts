import { CalendarDays, FileText, LayoutDashboard, Receipt, Users, type LucideIcon } from 'lucide-react';
import { z } from 'zod';
import navbarData from './navbar.json';

// Navigation is data. To add a menu item or sub item, edit navbar.json only.
// The "icon" value must be one of the keys in ICONS below (unknown names fall back to FileText).

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  CalendarDays,
  Receipt,
  FileText,
};

const NavChildSchema = z.object({
  label: z.string(),
  to: z.string(),
  end: z.boolean().optional(),
});

const NavItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  to: z.string(),
  end: z.boolean().optional(),
  icon: z.string(),
  children: z.array(NavChildSchema),
});

const NavbarSchema = z.object({ items: z.array(NavItemSchema) });

export type NavChild = z.infer<typeof NavChildSchema>;

export interface NavItem {
  id: string;
  label: string;
  to: string;
  end: boolean;
  icon: LucideIcon;
  children: NavChild[];
}

// Validated once at startup, so a bad edit to navbar.json fails loudly instead of rendering broken links.
const parsed = NavbarSchema.parse(navbarData);

export const NAV_ITEMS: NavItem[] = parsed.items.map((item) => ({
  id: item.id,
  label: item.label,
  to: item.to,
  end: item.end ?? false,
  icon: ICONS[item.icon] ?? FileText,
  children: item.children,
}));

export function findNavItem(id: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.id === id);
}
