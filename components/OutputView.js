"use client";

import { useState } from "react";

export default function OutputView({ completedProperties, onReset, onProceedToFollowups }) {
  const [expandedIndex, setExpandedIndex] = useState(null);

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  }

  return (
    <div className="animate-in">
      <div className="mb-8 text-center">
        <div className="w-16 h-16 bg-teal/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="font-display text-3xl font-bold text-navy mb-2">
          All Reports Ready
        </h1>
        <p className="text-gray-500">
          {completedProperties.length} properties processed. Copy prompts and emails below.
        </p>
      </div>

      <div className="space-y-3">
        {completedProperties.map((item, i) => (
          <div key={i} className="card">
            <div
              className="flex items-center justify-between cursor-pointer"
              onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 bg-navy text-white rounded-full flex items-center justify-center text-sm font-bold">
                  {i + 1}
                </span>
                <div>
                  <div className="font-semibold text-navy">{item.property.address}</div>
                  <div className="text-xs text-gray-400">
                    {item.property.owners} |{" "}
                    {item.property.is_new ? "New Listing" : "Ongoing"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(item.gammaPrompt);
                  }}
                  className="copy-btn"
                >
                  Copy Prompt
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(item.email);
                  }}
                  className="copy-btn"
                >
                  Copy Email
                </button>
                <span className="text-gray-300 text-lg">
                  {expandedIndex === i ? "\u25B2" : "\u25BC"}
                </span>
              </div>
            </div>

            {expandedIndex === i && (
              <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Gamma Prompt</h4>
                  <pre className="text-xs bg-gray-50 p-3 rounded-xl whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {item.gammaPrompt}
                  </pre>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Email</h4>
                  <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {item.email}
                  </pre>
                </div>
                {item.gammaLink && (
                  <div>
                    <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Gamma Link</h4>
                    <a
                      href={item.gammaLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-teal underline"
                    >
                      {item.gammaLink}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-3 justify-center">
        {onProceedToFollowups && (
          <button onClick={onProceedToFollowups} className="btn-coral">
            Pending Feedback Follow-ups
          </button>
        )}
        <button onClick={onReset} className="btn-outline">
          Start New Weekly Cycle
        </button>
      </div>
    </div>
  );
}
