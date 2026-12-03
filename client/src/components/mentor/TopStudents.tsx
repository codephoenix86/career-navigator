import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import type { MentorDashboard } from "@/services/mentorPortal.service";

const TopStudents = ({ students, isLoading }: { students: MentorDashboard["topStudents"]; isLoading?: boolean }) => {
  const navigate = useNavigate();

  return (
    <div className="glass-card rounded-lg p-5">
      <h3 className="mb-1 font-semibold text-foreground">Top Performing Students</h3>
      <p className="mb-4 text-xs text-muted-foreground">Average progress across your courses</p>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-8 animate-pulse rounded bg-muted/50" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No course progress yet. Students appear here once they start your modules.
        </p>
      ) : (
        <div className="space-y-3 text-sm">
          {students.map((s, idx) => (
            <div key={s.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">
                  <span className="mr-2 text-muted-foreground">{idx + 1}.</span>
                  {s.name}
                </span>
                <span className="shrink-0 font-semibold text-primary">{s.progress}%</span>
              </div>
              <Progress value={s.progress} className="h-1.5" />
            </div>
          ))}
        </div>
      )}

      <Button variant="outline" className="mt-4 w-full" onClick={() => navigate("/mentor/students")}>
        View Students
      </Button>
    </div>
  );
};

export default TopStudents;
