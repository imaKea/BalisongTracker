import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BalisongTracker",
    short_name: "BalisongTracker",
    description:
      "Community balisong flipping trick tracker, catalog, and marketplace.",
    start_url: "/en",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#db2777",
  };
}
