import { Types } from "mongoose";
import { Course } from "../models/course.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { User } from "../models/user.model.js";
import { AppError } from "./auth.service.js";
import { notificationService } from "./notification.service.js";

export interface CatalogListQuery {
  keyword?: string | undefined;
  category?: string | undefined;
  page: number;
  limit: number;
}

type ModuleLike = { _id?: Types.ObjectId; order: number; isRequired?: boolean };

/**
 * Progress is measured against the course's *current* modules, so modules a
 * mentor adds after enrollment count and removed modules don't.
 */
function progressFor(
  modules: ModuleLike[],
  moduleProgress: Array<{ moduleId: Types.ObjectId; completed: boolean }>,
) {
  const ids = new Set(modules.flatMap((m) => (m._id ? [m._id.toString()] : [])));
  // Optional modules can be ticked off but don't count toward completion.
  const requiredIds = new Set(
    modules.flatMap((m) => (m._id && (m.isRequired ?? true) ? [m._id.toString()] : [])),
  );
  const completedIds = moduleProgress
    .filter((mp) => mp.completed && ids.has(mp.moduleId.toString()))
    .map((mp) => mp.moduleId.toString());
  const completedRequired = completedIds.filter((id) => requiredIds.has(id)).length;
  const total = requiredIds.size;
  return {
    completedIds,
    completedModules: completedRequired,
    totalModules: total,
    progress: total === 0 ? 0 : Math.round((completedRequired / total) * 100),
  };
}

class StudentCourseService {
  async listCatalog(studentId: string, query: CatalogListQuery) {

    const filter: Record<string, unknown> = { isPublished: true };

    if (query.category && query.category !== "all") {
      const esc = query.category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.category = new RegExp(esc, "i");
    }

    if (query.keyword?.trim()) {
      const kw = query.keyword.trim();
      const re = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { title: re },
        { description: re },
        { shortDescription: re },
        { skills: re },
        { category: re },
      ];
    }

    const skip = (query.page - 1) * query.limit;
    const [courses, total] = await Promise.all([
      Course.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Course.countDocuments(filter),
    ]);

    const courseIds = courses.map((c) => c._id);
    const enrolledRows =
      courseIds.length === 0
        ? []
        : await Enrollment.find({
            studentId: new Types.ObjectId(studentId),
            courseId: { $in: courseIds },
            status: { $ne: "dropped" },
          })
            .select("courseId")
            .lean();

    const enrolledSet = new Set(
      enrolledRows.map((e) => e.courseId.toString()),
    );

