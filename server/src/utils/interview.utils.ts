import type { IInterviewDetails, MeetingType } from "../models/application.model.js";

export const MEETING_LABEL: Record<MeetingType, string> = {
  google_meet: "Google Meet",
  zoom: "Zoom",
  teams: "Microsoft Teams",
  in_person: "In person",
  phone: "Phone call",
};

/** API shape for an application's interview details (shared by recruiter and student views). */
export const serializeInterview = (d: IInterviewDetails | null | undefined) =>
  d
    ? {
        scheduledAt: new Date(d.scheduledAt).toISOString(),
        durationMinutes: d.durationMinutes,
        meetingType: d.meetingType,
        meetingLabel: MEETING_LABEL[d.meetingType],
        meetingUrl: d.meetingUrl ?? null,
        location: d.location ?? null,
        notesToCandidate: d.notesToCandidate ?? null,
      }
    : null;
