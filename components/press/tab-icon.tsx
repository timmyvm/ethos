import type { ReactNode } from "react";

/* By themselves, because the tabs are on every page: with every picture there is (art.tsx) they brought all of those along. */

/** One 24 grid, outline at rest and filled when the tab is lit. */
const T = ({ line, solid }: { line: ReactNode; solid: ReactNode }) => (
  <span className="tab-ico">
    <svg className="tab-ico-line" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{line}</svg>
    <svg className="tab-ico-solid" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">{solid}</svg>
  </span>
);

export const tabIcon = {
  /* the record, and its label */
  today: <T
    line={<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.5" /></>}
    solid={<><path fillRule="evenodd" d="M12 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 0 0 0-19.2Zm0 6a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2Z" /><circle cx="12" cy="12" r="1.5" /></>}
  />,
  games: <T
    line={<><rect x="3.5" y="3.5" width="6.75" height="6.75" rx="1.75" /><rect x="13.75" y="3.5" width="6.75" height="6.75" rx="1.75" /><rect x="3.5" y="13.75" width="6.75" height="6.75" rx="1.75" /><rect x="13.75" y="13.75" width="6.75" height="6.75" rx="1.75" /></>}
    solid={<><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" /><rect x="13" y="13" width="7.5" height="7.5" rx="2" /></>}
  />,
  /* the line of every score, a bar a recording, standing on its floor */
  log: <T
    line={<><path d="M4.5 19.5v-5" /><path d="M9.5 19.5v-9" /><path d="M14.5 19.5V13" /><path d="M19.5 19.5v-15" /></>}
    solid={<><rect x="2.5" y="13" width="4" height="8" rx="1.75" /><rect x="7.5" y="9" width="4" height="12" rx="1.75" /><rect x="12.5" y="11.5" width="4" height="9.5" rx="1.75" /><rect x="17.5" y="3" width="4" height="18" rx="1.75" /></>}
  />,
  you: <T
    line={<><circle cx="12" cy="8" r="3.75" /><path d="M4.75 20.5a7.25 7.25 0 0 1 14.5 0" /></>}
    solid={<><circle cx="12" cy="8" r="3.75" /><path d="M4.75 20.5a7.25 7.25 0 0 1 14.5 0Z" /></>}
  />,
};
