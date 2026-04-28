"use client";

import { useState } from "react";
import ScreenshotUploader from "./ScreenshotUploader";
import MultiScreenshotUploader from "./MultiScreenshotUploader";
import { PLATFORMS } from "../lib/constants";
import { generateGammaPrompt } from "../lib/gamma-prompt";

export default function PropertyLoop({ property, index, total, onComplete, onSkip }) {
  const [phase, setPhase] = useState("screenshots"); // screenshots | confirm | output
  const [screenshots, setScreenshots] = useState({});
  const [loadingPlatform, setLoadingPlatform] = useState(null);
  const [extractedData, setExtractedData] = useState({
    // OREB from MLS (pre-filled)
    portal_matches: property.portal_matches || 0,
    portal_views: property.portal_views || 0,
    client_favourites: property.client_favourites || 0,
    agent_views: property.agent_views || 0,
    // Realtor.ca
    realtor_views_week: 0,
    realtor_views_total: 0,
    realtor_favs_week: 0,
    realtor_favs_total: 0,
    chart_3weeks: 0,
    chart_2weeks: 0,
    chart_lastweek: 0,
    // ShowingTime
    showings_7days: 0,
    total_showings: 0,
    open_houses: 0,
    showings: [],
    // Social
    ig_impressions: property.ig_impressions || 0,
    fb_reach: property.fb_reach || 0,
    yt_impressions: "",
  });
  const [gammaPrompt, setGammaPrompt] = useState("");
  const [email, setEmail] = useState("");
  const [gammaLinkInput, setGammaLinkInput] = useState(
    property.gamma_link !== "nuevo" ? property.gamma_link : ""
  );
  const [emailLoading, setEmailLoading] = useState(false);
  const [ownerInput, setOwnerInput] = useState(property.owners || "");

  async function handleScreenshot(file, platformId) {
    setLoadingPlatform(platformId);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", platformId);
    formData.append("property_address", property.address);

    try {
      const res = await fetch("/api/process-screenshots", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (result.success && result.data) {
        setScreenshots((prev) => {
          const count = (prev[platformId] || 0) + 1;
          return { ...prev, [platformId]: count };
        });

        if (platformId === "showingtime") {
          // MERGE showingtime data: append new showings to existing ones
          setExtractedData((prev) => {
            const newShowings = result.data.showings || [];
            const mergedShowings = [...prev.showings, ...newShowings];
            return {
              ...prev,
              showings_7days: (prev.showings_7days || 0) + (result.data.showings_7days || 0),
              total_showings: Math.max(prev.total_showings || 0, result.data.total_showings || 0),
              open_houses: (prev.open_houses || 0) + (result.data.open_houses || 0),
              showings: mergedShowings,
            };
          });
          // Smooth feedback for newly added showings
          if (result.data.showings?.length > 0) {
            const smoothed = await smoothAllFeedback(result.data.showings);
            setExtractedData((prev) => {
              // Replace only the newly added showings (at the end)
              const existingCount = prev.showings.length - result.data.showings.length;
              const kept = prev.showings.slice(0, existingCount);
              return { ...prev, showings: [...kept, ...smoothed] };
            });
          }
        } else {
          // For other platforms: simple merge/overwrite
          setExtractedData((prev) => ({ ...prev, ...result.data }));
        }
      }
    } catch (err) {
      console.error("Screenshot processing error:", err);
    }

    setLoadingPlatform(null);
  }

  async function smoothAllFeedback(showings) {
    const results = [];
    for (const s of showings) {
      if (s.feedback && s.feedback !== "Pending Feedback") {
        try {
          const res = await fetch("/api/generate-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "smooth_feedback", feedback: s.feedback }),
          });
          const result = await res.json();
          results.push({
            ...s,
            feedback: result.text || s.feedback,
            was_smoothed: result.text !== s.feedback,
          });
        } catch {
          results.push(s);
        }
      } else {
        results.push(s);
      }
    }
    return results;
  }

  function handleConfirm() {
    // Generate Gamma prompt
    const prompt = generateGammaPrompt(property, extractedData, property.is_new);
    setGammaPrompt(prompt);
    setPhase("output");
    generateEmail();
  }

  async function generateEmail() {
    setEmailLoading(true);
    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_email",
          status: property.report_status,
          clientName: ownerInput || property.owners,
          address: property.address,
          gammaLink: gammaLinkInput || property.gamma_link,
          daysOnMarket: calculateDaysOnMarket(property.stat_date),
        }),
      });
      const result = await res.json();
      if (result.success) {
        setEmail(result.text);
      }
    } catch (err) {
      setEmail("Error generating email. Please try again.");
    }
    setEmailLoading(false);
  }

  function handleFieldChange(field, value) {
    setExtractedData((prev) => ({ ...prev, [field]: value }));
  }

  function handleShowingChange(idx, field, value) {
    setExtractedData((prev) => {
      const updated = [...prev.showings];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, showings: updated };
    });
  }

  function addShowing() {
    setExtractedData((prev) => ({
      ...prev,
      showings: [...prev.showings, { dateTime: "", feedback: "Pending Feedback" }],
    }));
  }

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  }

  const completedPlatforms = Object.keys(screenshots).length;
  const requiredPlatforms = PLATFORMS.filter((p) => p.required).length;

  // === SCREENSHOTS PHASE ===
  if (phase === "screenshots") {
    return (
      <div className="animate-in">
        {/* Property header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="text-sm text-gray-400 font-medium">
                Property {index + 1} of {total}
              </span>
              {property.is_new && (
                <span className="px-2 py-0.5 bg-teal/10 text-teal rounded-full text-xs font-semibold">
                  NEW
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-navy">
              {property.address}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              {property.owners} | MLS# {property.mls} | {property.type} | {property.price}
            </p>
          </div>
          <button onClick={onSkip} className="text-sm text-gray-400 hover:text-gray-600">
            Skip Property &rarr;
          </button>
        </div>

        {/* Owner input only if no owner found from master sheet */}
        {!property.owners && (
          <div className="card mb-4">
            <label className="text-sm font-medium text-navy block mb-2">
              Owner name(s) for this property:
            </label>
            <input
              type="text"
              value={ownerInput}
              onChange={(e) => setOwnerInput(e.target.value)}
              placeholder="e.g. John Smith & Jane Smith"
              className="input-field"
            />
          </div>
        )}

        {/* OREB data pre-filled from MLS */}
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-3">
            OREB Data (from MLS sheet)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "portal_matches", label: "Portal Matches" },
              { key: "portal_views", label: "Portal Views" },
              { key: "client_favourites", label: "Client Favourites" },
              { key: "agent_views", label: "Agent Views" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label className="text-xs text-gray-400 block mb-1">{label}</label>
                <input
                  type="number"
                  value={extractedData[key]}
                  onChange={(e) => handleFieldChange(key, parseInt(e.target.value) || 0)}
                  className="input-field text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Platform screenshots */}
        <div className="space-y-3">
          {PLATFORMS.map((platform) => (
            <div key={platform.id} className="card">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-sm text-navy flex items-center gap-2">
                    {screenshots[platform.id] ? (
                      <span className="w-5 h-5 bg-teal/10 text-teal rounded-full flex items-center justify-center text-xs">&#10003;</span>
                    ) : (
                      <span className="w-5 h-5 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center text-xs">&#8226;</span>
                    )}
                    {platform.name}
                    {!platform.required && (
                      <span className="text-xs text-gray-400 font-normal">(optional)</span>
                    )}
                  </h3>
                  <p className="text-xs text-gray-400 ml-7">{platform.description}</p>
                </div>
              </div>
              <div className="ml-7">
                {platform.id === "showingtime" || platform.id === "realtor" ? (
                  <MultiScreenshotUploader
                    onUpload={(file) => handleScreenshot(file, platform.id)}
                    loading={loadingPlatform === platform.id}
                    label={`Upload ${platform.name} screenshot`}
                  />
                ) : (
                  <ScreenshotUploader
                    onUpload={(file) => handleScreenshot(file, platform.id)}
                    loading={loadingPlatform === platform.id}
                    label={`Upload ${platform.name} screenshot`}
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Continue button */}
        <div className="mt-6 flex gap-3">
          <button
            onClick={() => setPhase("confirm")}
            className="btn-primary flex-1"
            disabled={completedPlatforms < 1}
          >
            Review Extracted Data ({completedPlatforms}/{PLATFORMS.length} uploaded)
          </button>
        </div>
      </div>
    );
  }

  // === CONFIRM PHASE ===
  if (phase === "confirm") {
    return (
      <div className="animate-in">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-navy">
              Confirm Data: {property.address}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Review and edit any numbers before generating the report.
            </p>
          </div>
          <button onClick={() => setPhase("screenshots")} className="text-sm text-gray-400">
            &larr; Back
          </button>
        </div>

        {/* Realtor.ca */}
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-3">Realtor.ca Stats</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "realtor_views_week", label: "Views This Week" },
              { key: "realtor_views_total", label: "Total Views" },
              { key: "realtor_favs_week", label: "Favourites This Week" },
              { key: "realtor_favs_total", label: "Total Favourites" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label className="text-xs text-gray-400 block mb-1">{label}</label>
                <input
                  type="number"
                  value={extractedData[key]}
                  onChange={(e) => handleFieldChange(key, parseInt(e.target.value) || 0)}
                  className="input-field text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        {/* OREB */}
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-3">OREB Client Activity</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "portal_matches", label: "Portal Matches" },
              { key: "portal_views", label: "Portal Views" },
              { key: "client_favourites", label: "Client Favourites" },
              { key: "agent_views", label: "Agent Views" },
            ].map(({ key, label }) => (
              <div key={key}>
                <label className="text-xs text-gray-400 block mb-1">{label}</label>
                <input
                  type="number"
                  value={extractedData[key]}
                  onChange={(e) => handleFieldChange(key, parseInt(e.target.value) || 0)}
                  className="input-field text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        {/* ShowingTime */}
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-3">ShowingTime</h3>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Showings (7 days)</label>
              <input type="number" value={extractedData.showings_7days}
                onChange={(e) => handleFieldChange("showings_7days", parseInt(e.target.value) || 0)}
                className="input-field text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Total Showings</label>
              <input type="number" value={extractedData.total_showings}
                onChange={(e) => handleFieldChange("total_showings", parseInt(e.target.value) || 0)}
                className="input-field text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Open Houses (7 days)</label>
              <input type="number" value={extractedData.open_houses}
                onChange={(e) => handleFieldChange("open_houses", parseInt(e.target.value) || 0)}
                className="input-field text-sm" />
            </div>
          </div>

          {extractedData.showings.map((s, i) => (
            <div key={i} className="p-3 bg-gray-50 rounded-xl mb-2">
              <input
                type="text"
                value={s.dateTime}
                onChange={(e) => handleShowingChange(i, "dateTime", e.target.value)}
                placeholder="e.g. Thursday April 16, 7:00 pm"
                className="input-field text-sm mb-2"
              />
              <textarea
                value={s.feedback}
                onChange={(e) => handleShowingChange(i, "feedback", e.target.value)}
                rows={3}
                className="input-field text-sm"
              />
              {s.was_smoothed && (
                <span className="text-xs text-teal mt-1 inline-block">Feedback was smoothed by Claude</span>
              )}
            </div>
          ))}
          <button onClick={addShowing} className="text-sm text-teal font-medium mt-2">
            + Add Showing
          </button>
        </div>

        {/* Social Media */}
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-3">Social Media</h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-400 block mb-1">IG Impressions</label>
              <input type="number" value={extractedData.ig_impressions}
                onChange={(e) => handleFieldChange("ig_impressions", parseInt(e.target.value) || 0)}
                className="input-field text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">FB Reach</label>
              <input type="number" value={extractedData.fb_reach}
                onChange={(e) => handleFieldChange("fb_reach", parseInt(e.target.value) || 0)}
                className="input-field text-sm" />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">YT Impressions</label>
              <input type="text" value={extractedData.yt_impressions}
                onChange={(e) => handleFieldChange("yt_impressions", e.target.value)}
                placeholder="Optional"
                className="input-field text-sm" />
            </div>
          </div>
        </div>

        <button onClick={handleConfirm} className="btn-coral w-full text-lg">
          Generate Report Outputs
        </button>
      </div>
    );
  }

  // === OUTPUT PHASE ===
  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">
            {property.address}
          </h1>
          <p className="text-teal text-sm font-medium">Report ready</p>
        </div>
        <span className="text-sm text-gray-400">
          {index + 1} of {total}
        </span>
      </div>

      {/* Gamma Prompt */}
      <div className="card mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-navy">Gamma Prompt</h3>
          <button
            onClick={() => copyToClipboard(gammaPrompt)}
            className="copy-btn"
          >
            Copy to Clipboard
          </button>
        </div>
        {property.is_new && (
          <div className="p-3 bg-teal/5 rounded-xl mb-3 text-sm text-navy">
            <strong>New property steps:</strong> Duplicate an existing Gamma presentation, paste this prompt into Agent AI, then change the cover photo manually.
          </div>
        )}
        <pre className="text-xs bg-gray-50 p-4 rounded-xl overflow-x-auto whitespace-pre-wrap max-h-64 overflow-y-auto">
          {gammaPrompt}
        </pre>
      </div>

      {/* Gamma Link input (for new properties) */}
      {property.is_new && (
        <div className="card mb-4">
          <h3 className="text-sm font-semibold text-navy mb-2">
            Paste Gamma Link (after creating presentation)
          </h3>
          <input
            type="text"
            value={gammaLinkInput}
            onChange={(e) => setGammaLinkInput(e.target.value)}
            placeholder="https://gamma.app/..."
            className="input-field text-sm"
          />
          {gammaLinkInput && (
            <button
              onClick={generateEmail}
              className="mt-2 text-sm text-teal font-medium"
            >
              Update email with this link
            </button>
          )}
        </div>
      )}

      {/* Email */}
      <div className="card mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-navy">Email for FUB</h3>
          <button
            onClick={() => copyToClipboard(email)}
            className="copy-btn"
            disabled={emailLoading}
          >
            {emailLoading ? "Generating..." : "Copy to Clipboard"}
          </button>
        </div>
        {emailLoading ? (
          <div className="flex items-center gap-2 p-4">
            <div className="w-4 h-4 border-2 border-teal border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-gray-500">Claude is writing a fresh email...</span>
          </div>
        ) : (
          <pre className="text-sm bg-gray-50 p-4 rounded-xl whitespace-pre-wrap max-h-64 overflow-y-auto">
            {email}
          </pre>
        )}
      </div>

      {/* Next property */}
      <button
        onClick={() =>
          onComplete({
            property,
            data: extractedData,
            gammaPrompt,
            email,
            gammaLink: gammaLinkInput,
          })
        }
        className="btn-primary w-full text-lg"
      >
        {index < total - 1 ? `Next Property (${index + 2} of ${total})` : "Finish All Reports"}
      </button>
    </div>
  );
}

function calculateDaysOnMarket(statDate) {
  if (!statDate) return null;
  try {
    const parts = statDate.split(/[/-]/);
    const d = new Date(parts[2], parts[0] - 1, parts[1]);
    const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
    return diff > 0 ? diff : 1;
  } catch {
    return null;
  }
}
