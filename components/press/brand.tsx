import { Demos } from "@/components/demos/Demos";

export { Wordmark } from "./Wordmark";

/** The app's icon, wherever it is drawn inside the app: all of his head on the accent, with a cream line round him so his outline holds at 29 pixels, and a mic up at his mouth. The same picture as the files are (scripts/make-icons.mjs). */
export const AppIcon = ({ size }: { size: number }) => (
  <span aria-hidden="true" data-ground="colour" style={{ position: "relative", display: "block", flex: "none", width: size, height: size, borderRadius: size * 0.225, background: "#f5600a", overflow: "hidden" }}>
    <span style={{ position: "absolute", left: size * -0.14, top: size * 0.1 }}><Demos pose="mic" days={-1} size={size * 1.3} idle={false} line={Math.max(0.0154, 0.46 / size)} /></span>
  </span>
);

export const Mic = ({ size }: { size?: number }) => <svg className="mic" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" aria-hidden="true"><rect x="16.5" y="4" width="15" height="24" rx="7.5" fill="currentColor" stroke="none" /><path d="M9.5 21.5a14.5 14.5 0 0 0 29 0M24 36.5V43M16.5 43.5h15" /></svg>;
