import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WASCO - Construction Intelligence",
    short_name: "WASCO",
    description: "Management de proiect, șantier, taskuri, documente și facturare.",
    start_url: "/mobil",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f1f5f9",
    theme_color: "#020617",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/wasco-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/wasco-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/wasco-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Taskurile mele", short_name: "Taskuri", url: "/mobil/taskuri", icons: [{ src: "/icons/wasco-192.png", sizes: "192x192" }] },
      { name: "Foto șantier", short_name: "Foto", url: "/mobil/captura", icons: [{ src: "/icons/wasco-192.png", sizes: "192x192" }] },
      { name: "Raport șantier", short_name: "Raport", url: "/mobil/raport", icons: [{ src: "/icons/wasco-192.png", sizes: "192x192" }] },
    ],
  };
}
