export function generateGammaPrompt(property, data, isNew = false) {
  const lines = [];

  if (isNew) {
    lines.push(`This presentation was cloned from another property. Replace the old property address with "${property.address}" everywhere it appears (there are 3 spots: the cover slide subtitle, the showings heading, and the Realtor.ca heading). Do not change the design, images, layout, or any fixed text other than the address and the stats below.`);
    lines.push("");
  } else {
    lines.push("Update only the stats and numbers on each slide. Do not change the design, images, layout, or any fixed text.");
    lines.push("");
  }

  // Check if bundle
  const isBundle = property.bundle_addresses && property.bundle_addresses.length > 1;
  if (isBundle) {
    lines.push(`This is a bundle report with ${property.bundle_addresses.length} properties.`);
    lines.push("");
  }

  // SLIDE 2 - SHOWINGS
  lines.push("SLIDE 2 - SHOWINGS:");
  lines.push("Replace all showing content with:");
  lines.push("");

  const showingCount = data.showings_7days || 0;
  lines.push(`Showings: ${showingCount} in past 7 days`);
  lines.push("");

  if (data.showings && data.showings.length > 0) {
    // Separate regular showings from open houses
    const regularShowings = [];
    const openHouseEntries = [];

    for (const s of data.showings) {
      const fb = (s.feedback || "").toLowerCase();
      if (fb.startsWith("groups") || fb.startsWith("couples") || fb.startsWith("visitors") || fb.includes("open house")) {
        openHouseEntries.push(s);
      } else {
        regularShowings.push(s);
      }
    }

    for (const s of regularShowings) {
      lines.push(`${s.dateTime || "Date/Time not available"}`);
      lines.push(`${s.feedback || "Pending Feedback"}`);
      lines.push("");
    }

    const ohCount = (data.open_houses || 0) + openHouseEntries.length;
    lines.push(`Open Houses: ${ohCount} in past 7 days`);
    if (openHouseEntries.length > 0) {
      lines.push("");
      for (const oh of openHouseEntries) {
        lines.push(`${oh.dateTime || "Date/Time not available"}`);
        lines.push(`${oh.feedback || "No details available"}`);
        lines.push("");
      }
    }
  } else {
    lines.push(`Open Houses: ${data.open_houses || 0} in past 7 days`);
  }

  lines.push("");

  // SLIDE 3 - REALTOR.CA
  lines.push("SLIDE 3 - REALTOR.CA:");
  lines.push(`Views This Week: ${data.realtor_views_week || 0}`);
  lines.push(`Total Views: Add ${data.realtor_views_week || 0} to the existing Total Views number already shown in the presentation.`);
  lines.push(`Favourites: ${data.realtor_favs_week || 0}`);
  lines.push(`Total Favourites: Add ${data.realtor_favs_week || 0} to the existing Total Favourites number already shown in the presentation.`);

  // Bar chart: shift instruction instead of exact values
  if (isNew || property.report_status === "new_listing") {
    lines.push(`Replace the vertical bar chart with these exact values (keep bars vertical, show the number on top of each bar):`);
    lines.push(`3 Weeks Ago: 0`);
    lines.push(`2 Weeks Ago: 0`);
    lines.push(`Last Week: 0`);
    lines.push(`This Week: ${data.realtor_views_week || 0}`);
  } else {
    lines.push(`For the vertical bar chart: shift all existing bar values one position to the left (drop the oldest bar, the old "2 Weeks Ago" becomes "3 Weeks Ago", old "Last Week" becomes "2 Weeks Ago", old "This Week" becomes "Last Week") and add ${data.realtor_views_week || 0} as the new "This Week" bar. Keep bars vertical with the number on top of each bar.`);
  }
  lines.push("");

  // SLIDE 4 - OREB CLIENT ACTIVITY
  if (data.portal_matches || data.portal_views || data.client_favourites || data.agent_views) {
    lines.push("SLIDE 4 - OREB CLIENT ACTIVITY:");
    lines.push(`Portal Matches: ${data.portal_matches || 0} active searches matching this property`);
    lines.push(`Portal Views: ${data.portal_views || 0} views from client portals`);
    lines.push(`Client Favourites this week: ${data.client_favourites || 0} favourites`);
    lines.push(`Agent Views: ${data.agent_views || 0} views from real estate agents`);
  } else {
    lines.push("SLIDE 4 - OREB CLIENT ACTIVITY:");
    lines.push("N/A");
  }
  lines.push("");

  // SLIDE 5 - SOCIAL MEDIA
  lines.push("SLIDE 5 - SOCIAL MEDIA:");
  const igVal = data.ig_impressions || 0;
  const fbVal = data.fb_reach || 0;
  const ytVal = data.yt_impressions;

  if (igVal === 0 && fbVal === 0 && !ytVal) {
    lines.push("N/A");
  } else {
    if (igVal > 0) lines.push(`${igVal.toLocaleString()} Instagram impressions`);
    if (fbVal > 0) lines.push(`${fbVal.toLocaleString()} Facebook reach`);
    if (ytVal) lines.push(`${ytVal} YouTube impressions`);
  }

  return lines.join("\n");
}
