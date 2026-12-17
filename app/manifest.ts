import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aetheria — Fantasy Turn-Based Saga",
    short_name: "Aetheria",
    description:
      "Triệu hồi anh hùng, đào cổ vật, build đội hình tộc hệ và chinh phục các tầng tháp trong RPG fantasy theo lượt.",
    start_url: "/",
    display: "standalone",
    orientation: "landscape",
    background_color: "#141d28",
    theme_color: "#17202c",
  }
}
