/** The few marks that are pressed on their own. Everything else that is drawn is a picture (art.tsx) or Demos. */
const pen = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
export const BackIcon = () => <svg width="24" height="20" viewBox="0 0 24 20" {...pen} strokeWidth="2.8"><path d="M22 10H2.6M10 2.4 2.4 10l7.6 7.6" /></svg>;
export const CloseIcon = () => <svg width="21" height="21" viewBox="0 0 21 21" {...pen} strokeWidth="3"><path d="m2.5 2.5 16 16M18.5 2.5l-16 16" /></svg>;
/** at the end of a row that takes you somewhere */
export const Chevron = ({ className = "" }: { className?: string }) => <svg width="10" height="17" viewBox="0 0 11 18" {...pen} stroke="var(--ink-3)" strokeWidth="3" className={className}><path d="m2 2 7 7-7 7" /></svg>;
export const Tick = ({ size = 15 }: { size?: number }) => <svg width={size} height={(size * 12) / 15} viewBox="0 0 15 12" {...pen} strokeWidth="3.4"><path d="M2 6.4 5.6 10 13 2" /></svg>;
/** another one of these */
export const SwapIcon = () => <svg width="25" height="25" viewBox="0 0 24 24" {...pen} strokeWidth="2.8"><path d="M4.5 7.5h13M14.5 4 18 7.5 14.5 11M19.5 16.5h-13M9.5 13 6 16.5 9.5 20" /></svg>;
