"use client";

import { useState } from "react";
import ScreenshotUploader from "./ScreenshotUploader";

export default function MasterSheetUpload({ onComplete }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  async function handleUpload(file) {
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "master_sheet");

    try {
      const res = await fetch("/api/process-screenshots", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (result.success && result.data?.properties) {
        setData(result.data);
      } else {
        setError(result.error || "Could not read the master sheet. Please try again.");
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div className="animate-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-navy mb-2">
          Weekly Report Setup
        </h1>
        <p className="text-gray-500 text-lg">
          Upload your master sheet (Gamma Links) to get started.
        </p>
      </div>

      {!data ? (
        <div className="card">
          <h2 className="font-semibold text-lg mb-4">
            Step 1: Upload Master Sheet Screenshot
          </h2>
          <p className="text-gray-500 mb-6 text-sm">
            Take a screenshot of your Google Sheet with Address, Gamma Link, and Owner columns.
          </p>
          <ScreenshotUploader
            onUpload={handleUpload}
            loading={loading}
            label="Upload Master Sheet Screenshot"
          />
          {error && (
            <div className="mt-4 p-4 bg-coral/10 text-coral rounded-xl text-sm">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-semibold text-lg">
              Master Sheet Detected
            </h2>
            <span className="text-sm text-teal font-medium">
              {data.properties.length} properties found
            </span>
          </div>

          <div className="space-y-2 mb-6 max-h-96 overflow-y-auto">
            {data.properties.map((prop, i) => (
              <div
                key={i}
                className={`flex items-center justify-between p-3 rounded-xl text-sm ${
                  i % 2 === 0 ? "bg-gray-50" : "bg-white"
                }`}
              >
                <div className="flex-1">
                  <div className="font-medium text-navy">{prop.address}</div>
                  <div className="text-gray-400 text-xs">{prop.owners}</div>
                </div>
                <div>
                  {prop.gamma_link?.toLowerCase() === "nuevo" ? (
                    <span className="px-2 py-1 bg-teal/10 text-teal rounded-full text-xs font-medium">
                      New
                    </span>
                  ) : (
                    <span className="px-2 py-1 bg-gray-100 text-gray-500 rounded-full text-xs font-medium">
                      Has Link
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setData(null)}
              className="btn-outline text-sm"
            >
              Re-upload
            </button>
            <button
              onClick={() => onComplete(data)}
              className="btn-primary text-sm flex-1"
            >
              Confirm & Continue to MLS Sheet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
