import api from "@/lib/axios";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PlatformCourseCard {
  id: string;
  title: string;
  shortDescription: string;
  level: string;
  duration: string;
  category: string;
  skills: string[];
  thumbnailUrl: string | null;
  enrollmentCount: number;
  pricing: {
    amount: number;
    currency: string;
    discountedAmount: number;
  };
  enrolled: boolean;
}

export interface PlatformCourseModule {
  id?: string;
  title: string;
  description: string;
  duration: string;
  contentType: "video" | "pdf" | "notes" | "link";
  /** Null when locked (not enrolled and not a free preview) or when there is no file/link. */
  contentUrl: string | null;
  /** Lesson text for reading modules (empty when locked). */
  body?: string;
  isRequired?: boolean;
  locked: boolean;
  completed: boolean;
  isFree: boolean;
  order: number;
}

export interface CourseEnrollmentState {
  id: string;
  progress: number;
  completedModules: number;
  totalModules: number;
  status: "active" | "completed" | string;
  completedAt: string | null;
}

export interface ModuleCompletionResult {
  moduleId: string;
  completed: boolean;
  progress: number;
  completedModules: number;
  totalModules: number;
  status: string;
}

export interface PlatformCourseDetail {
  id: string;
  title: string;
  description: string;
  shortDescription: string;
  level: string;
  duration: string;
  category: string;
  skills: string[];
  thumbnailUrl: string | null;
  previewVideoUrl: string | null;
  modules: PlatformCourseModule[];
  pricing: {
    amount: number;
    currency: string;
    discountPercent: number;
    discountedAmount: number;
  };
  enrollmentCount: number;
  mentorName: string;
}

export interface PlatformEnrollmentRow {
  id: string;
  courseId: string;
  title: string;
  shortDescription: string;
  level: string;
  duration: string;
  category: string;
  skills: string[];
  thumbnailUrl: string | null;
  progress: number;
  completedModules: number;
  totalModules: number;
  nextModuleTitle: string | null;
  status: string;
  enrolledAt: string;
  lastAccessedAt: string | null;
}

export const studentCoursesService = {
  listCatalog: async (params?: {
    keyword?: string;
    category?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    courses: PlatformCourseCard[];
    total: number;
    page: number;
    totalPages: number;
  }> => {
    const { data } = await api.get<
      ApiEnvelope<{
        courses: PlatformCourseCard[];
        total: number;
        page: number;
        totalPages: number;
      }>
    >("/student/catalog/courses", {
      params: {
        keyword: params?.keyword,
        category: params?.category,
        page: params?.page,
        limit: params?.limit,
      },
    });
    return data.data;
  },

  getCourse: async (
    courseId: string,
  ): Promise<{
    course: PlatformCourseDetail;
    enrolled: boolean;
    enrollment: CourseEnrollmentState | null;
  }> => {
    const { data } = await api.get<
      ApiEnvelope<{
        course: PlatformCourseDetail;
        enrolled: boolean;
        enrollment: CourseEnrollmentState | null;
      }>
    >(`/student/catalog/courses/${courseId}`);
    return data.data;
  },

  enroll: async (courseId: string): Promise<{ enrollmentId: string }> => {
    const { data } = await api.post<ApiEnvelope<{ enrollmentId: string }>>(
      `/student/catalog/courses/${courseId}/enroll`,
    );
    return data.data;
  },

  setModuleCompletion: async (
    courseId: string,
    moduleId: string,
    completed: boolean,
  ): Promise<ModuleCompletionResult> => {
    const url = `/student/catalog/courses/${courseId}/modules/${moduleId}/complete`;
    const { data } = completed
      ? await api.post<ApiEnvelope<ModuleCompletionResult>>(url)
      : await api.delete<ApiEnvelope<ModuleCompletionResult>>(url);
    return data.data;
  },

  unenroll: async (courseId: string): Promise<void> => {
    await api.delete(`/student/catalog/courses/${courseId}/enroll`);
  },

  listMyEnrollments: async (): Promise<PlatformEnrollmentRow[]> => {
    const { data } = await api.get<
      ApiEnvelope<{ enrollments: PlatformEnrollmentRow[] }>
    >("/student/enrollments");
    return data.data.enrollments;
  },
};
