/** One meaning per word, used on every screen. The calculations live on the server; these are the labels and the help text that go with them. */
export const METRIC = {
  overdue: { label: "Overdue plan tasks", help: "Plan tasks not done whose finish date (plus the project's grace days) has passed." },
  latePlan: { label: "Late plan tasks", help: "Plan tasks that are overdue, or have not started although their start date has passed." },
  lateItems: { label: "Late items", help: "Everything late across the plan, tracker sign-offs, gap specifications, integrations and registers. This drives project health." },
  openTasks: { label: "open plan tasks", help: "Plan tasks not done yet (milestones not counted)." },
} as const;
export type MetricKey = keyof typeof METRIC;
