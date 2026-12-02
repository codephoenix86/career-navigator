import { Link } from "react-router-dom";
import { ArrowRight, Clock, GraduationCap } from "lucide-react";
import type { StudentCourse } from "@/services/studentPortal.service";

interface RecommendedCourseCardProps {
  course: StudentCourse;
}

const RecommendedCourseCard = ({ course }: RecommendedCourseCardProps) => {
  const matched = new Set(course.matchedSkills.map((s) => s.toLowerCase()));
  const skills = [...course.skills].sort(
    (a, b) => Number(matched.has(b.toLowerCase())) - Number(matched.has(a.toLowerCase())),
  );

  return (
    <Link
      to={`/student/courses/${course.id}`}
      className="glass-card group flex flex-col rounded-xl p-4 transition-colors hover:border-primary/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {course.category}
          </p>
          <h4 className="mt-1 font-medium leading-snug text-foreground group-hover:text-primary">
            {course.title}
          </h4>
        </div>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <GraduationCap className="h-3.5 w-3.5" />
          {course.level}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {course.duration}
        </span>
        {course.instructor && <span>by {course.instructor}</span>}
      </div>

      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((skill) => (
            <span
              key={skill}
              className={
                matched.has(skill.toLowerCase())
                  ? "rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                  : "rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
              }
            >
              {skill}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
};

export default RecommendedCourseCard;
