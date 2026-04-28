// Email generation rules per status type
export const EMAIL_RULES = {
  new_listing: {
    label: "New Listing Intro",
    greeting: "Hello",
    rules: [
      "Introduce Tania by name, mention she will be the weekly update contact every Monday",
      "Congratulate on going live",
      "Mention days on market and that it is already performing across all platforms",
      "Include Gamma link with viewing instruction",
      "Include disclaimer: link refreshes weekly, past data tracked internally, PDF reports available on request",
      "Close warmly",
    ],
    tone: "warm, professional, enthusiastic but not over the top",
  },
  ongoing: {
    label: "Ongoing Weekly",
    greeting: "Dear",
    rules: [
      "Open with a seasonal or warm line that varies every time, appropriate to current season and week",
      "Introduce the weekly report",
      "Include Gamma link",
      "Offer availability for questions",
      "Include disclaimer: link refreshes weekly, data tracked internally",
    ],
    tone: "friendly, brief, consistent",
  },
  relisting: {
    label: "Relisting / Back on Market",
    greeting: "Hello",
    rules: [
      "Express it is good to reconnect",
      "Mention property is live again with updated performance",
      "Include Gamma link",
      "Include disclaimer: link updates weekly, internal records maintained",
    ],
    tone: "positive, forward-looking, no dwelling on why it was off market",
  },
  sold: {
    label: "Congratulations on Sale",
    greeting: "Dear",
    rules: [
      "Congratulate on the sale",
      "Mention report focuses on remaining property or properties and their performance",
      "Include Gamma link",
    ],
    tone: "celebratory but professional, brief",
  },
};

export const EMAIL_GLOBAL_RULES = [
  "Subject line ALWAYS exactly: Weekly Listing Update: {ADDRESS}",
  "Always sign as Tania Aleman (no accent mark)",
  "Never use em dashes",
  "Keep emails short: 5-8 sentences max not counting signature",
  "Never sound robotic or templated. Vary sentence structure each time",
  "For bundles: address all owners by name, reference all properties",
  "Gamma link always preceded by natural invitation to view the report",
  "Never include stats or numbers in the email body",
  "Close with Best, followed by Tania Aleman",
];

// MLS columns mapped to OREB slide labels
export const MLS_TO_OREB = {
  "Client Portals": "Portal Matches",
  "Client Views": "Portal Views",
  "Client Favourites": "Client Favourites this week",
  "Agent Views": "Agent Views",
};

// Platforms that need screenshots per property (IG and FB handled in bulk grid step)
export const PLATFORMS = [
  { id: "realtor", name: "Realtor.ca", description: "7-day stats + all history + 4-week chart", required: true },
  { id: "showingtime", name: "ShowingTime", description: "Showings + written feedback", required: true },
  { id: "youtube", name: "YouTube", description: "Video impressions (if applicable)", required: false },
];

// Property statuses
export const STATUSES = {
  new_listing: { label: "New Listing", color: "bg-teal/20 text-teal", icon: "+" },
  ongoing: { label: "Ongoing", color: "bg-sky/20 text-sky", icon: "~" },
  relisting: { label: "Relisting", color: "bg-yellow-100 text-yellow-700", icon: "!" },
  sold: { label: "Sold", color: "bg-coral/20 text-coral", icon: "*" },
};
