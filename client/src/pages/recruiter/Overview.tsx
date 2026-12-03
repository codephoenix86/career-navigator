import { LayoutList, UserSearch, ClipboardCheck, CalendarClock, ArrowUpRight } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import StatsCard from "@/components/StatsCard";
import ApplicantStatusChart from "@/components/recruiter/ApplicantStatusChart";
import HiringFunnelChart from "@/components/recruiter/HiringFunnelChart";
import MarketInsightsPanel from "@/components/recruiter/MarketInsightsPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { recruiterPortalService } from "@/services/recruiterPortal.service";
import type { StatusPieItem } from "@/types/recruiter.types";
import { STATUS_COLORS } from "@/constants/recruiter.constants";

const STATUS_LABEL: Record<string, string> = {
  active: "Live",
  draft: "Draft",
  closed: "Closed",
  expired: "Expired",
  archived: "Archived",
};

const Overview = () => {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["recruiter", "dashboard"],
    queryFn: recruiterPortalService.getDashboard,
  });

  const stats = data?.recruiter;
  const trends = data?.trends;

  const chartData: StatusPieItem[] = useMemo(
    () =>
      (data?.statusBreakdown ?? []).map((d) => ({
        name: d.name,
        value: d.value,
        color: STATUS_COLORS[d.name] ?? "hsl(var(--muted-foreground))",
      })),
    [data],
  );

  const applicantsTrend = (() => {
    if (!trends) return undefined;
    const base = `${trends.applicationsLast7} in the last 7 days`;
    if (trends.deltaPct === null) return base;
    const sign = trends.deltaPct > 0 ? "+" : "";
    return `${base} (${sign}${trends.deltaPct}% vs prior week)`;
  })();

  const value = (n: number | undefined) => (isLoading ? "…" : (n ?? 0));

  if (isError) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm">
        <p className="text-muted-foreground">Couldn't load your dashboard.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Active Listings"
          value={value(stats?.activeListings)}
          icon={<LayoutList className="h-4 w-4 stroke-[1.65]" />}
          trend="Live and accepting applications"
        />
        <StatsCard
          title="Total Applicants"
          value={value(stats?.totalApplicants)}
          icon={<UserSearch className="h-4 w-4 stroke-[1.65]" />}
          trend={applicantsTrend}
        />
        <StatsCard
          title="Shortlisted"
          value={value(stats?.shortlisted)}
          icon={<ClipboardCheck className="h-4 w-4 stroke-[1.65]" />}
          trend="Waiting for your next step"
        />
        <StatsCard
          title="Interviews"
          value={value(stats?.interviewsScheduled)}
          icon={<CalendarClock className="h-4 w-4 stroke-[1.65]" />}
          trend={trends ? `${trends.upcomingInterviews} upcoming` : undefined}
        />
      </div>

      {trends && trends.daily.some((d) => d.count > 0) && (
        <div className="glass-card rounded-lg p-5">
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="font-semibold text-foreground">Applications, last 14 days</h3>
            <span className="text-xs text-muted-foreground">
              {trends.applicationsLast7 + trends.applicationsPrev7} total
            </span>
          </div>
          <ResponsiveContainer width="100%" height={90}>
            <AreaChart data={trends.daily} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="appsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(217, 71%, 53%)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="hsl(217, 71%, 53%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Tooltip
                formatter={(v: number) => [v, "Applications"]}
                labelFormatter={(_, p) =>
                  p?.[0]
                    ? new Date(`${(p[0].payload as { date: string }).date}T00:00:00`).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                      })
                    : ""
                }
              />
              <Area type="monotone" dataKey="count" stroke="hsl(217, 71%, 53%)" strokeWidth={2} fill="url(#appsFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {isLoading ? (
          <>
            <div className="h-80 animate-pulse rounded-xl border border-border bg-card" />
            <div className="h-80 animate-pulse rounded-xl border border-border bg-card" />
          </>
        ) : (
          <>
            <HiringFunnelChart funnel={data?.funnel ?? []} />
            <ApplicantStatusChart data={chartData} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-lg p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Top Listings</h3>
            <Button asChild size="sm" variant="ghost">
              <Link to="/recruiter/listings">All listings</Link>
            </Button>
          </div>
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-lg bg-muted/40" />
          ) : (data?.topJobs.length ?? 0) === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No applications on your listings yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="pb-2 font-medium">Listing</th>
                  <th className="pb-2 text-right font-medium">Applicants</th>
                  <th className="pb-2 text-right font-medium">Shortlisted+</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {data!.topJobs.map((j) => (
                  <tr key={j.id} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5 pr-2">
                      <span className="font-medium text-foreground">{j.title}</span>
                      <Badge variant="outline" className="ml-2 text-[10px] uppercase">
                        {STATUS_LABEL[j.status] ?? j.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{j.applicants}</td>
                    <td className="py-2.5 text-right tabular-nums">{j.shortlisted}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <Link
                        to={`/recruiter/applicants?jobId=${j.id}`}
                        className="inline-flex items-center text-primary hover:underline"
                        aria-label={`View applicants for ${j.title}`}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <MarketInsightsPanel />
      </div>
    </div>
  );
};

export default Overview;
