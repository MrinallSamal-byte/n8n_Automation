import { AppShell } from "@/components/app-shell";
import { BuilderConsole } from "@/components/builder-console";
import { SectionHeader } from "@/components/section-header";

export default function BuilderPage() {
  return (
    <AppShell currentPath="/builder">
      <SectionHeader
        eyebrow="Builder"
        title="Natural-language automation builder"
        description="Multi-agent intake, clarification, planning, integration selection, graph assembly, and safety review."
        badge="Dry-run first"
      />
      <BuilderConsole />
    </AppShell>
  );
}

