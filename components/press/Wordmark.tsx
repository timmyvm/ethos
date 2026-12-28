/** The name, with its letters set by eye: "e" and "o" sit too close to what follows them at this weight. */
export const Wordmark = ({ size, color = "var(--ink)" }: { size: number | string; color?: string }) => (
  <span role="img" aria-label="ethos" style={{ font: `800 ${typeof size === "number" ? `${size}px` : size}/1.08 var(--font-lexend)`, letterSpacing: "-0.035em", color }}><span style={{ letterSpacing: "0.005em" }}>e</span>th<span style={{ letterSpacing: "0.015em" }}>o</span>s</span>
);
