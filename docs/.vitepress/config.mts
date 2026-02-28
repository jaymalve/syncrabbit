import { defineConfig } from "vitepress";

export default defineConfig({
  base: "/docs/",
  title: "SyncRabbit",
  description: "Real-time PostgreSQL sync for frontend apps",

  // Force dark mode, disable toggle
  appearance: "dark",

  head: [["link", { rel: "icon", href: "/favicon.ico" }]],

  themeConfig: {
    logo: "/logo.png",

    nav: [
      { text: "Guide", link: "/" },
      { text: "GitHub", link: "https://github.com/syncrabbitio/syncrabbit" },
    ],

    sidebar: [
      { text: "Getting Started", link: "/" },
      {
        text: "Framework Guides",
        items: [
          { text: "Next.js", link: "/guides/nextjs" },
          { text: "React", link: "/guides/react" },
          { text: "Node.js", link: "/guides/node" },
        ],
      },
    ],

    socialLinks: [
      { icon: "github", link: "https://github.com/syncrabbitio/syncrabbit" },
    ],

    footer: {
      message: "Released under the MIT License.",
      copyright: "Copyright SyncRabbit",
    },
  },
});
