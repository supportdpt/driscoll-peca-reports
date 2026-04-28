import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Anthropic API key not configured" }, { status: 500 });
    }

    let prompt = "";

    if (action === "generate_email") {
      const { status, clientName, address, gammaLink, daysOnMarket } = body;

      const rulesMap = {
        new_listing: `Write an email from Tania Aleman to ${clientName} for their NEW listing at ${address}.
Rules:
- Greeting: Hi ${clientName}
- Introduce Tania by name and title: Client Care & Marketing Specialist
- Mention she will be the weekly update contact every Monday
- Congratulate on going live
- Mention the listing has been on the market for ${daysOnMarket || "a few"} days and is already generating interest across all active platforms
- Include the Gamma link as a hyperlink on the word "HERE" like: You can view your full report HERE
- The actual URL to link is: ${gammaLink || "[Gamma Link]"}
- Include disclaimer: this link refreshes weekly, so past data will not appear in previous emails, all data is tracked internally, PDF reports for comparison can be provided upon request
- Close warmly
- Tone: warm, professional, enthusiastic but not over the top`,

        ongoing: `Write an email from Tania Aleman to ${clientName} for their ONGOING weekly report at ${address}.
Rules:
- Greeting: Hi ${clientName}
- Open with a varied one-sentence opener appropriate to the current season in Eastern Ontario. Never repeat the same opener two weeks in a row. Examples: "Hope the spring sunshine is treating you well.", "Happy Monday!", "Hope you had a great weekend."
- Briefly introduce the weekly report
- Include the Gamma link as a hyperlink on the word "HERE" like: You can view your full report HERE
- The actual URL to link is: ${gammaLink || "[Gamma Link]"}
- Include disclaimer: this link refreshes weekly and past data is tracked internally
- Tone: friendly, brief, consistent`,

        relisting: `Write an email from Tania Aleman to ${clientName} for their RELISTED property at ${address}.
Rules:
- Greeting: Hi ${clientName}
- Express it is good to be back in touch
- Mention the property is live again with updated performance data
- Include the Gamma link as a hyperlink on the word "HERE" like: You can view your full report HERE
- The actual URL to link is: ${gammaLink || "[Gamma Link]"}
- Include disclaimer: link updates weekly, internal records are maintained
- Tone: positive, forward-looking, do not dwell on why it was off market`,

        sold: `Write an email from Tania Aleman to ${clientName} about the SALE of ${address}.
Rules:
- Greeting: Dear ${clientName}
- Congratulate on the sale
- Mention the report focuses on the remaining property or properties and their weekly performance
- Include the Gamma link as a hyperlink on the word "HERE" like: You can view your full report HERE
- The actual URL to link is: ${gammaLink || "[Gamma Link]"}
- Tone: celebratory but professional, brief`,
      };

      prompt = `${rulesMap[status] || rulesMap.ongoing}

GLOBAL RULES (apply to ALL emails):
- Subject line MUST be exactly: \u{1F3E1} Weekly Listing Update: \u{1F4CD} ${address}
- The Gamma link must appear as a hyperlink on the word "HERE", not as a raw URL
- Never use em dashes anywhere (use commas or periods instead)
- Keep the email to 5-8 sentences max (not counting the signature)
- Never sound robotic or templated. Vary sentence structure every time.
- Never include property stats or numbers in the email body (that is what the Gamma report is for)
- End with EXACTLY this signature block:

Best,
Tania Aleman
Client Care & Marketing Specialist | Driscoll-Peca Team
REAL Brokerage Ontario Ltd., Brokerage
www.driscollpeca.com

Write ONLY the email. Start with "Subject:" on the first line. No explanation, no commentary.`;

    } else if (action === "smooth_feedback") {
      const { feedback } = body;

      prompt = `You are reviewing real estate showing feedback written by a buyer's agent. Your job is to smooth harsh or emotionally charged feedback while keeping ALL factual information intact.

RULES:
- Do NOT summarize or shorten the feedback
- Do NOT interpret or add meaning that was not there
- ONLY clean grammar and smooth harsh or emotional tone
- MAINTAIN the original intent and ALL factual details
- MAINTAIN similar length to the original
- If the feedback is already neutral or positive, return it EXACTLY as written with no changes
- Write in professional paragraphs, no bullets

Original feedback:
"${feedback}"

Return ONLY the smoothed feedback text. No explanation, no quotes around it, no commentary.`;

    } else if (action === "pending_followup") {
      const { agentName, agentBrokerage, agentEmail, agentPhone, propertyAddress, showingDateTime } = body;

      prompt = `Generate a complete pending feedback follow-up package for a real estate showing.

CONTEXT:
- Agent: ${agentName}
- Brokerage: ${agentBrokerage}
- Email: ${agentEmail}
- Phone: ${agentPhone}
- Property: ${propertyAddress}
- Showing: ${showingDateTime}
- Sender: Tania Aleman from the Driscoll-Peca Team

Generate THREE sections separated by "---":

SECTION 1: SMS / TEXT MESSAGE
Write a friendly, brief text message from Tania to the agent asking for showing feedback. Include the property address and exact date/time. Use one emoji (smile). Never use em dashes. Keep it warm and professional. Example tone: "Hi [Name]! This is Tania Aleman from the Driscoll-Peca Team. Just following up on your showing at [address] ([date, time]). Any thoughts you can share would be really appreciated. Thank you!"

SECTION 2: DIRECTORY ENTRY
Format the agent's contact info exactly like this:
Name: ${agentName}
Brokerage: ${agentBrokerage}
Email: ${agentEmail}
Phone: ${agentPhone}

SECTION 3: IF THEY REPLY (template)
Write a short, warm thank-you reply template that Tania can use when the agent responds. Keep it natural, 1-2 sentences. Example tone: "Thanks so much, [Name], really appreciate the update! Please keep me posted as things evolve."

SECTION 4: SHOWINGTIME INPUT (template)
Write a brief, professional summary suitable for entering into ShowingTime as feedback. 1-2 sentences, factual, neutral tone. Leave a placeholder like "[details from agent reply]" since we do not know the feedback yet.

Write ALL four sections. Separate each with "---". No other commentary.`;

    } else if (action === "reply_to_agent") {
      const { agentName, agentReply, propertyAddress } = body;

      prompt = `A real estate agent replied to a feedback request. Generate two things:

CONTEXT:
- Agent: ${agentName}
- Property: ${propertyAddress}
- Agent's reply: "${agentReply}"
- Sender: Tania Aleman from the Driscoll-Peca Team

Generate TWO sections separated by "---":

SECTION 1: REPLY TO AGENT
Write a warm, brief thank-you reply from Tania to the agent based on what they said. Be specific to their feedback (not generic). Never use em dashes. 1-3 sentences.

SECTION 2: SHOWINGTIME INPUT
Write a professional, factual summary of the agent's feedback suitable for entering into ShowingTime. Clean grammar, neutral tone, no interpretation, no em dashes. Maintain the agent's intent but smooth any harsh language. 1-3 sentences.

Write both sections. Separate with "---". No other commentary.`;

    } else {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2048,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json({ error: `Anthropic API error: ${err}` }, { status: response.status });
    }

    const result = await response.json();
    const text = result.content?.[0]?.text || "";

    return NextResponse.json({ success: true, text, action });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
