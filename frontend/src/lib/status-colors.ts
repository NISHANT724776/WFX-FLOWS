/**
 * The one place task-state and project-health colours and words live. Charts, Gantt bars, timelines and reports all read from here,
 * so "In progress" is the same blue and "Overdue" the same red on every screen. Values match the --health-* tokens in styles/tokens.css.
 */
export type TaskState = "done" | "in_progress" | "overdue" | "upcoming" | "blocked";
export type Health = "green" | "amber" | "red";

export const STATE_COLOR: Record<TaskState, string> = {
  done: "#3e7a5c",
  in_progress: "#2f5a7a",
  overdue: "#a8403c",
  upcoming: "#94a3b8",
  blocked: "#5d5683",
};
/** Bar track / "no data" fill. */
export const TRACK_COLOR = "#e2e8f0";

export const STATE_LABEL: Record<TaskState, string> = {
  done: "Done",
  in_progress: "In progress",
  overdue: "Overdue",
  upcoming: "Not started",
  blocked: "Blocked",
};

/** { c: colour, l: label } for each state, for legends and bars. */
export const STATE: Record<string, { c: string; l: string }> = Object.fromEntries(
  (Object.keys(STATE_COLOR) as TaskState[]).map((k) => [k, { c: STATE_COLOR[k], l: STATE_LABEL[k] }]),
);
export const stateColor = (s: string | null | undefined) => STATE_COLOR[(s ?? "upcoming") as TaskState] ?? STATE_COLOR.upcoming;

export const HEALTH_LABEL: Record<Health, string> = { green: "On track", amber: "At risk", red: "Off track" };
export const HEALTH_COLOR: Record<Health, string> = { green: "#3e7a5c", amber: "#b0843a", red: "#a8403c" };
export const HEALTH_SOFT: Record<Health, string> = { green: "rgba(62,122,92,.12)", amber: "rgba(176,132,58,.14)", red: "rgba(168,64,60,.12)" };
