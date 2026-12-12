import type { MetadataRoute } from "next";

/**
 * Web App Manifest enabling Android, iPhone, and Desktop PWA installation.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nexora AI — Enterprise RAG Platform",
    short_name: "Nexora AI",
    description:
      "Upload PDF, DOCX, and Excel documents and ask AI questions with verifiable source citations.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#E9E8F8",
    theme_color: "#8DB9F0",
    categories: ["productivity", "business", "utilities"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
