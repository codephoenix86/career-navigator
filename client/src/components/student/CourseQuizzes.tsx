import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { quizService } from "@/services/quiz.service";
import { CheckCircle2, ClipboardCheck, Hourglass } from "lucide-react";

/** Published quizzes for an enrolled course, with the student's standing on each. */
const CourseQuizzes = ({ courseId }: { courseId: string }) => {
  const { data } = useQuery({
    queryKey: ["student", "course-quizzes", courseId],
    queryFn: () => quizService.listForCourse(courseId),
  });

  if (!data || data.length === 0) return null;

  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 font-display font-semibold text-foreground">
        <ClipboardCheck className="h-4 w-4 text-primary" /> Quizzes
      </h3>
      <ul className="space-y-2">
        {data.map((q) => {
          const left = q.maxAttempts - q.attemptsUsed;
          const status = q.passed ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Passed · best {q.bestScore}%
            </span>
          ) : q.pendingReview ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-300">
              <Hourglass className="h-3.5 w-3.5" /> Waiting for mentor to grade
            </span>
          ) : q.attemptsUsed > 0 ? (
            <span className="text-xs text-muted-foreground">
              Best {q.bestScore}% · pass mark {q.passingScore}%
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Not attempted · pass mark {q.passingScore}%</span>
          );
          return (
            <li key={q.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">{q.title}</p>
                <p className="text-xs text-muted-foreground">
                  {q.questionCount} questions · {q.totalPoints} pts · {left} of {q.maxAttempts} attempts left
                </p>
                <div className="mt-1">{status}</div>
              </div>
              <Button asChild size="sm" variant={q.attemptsUsed === 0 ? "default" : "outline"}>
                <Link to={`/student/courses/${courseId}/quizzes/${q.id}`}>
                  {q.attemptsUsed === 0 ? "Start quiz" : left > 0 && !q.passed ? "Retake / review" : "Review"}
                </Link>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default CourseQuizzes;
