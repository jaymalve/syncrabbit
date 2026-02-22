export const NAV_LINKS = [
  { label: "Docs", href: "#" },
  { label: "Features", href: "#features" },
  { label: "Pricing", href: "#pricing" },
  { label: "GitHub", href: "#" },
];

export const FEATURES = [
  {
    title: "SQL Subscriptions",
    description: "Subscribe with SQL you already know.",
    icon: "database",
  },
  {
    title: "Instant Mutations",
    description: "Optimistic UI updates. Zero lag.",
    icon: "zap",
  },
  {
    title: "Auto-Reconnect",
    description: "Drops happen. Your app recovers gracefully.",
    icon: "refresh",
  },
  {
    title: "Type Generation",
    description: "TypeScript types from your schema. One command.",
    icon: "code",
  },
  {
    title: "Zero Config",
    description: "Just provide a connection string. That's it.",
    icon: "toggle",
  },
  {
    title: "Sub-10ms Sync",
    description: "Changes propagate in single-digit milliseconds.",
    icon: "clock",
  },
];

export const PRICING_TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "/month",
    features: [
      "100 concurrent connections",
      "1M events/month",
      "Single database",
      "Community support",
    ],
    cta: "Get Started",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$49",
    period: "/month",
    features: [
      "5,000 concurrent connections",
      "20M events/month",
      "Auth & row-level security",
      "Dashboard & monitoring",
      "Webhook delivery",
    ],
    cta: "Start Free Trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    features: [
      "Unlimited connections",
      "Unlimited events",
      "Horizontal scaling",
      "Multiple databases",
      "Dedicated support + SLA",
      "SSO/SAML",
    ],
    cta: "Contact Sales",
    highlighted: false,
  },
];

export const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Pricing", href: "#pricing" },
      { label: "Docs", href: "#" },
      { label: "Changelog", href: "#" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "GitHub", href: "#" },
      { label: "Discord", href: "#" },
      { label: "API Reference", href: "#" },
      { label: "Examples", href: "#" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Blog", href: "#" },
      { label: "Twitter/X", href: "#" },
      { label: "Contact", href: "#" },
    ],
  },
];