    const items = courses.map((c) => ({
      id: c._id.toString(),
      title: c.title,
      shortDescription: c.shortDescription,
      level: c.level,
      duration: c.duration,
      category: c.category,
      skills: c.skills,
      thumbnailUrl: c.thumbnailUrl,
      enrollmentCount: c.enrollmentCount,
      pricing: {
        amount: c.pricing.amount,
        currency: c.pricing.currency,
        discountedAmount: c.pricing.discountedAmount,
      },
      enrolled: enrolledSet.has(c._id.toString()),
    }));

    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      courses: items,
      total,
      page: query.page,
      totalPages,
    };
  }

  async getCatalogCourse(studentId: string, courseId: string) {

    if (!Types.ObjectId.isValid(courseId)) {
      throw new AppError(400, "Invalid course id");
    }

    const course = await Course.findOne({
      _id: courseId,
      isPublished: true,
    }).lean();

    if (!course) {
      throw new AppError(404, "Course not found");
    }

    const enrollment = await Enrollment.findOne({
      studentId,
      courseId,
      status: { $ne: "dropped" },
    }).lean();

    const mentor = await User.findById(course.mentorId).select("name").lean();
    const progress = enrollment
      ? progressFor(course.modules as unknown as ModuleLike[], enrollment.moduleProgress ?? [])
      : null;

    return {
      course: {
        id: course._id.toString(),
        title: course.title,
        description: course.description,
        shortDescription: course.shortDescription,
        level: course.level,
        duration: course.duration,
        category: course.category,
        skills: course.skills,
        thumbnailUrl: course.thumbnailUrl,
        previewVideoUrl: course.previewVideoUrl,
        modules: course.modules.map((m) => {
          const id = (m as { _id?: Types.ObjectId })._id?.toString();
          // Lesson content is only for enrolled students (or free preview modules).
          const unlocked = Boolean(enrollment) || m.isFree;
          return {
            id,
            title: m.title,
            description: m.description,
            duration: m.duration,
            contentType: m.contentType,
            contentUrl: unlocked ? m.contentUrl : null,
            body: unlocked ? ((m as { body?: string }).body ?? "") : "",
            isRequired: (m as { isRequired?: boolean }).isRequired ?? true,
            locked: !unlocked,
            completed: id ? progress?.completedIds.includes(id) ?? false : false,
            isFree: m.isFree,
            order: m.order,
          };
        }),
        pricing: {
          amount: course.pricing.amount,
          currency: course.pricing.currency,
          discountPercent: course.pricing.discountPercent,
          discountedAmount: course.pricing.discountedAmount,
        },
        enrollmentCount: course.enrollmentCount,
        mentorName: mentor?.name ?? "Instructor",
      },
      enrolled: Boolean(enrollment),
      enrollment: enrollment
        ? {
            id: enrollment._id.toString(),
            progress: progress?.progress ?? 0,
            completedModules: progress?.completedModules ?? 0,
            totalModules: progress?.totalModules ?? course.modules.length,
            status: enrollment.status,
            completedAt: enrollment.completedAt ?? null,
          }
        : null,
    };
  }

  async enroll(studentId: string, courseId: string) {

    if (!Types.ObjectId.isValid(courseId)) {
      throw new AppError(400, "Invalid course id");
    }

    const course = await Course.findById(courseId);
    if (!course || !course.isPublished) {
      throw new AppError(404, "Course not found");
    }

    const existing = await Enrollment.findOne({ studentId, courseId });

    if (existing) {
      if (existing.status === "active" || existing.status === "completed") {
        throw new AppError(400, "Already enrolled in this course");
      }
      if (existing.status === "dropped") {
        existing.status = "active";
        existing.enrolledAt = new Date();
        existing.lastAccessedAt = new Date();
        await existing.save();
        await Course.updateOne(
          { _id: course._id },
          { $inc: { enrollmentCount: 1 } },
        );

        const student = await User.findById(studentId).select("name").lean();
        await notificationService.create({
          userId: studentId,
          title: "Enrollment confirmed",
          message: `You re-enrolled in ${course.title}.`,
          type: "course_enrolled",
          link: `/student/courses/${courseId}`,
        });
        await notificationService.create({
          userId: course.mentorId,
          title: "Student re-enrolled",
          message: `${student?.name ?? "A student"} re-enrolled in ${course.title}.`,
          type: "course_enrolled",
          metadata: { courseId },
        });

        return { enrollmentId: existing._id.toString() };
      }
    }

    const moduleProgress = course.modules.map((m) => {
      const sub = m as unknown as { _id?: Types.ObjectId };
      if (!sub._id) {
        throw new AppError(500, "Course modules are missing ids");
      }
      return {
        moduleId: sub._id,
        completed: false,
        completedAt: null,
        timeSpent: 0,
      };
    });

    const isFree = course.pricing.amount === 0;

    const created = await Enrollment.create({
      studentId,
      courseId: course._id,
      mentorId: course.mentorId,
      moduleProgress,
      paymentStatus: isFree ? "free" : "pending",
      paymentAmount: isFree ? 0 : course.pricing.discountedAmount,
      status: "active",
    });

    await Course.updateOne(
      { _id: course._id },
      { $inc: { enrollmentCount: 1 } },
    );

    const student = await User.findById(studentId).select("name").lean();
    await notificationService.create({
      userId: studentId,
      title: "Enrollment confirmed",
      message: `You enrolled in ${course.title}.`,
      type: "course_enrolled",
      link: `/student/courses/${courseId}`,
    });
    await notificationService.create({
      userId: course.mentorId,
      title: "New enrollment",
      message: `${student?.name ?? "A student"} enrolled in ${course.title}.`,
      type: "course_enrolled",
      metadata: { courseId },
    });

    return { enrollmentId: created._id.toString() };
  }

  /**
   * Mark one module complete or incomplete (STU-16). Recomputes progress against
   * the course's current modules; reaching 100% completes the enrollment, and
   * un-completing a module re-opens it.
   */
  async setModuleCompletion(
    studentId: string,
    courseId: string,
    moduleId: string,
    completed: boolean,
  ) {
    if (!Types.ObjectId.isValid(courseId) || !Types.ObjectId.isValid(moduleId)) {
      throw new AppError(404, "Module not found");
    }

    const [course, enrollment] = await Promise.all([
      Course.findOne({ _id: courseId, isPublished: true }).select("title modules mentorId"),
      Enrollment.findOne({ studentId, courseId, status: { $in: ["active", "completed"] } }),
    ]);
    if (!course) throw new AppError(404, "Course not found");
    if (!enrollment) throw new AppError(403, "Enroll in this course to track progress");

    const moduleExists = course.modules.some(
      (m) => (m as unknown as ModuleLike)._id?.toString() === moduleId,
    );
    if (!moduleExists) throw new AppError(404, "Module not found");

    const now = new Date();
    const entry = enrollment.moduleProgress.find((mp) => mp.moduleId.toString() === moduleId);
    if (entry) {
      entry.completed = completed;
      entry.completedAt = completed ? now : null;
    } else {
      enrollment.moduleProgress.push({
        moduleId: new Types.ObjectId(moduleId),
        completed,
        completedAt: completed ? now : null,
        timeSpent: 0,
      });
    }

    const p = progressFor(course.modules as unknown as ModuleLike[], enrollment.moduleProgress);
    const wasCompleted = enrollment.status === "completed";
    const nowCompleted = p.totalModules > 0 && p.completedModules === p.totalModules;

    enrollment.lastAccessedAt = now;
    enrollment.markModified("moduleProgress");
    enrollment.status = nowCompleted ? "completed" : "active";
    enrollment.isCompleted = nowCompleted;
    enrollment.completedAt = nowCompleted ? (enrollment.completedAt ?? now) : null;
    await enrollment.save();
    // The pre-save hook recomputes progress from stored entries; store the
    // authoritative value measured against current modules.
    if (enrollment.progress !== p.progress) {
      await Enrollment.updateOne({ _id: enrollment._id }, { progress: p.progress });
    }

    if (nowCompleted && !wasCompleted) {
      await Course.updateOne({ _id: course._id }, { $inc: { completionCount: 1 } });
      await notificationService.create({
        userId: studentId,
        title: "Course completed",
        message: `You completed every module of ${course.title}. Nice work!`,
        type: "course_update",
        link: `/student/courses/${courseId}`,
      });
    } else if (!nowCompleted && wasCompleted) {
      await Course.updateOne(
        { _id: course._id, completionCount: { $gt: 0 } },
        { $inc: { completionCount: -1 } },
      );
    }

    return {
      moduleId,
      completed,
      progress: p.progress,
      completedModules: p.completedModules,
      totalModules: p.totalModules,
      status: enrollment.status,
    };
  }

  async dropEnrollment(studentId: string, courseId: string) {
    if (!Types.ObjectId.isValid(courseId)) {
      throw new AppError(400, "Invalid course id");
    }

    const enrollment = await Enrollment.findOne({ studentId, courseId });
    if (!enrollment || enrollment.status === "dropped") {
      throw new AppError(404, "Enrollment not found");
    }

    if (enrollment.status === "completed") {
      throw new AppError(400, "Cannot leave a completed course");
    }

    enrollment.status = "dropped";
    await enrollment.save();

    const course = await Course.findById(courseId);
    if (course && course.enrollmentCount > 0) {
      course.enrollmentCount -= 1;
      await course.save();
    }
  }

  async listMyEnrollments(studentId: string) {

    const rows = await Enrollment.find({
      studentId,
      status: { $in: ["active", "completed"] },
    })
      .sort({ enrolledAt: -1 })
      .lean();

    const courseIds = rows.map((r) => r.courseId);
    const courses = await Course.find({ _id: { $in: courseIds } })
      .select(
        "title shortDescription level duration category skills thumbnailUrl modules",
      )
      .lean();
    const byId = new Map(courses.map((c) => [c._id.toString(), c]));

    return {
      enrollments: rows.map((e) => {
        const c = byId.get(e.courseId.toString());
        return {
          id: e._id.toString(),
          courseId: e.courseId.toString(),
          title: c?.title ?? "Course",
          shortDescription: c?.shortDescription ?? "",
          level: c?.level ?? "Beginner",
          duration: c?.duration ?? "",
          category: c?.category ?? "",
          skills: c?.skills ?? [],
          thumbnailUrl: c?.thumbnailUrl ?? null,
          ...(() => {
            const p = progressFor(
              (c?.modules ?? []) as unknown as ModuleLike[],
              e.moduleProgress ?? [],
            );
            const next = [...((c?.modules ?? []) as unknown as Array<ModuleLike & { title: string }>)]
              .sort((a, b) => a.order - b.order)
              .find((m) => m._id && !p.completedIds.includes(m._id.toString()));
            return {
              progress: p.progress,
              completedModules: p.completedModules,
              totalModules: p.totalModules,
              nextModuleTitle: next?.title ?? null,
            };
          })(),
          status: e.status,
          enrolledAt: e.enrolledAt,
          lastAccessedAt: e.lastAccessedAt ?? null,
        };
      }),
    };
  }
}

export const studentCourseService = new StudentCourseService();
