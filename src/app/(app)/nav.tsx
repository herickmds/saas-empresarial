"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Building2, LayoutDashboard, Package, Receipt, Users } from "lucide-react";
import { cn } from "@/components/ui";

const icons = { dashboard: LayoutDashboard, pedidos: Receipt, clientes: Building2, produtos: Package, usuarios: Users, docs: BookOpen };

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof icons;
}

export function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((item) => {
        const Icon = icons[item.icon];
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-brand/8 text-brand" : "text-muted hover:bg-paper hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
