import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { StatusPieItem } from "@/types/recruiter.types";

type ApplicantStatusChartProps = {
  data?: StatusPieItem[];
};

const ApplicantStatusChart = ({ data }: ApplicantStatusChartProps) => {
  const chartData = (data ?? []).filter((d) => d.value > 0);
  return (
    <div className="glass-card rounded-lg p-5">
      <h3 className="font-semibold text-foreground mb-4">
        Applicant Status Distribution
      </h3>
      {chartData.length === 0 ? (
        <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
          No applications yet
        </div>
      ) : (
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={100}
            dataKey="value"
            label={({ name, value }) => `${name}: ${value}`}
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      )}
    </div>
  );
};

export default ApplicantStatusChart;
