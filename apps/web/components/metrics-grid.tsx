import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export function MetricsGrid({
  items
}: {
  items: Array<{
    label: string;
    value: number | string;
    detail: string;
  }>;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardDescription>{item.label}</CardDescription>
          <CardTitle className="mt-4 text-4xl">{item.value}</CardTitle>
          <p className="mt-3 text-sm text-muted">{item.detail}</p>
        </Card>
      ))}
    </div>
  );
}

