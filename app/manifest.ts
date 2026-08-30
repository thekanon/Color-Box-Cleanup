import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Color Box Cleanup",
    short_name: "Color Box",
    description: "세로로 같은 색 블록을 맞춰 정리하는 컬러 퍼즐 게임",
    start_url: "/intro",
    display: "standalone",
    background_color: "#0d141f",
    theme_color: "#0d141f",
    lang: "ko",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
