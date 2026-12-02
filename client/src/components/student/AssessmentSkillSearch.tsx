import { useMemo, useRef, useState } from "react";
import type { AxiosError } from "axios";
import { BadgeCheck, Check, Loader2, Search, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeSkill } from "@/lib/skill-overlap";
import { useToast } from "@/hooks/use-toast";
import {
  assessmentService,
  type AssessmentSkillRequest,
  type AssessmentTopic,
} from "@/services/assessment.service";
import { cn } from "@/lib/utils";

interface Suggestion {
  label: string;
  topic: AssessmentTopic | null;
}

interface AssessmentSkillSearchProps {
  topics: AssessmentTopic[];
  knownSkills: string[];
  myRequests: AssessmentSkillRequest[];
  onPickTopic: (topicKey: string) => void;
}

/** Topic that tests `skill`, matching aliases (e.g. "reactjs" → React). */
function topicFor(skill: string, topics: AssessmentTopic[]): AssessmentTopic | null {
  const key = normalizeSkill(skill);
  if (!key) return null;
  return (
    topics.find(
      (t) =>
        normalizeSkill(t.label) === key ||
        t.verifies.some((v) => normalizeSkill(v) === key) ||
        (t.key === "html-css" && (key === "html" || key === "css")),
    ) ?? null
  );
}

/**
 * Search any skill. Skills with a test select it; others can be requested so the
 * most-wanted tests are added first.
 */
const AssessmentSkillSearch = ({ topics, knownSkills, myRequests, onPickTopic }: AssessmentSkillSearchProps) => {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const [requests, setRequests] = useState<AssessmentSkillRequest[]>(myRequests);
  const [requesting, setRequesting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo<Suggestion[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tested: Suggestion[] = topics
      .filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.verifies.some((v) => v.toLowerCase().includes(q)) ||
          topicFor(query, topics)?.key === t.key,
      )
      .map((t) => ({ label: t.label, topic: t }));
    const testedKeys = new Set(tested.map((s) => s.topic!.key));
    const others: Suggestion[] = knownSkills
      .filter((s) => s.toLowerCase().includes(q))
      .map((s) => ({ label: s, topic: topicFor(s, topics) }))
      .filter((s) => !(s.topic && testedKeys.has(s.topic.key)))
      .slice(0, 6);
    const list = [...tested, ...others];
    // Always allow the exact text, e.g. "RAG", even if no listing mentions it yet.
    const exact = list.some((s) => normalizeSkill(s.label) === normalizeSkill(query));
    if (!exact) list.push({ label: query.trim(), topic: topicFor(query, topics) });
    return list.slice(0, 8);
  }, [query, topics, knownSkills]);

  const choose = (s: Suggestion) => {
    setOpen(false);
    setQuery("");
    if (s.topic) {
      setMissing(null);
      onPickTopic(s.topic.key);
    } else {
      setMissing(s.label);
    }
  };

  const existingRequest = missing ? requests.find((r) => r.key === normalizeSkill(missing)) : undefined;

  const request = async () => {
    if (!missing) return;
    setRequesting(true);
    try {
      const res = await assessmentService.requestSkill(missing);
      setRequests((prev) => [...prev.filter((r) => r.key !== res.key), res]);
      toast({
        title: "Request recorded",
        description:
          res.requestCount > 1
            ? `${res.requestCount} students want a ${res.label} test.`
            : `You're the first to ask for a ${res.label} test.`,
      });
    } catch (err) {
      const message = (err as AxiosError<{ message?: string }>).response?.data?.message;
      toast({ title: "Couldn't record request", description: message, variant: "destructive" });
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && suggestions[0]) {
              e.preventDefault();
              choose(suggestions[0]);
            }
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Search any skill — e.g. React, SQL, Docker, RAG"
          aria-label="Search a skill to test"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls="skill-search-list"
          className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground shadow-card outline-none transition-shadow placeholder:text-muted-foreground focus:border-primary/40 focus:shadow-card-hover"
        />
        {open && suggestions.length > 0 && (
          <ul
            id="skill-search-list"
            role="listbox"
            className="absolute z-20 mt-1.5 max-h-80 w-full overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-xl"
          >
            {suggestions.map((s) => (
              <li key={`${s.label}-${s.topic?.key ?? "none"}`} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(s)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                >
                  <span className="truncate text-foreground">{s.label}</span>
                  {s.topic ? (
                    <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                      Test available
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted-foreground">No test yet</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {missing && (
        <div className="flex flex-col gap-4 rounded-xl border border-dashed border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-medium text-foreground">No {missing} test yet</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {existingRequest
                ? `You asked for this — ${existingRequest.requestCount} student${existingRequest.requestCount === 1 ? "" : "s"} want it. Popular requests are added first.`
                : "Request it and we'll prioritise the most-wanted tests. Meanwhile, try one of the tests below."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {existingRequest ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-2 text-sm font-medium text-accent">
                <Check className="h-4 w-4" /> Requested
              </span>
            ) : (
              <Button onClick={() => void request()} disabled={requesting}>
                {requesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                Request this test
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => setMissing(null)} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {requests.length > 0 && !missing && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <BadgeCheck className="h-3.5 w-3.5" /> Tests you've requested:
          {requests.map((r) => (
            <span key={r.key} className={cn("rounded-full border border-border bg-card px-2 py-0.5 text-foreground")}>
              {r.label} · {r.requestCount}
            </span>
          ))}
        </p>
      )}
    </div>
  );
};

export default AssessmentSkillSearch;
