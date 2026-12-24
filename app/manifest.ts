import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // An install prompt is where a stranger meets Ethos: the landing's own line.
    name: "Ethos: speaking practice that counts your ums",
    short_name: "Ethos",
    description:
      "Talk for a minute. Ethos counts your ums, your pauses and your pace, and shows you where each one was.",
    start_url: "/",
    display: "standalone",
    /* The way in is the orange (components/Splash.tsx), so what a phone
       draws before it is too. Once a page is up its own `theme-color`
       takes over (components/Theme.tsx). */
    background_color: "#f5600a",
    theme_color: "#f5600a",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      // The same picture, held inside the 80% a round or squircle mask
      // keeps, so none can clip an ear (scripts/make-icons.mjs).
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
