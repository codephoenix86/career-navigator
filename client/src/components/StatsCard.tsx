import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  className?: string;
}

const StatsCard = ({ title, value, icon, trend, className }: StatsCardProps) => (
  <div className={cn("glass-card rounded-xl p-5", className)}>
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-muted-foreground">{title}</span>
      <div className="rounded-lg bg-primary/10 p-2 text-primary">{icon}</div>
    </div>
    <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight text-foreground">
      {value}
    </p>
    {trend && <p className="mt-1 text-xs text-muted-foreground">{trend}</p>}
  </div>
);

export default StatsCard;
