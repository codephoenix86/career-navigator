import api from "@/lib/axios";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type MentorDashboard = {
  profileCompletion: number;
  courses: { total: number; published: number };
  students: { total: number; enrollments: number; newLast7: number; newPrev7: number };
  completion: { average: number; completedEnrollments: number; atRisk: number };
  sessions: { total: number; upcoming: number; completed: number; totalAttendees: number };
  topStudents: Array<{ id: string; name: string; avatar: string | null; progress: number; courses: number }>;
};

export type MentorStudentRow = {
  enrollmentId: string;
  studentId: string;
  name: string;
  email: string;
  avatar: string | null;
  college: string | null;
  branch: string | null;
  courseId: string;
  courseTitle: string;
  progress: number;
  completedModules: number;
  totalModules: number;
  status: "active" | "completed" | "dropped";
  enrolledAt: string;
  lastActiveAt: string | null;
  atRisk: boolean;
  riskReasons: string[];
};

export type MentorStudentsResponse = {
  students: MentorStudentRow[];
  summary: { enrollments: number; uniqueStudents: number; atRisk: number; averageProgress: number };
  courses: Array<{ id: string; title: string }>;
  rules: { inactiveDays: number; slowStartDays: number; slowStartProgress: number };
};

export type MentorNote = {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  message: string;
  read: boolean;
  sentAt: string;
};

export type MentorNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  link: string | null;
  time: string;
  createdAt: string;
};

export type MentorStudentProgress = {
  student: {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
    college: string | null;
    branch: string | null;
    cgpa: string | null;
    semester: string | null;
    skills: string[];
    verifiedSkills: Array<{ skill: string; score: number }>;
  };
  courses: Array<{
    courseId: string;
    courseTitle: string;
    progress: number;
    status: string;
    enrolledAt: string;
    lastActiveAt: string | null;
    completedModules: number;
    totalModules: number;
    modules: Array<{ id: string; title: string; isRequired: boolean; completed: boolean; completedAt: string | null }>;
    atRisk: boolean;
    riskReasons: string[];
  }>;
  sessionsAttended: Array<{ id: string; topic: string; scheduledAt: string; status: string }>;
  notesSent: number;
};

export const mentorPortalService = {
  getStudentProgress: async (studentId: string): Promise<MentorStudentProgress> => {
    const { data } = await api.get<ApiEnvelope<MentorStudentProgress>>(`/mentor/students/${studentId}/progress`);
    return data.data;
  },

  getDashboard: async (): Promise<MentorDashboard> => {
    const { data } = await api.get<ApiEnvelope<MentorDashboard>>("/mentor/dashboard");
    return data.data;
  },

  listStudents: async (params: { courseId?: string; atRisk?: boolean; q?: string } = {}) => {
    const { data } = await api.get<ApiEnvelope<MentorStudentsResponse>>("/mentor/students", {
      params: {
        ...(params.courseId ? { courseId: params.courseId } : {}),
        ...(params.atRisk ? { atRisk: "true" } : {}),
        ...(params.q ? { q: params.q } : {}),
      },
    });
    return data.data;
  },

  listNotes: async (): Promise<MentorNote[]> => {
    const { data } = await api.get<ApiEnvelope<{ notes: MentorNote[] }>>("/mentor/notes");
    return data.data.notes;
  },

  sendNote: async (payload: { studentId: string; message: string; title?: string }) => {
    const { data } = await api.post<ApiEnvelope<{ id: string; studentName: string; sentAt: string }>>(
      "/mentor/notes",
      payload,
    );
    return data.data;
  },

  listNotifications: async (params: { page?: number; limit?: number } = {}) => {
    const { data } = await api.get<
      ApiEnvelope<{ notifications: MentorNotification[]; total: number; unreadCount: number; page: number; totalPages: number }>
    >("/mentor/notifications", { params });
    return data.data;
  },

  markNotificationRead: async (id: string) => {
    await api.patch(`/mentor/notifications/${id}/read`);
  },

  markAllNotificationsRead: async () => {
    await api.post("/mentor/notifications/read-all");
  },
};

// ── MEN-11: analytics ──
export type MentorAnalytics = {
  overall: {
    studentsTaught: number;
    enrollments: number;
    completionRate: number | null;
    averageQuizScore: number | null;
    averageAttendanceRate: number | null;
    mostPopularCourse: { title: string; enrolled: number } | null;
    topPerformingCourse: { title: string; averageProgress: number } | null;
  };
  perCourse: Array<{
    courseId: string;
    title: string;
    isPublished: boolean;
    enrolled: number;
    completed: number;
    averageProgress: number | null;
    averageQuizScore: number | null;
    quizPassRate: number | null;
  }>;
  perSession: Array<{
    sessionId: string;
    topic: string;
    date: string;
    time: string;
    capacity: number;
    registered: number;
    marked: number;
    present: number;
    attendanceRate: number | null;
  }>;
  enrollmentTrend: Array<{ month: string; enrollments: number }>;
};

export const mentorAnalyticsApi = {
  get: async (): Promise<MentorAnalytics> => (await api.get<ApiEnvelope<MentorAnalytics>>("/mentor/analytics")).data.data,

  /** Downloads every enrollment's progress and quiz results as CSV. */
  exportCsv: async (): Promise<void> => {
    const res = await api.get<Blob>("/mentor/analytics/export", { responseType: "blob" });
    const name = /filename="([^"]+)"/.exec(String(res.headers["content-disposition"] ?? ""))?.[1] ?? "student-progress.csv";
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
