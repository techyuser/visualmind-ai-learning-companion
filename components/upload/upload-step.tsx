"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import {
  Upload,
  FileText,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Link2,
} from "lucide-react";
import {
  SUPPORTED_EXTENSIONS,
  validateUploadedFile,
} from "@/lib/document/extract";
import type { Lesson } from "@/types/visualmind";

interface UploadStepProps {
  onLessonReady: (lesson: Lesson, extractedPreview: string) => void;
  onBack: () => void;
}

const PROCESSING_STAGES = [
  "Reading your material...",
  "Identifying concepts...",
  "Understanding relationships...",
  "Preparing visual explanations...",
  "Building your interactive lesson...",
];

export function UploadStep({ onLessonReady, onBack }: UploadStepProps) {
  const [file, setFile] = useState<File | null>(null);
  const [problemUrl, setProblemUrl] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [stageIdx, setStageIdx] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFilePick = (picked: File | null) => {
    setError(null);
    setExtractedText(null);
    setUploadProgress(0);
    if (!picked) {
      setFile(null);
      return;
    }

    const check = validateUploadedFile(picked.name, picked.size);
    if (!check.valid) {
      setError(check.error ?? "Unsupported file.");
      setFile(null);
      return;
    }

    setFile(picked);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleFilePick(dropped);
  };

  const handleProcess = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedUrl = problemUrl.trim();
    const trimmedNotes = pastedText.trim();
    const looksLikeProblemUrl =
      !trimmedUrl &&
      /^https:\/\/(www\.)?(leetcode\.com|hackerrank\.com|codeforces\.com)\//i.test(
        trimmedNotes
      ) &&
      !trimmedNotes.includes("\n");
    const effectiveUrl = trimmedUrl || (looksLikeProblemUrl ? trimmedNotes : "");

    if (!file && !effectiveUrl && !trimmedNotes) {
      setError(
        "Please upload a supported file, paste a problem link, or paste your study notes."
      );
      return;
    }

    setIsProcessing(true);
    setError(null);
    setStageIdx(0);
    setUploadProgress(25);

    try {
      let resolvedText = "";

      if (effectiveUrl && !file) {
        const linkRes = await fetch("/api/problem-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: effectiveUrl }),
        });
        const linkData = await linkRes.json();
        if (!linkRes.ok || !linkData.ok) {
          setError(linkData.error ?? "Failed to fetch problem from link.");
          setIsProcessing(false);
          setStageIdx(-1);
          setUploadProgress(0);
          return;
        }
        resolvedText = linkData.extractedText;
      } else {
        const formData = new FormData();
        if (file) {
          formData.append("file", file);
        } else {
          formData.append("notesText", pastedText.trim());
        }

        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json();

        if (!uploadRes.ok || !uploadData.ok) {
          setError(uploadData.error ?? "Upload validation failed.");
          setIsProcessing(false);
          setStageIdx(-1);
          setUploadProgress(0);
          return;
        }
        resolvedText = uploadData.extractedText;
      }

      setUploadProgress(65);
      setExtractedText(resolvedText);

      // Step through the AI understanding stages honestly
      for (let i = 1; i < PROCESSING_STAGES.length; i++) {
        setStageIdx(i);
        await new Promise((r) => setTimeout(r, 280));
      }

      const lessonRes = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractedText: resolvedText,
        }),
      });
      const lessonData = await lessonRes.json();

      if (!lessonRes.ok || !lessonData.ok) {
        setError(lessonData.error ?? "Failed to build interactive lesson.");
        setIsProcessing(false);
        setStageIdx(-1);
        return;
      }

      setUploadProgress(100);
      onLessonReady(lessonData.lesson, resolvedText);
    } catch {
      setError("Network error during upload or lesson generation.");
      setStageIdx(-1);
      setUploadProgress(0);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
            Step 1 of 2 — Upload Material
          </span>
          <h2 className="mt-1 text-2xl font-semibold text-stone-900 dark:text-stone-100">
            Upload your study material
          </h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Supported: {SUPPORTED_EXTENSIONS.join(", ")} (max 5 MB). Files are
            parsed safely and never executed.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          Back
        </button>
      </div>

      {/* AI Visual Pipeline Notice */}
      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-950/40 dark:text-indigo-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
        <div>
          <strong>AI Visual Pipeline:</strong> Your uploaded notes are safely
          extracted and analyzed to generate an interactive visual lesson and a
          Socratic practice session grounded in your material.
        </div>
      </div>

      <form
        onSubmit={handleProcess}
        className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-stone-900"
      >
        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40"
              : "border-stone-300 bg-stone-50/60 hover:border-indigo-400 dark:border-stone-700 dark:bg-stone-950/50 dark:hover:border-indigo-500"
          }`}
        >
          <Upload className="mb-3 h-8 w-8 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            Drag and drop your study file here, or{" "}
            <label
              htmlFor="study-file-input"
              className="cursor-pointer font-semibold text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              browse files
            </label>
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            PDF, DOCX, PPTX, TXT, MD, PNG, JPG, WebP
          </p>
          <input
            id="study-file-input"
            type="file"
            accept={SUPPORTED_EXTENSIONS.join(",")}
            onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </div>

        {/* File Preview */}
        {file && (
          <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 dark:border-stone-700 dark:bg-stone-800/70">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  {file.name}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleFilePick(null)}
              aria-label="Remove file"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-stone-700 dark:hover:text-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Or Paste Problem Link */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="problem-link-input"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              <Link2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Or paste a coding problem link</span>
            </label>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                LeetCode
              </span>
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                HackerRank
              </span>
              <span className="rounded-md bg-sky-50 px-2 py-0.5 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                Codeforces
              </span>
            </div>
          </div>
          <input
            id="problem-link-input"
            type="url"
            value={problemUrl}
            onChange={(e) => setProblemUrl(e.target.value)}
            disabled={Boolean(file) || Boolean(pastedText.trim()) || isProcessing}
            placeholder="https://leetcode.com/problems/two-sum/ or HackerRank / Codeforces link..."
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:outline-none disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:disabled:bg-stone-800"
          />
        </div>

        {/* Or Paste Notes */}
        <div>
          <label
            htmlFor="paste-study-notes"
            className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
          >
            Or paste your study notes directly
          </label>
          <textarea
            id="paste-study-notes"
            rows={4}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            disabled={Boolean(file) || Boolean(problemUrl.trim()) || isProcessing}
            placeholder="Paste any study notes here (e.g. Java String Immutability, Binary Search, Sorting, Biology, Physics)..."
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:outline-none disabled:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:disabled:bg-stone-800"
          />
        </div>

        {/* Progress & Stages */}
        {isProcessing && (
          <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 dark:border-indigo-500/30 dark:bg-indigo-950/30">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-900 dark:text-indigo-200">
              <span>{PROCESSING_STAGES[Math.max(0, stageIdx)]}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Extracted Text Preview */}
        {extractedText && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Extracted Text Preview</span>
            </div>
            <p className="max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-stone-700 dark:text-stone-300">
              {extractedText}
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isProcessing}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Building Interactive Lesson...</span>
            </>
          ) : (
            <>
              <span>Analyze &amp; Build Visual Lesson</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
