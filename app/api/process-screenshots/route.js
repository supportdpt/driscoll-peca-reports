import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const formData = await request.formData();
    const platform = formData.get("platform");
    const file = formData.get("screenshot");
    const propertyAddress = formData.get("property_address") || "unknown property";

    if (!file) {
      return NextResponse.json({ error: "No screenshot uploaded" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Anthropic API key not configured. Add ANTHROPIC_API_KEY in Vercel Environment Variables." }, { status: 500 });
    }

    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    const mediaType = file.type || "image/png";

    const prompts = {
      mls: `You are reading a screenshot of an MLS Matrix "My Hit Counters" report showing real estate listing statistics.

Extract ALL properties visible in this screenshot. For each property, extract:
- ML# (MLS number)
- Address
- Status (e.g. ACT)
- Type (e.g. RESI, RESILEASE, COMM, CONDO)
- Price
- Stat Date
- Client Portals (number)
- Client Views (number)
- Client Favourites (number)
- Agent Views (number)

Respond ONLY with valid JSON. No markdown, no backticks, no explanation. Format:
{"properties": [{"mls": "...", "address": "...", "status": "...", "type": "...", "price": "...", "stat_date": "...", "client_portals": 0, "client_views": 0, "client_favourites": 0, "agent_views": 0}]}`,

      realtor: `You are reading a screenshot of Realtor.ca property statistics dashboard.

Extract these exact metrics:
- Views This Week (number)
- Total Views (number)
- Favourites This Week (number)
- Total Favourites (number)
- If a 4-week bar chart is visible, extract each week's value (3 Weeks Ago, 2 Weeks Ago, Last Week, This Week)

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"realtor_views_week": 0, "realtor_views_total": 0, "realtor_favs_week": 0, "realtor_favs_total": 0, "chart_3weeks": 0, "chart_2weeks": 0, "chart_lastweek": 0, "chart_thisweek": 0}`,

      showingtime: `You are reading a screenshot of ShowingTime showing data for a real estate listing.

Extract:
- Number of showings in past 7 days
- Total showings to date
- Number of open houses in past 7 days
- For each individual showing: the date and time, and the feedback text (if any). If no feedback is written, use exactly "Pending Feedback".

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"showings_7days": 0, "total_showings": 0, "open_houses": 0, "showings": [{"dateTime": "Thursday April 16, 7:00 pm", "feedback": "feedback text or Pending Feedback"}]}`,

      instagram: `You are reading a screenshot of an Instagram profile grid showing multiple posts with view counts visible on each post thumbnail.

The property being reported on is: PROPERTY_ADDRESS_PLACEHOLDER

Look through all visible posts and find the one that matches this property. It may show the property address, street name, city name, price, or a recognizable photo of the property. The view/impression count appears as a number with an eye icon on the thumbnail (e.g. "5,703" or "3,765").

If you find a matching post, extract its view count. If you see multiple posts for this property, use the one with the highest views. If you cannot identify which post belongs to this property, return all visible post counts and let the user choose.

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"ig_impressions": 0, "all_posts": [{"description": "brief description of post", "views": 0}]}`,

      facebook: `You are reading a screenshot of a Facebook page grid showing multiple posts/reels with view counts visible on each thumbnail.

The property being reported on is: PROPERTY_ADDRESS_PLACEHOLDER

Look through all visible posts and find the one that matches this property. It may show the property address, street name, city name, price, or a recognizable photo of the property. The view count appears as a number with an eye icon on the thumbnail (e.g. "5.1K" or "322"). Convert "K" to thousands (5.1K = 5100).

If you find a matching post, extract its view count. If you see multiple posts for this property, use the one with the highest views. If you cannot identify which post belongs to this property, return all visible post counts and let the user choose.

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"fb_reach": 0, "all_posts": [{"description": "brief description of post", "views": 0}]}`,

      youtube: `You are reading a screenshot of YouTube video statistics.

Extract:
- Impressions or Views (whichever is visible)

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"yt_impressions": 0}`,

      master_sheet: `You are reading a screenshot of a Google Sheet that contains a master list of real estate properties.

The sheet has 3 columns:
- Column A: Address (may contain multiple addresses separated by "/")
- Column B: Gamma Link (a URL, or the word "nuevo" if no presentation exists yet)
- Column C: Owner(s) (client names)

Extract every row. Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"properties": [{"address": "...", "gamma_link": "...", "owners": "..."}]}`,

      social_sheet: `You are reading a screenshot of a Google Sheet containing social media links per property.

Extract each row with:
- Address
- Facebook link (or "Na" if not available)
- Instagram link (or "Na" if not available)
- YouTube link if visible (or null)

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"properties": [{"address": "...", "facebook_link": "...", "instagram_link": "...", "youtube_link": null}]}`,

      instagram_grid: `You are reading a screenshot of an Instagram profile grid (@driscollpecateam) showing multiple real estate property posts. Each post thumbnail shows a view count (eye icon with a number like "1,354" or "5,703").

These are the properties we need to find stats for: PROPERTY_ADDRESS_PLACEHOLDER

Extract EVERY post visible in this screenshot that appears to be a property listing. For each post extract:
- The property address or location name visible on the post (e.g. "84 LEEDER COTTAGE RD", "213 BRISTOL CRES", "10969 GILMOUR RD", "933 CRAIG RD")
- The view count shown on the thumbnail

Posts that are team branding, agent photos, or general content (not property-specific) should be skipped.

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"posts": [{"address": "84 Leeder Cottage Rd", "description": "Toledo property listing $599,900", "views": 5703}]}`,

      facebook_grid: `You are reading a screenshot of a Facebook page (The Driscoll-Peca Team) showing multiple real estate property posts/reels. Each post thumbnail shows a view count (eye icon with a number like "5.1K", "322", "43K", "765").

These are the properties we need to find stats for: PROPERTY_ADDRESS_PLACEHOLDER

Extract EVERY post visible in this screenshot that appears to be a property listing. For each post extract:
- The property address or location name visible on the post
- The view count shown on the thumbnail. Convert K to full numbers (5.1K = 5100, 43K = 43000, 4.9K = 4900).

Posts that are team branding, agent photos, or general content (not property-specific) should be skipped.

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"posts": [{"address": "5400 Main Street", "description": "Osgoode property listing $789,900", "views": 8585}]}`,

      realtor_bulk: `You are reading a screenshot of Realtor.ca listing insights. This may show stats for one or multiple properties.

The active properties are: PROPERTY_ADDRESS_PLACEHOLDER

For EACH property visible in this screenshot, extract:
- Property address (match to the list above)
- Views This Week (7 day count)
- Total Views (all history)
- Favourites This Week (7 day count)
- Total Favourites (all history)

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"properties": [{"address": "189 Maple Grove St", "views_this_week": 45, "total_views": 1200, "favourites_this_week": 3, "total_favourites": 28}]}`,

      showingtime_bulk: `You are reading a screenshot of ShowingTime showing data. This may show showings for one or multiple properties.

The active properties are: PROPERTY_ADDRESS_PLACEHOLDER

For EACH property visible in this screenshot, extract:
- Property address (match to the list above)
- Number of showings in past 7 days
- Total showings to date
- Number of open houses in past 7 days
- For each individual showing: date/time and feedback text. If feedback starts with "groups", "couples", or "visitors", it is an Open House entry. If no feedback text exists, use exactly "Pending Feedback".

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"properties": [{"address": "189 Maple Grove St", "showings_7days": 3, "total_showings": 15, "open_houses": 0, "showings": [{"dateTime": "Thursday April 16, 7:00 pm", "feedback": "feedback text or Pending Feedback"}]}]}`,

      agent_directory: `You are reading a screenshot of a ShowingTime agent directory entry or contact information for a real estate agent.

Extract:
- Agent name (full name)
- Brokerage name
- Email address
- Phone number

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"name": "Nicole Velthuis", "brokerage": "Royal LePage Team Realty", "email": "nicole@example.com", "phone": "(613) 794-7685"}`,

      agent_reply: `You are reading a screenshot of a text message or email reply from a real estate agent who was asked for showing feedback on a property.

Extract the key content of their reply. What did the buyers think? Are they interested? Any concerns?

Respond ONLY with valid JSON. No markdown, no backticks. Format:
{"reply_text": "the full text of their reply summarized"}`,
    };

    let systemPrompt = prompts[platform];
    if (!systemPrompt) {
      return NextResponse.json({ error: `Unknown platform: ${platform}` }, { status: 400 });
    }
    systemPrompt = systemPrompt.replace(/PROPERTY_ADDRESS_PLACEHOLDER/g, propertyAddress);

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: mediaType, data: base64 },
              },
              { type: "text", text: systemPrompt },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json({ error: `Anthropic API error: ${err}` }, { status: response.status });
    }

    const result = await response.json();
    const text = result.content?.[0]?.text || "";

    // Parse JSON from response
    try {
      const cleaned = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      return NextResponse.json({ success: true, data: parsed, platform });
    } catch {
      return NextResponse.json({ success: true, data: text, platform, raw: true });
    }
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
