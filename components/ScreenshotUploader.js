"use client";

import { useState, useRef } from "react";

export default function ScreenshotUploader({ onUpload, loading, label }) {
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPreview(URL.createObjectURL(file));
    onUpload(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    setPreview(URL.createObjectURL(file));
    onUpload(file);
  }

  return (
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
      ) : preview ? (
        <div className="flex flex-col items-center gap-3">
          <img
            src={preview}
            alt="Screenshot preview"
            className="max-h-48 rounded-xl border border-gray-200"
          />
          <p className="text-gray-400 text-xs">Click or drop to replace</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
            <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <p className="text-gray-500 font-medium">{label || "Upload Screenshot"}</p>
          <p className="text-gray-400 text-xs">Click or drag and drop</p>
        </div>
      )}
    </div>
  );
}
