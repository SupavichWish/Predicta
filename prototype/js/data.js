/* Predicta prototype sample content. Everything here is simulated: no real data, no external services.
   Each trend has a "shape" (its underlying path over the 60 days, t = 0 is 59 days ago, t = 59 is today)
   that model.js turns into daily search-interest and social-mention numbers with seeded noise,
   so the demo looks the same on every load. */
(function (root) {
  "use strict";

  var businessTypes = [
    { id: "cafe", label: "Café or bakery", noun: "café",
      unit: "orders of the special and sell-through (sold ÷ made)",
      channel: "Instagram Reel", feature: "on your counter board" },
    { id: "restaurant", label: "Restaurant or food truck", noun: "restaurant",
      unit: "dishes sold per service and leftover portions",
      channel: "Instagram Reel and Google Business post", feature: "on your specials board" },
    { id: "boutique", label: "Clothing boutique", noun: "boutique",
      unit: "units sold and sell-through by size",
      channel: "Instagram Reel or TikTok", feature: "in your window and on the front table" },
    { id: "online", label: "Online shop", noun: "online shop",
      unit: "product-page views, add-to-cart rate and orders",
      channel: "TikTok and an email to your list", feature: "at the top of your homepage" },
    { id: "salon", label: "Beauty salon or spa", noun: "salon",
      unit: "bookings of the service and add-on rate",
      channel: "Instagram Reel with a before-and-after", feature: "on your booking page and at reception" },
    { id: "gift", label: "Gift or lifestyle store", noun: "gift store",
      unit: "units sold and average basket size",
      channel: "Instagram Reel and a window sign", feature: "by the till and in the window" }
  ];

  var budgets = [
    { id: "low", label: "Low", hint: "under $200", promo: null, spend: "small test budget",
      scale: "double the batch for the following weekend" },
    { id: "medium", label: "Medium", hint: "$200–$1,000", promo: "$50–$150", spend: "few hundred dollars",
      scale: "extend it for another two weeks and keep the best-selling variation" },
    { id: "high", label: "High", hint: "$1,000+", promo: "$500 or more", spend: "larger budget",
      scale: "make it a permanent line and widen where you sell it" }
  ];

  function logistic(t, mid, width) { return 1 / (1 + Math.exp(-(t - mid) / width)); }

  var trends = [
    {
      id: "ube", name: "Ube drinks and desserts", short: "ube", category: "Food & drink",
      description: "Purple-yam flavour moving from Filipino bakeries into mainstream lattes, soft serve and pastries.",
      story: "Filipino bakeries started this; recipe videos are now pulling it onto mainstream café menus.",
      seed: 11, noise: 2.2, weekly: 1.6, mentionsPerPoint: 6,
      shape: function (t) { return 18 + 40 * Math.pow(t / 59, 2.2); },
      ideas: {
        cafe:       { fit: "core", offer: "an ube latte", show: "an ube latte being poured, purple swirl and all" },
        restaurant: { fit: "core", offer: "an ube dessert special", show: "the ube dessert being plated" },
        boutique:   { fit: "low",  offer: "style a purple, ube-inspired outfit for your feed", show: "a purple, ube-inspired outfit" },
        online:     { fit: "side", offer: "a limited purple 'ube' colourway of a bestseller", show: "the purple colourway next to an ube drink" },
        salon:      { fit: "side", offer: "an ube-purple nail colour of the week", show: "a fresh set of ube-purple nails" },
        gift:       { fit: "side", offer: "an ube snack gift box", show: "the ube gift box being packed" }
      }
    },
    {
      id: "pistachio", name: "Pistachio cream desserts", short: "pistachio cream", category: "Food & drink",
      description: "Pistachio-cream fillings in chocolate bars, croissants and drinks after a fast viral climb.",
      story: "A viral run of pistachio-filled chocolate pushed it into croissants, lattes and gelato. The climb has stopped, but interest is still high.",
      seed: 23, noise: 2.0, weekly: 1.4, mentionsPerPoint: 9,
      shape: function (t) { return 24 + 54 * logistic(t, 26, 5) - 0.025 * Math.pow(Math.max(0, t - 48), 2); },
      ideas: {
        cafe:       { fit: "core", offer: "a pistachio cream croissant", show: "a pistachio cream croissant being cut open" },
        restaurant: { fit: "core", offer: "a pistachio cream dessert", show: "the dessert being filled with pistachio cream" },
        boutique:   { fit: "low",  offer: "a pistachio-green styling post", show: "pistachio-green pieces styled together" },
        online:     { fit: "side", offer: "a pistachio-green colourway of a bestseller", show: "the pistachio-green version being unboxed" },
        salon:      { fit: "side", offer: "a pistachio-green nail colour of the week", show: "a pistachio-green manicure" },
        gift:       { fit: "core", offer: "pistachio sweets gift boxes", show: "a pistachio gift box being opened" }
      }
    },
    {
      id: "barrel", name: "Barrel-leg jeans", short: "barrel-leg jeans", category: "Fashion",
      description: "Curved denim that's wide through the knee, picking up where wide-leg and straight fits left off.",
      story: "Fashion press and try-on videos are pushing curved denim as the next fit after wide-leg.",
      seed: 37, noise: 2.0, weekly: 1.8, mentionsPerPoint: 5,
      shape: function (t) { return 28 + 0.5 * t; },
      ideas: {
        cafe:       { fit: "low",  offer: "a 'what our team is wearing' post featuring barrel-leg jeans", show: "your team's barrel-leg looks behind the counter" },
        restaurant: { fit: "low",  offer: "a staff-style post featuring barrel-leg jeans", show: "your team's barrel-leg looks during service" },
        boutique:   { fit: "core", offer: "barrel-leg jeans in two washes", show: "a try-on of barrel-leg jeans styled three ways" },
        online:     { fit: "core", offer: "barrel-leg jeans in your core sizes", show: "a try-on showing the barrel-leg fit" },
        salon:      { fit: "low",  offer: "a 'new jeans, new hair' styling post", show: "a fresh cut styled with barrel-leg jeans" },
        gift:       { fit: "side", offer: "denim care kits and iron-on patches", show: "a denim care kit in action" }
      }
    },
    {
      id: "mesh", name: "Mesh ballet flats", short: "mesh flats", category: "Fashion",
      description: "See-through mesh flats that spread fast over the summer and are now losing steam.",
      story: "A summer hit. Searches began falling as the weather turned, and social posts are moving on.",
      seed: 41, noise: 2.0, weekly: 1.5, mentionsPerPoint: 7,
      shape: function (t) { return t < 10 ? 50 + 2.2 * t : 22 + 50 * Math.exp(-(t - 10) / 35); },
      ideas: {
        cafe:       { fit: "low",  offer: "a light-hearted 'spot the mesh flats' post", show: "customers' shoes (with permission)" },
        restaurant: { fit: "low",  offer: "a light-hearted 'spot the mesh flats' post", show: "guests' shoes (with permission)" },
        boutique:   { fit: "core", offer: "mesh ballet flats", show: "mesh flats styled with socks for colder days" },
        online:     { fit: "core", offer: "mesh ballet flats", show: "mesh flats styled with socks for colder days" },
        salon:      { fit: "side", offer: "a 'flats-ready' pedicure package", show: "a pedicure finished for flats season" },
        gift:       { fit: "side", offer: "mesh-flats-and-socks gift sets", show: "a flats-and-socks gift set" }
      }
    },
    {
      id: "barrier", name: "Skin-barrier skincare", short: "skin-barrier care", category: "Beauty",
      description: "Ceramide creams and gentle routines that repair the skin barrier: a steady, year-round favourite.",
      story: "Ceramides and 'barrier repair' are a steady year-round search, with small swings from week to week.",
      seed: 53, noise: 1.8, weekly: 2.2, mentionsPerPoint: 4,
      shape: function (t) { return 50 + Math.sin(t / 9); },
      ideas: {
        cafe:       { fit: "low",  offer: "a cross-promotion with a local skin-care studio", show: "a winter skin tip from a local skin-care pro" },
        restaurant: { fit: "low",  offer: "a cross-promotion with a local skin-care studio", show: "a winter skin tip from a local skin-care pro" },
        boutique:   { fit: "side", offer: "barrier balms at the till", show: "a barrier balm next to your winter knits" },
        online:     { fit: "core", offer: "a 3-step barrier-repair routine bundle", show: "the routine being applied, step by step" },
        salon:      { fit: "core", offer: "a barrier-repair facial", show: "a before-and-after of the barrier-repair facial" },
        gift:       { fit: "side", offer: "gentle skincare gift sets", show: "a skincare gift set being wrapped" }
      }
    },
    {
      id: "pickleball", name: "Pickleball gear and style", short: "pickleball", category: "Lifestyle",
      description: "Paddles, bags and court outfits. Still a big hobby, but online buzz is easing after a long boom.",
      story: "Still widely played, but buzz is easing after a long boom, and gear searches are drifting down.",
      seed: 67, noise: 2.0, weekly: 2.6, mentionsPerPoint: 3,
      shape: function (t) { return 70 - 0.4 * t; },
      ideas: {
        cafe:       { fit: "side", offer: "a post-game smoothie deal for local players", show: "players stopping by after a game" },
        restaurant: { fit: "side", offer: "a league-night deal for local pickleball players", show: "a table of players after a match" },
        boutique:   { fit: "side", offer: "court-ready outfits", show: "an outfit that works on court and after" },
        online:     { fit: "core", offer: "pickleball paddle and bag bundles", show: "a paddle and bag bundle being unboxed" },
        salon:      { fit: "side", offer: "a post-game recovery massage add-on", show: "a recovery treatment after a match" },
        gift:       { fit: "core", offer: "pickleball gift bundles", show: "a pickleball gift bundle being put together" }
      }
    }
  ];

  root.TS_DATA = { businessTypes: businessTypes, budgets: budgets, trends: trends };
})(typeof window !== "undefined" ? window : globalThis);
