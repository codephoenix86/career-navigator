import api from "@/lib/axios";
import type { Notification } from "@/types/student.types";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type NotificationCategory = "applications" | "learning" | "network" | "system";

/** Full notification as returned by GET /student/notifications. */
export interface StudentNotification {
  id: string;
  title: string;
  body: string;
  /** "title: body" — kept for compact displays. */
  message: string;
  link: string | null;
  category: NotificationCategory;
  createdAt: string;
  time: string;
  read: boolean;
}

export interface StudentNotificationPage {
  items: StudentNotification[];
  unreadCount: number;
  total: number;
  page: number;
  totalPages: number;
}

type ApiNotification = {
  id: string;
  message: string;
  time: string;
  read: boolean;
  type?: "success" | "info" | string;
};

const toUiNotification = (n: ApiNotification): Notification => ({
  id: n.id,
  message: n.message,
  time: n.time,
  read: n.read,
});

export const notificationsService = {
  /** Paginated, filterable student notifications (STU-19). */
  studentPage: async (params: {
    page?: number;
    limit?: number;
    unread?: boolean;
    category?: NotificationCategory;
  }): Promise<StudentNotificationPage> => {
    const { data } = await api.get<
      ApiEnvelope<{
        notifications: StudentNotification[];
        unreadCount: number;
        total: number;
        page: number;
        totalPages: number;
      }>
    >("/student/notifications", {
      params: {
        page: params.page,
        limit: params.limit,
        unread: params.unread ? "true" : undefined,
        category: params.category,
      },
    });
    return {
      items: data.data.notifications,
      unreadCount: data.data.unreadCount,
      total: data.data.total,
      page: data.data.page,
      totalPages: Math.max(1, data.data.totalPages),
    };
  },

  listStudent: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ items: Notification[]; unreadCount: number }> => {
    const { data } = await api.get<
      ApiEnvelope<{
        notifications: ApiNotification[];
        unreadCount: number;
      }>
    >("/student/notifications", { params });

    return {
      items: data.data.notifications.map(toUiNotification),
      unreadCount: data.data.unreadCount,
    };
  },

  listRecruiter: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ items: Notification[]; unreadCount: number }> => {
    const { data } = await api.get<
      ApiEnvelope<{
        notifications: ApiNotification[];
        unreadCount: number;
      }>
    >("/recruiter/notifications", { params });

    return {
      items: data.data.notifications.map(toUiNotification),
      unreadCount: data.data.unreadCount,
    };
  },

  markStudentRead: async (id: string): Promise<void> => {
    await api.patch(`/student/notifications/${id}/read`);
  },

  markAllStudentRead: async (): Promise<void> => {
    await api.post("/student/notifications/read-all");
  },

  markRecruiterRead: async (id: string): Promise<void> => {
    await api.patch(`/recruiter/notifications/${id}/read`);
  },
};
