import Link from "next/link";
import { Activity, Bell, Blocks, Bot, Cable, FileCode2, HelpCircle, Settings2, ShieldCheck, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: Activity },
  { href: "/projects", label: "Projects", icon: Blocks },
  { href: "/builder", label: "Builder", icon: Bot },
  { href: "/clarifications", label: "Clarifications", icon: HelpCircle },
  { href: "/integrations", label: "Integrations", icon: Cable },
  { href: "/dry-run", label: "Dry Run", icon: Workflow },
  { href: "/executions", label: "Executions", icon: FileCode2 },
  { href: "/approvals", label: "Approvals", icon: ShieldCheck },
  { href: "/audit", label: "Audit", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings2 }
];

export function AppShell({ children, currentPath }: { children: React.ReactNode; currentPath?: string }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen w-full max-w-[1500px] grid-cols-1 gap-6 px-4 py-4 lg:grid-cols-[280px_1fr] lg:px-8">
        <aside className="rounded-[36px] border border-line bg-panel/95 p-6 shadow-panel">
          <div className="mb-10 space-y-3">
            <p className="text-xs uppercase tracking-[0.32em] text-muted">DigitalOcean First</p>
            <h1 className="text-2xl font-semibold leading-tight text-ink">Automation control plane</h1>
            <p className="text-sm text-muted">
              Multi-agent planning, typed workflow execution, approvals, n8n integrations, and cloud-safe artifacts.
            </p>
          </div>
          <nav className="space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentPath?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition",
                    active ? "border-accent bg-accent text-white" : "border-transparent bg-transparent text-muted hover:border-line hover:bg-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="space-y-6">{children}</main>
      </div>
    </div>
  );
}
