import { defineConfig } from "vitepress";

export default defineConfig({
  title: "SyncRabbit",
  description: "Real-time PostgreSQL sync for frontend apps",

  head: [["link", { rel: "icon", href: "/favicon.ico" }]],

  themeConfig: {
    nav: [
      { text: "Guide", link: "/getting-started/" },
      { text: "GitHub", link: "https://github.com/syncrabbitio/syncrabbit" },
    ],

    sidebar: [
      {
        text: "Getting Started",
        items: [
          { text: "What is SyncRabbit?", link: "/getting-started/" },
          { text: "Prerequisites", link: "/getting-started/prerequisites" },
        ],
      },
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
