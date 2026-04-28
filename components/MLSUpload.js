"use client";

import { useState } from "react";
import ScreenshotUploader from "./ScreenshotUploader";

export default function MLSUpload({ masterData, onComplete, onBack }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  async function handleUpload(file) {
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "mls");

    try {
      const res = await fetch("/api/process-screenshots", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (result.success && result.data?.properties) {
        setData(result.data);
      } else {
        setError(result.error || "Could not read MLS sheet. Try a clearer screenshot.");
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  // Categorize properties
  const categorized = data ? categorizeProperties(data, masterData) : null;

  return (
    <div className="animate-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-navy mb-2">
          MLS Hit Counters
        </h1>
        <p className="text-gray-500 text-lg">
          Upload screenshot of My Matrix &gt; My Listings &gt; Show: My Hit Counters
        </p>
      </div>

      {!data ? (
        <div className="card">
          <h2 className="font-semibold text-lg mb-4">
            Upload MLS Sheet Screenshot
          </h2>
          <p className="text-gray-500 mb-6 text-sm">
            Make sure all active properties are visible in the screenshot.
            If the sheet is wide, take multiple screenshots and upload the main one first.
          </p>
          <ScreenshotUploader
            onUpload={handleUpload}
            loading={loading}
            label="Upload MLS Hit Counters Screenshot"
          />
          {error && (
            <div className="mt-4 p-4 bg-coral/10 text-coral rounded-xl text-sm">
              {error}
            </div>
          )}
          <button onClick={onBack} className="mt-4 text-sm text-gray-400 hover:text-gray-600">
            &larr; Back to Master Sheet
          </button>
        </div>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-semibold text-lg">Weekly Summary</h2>
            <span className="text-sm text-gray-500">
              {data.properties.length} active properties in MLS
            </span>
          </div>

          {categorized.newProps.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-teal mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-teal/10 rounded-full flex items-center justify-center text-xs">+</span>
                NEW this cycle ({categorized.newProps.length})
              </h3>
              <div className="space-y-2">
                {categorized.newProps.map((prop, i) => (
                  <div key={i} className="p-3 bg-teal/5 rounded-xl text-sm border border-teal/10">
                    <div className="font-medium text-navy">{prop.address}</div>
                    <div className="text-gray-400 text-xs mt-1">
                      MLS# {prop.mls} | {prop.type} | {prop.price}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {categorized.ongoingProps.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-sky mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-sky/10 rounded-full flex items-center justify-center text-xs">~</span>
                ONGOING ({categorized.ongoingProps.length})
              </h3>
              <div className="space-y-2">
                {categorized.ongoingProps.map((prop, i) => (
                  <div key={i} className="p-3 bg-gray-50 rounded-xl text-sm">
                    <div className="font-medium text-navy">{prop.address}</div>
                    <div className="text-gray-400 text-xs mt-1">
                      MLS# {prop.mls} | {prop.type} | {prop.price}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-6">
            <button onClick={() => setData(null)} className="btn-outline text-sm">
              Re-upload
            </button>
            <button
              onClick={() => onComplete(data)}
              className="btn-primary text-sm flex-1"
            >
              Start Processing ({data.properties.length} properties)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function categorizeProperties(mlsData, masterData) {
  const newProps = [];
  const ongoingProps = [];

  for (const mlsProp of mlsData.properties) {
    const inMaster = masterData?.properties?.some((m) => {
      const masterAddresses = m.address.split("/").map((a) => a.trim().toLowerCase());
      return masterAddresses.some(
        (ma) =>
          mlsProp.address.toLowerCase().includes(ma) ||
          ma.includes(mlsProp.address.toLowerCase())
      );
    });

    const masterMatch = masterData?.properties?.find((m) => {
      const masterAddresses = m.address.split("/").map((a) => a.trim().toLowerCase());
      return masterAddresses.some(
        (ma) =>
          mlsProp.address.toLowerCase().includes(ma) ||
          ma.includes(mlsProp.address.toLowerCase())
      );
    });

    const isNew = !inMaster || masterMatch?.gamma_link?.toLowerCase() === "nuevo";

    if (isNew) {
      newProps.push(mlsProp);
    } else {
      ongoingProps.push(mlsProp);
    }
  }

  return { newProps, ongoingProps };
}
