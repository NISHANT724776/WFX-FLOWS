import { Fragment } from "react";

/** A heading whose words rise into place one after another from behind a mask. Screen readers get the plain text. */
export default function RevealTitle({ text, className }: { text: string; className?: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <h1 key={text} className={className} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span aria-hidden="true" className="wfx-reveal-word"><span style={{ animationDelay: `${i * 55}ms` }}>{w}</span></span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </h1>
  );
}
