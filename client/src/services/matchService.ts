import api from "@/lib/axios";

export interface MatchData {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface CourseSuggestion {
  _id: string;
  name: string;
  link: string;
}

export interface SuggestionsData {
  missingSkills: string[];
  recommendedCourses: CourseSuggestion[];
}

/**
 * Scraped listings are not stored in MongoDB, so the server cannot look up their
 * skills by id. Pass the listing's skills along; the server only uses them when
 * the id is not a database job.
 */
const skillsParams = (skills?: string[]) =>
  skills && skills.length > 0 ? { params: { skills: skills.join(",") } } : undefined;

/**
 * Get match score and skills for a student and internship
 */
export const getMatch = async (
  studentId: string,
  internshipId: string,
  skills?: string[],
): Promise<MatchData> => {
  const response = await api.get(`/match/${studentId}/${encodeURIComponent(internshipId)}`, skillsParams(skills));
  return response.data.data;
};

/**
 * Get missing skills and course suggestions for a student and internship
 */
export const getSuggestions = async (
  studentId: string,
  internshipId: string,
  skills?: string[],
): Promise<SuggestionsData> => {
  const response = await api.get(`/suggestions/${studentId}/${encodeURIComponent(internshipId)}`, skillsParams(skills));
  return response.data.data;
};
