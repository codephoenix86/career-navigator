import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type FunnelStage = { stage: string; count: number; rate: number };

const STAGE_COLORS = ["hsl(217, 71%, 53%)", "hsl(199, 80%, 48%)", "hsl(162, 72%, 40%)", "hsl(142, 64%, 34%)"];

const HiringFunnelChart = ({ funnel }: { funnel: FunnelStage[] }) => {
  const total = funnel[0]?.count ?? 0;
  const data = funnel.map((f) => ({ ...f, label: `${f.count} · ${f.rate}%` }));

  return (
    <div className="glass-card rounded-lg p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h3 className="font-semibold text-foreground">Hiring Funnel</h3>
        <span className="text-xs text-muted-foreground">Share of all applicants reaching each stage</span>
      </div>
      {total === 0 ? (
        <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
          No applications yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 56, top: 4, bottom: 4 }}>
            <XAxis type="number" hide domain={[0, total]} />
            <YAxis
              type="category"
              dataKey="stage"
              width={84}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
            />
            <Tooltip
              cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
              formatter={(value: number, _n, item) => [`${value} (${(item.payload as FunnelStage).rate}%)`, "Candidates"]}
            />
            <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={28}>
              {funnel.map((_, i) => (
                <Cell key={i} fill={STAGE_COLORS[i % STAGE_COLORS.length]} />
              ))}
              <LabelList
                dataKey="label"
                position="right"
                style={{ fontSize: 12, fill: "hsl(var(--foreground))" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

export default HiringFunnelChart;
