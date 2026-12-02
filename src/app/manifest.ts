import type { MetadataRoute } from "next";

/** Lets teammates "Add to Home Screen" on their phones so it opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thesis Tracker",
    short_name: "Tracker",
    description: "Components, expenses, testing and contributions for our thesis team.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f6f9",
    theme_color: "#1d3b5e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
