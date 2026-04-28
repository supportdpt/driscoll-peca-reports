"use client";

import { useState } from "react";
import ScreenshotUploader from "./ScreenshotUploader";

export default function PendingFollowups({ completedProperties, onComplete }) {
  // Collect all pending feedbacks from completed properties
  const allPending = [];
  for (const item of completedProperties) {
    if (item.data?.showings) {
      for (const s of item.data.showings) {
        if (s.feedback === "Pending Feedback" || s.feedback?.toLowerCase().includes("pending")) {
          allPending.push({
            address: item.property.address,
            dateTime: s.dateTime,
            agentInfo: null,
            generatedMessage: null,
            replyScreenshot: null,
            replyMessage: null,
          });
        }
      }
    }
  }

  const [pending, setPending] = useState(allPending);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showReplyInput, setShowReplyInput] = useState({});

  if (pending.length === 0) {
    return (
      <div className="animate-in text-center">
        <div className="card p-8">
          <h2 className="font-display text-2xl font-bold text-navy mb-2">No Pending Feedback</h2>
          <p className="text-gray-500 mb-6">All showings have feedback. You are done!</p>
          <button onClick={onComplete} className="btn-primary">Finish</button>
        </div>
      </div>
    );
  }

  const current = pending[currentIndex];

  async function handleAgentScreenshot(file) {
    setLoading(true);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "agent_directory");
    formData.append("property_address", current.address);

    try {
      const res = await fetch("/api/process-screenshots", { method: "POST", body: formData });
      const result = await res.json();

      if (result.success && result.data) {
        // Now generate the follow-up messages
        const agentData = result.data;
        const msgRes = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "pending_followup",
            agentName: agentData.name || "there",
            agentBrokerage: agentData.brokerage || "",
            agentEmail: agentData.email || "",
            agentPhone: agentData.phone || "",
            propertyAddress: current.address,
            showingDateTime: current.dateTime,
          }),
        });
        const msgResult = await msgRes.json();

        setPending((prev) => {
          const updated = [...prev];
          updated[currentIndex] = {
            ...updated[currentIndex],
            agentInfo: agentData,
            generatedMessage: msgResult.text || "",
          };
          return updated;
        });
      }
    } catch (err) {
      console.error("Agent directory processing error:", err);
    }

    setLoading(false);
  }

  async function handleReplyScreenshot(file) {
    setLoading(true);

    const formData = new FormData();
    formData.append("screenshot", file);
    formData.append("platform", "agent_reply");
    formData.append("property_address", current.address);

    try {
      const res = await fetch("/api/process-screenshots", { method: "POST", body: formData });
      const result = await res.json();

      if (result.success && result.data) {
        // Generate appropriate reply + ShowingTime input
        const replyRes = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reply_to_agent",
            agentName: current.agentInfo?.name || "there",
            agentReply: result.data.reply_text || result.data,
            propertyAddress: current.address,
          }),
        });
        const replyResult = await replyRes.json();

        setPending((prev) => {
          const updated = [...prev];
          updated[currentIndex] = {
            ...updated[currentIndex],
            replyMessage: replyResult.text || "",
          };
          return updated;
        });
      }
    } catch (err) {
      console.error("Reply processing error:", err);
    }

    setLoading(false);
  }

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

  function handleNext() {
    if (currentIndex < pending.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onComplete();
    }
  }

  return (
    <div className="animate-in">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-navy mb-2">
          Pending Feedback Follow-ups
        </h1>
        <p className="text-gray-500">
          {pending.length} showing(s) need feedback follow-up. Upload the agent's directory entry for each.
        </p>
      </div>

      <div className="card mb-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-sm text-gray-400">{currentIndex + 1} of {pending.length}</span>
            <h2 className="font-display text-xl font-bold text-navy">{current.address}</h2>
            <p className="text-sm text-gray-500">{current.dateTime}</p>
          </div>
          <button onClick={handleNext} className="text-sm text-gray-400 hover:text-gray-600">
            Skip &rarr;
          </button>
        </div>

        {/* Agent Directory Screenshot */}
        {!current.agentInfo ? (
          <div>
            <h3 className="text-sm font-semibold text-navy mb-2">
              Upload agent directory screenshot
            </h3>
            <p className="text-xs text-gray-400 mb-3">
              Screenshot showing agent name, brokerage, email, and phone from ShowingTime
            </p>
            <ScreenshotUploader
              onUpload={handleAgentScreenshot}
              loading={loading}
              label="Upload Agent Directory Entry"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Agent Info */}
            <div className="p-3 bg-gray-50 rounded-xl">
              <h4 className="text-xs font-semibold text-gray-400 uppercase mb-2">Directory Entry</h4>
              <p className="text-sm text-navy font-medium">{current.agentInfo.name}</p>
              <p className="text-xs text-gray-500">
                {current.agentInfo.brokerage}
                {current.agentInfo.email && ` | ${current.agentInfo.email}`}
                {current.agentInfo.phone && ` | ${current.agentInfo.phone}`}
              </p>
            </div>

            {/* Generated SMS */}
            {current.generatedMessage && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase">SMS / Text Message</h4>
                  <button onClick={() => copyToClipboard(current.generatedMessage)} className="copy-btn">
                    Copy
                  </button>
                </div>
                <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">
                  {current.generatedMessage}
                </pre>
              </div>
            )}

            {/* Reply section */}
            <div className="border-t border-gray-100 pt-4">
              <button
                onClick={() => setShowReplyInput((prev) => ({ ...prev, [currentIndex]: true }))}
                className="text-sm text-teal font-medium"
              >
                Agent replied? Upload their response
              </button>

              {showReplyInput[currentIndex] && (
                <div className="mt-3">
                  <ScreenshotUploader
                    onUpload={handleReplyScreenshot}
                    loading={loading}
                    label="Upload agent reply screenshot"
                  />
                </div>
              )}

              {current.replyMessage && (
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold text-gray-400 uppercase">Your Reply + ShowingTime Input</h4>
                    <button onClick={() => copyToClipboard(current.replyMessage)} className="copy-btn">
                      Copy
                    </button>
                  </div>
                  <pre className="text-sm bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">
                    {current.replyMessage}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <button onClick={handleNext} className="btn-primary w-full">
        {currentIndex < pending.length - 1 ? `Next Pending (${currentIndex + 2} of ${pending.length})` : "All Follow-ups Done"}
      </button>
    </div>
  );
}
