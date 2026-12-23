import { Demos } from "@/components/demos/Demos";

/** The name, with its letters set by eye: "e" and "o" sit too close to what follows them at this weight. */
export const Wordmark = ({ size, color = "var(--go)" }: { size: number | string; color?: string }) => (
  <span role="img" aria-label="ethos" style={{ font: `800 ${typeof size === "number" ? `${size}px` : size}/1.08 var(--font-lexend)`, letterSpacing: "-0.035em", color }}><span style={{ letterSpacing: "0.005em" }}>e</span>th<span style={{ letterSpacing: "0.015em" }}>o</span>s</span>
);

/** The app's icon, wherever it is drawn inside the app: all of his head on the accent, with a cream line round him so his outline holds at 29 pixels, and a mic up at his mouth. */
export const AppIcon = ({ size }: { size: number }) => {
  const r = Math.max(0.6, size * 0.012);
  return (
    <span aria-hidden="true" style={{ position: "relative", display: "block", flex: "none", width: size, height: size, borderRadius: size * 0.225, background: "#f5600a", overflow: "hidden" }}>
      <span style={{ position: "absolute", left: size * -0.14, top: size * 0.1, filter: [[r, 0], [-r, 0], [0, r], [0, -r]].map(([x, y]) => `drop-shadow(${x}px ${y}px 0 #fff3e3)`).join(" ") }}><Demos pose="mic" days={-1} size={size * 1.3} idle={false} /></span>
    </span>
  );
};

export const Mic = ({ size }: { size?: number }) => <svg className="mic" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" aria-hidden="true"><rect x="16.5" y="4" width="15" height="24" rx="7.5" fill="currentColor" stroke="none" /><path d="M9.5 21.5a14.5 14.5 0 0 0 29 0M24 36.5V43M16.5 43.5h15" /></svg>;
