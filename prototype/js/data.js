/* Predicta prototype sample content: electronics trends. Everything here is simulated: no real data,
   no real brands, no external services.
   Each trend has a "shape" (its underlying path over the 60 days, t = 0 is 59 days ago, t = 59 is today)
   that model.js turns into daily search-interest and social-mention numbers with seeded noise,
   so the demo looks the same on every load. */
(function (root) {
  "use strict";

  var businessTypes = [
    { id: "pcshop", label: "Computer parts shop", noun: "computer parts shop",
      unit: "units sold and sell-through (sold ÷ stocked)",
      channel: "TikTok or Instagram Reel", feature: "on your front display and website banner" },
    { id: "online", label: "Online electronics store", noun: "online electronics store",
      unit: "product-page views, add-to-cart rate and orders",
      channel: "TikTok and an email to your list", feature: "at the top of your homepage" },
    { id: "builder", label: "Custom PC builder", noun: "PC-building service",
      unit: "build enquiries, quotes sent and builds booked",
      channel: "YouTube Short or TikTok", feature: "as the featured build on your site" },
    { id: "repair", label: "Computer and phone repair shop", noun: "repair shop",
      unit: "bookings of the service and parts add-on rate",
      channel: "Instagram Reel or Facebook post", feature: "on your counter and booking page" },
    { id: "gaming", label: "Gaming café or esports lounge", noun: "gaming café",
      unit: "hours booked and upgrade add-ons sold",
      channel: "TikTok clip and a post in your Discord", feature: "on your booking page and at the front desk" },
    { id: "resale", label: "Used-electronics reseller", noun: "resale business",
      unit: "listings sold, days to sell and margin per item",
      channel: "TikTok clip linked to your listings", feature: "at the top of your marketplace listings" }
  ];

  // Electronics stock costs more than most small-business tests, so the budget bands are wider.
  var budgets = [
    { id: "low", label: "Low", hint: "under $1,000", promo: null, spend: "small test budget",
      scale: "double your order for the following weekend" },
    { id: "medium", label: "Medium", hint: "$1,000–$5,000", promo: "$100–$300", spend: "next few thousand dollars",
      scale: "extend it for another two weeks and keep the best-selling option" },
    { id: "high", label: "High", hint: "$5,000+", promo: "$1,000 or more", spend: "larger budget",
      scale: "make it a permanent line and widen where you sell it" }
  ];

  function logistic(t, mid, width) { return 1 / (1 + Math.exp(-(t - mid) / width)); }

  var trends = [
    {
      id: "nextgen", name: "Next-gen graphics cards", short: "next-gen GPUs", category: "Graphics cards",
      description: "A new generation of graphics cards is launching, and gamers are researching specs, prices and stock dates.",
      story: "Launch announcements and leaked benchmarks started this; review videos are now pulling in buyers who were waiting.",
      seed: 11, noise: 2.2, weekly: 1.6, mentionsPerPoint: 6,
      shape: function (t) { return 18 + 40 * Math.pow(t / 59, 2.2); },
      ideas: {
        pcshop:  { fit: "core", offer: "a pre-order list for next-gen graphics cards", show: "a next-gen card being unboxed, with its benchmark numbers" },
        online:  { fit: "core", offer: "a next-gen graphics card page with pre-orders", show: "a side-by-side benchmark of next-gen and current cards" },
        builder: { fit: "core", offer: "a next-gen GPU showcase build", show: "a time-lapse of the showcase build coming together" },
        repair:  { fit: "side", offer: "a GPU upgrade-and-install service", show: "a frame-rate test before and after a GPU install" },
        gaming:  { fit: "core", offer: "next-gen GPU stations at a premium hourly rate", show: "players trying the new cards for the first time" },
        resale:  { fit: "side", offer: "trade-in offers for people upgrading to next-gen cards", show: "what an old card is worth on trade-in" }
      }
    },
    {
      id: "handheld", name: "Handheld gaming PCs", short: "handheld PCs", category: "Gaming",
      description: "Pocket-sized gaming PCs that play the full PC game library, after a fast run of launches and reviews.",
      story: "A run of new models and holiday reviews pushed interest up fast. The climb has stopped, but interest is still high.",
      seed: 23, noise: 2.0, weekly: 1.4, mentionsPerPoint: 9,
      shape: function (t) { return 24 + 54 * logistic(t, 26, 5) - 0.025 * Math.pow(Math.max(0, t - 48), 2); },
      ideas: {
        pcshop:  { fit: "core", offer: "handheld gaming PC accessories", show: "a handheld kitted out with its best accessories" },
        online:  { fit: "core", offer: "handheld gaming PC bundles", show: "a handheld bundle being unboxed" },
        builder: { fit: "side", offer: "a handheld set-up and tuning service", show: "a handheld being tuned for longer battery life" },
        repair:  { fit: "core", offer: "handheld screen and stick-drift repairs", show: "a stick-drift repair in under a minute" },
        gaming:  { fit: "side", offer: "handheld rentals in your lounge", show: "friends playing on handhelds in your lounge" },
        resale:  { fit: "core", offer: "refurbished handheld gaming PCs", show: "a refurbished handheld being tested" }
      }
    },
    {
      id: "aivram", name: "High-VRAM GPUs for local AI", short: "high-VRAM GPUs", category: "AI hardware",
      description: "Graphics cards with 16 GB or more of video memory, bought to run AI models at home rather than in the cloud.",
      story: "AI models that run on home PCs made video memory the first spec people ask about, and demand is climbing steadily.",
      seed: 37, noise: 2.0, weekly: 1.8, mentionsPerPoint: 5,
      shape: function (t) { return 28 + 0.5 * t; },
      ideas: {
        pcshop:  { fit: "core", offer: "16 GB+ graphics cards for local AI", show: "an AI model running on a 16 GB card" },
        online:  { fit: "core", offer: "a 'GPUs for local AI' collection page", show: "a quick test of an AI model on each card" },
        builder: { fit: "core", offer: "a local-AI workstation build", show: "the workstation generating images with no internet" },
        repair:  { fit: "side", offer: "an 'is my PC AI-ready?' check and upgrade", show: "a PC check showing whether it can run local AI" },
        gaming:  { fit: "low",  offer: "a 'try local AI' night on your stations", show: "players trying an AI image generator on your PCs" },
        resale:  { fit: "core", offer: "used high-VRAM cards tested for AI", show: "a used card passing an AI stress test" }
      }
    },
    {
      id: "mining", name: "Used ex-mining GPUs", short: "ex-mining GPUs", category: "Resale",
      description: "Ex-crypto-mining graphics cards that flooded resale sites at low prices, now losing appeal as new cards arrive.",
      story: "Low prices on ex-mining cards drew a rush of bargain hunters, but searches are fading as buyers wait for the new generation.",
      seed: 41, noise: 2.0, weekly: 1.5, mentionsPerPoint: 7,
      shape: function (t) { return t < 10 ? 50 + 2.2 * t : 22 + 50 * Math.exp(-(t - 10) / 35); },
      ideas: {
        pcshop:  { fit: "side", offer: "tested ex-mining graphics cards", show: "an ex-mining card passing a stress test" },
        online:  { fit: "side", offer: "ex-mining cards with a 90-day warranty", show: "how you test each ex-mining card" },
        builder: { fit: "side", offer: "budget builds with tested ex-mining cards", show: "a budget build with an ex-mining card" },
        repair:  { fit: "core", offer: "fan and thermal-paste refreshes for ex-mining cards", show: "a card's temperatures before and after a refresh" },
        gaming:  { fit: "low",  offer: "a 'what's inside our stations' post", show: "your stations and the parts inside them" },
        resale:  { fit: "core", offer: "ex-mining graphics cards", show: "an ex-mining card being cleaned and tested" }
      }
    },
    {
      id: "ssd", name: "NVMe SSD upgrades", short: "SSD upgrades", category: "Storage",
      description: "Swapping in a fast NVMe SSD to speed up an older PC or laptop: a steady, year-round upgrade.",
      story: "Storage upgrades are a steady year-round search, with small swings around weekends.",
      seed: 53, noise: 1.8, weekly: 2.2, mentionsPerPoint: 4,
      shape: function (t) { return 50 + Math.sin(t / 9); },
      ideas: {
        pcshop:  { fit: "core", offer: "NVMe SSD upgrade kits", show: "a load-time test before and after an SSD swap" },
        online:  { fit: "core", offer: "an NVMe SSD and cloning-kit bundle", show: "a laptop booting before and after the upgrade" },
        builder: { fit: "side", offer: "a storage upgrade add-on for every build", show: "game load times on a fast NVMe drive" },
        repair:  { fit: "core", offer: "an SSD upgrade and data-transfer service", show: "an old laptop made fast again with an SSD" },
        gaming:  { fit: "side", offer: "faster-loading stations", show: "a game loading on your upgraded stations" },
        resale:  { fit: "side", offer: "laptops refreshed with new NVMe SSDs", show: "a refurbished laptop booting in seconds" }
      }
    },
    {
      id: "prevgen", name: "Previous-gen graphics cards", short: "previous-gen GPUs", category: "Graphics cards",
      description: "Last generation's graphics cards. Still good value, but buyers are holding off for new cards and the price cuts that follow.",
      story: "Interest is drifting down as buyers wait for next-gen launches and the price cuts that usually come after them.",
      seed: 67, noise: 2.0, weekly: 2.6, mentionsPerPoint: 3,
      shape: function (t) { return 70 - 0.4 * t; },
      ideas: {
        pcshop:  { fit: "core", offer: "previous-generation graphics cards", show: "the best-value previous-gen card right now" },
        online:  { fit: "core", offer: "previous-generation graphics cards", show: "a price-per-frame comparison of previous-gen cards" },
        builder: { fit: "core", offer: "value builds with previous-gen cards", show: "a value build with a previous-gen card" },
        repair:  { fit: "low",  offer: "a 'should you upgrade yet?' check-up post", show: "a quick upgrade check on a customer's PC" },
        gaming:  { fit: "side", offer: "older stations at a lower hourly rate", show: "your value stations" },
        resale:  { fit: "core", offer: "used previous-generation graphics cards", show: "a used card's frame rates in today's games" }
      }
    }
  ];

  root.TS_DATA = { businessTypes: businessTypes, budgets: budgets, trends: trends };
})(typeof window !== "undefined" ? window : globalThis);
