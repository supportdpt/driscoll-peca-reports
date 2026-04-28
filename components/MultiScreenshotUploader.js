"use client";

import { useState, useRef } from "react";

export default function MultiScreenshotUploader({ onUpload, loading, label }) {
  const [previews, setPreviews] = useState([]);
  const fileRef = useRef(null);

  function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviews((prev) => [...prev, URL.createObjectURL(file)]);
    onUpload(file);
    // Reset input so same file can be re-selected
    e.target.value = "";
  }

  function handleDrop(e) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      setPreviews((prev) => [...prev, URL.createObjectURL(file)]);
      onUpload(file);
    }
  }

  return (
    <div>
      <div
        className={`upload-zone relative ${loading ? "opacity-60 pointer-events-none" : ""}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleChange}
          className="hidden"
        />

        {loading ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-teal border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-500 text-sm">Reading screenshot with Claude...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <p className="text-gray-500 font-medium">
              {previews.length === 0 ? label || "Upload Screenshot" : "Add Another Screenshot"}
            </p>
            <p className="text-gray-400 text-xs">Click or drag and drop</p>
          </div>
        )}
      </div>

      {previews.length > 0 && (
        <div className="flex gap-2 mt-3 flex-wrap">
          {previews.map((src, i) => (
            <div key={i} className="relative">
              <img
                src={src}
                alt={`Screenshot ${i + 1}`}
                className="h-16 rounded-lg border border-gray-200"
              />
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-teal text-white rounded-full flex items-center justify-center text-xs font-bold">
                {i + 1}
              </span>
            </div>
          ))}
          <span className="text-xs text-gray-400 self-center ml-2">
            {previews.length} uploaded
          </span>
        </div>
      )}
    </div>
  );
}
