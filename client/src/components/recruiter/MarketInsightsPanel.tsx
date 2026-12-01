import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Minus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  recruiterPortalService,
  type RecruiterMarketInsightsResponse,
} from "@/services/recruiterPortal.service";

function TrendIcon({ trend }: { trend: "up" | "stable" | "down" }) {
  if (trend === "up") {
    return <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />;
  }
  if (trend === "down") {
    return <TrendingDown className="h-3.5 w-3.5 text-destructive" />;
  }
  return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
}

export default function MarketInsightsPanel() {
  const [data, setData] = useState<RecruiterMarketInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        setLoading(true);
        setError(null);
        const res = await recruiterPortalService.getMarketInsights();
        setData(res);
      } catch (err) {
        console.error("Failed to load market insights:", err);
        setError("Unable to load market skill insights.");
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  if (loading) {
    return (
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card p-5" />
    );
  }

  if (error || !data) {
    return (
      <section className="rounded-xl border border-border bg-card p-5 space-y-2">
        <h3 className="font-display font-semibold text-foreground flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          Market Skill Demand Insights
        </h3>
        <p className="text-sm text-muted-foreground">
          {error ?? "No market insights available."}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="font-display font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Market Skill Demand Insights
          </h3>
          <p className="text-xs text-muted-foreground">
            Benchmarking your {data.recruiterActiveJobsCount} active posting
            {data.recruiterActiveJobsCount === 1 ? "" : "s"} against{" "}
            {data.totalActiveJobsAnalyzed} live listings
          </p>
        </div>

        <Badge variant="outline" className="text-xs">
          {data.alignmentScore}% Market Aligned
        </Badge>
      </div>

      {data.topSkills.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Not enough active job listings yet to compute market skill trends.
        </p>
      ) : (
        <div className="space-y-3">
          {data.topSkills.map((item) => {
            const demandPct = Math.round(item.demandScore * 100);
            return (
              <div key={item.skill} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-foreground truncate">
                      {item.skill}
                    </span>
                    <TrendIcon trend={item.trend} />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.inRecruiterJobs ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px]"
                      >
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        In your jobs ({item.recruiterJobCount})
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-[11px] text-muted-foreground"
                      >
                        Not in your jobs
                      </Badge>
                    )}
                    <span className="w-10 text-right text-xs font-medium text-muted-foreground">
                      {demandPct}%
                    </span>
                  </div>
                </div>
                <Progress value={demandPct} className="h-1.5" />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
