"use client";

import { useState, useRef } from "react";
import { generateGammaPrompt } from "../lib/gamma-prompt";

const UPLOAD_CATEGORIES = [
  { id: "master_sheet", label: "Master Sheet (Gamma Links)", description: "Google Sheet with Address, Gamma Link, Owner columns", multi: false },
  { id: "mls", label: "MLS Hit Counters", description: "My Matrix > My Listings > Hit Counters screenshot", multi: true },
  { id: "social_sheet", label: "Social Media Links Sheet", description: "Google Sheet with FB/IG/YT links per property", multi: false },
  { id: "realtor", label: "Realtor.ca Stats (all properties)", description: "Screenshots of 7-day + all history for each property. Upload as many as needed.", multi: true },
  { id: "showingtime", label: "ShowingTime (all properties)", description: "Screenshots of showings + feedback for all properties. Upload as many as needed.", multi: true },
  { id: "instagram_grid", label: "Instagram Grid", description: "Grid view of @driscollpecateam showing property posts with view counts", multi: true },
  { id: "facebook_grid", label: "Facebook Grid", description: "Reels tab of The Driscoll-Peca Team page with view counts", multi: true },
];

export default function Home() {
  const [phase, setPhase] = useState("upload"); // upload | processing | results
  const [files, setFiles] = useState({});
  const [processing, setProcessing] = useState(false);
  const [processLog, setProcessLog] = useState([]);
  const [results, setResults] = useState(null);
  const [editableResults, setEditableResults] = useState(null);
  const fileRefs = useRef({});

  function handleFiles(categoryId, newFiles) {
    setFiles((prev) => {
      const existing = prev[categoryId] || [];
      const isMulti = UPLOAD_CATEGORIES.find((c) => c.id === categoryId)?.multi;
      return { ...prev, [categoryId]: isMulti ? [...existing, ...newFiles] : newFiles };
    });
  }

  function removeFile(categoryId, index) {
    setFiles((prev) => {
      const updated = [...(prev[categoryId] || [])];
      updated.splice(index, 1);
      return { ...prev, [categoryId]: updated };
    });
  }

  function totalFiles() {
    return Object.values(files).reduce((sum, arr) => sum + arr.length, 0);
  }

  async function processAll() {
    setPhase("processing");
    setProcessing(true);
    setProcessLog([]);

    const allData = {
      master: null,
      mls: null,
      socialSheet: null,
      realtorByProperty: [],
      showingtimeByProperty: [],
      igPosts: [],
      fbPosts: [],
    };

    // Helper to process a screenshot
    async function processScreenshot(file, platform, propertyAddress) {
      const formData = new FormData();
      formData.append("screenshot", file);
      formData.append("platform", platform);
      if (propertyAddress) formData.append("property_address", propertyAddress);
      const res = await fetch("/api/process-screenshots", { method: "POST", body: formData });
      return res.json();
    }

    function log(msg) {
      setProcessLog((prev) => [...prev, msg]);
    }

    try {
      // 1. Master Sheet
      if (files.master_sheet?.[0]) {
        log("Reading master sheet...");
        const r = await processScreenshot(files.master_sheet[0], "master_sheet");
        if (r.success) allData.master = r.data;
        log(`Master sheet: ${r.data?.properties?.length || 0} properties found`);
      }

      // 2. MLS
      for (const file of (files.mls || [])) {
        log("Reading MLS sheet...");
        const r = await processScreenshot(file, "mls");
        if (r.success && r.data?.properties) {
          allData.mls = allData.mls || { properties: [] };
          allData.mls.properties.push(...r.data.properties);
        }
        log(`MLS: ${allData.mls?.properties?.length || 0} properties total`);
      }

      // 3. Social Media Links Sheet
      if (files.social_sheet?.[0]) {
        log("Reading social media links sheet...");
        const r = await processScreenshot(files.social_sheet[0], "social_sheet");
        if (r.success) allData.socialSheet = r.data;
        log(`Social links: ${r.data?.properties?.length || 0} properties found`);
      }

      // 4. Realtor.ca (all screenshots)
      const allAddresses = allData.master?.properties?.map((p) => p.address).join(", ") || "";
      for (let i = 0; i < (files.realtor || []).length; i++) {
        log(`Reading Realtor.ca screenshot ${i + 1}...`);
        const r = await processScreenshot(files.realtor[i], "realtor_bulk", allAddresses);
        if (r.success && r.data?.properties) {
          allData.realtorByProperty.push(...r.data.properties);
        }
        log(`Realtor.ca: ${allData.realtorByProperty.length} property stats extracted`);
      }

      // 5. ShowingTime (all screenshots)
      for (let i = 0; i < (files.showingtime || []).length; i++) {
        log(`Reading ShowingTime screenshot ${i + 1}...`);
        const r = await processScreenshot(files.showingtime[i], "showingtime_bulk", allAddresses);
        if (r.success && r.data?.properties) {
          allData.showingtimeByProperty.push(...r.data.properties);
        }
        log(`ShowingTime: ${allData.showingtimeByProperty.length} property entries extracted`);
      }

      // 6. IG Grid
      for (let i = 0; i < (files.instagram_grid || []).length; i++) {
        log(`Reading Instagram grid ${i + 1}...`);
        const r = await processScreenshot(files.instagram_grid[i], "instagram_grid", allAddresses);
        if (r.success && r.data?.posts) {
          allData.igPosts.push(...r.data.posts);
        }
        log(`Instagram: ${allData.igPosts.length} posts found`);
      }

      // 7. FB Grid
      for (let i = 0; i < (files.facebook_grid || []).length; i++) {
        log(`Reading Facebook grid ${i + 1}...`);
        const r = await processScreenshot(files.facebook_grid[i], "facebook_grid", allAddresses);
        if (r.success && r.data?.posts) {
          allData.fbPosts.push(...r.data.posts);
        }
        log(`Facebook: ${allData.fbPosts.length} posts found`);
      }

      // 8. Merge everything
      log("Merging all data...");
      const merged = mergeAllData(allData);
      log(`Merged: ${merged.length} properties ready`);

      // 9. Smooth feedback
      log("Smoothing feedback...");
      for (const prop of merged) {
        if (prop.showings) {
          for (let i = 0; i < prop.showings.length; i++) {
            const s = prop.showings[i];
            if (s.feedback && s.feedback !== "Pending Feedback") {
              try {
                const res = await fetch("/api/generate-email", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "smooth_feedback", feedback: s.feedback }),
                });
                const result = await res.json();
                if (result.text) {
                  prop.showings[i] = { ...s, feedback: result.text, was_smoothed: result.text !== s.feedback };
                }
              } catch {}
            }
          }
        }
      }

      // 10. Generate Gamma prompts
      log("Generating Gamma prompts...");
      for (const prop of merged) {
        prop.gammaPrompt = generateGammaPrompt(prop, prop, prop.is_new);
      }

      // 11. Generate emails
      log("Generating emails...");
      for (const prop of merged) {
        try {
          const res = await fetch("/api/generate-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "generate_email",
              status: prop.report_status,
              clientName: prop.owners,
              address: prop.address,
              gammaLink: prop.gamma_link !== "nuevo" ? prop.gamma_link : "[Gamma Link]",
              daysOnMarket: prop.days_on_market,
            }),
          });
          const result = await res.json();
          prop.email = result.text || "";
        } catch {
          prop.email = "Error generating email";
        }
        log(`Email generated for ${prop.address}`);
      }

      // 12. Detect pending feedback
      const pendingList = [];
      for (const prop of merged) {
        if (prop.showings) {
          for (const s of prop.showings) {
            if (s.feedback === "Pending Feedback") {
              pendingList.push({ address: prop.address, dateTime: s.dateTime });
            }
          }
        }
      }

      log(`Done! ${merged.length} reports ready. ${pendingList.length} pending feedback follow-ups.`);

      setResults({ properties: merged, pending: pendingList });
      setEditableResults({ properties: merged.map((p) => ({ ...p })), pending: pendingList });

    } catch (err) {
      log(`Error: ${err.message}`);
    }

    setProcessing(false);
    setPhase("results");
  }

  async function copyToClipboard(text) {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement("textarea"); ta.value = text;
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
    }
  }

  // === UPLOAD PHASE ===
  if (phase === "upload") {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="max-w-5xl mx-auto px-4 py-8">
          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold text-navy mb-2">Weekly Reports</h1>
            <p className="text-gray-500 text-lg">Upload everything, get everything back. Drop all your screenshots below.</p>
          </div>

          <div className="space-y-4">
            {UPLOAD_CATEGORIES.map((cat) => (
              <div key={cat.id} className="card">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-semibold text-sm text-navy flex items-center gap-2">
                      {cat.label}
                      {(files[cat.id]?.length || 0) > 0 && (
                        <span className="px-2 py-0.5 bg-teal/10 text-teal rounded-full text-xs">
                          {files[cat.id].length} file{files[cat.id].length > 1 ? "s" : ""}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-gray-400">{cat.description}</p>
                  </div>
                  <button
                    onClick={() => fileRefs.current[cat.id]?.click()}
                    className="px-4 py-2 bg-gray-100 text-navy rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
                  >
                    {(files[cat.id]?.length || 0) > 0 ? "Add More" : "Upload"}
                  </button>
                  <input
                    ref={(el) => (fileRefs.current[cat.id] = el)}
                    type="file"
                    accept="image/*"
                    multiple={cat.multi}
                    onChange={(e) => { handleFiles(cat.id, Array.from(e.target.files)); e.target.value = ""; }}
                    className="hidden"
                  />
                </div>

                {(files[cat.id]?.length || 0) > 0 && (
                  <div className="flex gap-2 flex-wrap mt-2">
                    {files[cat.id].map((f, i) => (
                      <div key={i} className="relative group">
                        <img src={URL.createObjectURL(f)} alt="" className="h-14 rounded-lg border border-gray-200" />
                        <button
                          onClick={() => removeFile(cat.id, i)}
                          className="absolute -top-1 -right-1 w-5 h-5 bg-coral text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                        >x</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={processAll}
            disabled={totalFiles() < 2}
            className="btn-coral w-full mt-6 text-lg py-4"
          >
            Process All ({totalFiles()} files uploaded)
          </button>
        </main>
      </div>
    );
  }

  // === PROCESSING PHASE ===
  if (phase === "processing") {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="max-w-5xl mx-auto px-4 py-8">
          <div className="card">
            <h2 className="font-display text-2xl font-bold text-navy mb-4">Processing...</h2>
            <div className="space-y-1 max-h-96 overflow-y-auto">
              {processLog.map((msg, i) => (
                <div key={i} className="text-sm text-gray-600 flex items-center gap-2">
                  <span className="w-2 h-2 bg-teal rounded-full flex-shrink-0" />
                  {msg}
                </div>
              ))}
              {processing && (
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <div className="w-4 h-4 border-2 border-teal border-t-transparent rounded-full animate-spin" />
                  Working...
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // === RESULTS PHASE ===
  if (phase === "results" && editableResults) {
    return (
      <div className="min-h-screen">
        <Header onReset={() => { setPhase("upload"); setFiles({}); setResults(null); setEditableResults(null); }} />
        <main className="max-w-5xl mx-auto px-4 py-8">
          <div className="mb-6">
            <h1 className="font-display text-3xl font-bold text-navy mb-2">
              Reports Ready
            </h1>
            <p className="text-gray-500">
              {editableResults.properties.length} properties processed.
              {editableResults.pending.length > 0 && ` ${editableResults.pending.length} pending feedback follow-ups below.`}
            </p>
          </div>

          <div className="space-y-4">
            {editableResults.properties.map((prop, i) => (
              <PropertyResult key={i} prop={prop} onCopy={copyToClipboard} />
            ))}
          </div>

          {/* Pending Feedback Section */}
          {editableResults.pending.length > 0 && (
            <div className="mt-8">
              <h2 className="font-display text-2xl font-bold text-navy mb-4">
                Pending Feedback Follow-ups
              </h2>
              <p className="text-gray-500 mb-4">
                These showings need feedback. Upload agent directory screenshots to generate follow-up messages.
              </p>
              {editableResults.pending.map((p, i) => (
                <PendingItem key={i} item={p} onCopy={copyToClipboard} />
              ))}
            </div>
          )}

          <button
            onClick={() => { setPhase("upload"); setFiles({}); setResults(null); setEditableResults(null); }}
            className="btn-outline w-full mt-8"
          >
            Start New Weekly Cycle
          </button>
        </main>
      </div>
    );
  }

  return null;
}

// === SUBCOMPONENTS ===

function Header({ onReset }) {
  return (
    <header className="bg-navy text-white">
      <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="font-display font-bold text-xl tracking-wide">DRISCOLL-PECA</div>
          <div className="text-teal text-sm font-medium">Reports</div>
        </div>
        {onReset && (
          <button onClick={onReset} className="text-sm text-white/60 hover:text-white transition-colors">Start Over</button>
        )}
      </div>
    </header>
  );
}

function PropertyResult({ prop, onCopy }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card">
      <div className="flex items-center justify-between cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center gap-3">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${prop.in_mls === false ? "bg-yellow-100 text-yellow-700" : prop.is_new ? "bg-teal/10 text-teal" : "bg-gray-100 text-gray-500"}`}>
            {prop.in_mls === false ? "No MLS" : prop.is_new ? "New" : "Ongoing"}
          </span>
          <div>
            <div className="font-semibold text-navy">{prop.address}</div>
            <div className="text-xs text-gray-400">{prop.owners}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={(e) => { e.stopPropagation(); onCopy(prop.gammaPrompt); }} className="copy-btn">Prompt</button>
          <button onClick={(e) => { e.stopPropagation(); onCopy(prop.email); }} className="copy-btn">Email</button>
          <span className="text-gray-300">{expanded ? "\u25B2" : "\u25BC"}</span>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-gray-400 uppercase">Gamma Prompt</h4>
              <button onClick={() => onCopy(prop.gammaPrompt)} className="copy-btn">Copy</button>
            </div>
            <pre className="text-xs bg-gray-50 p-3 rounded-xl whitespace-pre-wrap max-h-48 overflow-y-auto">{prop.gammaPrompt}</pre>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-gray-400 uppercase">Email</h4>
              <button onClick={() => onCopy(prop.email)} className="copy-btn">Copy</button>
            </div>
            <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap max-h-48 overflow-y-auto">{prop.email}</pre>
          </div>
          {prop.is_new && (
            <div className="p-3 bg-teal/5 rounded-xl text-sm text-navy">
              <strong>New property:</strong> Duplicate an existing Gamma presentation, paste the prompt into Agent AI, change the cover photo manually. Then save the Gamma link to your master sheet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PendingItem({ item, onCopy }) {
  const [agentScreenshot, setAgentScreenshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [replyScreenshot, setReplyScreenshot] = useState(null);
  const [replyMessage, setReplyMessage] = useState(null);
  const [replyLoading, setReplyLoading] = useState(false);
  const fileRef = useRef(null);
  const replyRef = useRef(null);

  async function handleAgentUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setAgentScreenshot(URL.createObjectURL(file));

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "agent_directory");
    formData.append("property_address", item.address);

    try {
      const res = await fetch("/api/process-screenshots", { method: "POST", body: formData });
      const result = await res.json();
      if (result.success && result.data) {
        const msgRes = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "pending_followup",
            agentName: result.data.name || "there",
            agentBrokerage: result.data.brokerage || "",
            agentEmail: result.data.email || "",
            agentPhone: result.data.phone || "",
            propertyAddress: item.address,
            showingDateTime: item.dateTime,
          }),
        });
        const msgResult = await msgRes.json();
        setMessage(msgResult.text || "");
      }
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  async function handleReplyUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReplyLoading(true);
    setReplyScreenshot(URL.createObjectURL(file));

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "agent_reply");
    formData.append("property_address", item.address);

    try {
      const res = await fetch("/api/process-screenshots", { method: "POST", body: formData });
      const result = await res.json();
      if (result.success) {
        const replyRes = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reply_to_agent",
            agentName: "the agent",
            agentReply: result.data?.reply_text || JSON.stringify(result.data),
            propertyAddress: item.address,
          }),
        });
        const replyResult = await replyRes.json();
        setReplyMessage(replyResult.text || "");
      }
    } catch (err) { console.error(err); }
    setReplyLoading(false);
  }

  return (
    <div className="card mb-3">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="font-semibold text-navy text-sm">{item.address}</div>
          <div className="text-xs text-gray-400">{item.dateTime}</div>
        </div>
        {!message && (
          <button onClick={() => fileRef.current?.click()} className="px-4 py-2 bg-gray-100 text-navy rounded-lg text-sm font-medium hover:bg-gray-200">
            {loading ? "Reading..." : "Upload Agent Directory"}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" onChange={handleAgentUpload} className="hidden" />
      </div>

      {message && (
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-xs font-semibold text-gray-400 uppercase">Follow-up Package</h4>
              <button onClick={() => onCopy(message)} className="copy-btn">Copy All</button>
            </div>
            <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap max-h-48 overflow-y-auto">{message}</pre>
          </div>

          <div className="border-t border-gray-100 pt-3">
            <button onClick={() => replyRef.current?.click()} className="text-sm text-teal font-medium">
              {replyLoading ? "Reading reply..." : "Agent replied? Upload screenshot"}
            </button>
            <input ref={replyRef} type="file" accept="image/*" onChange={handleReplyUpload} className="hidden" />
          </div>

          {replyMessage && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-semibold text-gray-400 uppercase">Reply + ShowingTime Input</h4>
                <button onClick={() => onCopy(replyMessage)} className="copy-btn">Copy</button>
              </div>
              <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">{replyMessage}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// === MERGE ALL DATA ===

function mergeAllData(allData) {
  if (!allData.master?.properties) return [];

  function getStreetNumber(addr) {
    const match = addr.trim().match(/^(\d+)/);
    return match ? match[1] : null;
  }

  function getStreetName(addr) {
    return addr.trim().replace(/^\d+\s*/, "").toLowerCase().replace(/[.,#]/g, "").trim();
  }

  function fuzzyMatch(addr1, addr2) {
    const a = addr1.toLowerCase().replace(/[.,#]/g, "").trim();
    const b = addr2.toLowerCase().replace(/[.,#]/g, "").trim();
    if (a.includes(b) || b.includes(a)) return true;

    const num1 = getStreetNumber(addr1);
    const num2 = getStreetNumber(addr2);
    const st1 = getStreetName(addr1);
    const st2 = getStreetName(addr2);

    if (num1 && num2 && num1 === num2 && st1 && st2) {
      const w1 = st1.split(/\s+/);
      const w2 = st2.split(/\s+/);
      const common = w1.filter((w) => w.length > 2 && w2.includes(w));
      if (common.length >= 1) return true;
    }
    return false;
  }

  function findInList(list, address, key) {
    return list.find((item) => {
      const itemAddr = item[key || "address"] || "";
      return fuzzyMatch(address, itemAddr);
    });
  }

  function findBestPost(posts, address) {
    const matches = posts.filter((p) => {
      const desc = (p.address || p.description || "").toLowerCase();
      const addrParts = address.toLowerCase().split(/\s+/);
      return addrParts.some((part) => part.length > 3 && desc.includes(part));
    });
    if (matches.length === 0) return null;
    return matches.reduce((best, p) => (p.views > (best?.views || 0) ? p : best), null);
  }

  const result = [];

  for (const masterProp of allData.master.properties) {
    const subAddresses = masterProp.address.split("/").map((a) => a.trim());
    const isBundle = subAddresses.length > 1;
    const longestAddr = subAddresses.reduce((a, b) => a.length > b.length ? a : b, "");
    const bundleStreet = getStreetName(longestAddr);

    for (const addr of subAddresses) {
      let fullAddr = addr;
      if (isBundle && !getStreetName(addr) && getStreetNumber(addr) && bundleStreet) {
        fullAddr = addr + " " + bundleStreet;
      }

      // Find MLS data
      const mlsMatch = allData.mls?.properties ? findInList(allData.mls.properties, fullAddr, "address") : null;

      // Find Realtor.ca data
      const realtorMatch = findInList(allData.realtorByProperty, fullAddr, "address");

      // Find ShowingTime data
      const stMatch = findInList(allData.showingtimeByProperty, fullAddr, "address");

      // Find social media
      const igPost = findBestPost(allData.igPosts, fullAddr);
      const fbPost = findBestPost(allData.fbPosts, fullAddr);

      // Check social sheet for which platforms exist
      const socialSheetMatch = allData.socialSheet?.properties ? findInList(allData.socialSheet.properties, fullAddr, "address") : null;
      const hasIG = socialSheetMatch?.instagram_link && socialSheetMatch.instagram_link.toLowerCase() !== "na";
      const hasFB = socialSheetMatch?.facebook_link && socialSheetMatch.facebook_link.toLowerCase() !== "na";
      const hasYT = socialSheetMatch?.youtube_link && socialSheetMatch.youtube_link.toLowerCase() !== "na" && socialSheetMatch.youtube_link;

      const isNew = masterProp.gamma_link?.toLowerCase() === "nuevo";

      // Calculate days on market
      let daysOnMarket = null;
      if (mlsMatch?.stat_date) {
        try {
          const parts = mlsMatch.stat_date.split(/[/-]/);
          const d = new Date(parts[2], parts[0] - 1, parts[1]);
          daysOnMarket = Math.max(1, Math.floor((Date.now() - d.getTime()) / 86400000));
        } catch {}
      }

      result.push({
        address: mlsMatch?.address || fullAddr,
        mls: mlsMatch?.mls || "",
        owners: masterProp.owners || "",
        gamma_link: masterProp.gamma_link || "nuevo",
        is_new: isNew,
        report_status: isNew ? "new_listing" : "ongoing",
        in_mls: !!mlsMatch,
        days_on_market: daysOnMarket,
        bundle_addresses: isBundle ? subAddresses : null,
        // OREB
        portal_matches: mlsMatch?.client_portals || 0,
        portal_views: mlsMatch?.client_views || 0,
        client_favourites: mlsMatch?.client_favourites || 0,
        agent_views: mlsMatch?.agent_views || 0,
        // Realtor.ca
        realtor_views_week: realtorMatch?.views_this_week || 0,
        realtor_views_total: realtorMatch?.total_views || 0,
        realtor_favs_week: realtorMatch?.favourites_this_week || 0,
        realtor_favs_total: realtorMatch?.total_favourites || 0,
        // ShowingTime
        showings_7days: stMatch?.showings_7days || 0,
        total_showings: stMatch?.total_showings || 0,
        open_houses: stMatch?.open_houses || 0,
        showings: stMatch?.showings || [],
        // Social
        ig_impressions: igPost?.views || 0,
        fb_reach: fbPost?.views || 0,
        yt_impressions: hasYT ? "" : null,
        has_ig: hasIG,
        has_fb: hasFB,
        has_yt: !!hasYT,
      });
    }
  }

  result.sort((a, b) => (a.is_new === b.is_new ? 0 : a.is_new ? -1 : 1));
  return result;
}
