/**
 * The link card every page shares (the launch round, site audit F6).
 *
 * Next replaces a parent's `openGraph` with a segment's own rather than
 * merging them, so a page that names its own title lost the root's image,
 * type and site name: a link to /welcome, /signin or /about pasted into
 * Instagram or iMessage drew a card with no picture. Each segment spreads
 * this base under its own title and description instead.
 */
type OgImage = { url: string; width: number; height: number; alt: string };

/**
 * public/og.png, drawn by scripts/og-card.mjs from the app's own colours,
 * face and Demos: the landing's own opening, so a link and the page it opens are
 * one picture. `v` names the drawing: Instagram, iMessage and WhatsApp keep a
 * card's picture by its address, so a new drawing takes a new one.
 */
export const OG_IMAGE: OgImage = {
  url: "/og.png?v=4",
  width: 1200,
  height: 630,
  alt: "Ethos: speaking practice that counts your ums. “Um, so I, like, just wanted to um, say”, with the um, the like and the um counted 1, 2, 3, and Demos the red panda beside it, three on his counter.",
};

export const OG_BASE: { siteName: string; type: "website"; images: OgImage[] } = {
  siteName: "Ethos",
  type: "website",
  images: [OG_IMAGE],
};
