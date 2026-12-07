import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions";
import { requireActor } from "@/lib/auth";
import { can, roleLabels } from "@/domain/permissions";
import { Nav, type NavItem } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const actor = await requireActor();

  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/pedidos", label: "Pedidos", icon: "pedidos" },
    { href: "/clientes", label: "Clientes", icon: "clientes" },
    { href: "/produtos", label: "Produtos", icon: "produtos" },
    ...(can(actor, "usuarios:gerenciar") ? [{ href: "/usuarios", label: "Usuários", icon: "usuarios" } as const] : []),
    { href: "/docs", label: "API", icon: "docs" },
  ];

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-5 lg:py-5">
          <Link href="/dashboard" className="text-[15px] font-semibold tracking-tight text-ink">
            Gestor <span className="text-brand">B2B</span>
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <button type="submit" className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sair
            </button>
          </form>
        </div>
        <div className="px-2 pb-2 lg:flex-1 lg:px-3">
          <Nav items={items} />
        </div>
        <div className="hidden border-t border-line px-5 py-4 lg:block">
          <p className="truncate text-sm font-medium text-ink">{actor.name}</p>
          <p className="text-[13px] text-muted">{roleLabels[actor.role]}</p>
          <form action={logoutAction} className="mt-3">
            <button type="submit" className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sair
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">
          <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-inset ring-amber-200 lg:hidden">
            {actor.name} · {roleLabels[actor.role]}
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
