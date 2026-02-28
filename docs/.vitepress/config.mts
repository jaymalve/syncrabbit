import { defineConfig } from "vitepress";

export default defineConfig({
  base: "/docs/",
  title: "SyncRabbit",
  description: "Real-time PostgreSQL sync for frontend apps",

  // Force dark mode, disable toggle
  appearance: "dark",

  head: [["link", { rel: "icon", href: "/docs/logo.png" }]],

  themeConfig: {
    logo: "/logo.png",

    nav: [
      { text: "Guide", link: "/" },
      { text: "GitHub", link: "https://github.com/jaymalve/syncrabbit" },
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
      { icon: "github", link: "https://github.com/jaymalve/syncrabbit" },
    ],

    footer: {
      message: "Released under the MIT License.",
      copyright: "Copyright SyncRabbit",
    },
  },
});
