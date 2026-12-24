/** The few marks that are pressed on their own. Everything else that is drawn is a picture (art.tsx) or Demos. */
const pen = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
export const BackIcon = () => <svg width="24" height="20" viewBox="0 0 24 20" {...pen} strokeWidth="2.8"><path d="M22 10H2.6M10 2.4 2.4 10l7.6 7.6" /></svg>;
export const CloseIcon = () => <svg width="21" height="21" viewBox="0 0 21 21" {...pen} strokeWidth="3"><path d="m2.5 2.5 16 16M18.5 2.5l-16 16" /></svg>;
/** further down this page */
export const DownIcon = ({ size = 13 }: { size?: number }) => <svg width={size} height={(size * 16) / 13} viewBox="0 0 13 16" {...pen} strokeWidth="2.8"><path d="M6.5 2v12M1.8 9.4l4.7 4.7 4.7-4.7" /></svg>;
/** at the end of a row that takes you somewhere */
export const Chevron = ({ className = "" }: { className?: string }) => <svg width="10" height="17" viewBox="0 0 11 18" {...pen} stroke="var(--ink-3)" strokeWidth="3" className={className}><path d="m2 2 7 7-7 7" /></svg>;
export const Tick = ({ size = 15 }: { size?: number }) => <svg width={size} height={(size * 12) / 15} viewBox="0 0 15 12" {...pen} strokeWidth="3.4"><path d="M2 6.4 5.6 10 13 2" /></svg>;
/** another one of these */
export const SwapIcon = () => <svg width="25" height="25" viewBox="0 0 24 24" {...pen} strokeWidth="2.8"><path d="M4.5 7.5h13M14.5 4 18 7.5 14.5 11M19.5 16.5h-13M9.5 13 6 16.5 9.5 20" /></svg>;
/** settings, at the top right of You */
export const GearIcon = () => <svg width="26" height="26" viewBox="0 0 24 24" {...pen} strokeWidth="2.5"><path d="M10.11 4.95 10.51 2.62h2.98l.4 2.33 1.76.73 1.93-1.37 2.11 2.11-1.37 1.93.73 1.76 2.33.4v2.98l-2.33.4-.73 1.76 1.37 1.93-2.11 2.11-1.93-1.37-1.76.73-.4 2.33h-2.98l-.4-2.33-1.76-.73-1.93 1.37-2.11-2.11 1.37-1.93-.73-1.76-2.33-.4v-2.98l2.33-.4.73-1.76-1.37-1.93 2.11-2.11 1.93 1.37z" /><circle cx="12" cy="12" r="3" /></svg>;
/** something here that can be typed again */
export const PencilIcon = ({ size = 18 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...pen} strokeWidth="2.8"><path d="M15.2 4.8a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19l-4.5 1 1-4.5z" /></svg>;
/** the command menu's field, on a computer */
export const SearchIcon = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...pen} strokeWidth="2.8"><circle cx="10.5" cy="10.5" r="6.2" /><path d="m15.2 15.2 4.8 4.8" /></svg>;
/** somebody who is testing Ethos */
export const FlaskIcon = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...pen} strokeWidth="2.8"><path d="M9.5 3.5h5M10.5 3.5v5.2L5.3 17.6A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.7-2.9L13.5 8.7V3.5M7.5 14.5h9" /></svg>;
