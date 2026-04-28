"use client";

import { useState } from "react";
import MultiScreenshotUploader from "./MultiScreenshotUploader";

export default function SocialGridUpload({ properties, onComplete, onBack }) {
  const [igData, setIgData] = useState(null);
  const [fbData, setFbData] = useState(null);
  const [loadingPlatform, setLoadingPlatform] = useState(null);
  const [igCount, setIgCount] = useState(0);
  const [fbCount, setFbCount] = useState(0);
  const [allPosts, setAllPosts] = useState({ ig: [], fb: [] });

  // Build a list of property addresses for Claude to match against
  const addressList = properties.map((p) => p.address).join(", ");

  async function handleUpload(file, platform) {
    setLoadingPlatform(platform);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", platform === "ig" ? "instagram_grid" : "facebook_grid");
    formData.append("property_address", addressList);

    try {
      const res = await fetch("/api/process-screenshots", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (result.success && result.data?.posts) {
        if (platform === "ig") {
          setIgCount((prev) => prev + 1);
          setAllPosts((prev) => ({
            ...prev,
            ig: [...prev.ig, ...result.data.posts],
          }));
        } else {
          setFbCount((prev) => prev + 1);
          setAllPosts((prev) => ({
            ...prev,
            fb: [...prev.fb, ...result.data.posts],
          }));
        }
      }
    } catch (err) {
      console.error("Social grid processing error:", err);
    }

    setLoadingPlatform(null);
  }

  function handleContinue() {
    // Match posts to properties
    const socialData = {};

    for (const prop of properties) {
      const addr = prop.address.toLowerCase();
      const addrParts = addr.split(/\s+/);

      // Find best IG match
      const igMatch = allPosts.ig.find((post) => {
        const desc = (post.address || post.description || "").toLowerCase();
        return addrParts.some((part) => part.length > 3 && desc.includes(part));
      });

      // Find best FB match
      const fbMatch = allPosts.fb.find((post) => {
        const desc = (post.address || post.description || "").toLowerCase();
        return addrParts.some((part) => part.length > 3 && desc.includes(part));
      });

      socialData[prop.address] = {
        ig_impressions: igMatch?.views || 0,
        fb_reach: fbMatch?.views || 0,
      };
    }

    onComplete(socialData, allPosts);
  }

  const totalIgPosts = allPosts.ig.length;
  const totalFbPosts = allPosts.fb.length;

  // Check which properties have matches
  const matched = properties.map((prop) => {
    const addr = prop.address.toLowerCase();
    const addrParts = addr.split(/\s+/);
    const hasIg = allPosts.ig.some((post) => {
      const desc = (post.address || post.description || "").toLowerCase();
      return addrParts.some((part) => part.length > 3 && desc.includes(part));
    });
    const hasFb = allPosts.fb.some((post) => {
      const desc = (post.address || post.description || "").toLowerCase();
      return addrParts.some((part) => part.length > 3 && desc.includes(part));
    });
    return { address: prop.address, hasIg, hasFb };
  });

  const missingIg = matched.filter((m) => !m.hasIg);
  const missingFb = matched.filter((m) => !m.hasFb);

  return (
    <div className="animate-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-navy mb-2">
          Social Media Stats
        </h1>
        <p className="text-gray-500 text-lg">
          Upload grid screenshots from Instagram and Facebook. Claude will extract views for all properties at once.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Instagram */}
        <div className="card">
          <h3 className="font-semibold text-sm text-navy mb-1 flex items-center gap-2">
            Instagram Grid
            {igCount > 0 && (
              <span className="px-2 py-0.5 bg-teal/10 text-teal rounded-full text-xs">
                {totalIgPosts} posts found
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-400 mb-3">
            Screenshot the grid of @driscollpecateam showing property posts with view counts
          </p>
          <MultiScreenshotUploader
            onUpload={(file) => handleUpload(file, "ig")}
            loading={loadingPlatform === "ig"}
            label="Upload IG Grid Screenshot"
          />
        </div>

        {/* Facebook */}
        <div className="card">
          <h3 className="font-semibold text-sm text-navy mb-1 flex items-center gap-2">
            Facebook Grid
            {fbCount > 0 && (
              <span className="px-2 py-0.5 bg-teal/10 text-teal rounded-full text-xs">
                {totalFbPosts} posts found
              </span>
            )}
          </h3>
          <p className="text-xs text-gray-400 mb-3">
            Screenshot the Reels tab of The Driscoll-Peca Team page showing property posts with view counts
          </p>
          <MultiScreenshotUploader
            onUpload={(file) => handleUpload(file, "fb")}
            loading={loadingPlatform === "fb"}
            label="Upload FB Grid Screenshot"
          />
        </div>
      </div>

      {/* Match status */}
      {(totalIgPosts > 0 || totalFbPosts > 0) && (
        <div className="card mb-6">
          <h3 className="font-semibold text-sm text-navy mb-3">Property Match Status</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {matched.map((m, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-gray-50 text-sm">
                <span className="font-medium text-navy">{m.address}</span>
                <div className="flex gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${m.hasIg ? "bg-teal/10 text-teal" : "bg-gray-200 text-gray-400"}`}>
                    IG {m.hasIg ? "\u2713" : "\u2717"}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${m.hasFb ? "bg-teal/10 text-teal" : "bg-gray-200 text-gray-400"}`}>
                    FB {m.hasFb ? "\u2713" : "\u2717"}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {(missingIg.length > 0 || missingFb.length > 0) && (
            <p className="text-xs text-gray-400 mt-3">
              Missing matches can be filled manually in the property loop. Upload more grid screenshots to cover them, or continue.
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <button onClick={onBack} className="btn-outline text-sm">
          &larr; Back
        </button>
        <button
          onClick={handleContinue}
          className="btn-primary text-sm flex-1"
        >
          {totalIgPosts === 0 && totalFbPosts === 0
            ? "Skip Social Media (fill manually later)"
            : `Continue with ${totalIgPosts + totalFbPosts} posts matched`}
        </button>
      </div>
    </div>
  );
}
