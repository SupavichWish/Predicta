/* Predicta prototype: simulated numbers for an illustrative electronics retailer, shared by the Home,
   Marketing, Finance and Cybersecurity pages. Everything here is made up for the demo. Amounts are in Thai baht. */
window.TS_BIZ = {
  /* ---------- Finance: RiskSync decision comparison ---------- */
  cash: {
    onHand: 18000,
    expectedPayout: 12400,
    scheduledPayments: 7000,
    minReserve: 9000,
    reserveMax: 20000,       // top of the reserve slider
    reserveStep: 500,
    barScale: 35000,         // closing cash that fills a bar
    options: [
      { id: "inventory", name: "Buy inventory",  spend: 8000, futureRevenue: 11000,
        note: "Restock the graphics cards and SSDs that the demand forecast below shows rising." },
      { id: "promo",     name: "Run promotion",  spend: 3000, futureRevenue: 4500,
        note: "A short-form video campaign and pre-order list, as recommended on the Marketing page." },
      { id: "reinvest",  name: "Reinvest in the store", spend: 5000, futureRevenue: 6500,
        note: "Upgrade the in-store demo PC and build bench; pays back more slowly." },
      { id: "hold",      name: "Hold cash",      spend: 0,    futureRevenue: 0,
        note: "Keep everything in reserve until the payout clears." }
    ]
  },

  /* ---------- Cybersecurity ---------- */
  security: {
    exposure: 12400,
    functions: [
      { id: "admin",    name: "Store admin", state: "review" },
      { id: "checkout", name: "Checkout",    state: "normal" },
      { id: "payouts",  name: "Payouts",     state: "risk" }
    ],
    timeline: [
      { title: "New-device sign-in",                 where: "Marketplace account",       time: "09:41" },
      { title: "Payout destination change requested", where: "Marketplace account",       time: "09:46" },
      { title: "Correlated risk identified",          where: "Potential payout disruption", time: "09:47" }
    ],
    /* Connected services: business function, provider, what the provider reports, our assessment, source, update time */
    services: [
      { fn: "Payouts",          provider: "Marketplace seller payouts", reported: "Verification pending", reportedKind: "warn",
        state: "risk",   source: "Marketplace account events", updated: "09:47",
        detail: "Payout destination change requested 5 minutes after a new-device sign-in." },
      { fn: "Store admin",      provider: "Marketplace seller centre",  reported: "Operational", reportedKind: "ok",
        state: "review", source: "Marketplace security notifications", updated: "09:41",
        detail: "Sign-in from a device not seen before on this account." },
      { fn: "Checkout",         provider: "Payment gateway",            reported: "Operational", reportedKind: "ok",
        state: "normal", source: "Provider status page", updated: "09:30",
        detail: "Card and QR payments completing normally." },
      { fn: "Online store",     provider: "Website hosting",            reported: "Operational", reportedKind: "ok",
        state: "normal", source: "Provider status page", updated: "09:15",
        detail: "No incidents reported in the last 24 hours." },
      { fn: "Customer messages", provider: "Email and chat provider",   reported: "Minor delays", reportedKind: "warn",
        state: "normal", source: "Provider status page", updated: "08:52",
        detail: "Provider reports slower delivery; no account-level risk found." }
    ],
    sources: [
      { name: "Marketplace account events",        kind: "Simulated",     note: "Sign-ins, payout and bank-detail changes" },
      { name: "Marketplace security notifications", kind: "Simulated",     note: "New-device and location alerts" },
      { name: "Provider status pages",              kind: "Simulated",     note: "Payment gateway, hosting, email and chat" },
      { name: "Predicta login log",                 kind: "This browser",  note: "Sign-ins to this prototype" },
      { name: "External monitoring",                kind: "Not connected", note: "Planned: live provider feeds" }
    ],
    payout: { amount: 12400, due: "Tomorrow, 10:00", from: "Bank account ending 4821", to: "Bank account ending 9937",
              device: "New device · Android · Chiang Mai", status: "On hold until verified" }
  },

  /* ---------- Marketing ---------- */
  marketing: {
    /* Social media, last 7 days. Views and link clicks are compared per 100 accounts reached. */
    channels: [
      { id: "tiktok",  name: "TikTok short video",  reach: 48000, views: 31200, clicks: 1150, spend: 1200, orders: 64 },
      { id: "reels",   name: "Instagram Reels",     reach: 22500, views: 12400, clicks: 610,  spend: 900,  orders: 38 },
      { id: "shorts",  name: "YouTube Shorts",      reach: 18200, views: 11900, clicks: 380,  spend: 600,  orders: 22 },
      { id: "fb",      name: "Facebook posts",      reach: 15800, views: 6300,  clicks: 270,  spend: 500,  orders: 31 }
    ],
    /* Google Analytics product page visits and marketplace orders, last 7 days */
    products: [
      { name: "Next-gen graphics cards", visits: 2380, carts: 210, orders: 41, preorders: 96 },
      { name: "AI-ready laptops",        visits: 1460, carts: 118, orders: 38, preorders: 0 },
      { name: "NVMe SSDs",               visits: 1120, carts: 131, orders: 62, preorders: 0 },
      { name: "Mini gaming PCs",         visits: 890,  carts: 46,  orders: 19, preorders: 0 },
      { name: "Used graphics cards",     visits: 690,  carts: 33,  orders: 26, preorders: 0 }
    ],
    visitSources: [
      { name: "Social media", visits: 2410 },
      { name: "Organic search", visits: 2150 },
      { name: "Marketplace referrals", visits: 1340 },
      { name: "Direct", visits: 640 }
    ],
    objectives: [
      { id: "awareness", label: "Awareness", goal: "Get the new graphics cards seen by more PC builders",
        kpis: [
          { name: "Views per 100 reached", metric: "viewsPer100", target: 55, unit: "", dec: 1 },
          { name: "Accounts reached",      metric: "reach",       target: 100000, unit: "", dec: 0 },
          { name: "Product page visits from social", metric: "socialVisits", target: 2000, unit: "", dec: 0 }
        ] },
      { id: "interest", label: "Product interest", goal: "Turn viewers into product page visits and pre-orders",
        kpis: [
          { name: "Link clicks per 100 reached", metric: "clicksPer100", target: 2.5, unit: "", dec: 1 },
          { name: "Product page visits",         metric: "visits",       target: 6000, unit: "", dec: 0 },
          { name: "Pre-order sign-ups",          metric: "preorders",    target: 120, unit: "", dec: 0 }
        ] },
      { id: "sales", label: "Sales", goal: "Grow marketplace orders this week",
        kpis: [
          { name: "Marketplace orders",       metric: "orders",     target: 220, unit: "", dec: 0 },
          { name: "Visit-to-order rate",      metric: "conversion", target: 3.0, unit: "%", dec: 1 },
          { name: "Add-to-cart rate",         metric: "cartRate",   target: 8.0, unit: "%", dec: 1 }
        ] }
    ],
    budgets: [
      { id: "s", label: "Test", amount: 3000 },
      { id: "m", label: "Grow", amount: 8000 },
      { id: "l", label: "Push", amount: 15000 }
    ],
    featured: { title: "Next-gen graphics card launch", eyebrow: "Recommended campaign · Illustrative",
                desc: "Test customer demand through a targeted short-form video campaign and pre-order list.",
                budget: 3000, days: 7 }
  }
};
