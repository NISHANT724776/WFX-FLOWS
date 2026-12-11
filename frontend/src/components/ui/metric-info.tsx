import { Info } from "lucide-react";
import { METRIC, type MetricKey } from "@/lib/metric-defs";

/** A small (i) next to a figure: hover or focus it to read exactly what is counted. */
export function MetricInfo({ k, className = "" }: { k: MetricKey; className?: string }) {
  const m = METRIC[k];
  return (
    <span tabIndex={0} role="img" aria-label={`${m.label}: ${m.help}`} title={m.help}
      className={`inline-flex cursor-help align-middle text-fg-subtle hover:text-fg-muted focus-visible:text-fg focus-visible:outline-none ${className}`}>
      <Info className="size-3.5" aria-hidden="true" />
    </span>
  );
}
