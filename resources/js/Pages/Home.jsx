import { useForm } from '@inertiajs/react';
import { useRoute } from 'ziggy-js';
import { useEffect, useMemo, useRef, useState } from 'react';
import '~/css/app.css'; // instead of '../css/app.css'
import ReactMarkdown from "react-markdown";


/**
 * ImageAnalyze — “sweet” card-first design with live SSE updates + polling fallback.
 * Tailwind only. No external UI libs.
 */

const Card = ({ children, className = '' }) => (
  <div
    className={[
      // sweet glassy card
      'relative rounded-2xl bg-white/80 backdrop-blur-md shadow-[0_12px_40px_-12px_rgba(0,0,0,.25)]',
      'ring-1 ring-black/5',
      className,
    ].join(' ')}
  >
    {/* subtle gradient border glow */}
    <div className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-br from-fuchsia-300/30 via-indigo-300/30 to-cyan-300/30 blur-[6px]" />
    <div className="relative">{children}</div>
  </div>
);

const SectionTitle = ({ title, subtitle }) => (
  <div className="flex items-center justify-between">
    <div>
      <h2 className="text-base md:text-lg font-semibold tracking-tight">{title}</h2>
      {subtitle && <p className="text-xs md:text-sm text-gray-500 mt-1">{subtitle}</p>}
    </div>
  </div>
);

const PrimaryButton = ({ className = '', children, ...props }) => (
  <button
    className={[
      'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium',
      'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white',
      'shadow-[0_10px_24px_-8px_rgba(99,102,241,.6)] hover:shadow-[0_14px_30px_-10px_rgba(99,102,241,.75)]',
      'transition-all disabled:opacity-60 disabled:cursor-not-allowed',
      className,
    ].join(' ')}
    {...props}
  >
    {children}
  </button>
);

const GhostButton = ({ className = '', children, ...props }) => (
  <button
    className={[
      'inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium',
      'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50',
      'shadow-sm transition',
      className,
    ].join(' ')}
    {...props}
  >
    {children}
  </button>
);

export default function ImageAnalyze() {
  const route = useRoute();
  const { data, setData, reset } = useForm({ image: null });

  const [jobId, setJobId] = useState(null);
  const jobIdRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [result, setResult] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [errors, setErrors] = useState([]); // banners
  const [toasts, setToasts] = useState([]); // transient

  const esRef = useRef(null);
  const pollRef = useRef(null);

  // ---------- helpers
  const classNames = (...xs) => xs.filter(Boolean).join(' ');
  const uid = () => (crypto.randomUUID?.() ?? String(Date.now() + Math.random()));

  const addToast = (message, kind = 'info', ttl = 4200) => {
    const id = uid();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ttl);
  };

  const pushError = (msg, detail = '') => {
    const id = uid();
    setErrors((e) => [...e, { id, msg, detail }]);
    addToast(msg, 'error');
  };
  const dismissError = (id) => setErrors((e) => e.filter((x) => x.id !== id));

  const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes)) return '';
    const u = ['B', 'KB', 'MB', 'GB'];
    let i = 0, v = bytes;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
  };

  const statusInfo = useMemo(() => {
    switch (status) {
      case 'pending': return { label: 'Queued', pill: 'from-amber-500 to-amber-600' };
      case 'processing': return { label: 'Analyzing…', pill: 'from-indigo-500 to-fuchsia-600' };
      case 'done': return { label: 'Completed', pill: 'from-emerald-500 to-teal-600' };
      case 'failed': return { label: 'Failed', pill: 'from-rose-500 to-red-600' };
      default: return { label: status ?? '—', pill: 'from-slate-400 to-slate-500' };
    }
  }, [status]);

  // ---------- drag & drop
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation(); setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type?.startsWith('image/')) return pushError('Only image files are supported.', `Got: ${file.type || 'unknown type'}`);
    setFile(file);
  };

  const setFile = (file) => {
    setData('image', file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const safeJson = async (res) => {
    try { return await res.json(); }
    catch {
      const text = await res.text().catch(() => '');
      pushError('Server returned a non-JSON response.', text.slice(0, 800));
      return null;
    }
  };

  // ---------- submit
  async function submitWithFetch(e) {
    e.preventDefault();
    if (!data.image) return pushError('Please select an image to analyze.');

    stopStream(); stopPoll();
    setUploading(true);
    setResult(null);
    setStatus('pending');
    setJobId(null);
    jobIdRef.current = null;

    const fd = new FormData();
    fd.append('image', data.image);

    try {
      const res = await fetch(route('analysis.store', {}, true), {
        method: 'POST',
        body: fd,
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content ?? '',
        },
        credentials: 'same-origin',
      });

      if (!res.ok) {
        const text = await res.text();
        pushError(`Upload failed (${res.status})`, text?.slice(0, 600));
        return;
      }

      const json = await safeJson(res); if (!json) return;
      const payload = {
        id: json.id ?? json.data?.id,
        status: json.status ?? json.data?.status ?? 'pending',
        stream: json.links?.stream,
      };
      if (!payload.id) return pushError('Unexpected response from server.', JSON.stringify(json).slice(0, 800));

      setJobId(payload.id);
      jobIdRef.current = payload.id;
      setStatus(payload.status);
      reset('image');

      const streamUrl = payload.stream ?? route('analysis.stream', { analysis: payload.id }, true);
      if (window.EventSource) startStream(streamUrl, payload.id);
      else { addToast('Live updates not supported; falling back to polling.', 'info'); pollWithBackoff(payload.id); }
    } catch (err) {
      pushError('Network error during upload.', String(err));
    } finally {
      setUploading(false);
    }
  }

  // ---------- SSE + fallback
  function startStream(streamUrl, id) {
    stopStream();
    try {
      const es = new EventSource(streamUrl, { withCredentials: true });
      esRef.current = es;

      const onUpdate = (evt) => {
        const d = JSON.parse(evt.data);
        if (typeof d?.status === 'string') setStatus(d.status);
        if (d?.status === 'done') { setResult(d.result ?? null); stopStream(); }
        else if (d?.status === 'failed') { if (d?.error) pushError('Analysis failed.', d.error); stopStream(); }
      };

      es.addEventListener('update', onUpdate);
      es.onerror = () => { stopStream(); if (id || jobIdRef.current) pollWithBackoff(id ?? jobIdRef.current); };
    } catch (e) {
      pushError('Unable to start live updates.', String(e));
      if (id || jobIdRef.current) pollWithBackoff(id ?? jobIdRef.current);
    }
  }

  function pollWithBackoff(id) {
    stopPoll();
    const showUrl = route('analysis.show', { analysis: id }, true);
    let delay = 1000; const max = 15000;

    const tick = async () => {
      try {
        const res = await fetch(showUrl, { headers: { 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
        if (res.ok) {
          const d = await safeJson(res); if (!d) return schedule();
          console.log(d.data.result);
          const s = d.status ?? d.data?.status;
          const r = d.result ?? d.data?.result;
          const e = d.error ?? d.data?.error;
          if (typeof s === 'string') setStatus(s);
          if (s === 'done') { setResult(r ?? null); return stopPoll(); }
          if (s === 'failed') { if (e) pushError('Analysis failed.', String(e)); return stopPoll(); }
        } else {
          const text = await res.text();
          pushError(`Status check failed (${res.status}).`, text.slice(0, 600));
        }
      } catch {
        addToast('Temporary connection issue. Retrying…', 'info', 2400);
      }
      schedule();
    };

    const schedule = () => { pollRef.current = setTimeout(tick, delay); delay = Math.min(delay * 2, max); };
    tick();
  }

  function stopPoll() { if (pollRef.current) { clearTimeout(pollRef.current); pollRef.current = null; } }
  function stopStream() { if (esRef.current) { esRef.current.close(); esRef.current = null; } }

  useEffect(() => () => { stopPoll(); stopStream(); }, []);

  // ---------- actions
  const clearAll = () => {
    stopPoll(); stopStream();
    setJobId(null); jobIdRef.current = null; setStatus(null); setResult(null); setData('image', null);
    if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(null);
  };

  const copyResult = async () => {
    try {
      const text = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
      await navigator.clipboard.writeText(text);
      addToast('Result copied to clipboard.', 'info');
    } catch (e) { pushError('Failed to copy result to clipboard.', String(e)); }
  };

  const downloadResult = () => {
    try {
      const blob = new Blob([typeof result === 'string' ? result : JSON.stringify(result, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `analysis-${jobId ?? 'result'}.json`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      addToast('Result downloaded.', 'info');
    } catch (e) { pushError('Failed to download result.', String(e)); }
  };

  // ---------- page
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* sweet aurora background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[520px] rounded-full bg-gradient-to-br from-fuchsia-400/30 via-indigo-400/25 to-cyan-400/30 blur-[100px]" />
        <div className="absolute bottom-[-120px] -left-20 h-[360px] w-[360px] rounded-full bg-gradient-to-tr from-rose-400/25 to-amber-300/25 blur-[90px]" />
      </div>

      {/* toasts */}
      <div className="fixed bottom-5 right-5 z-50 space-y-3">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={classNames(
              'rounded-xl px-4 py-3 text-sm shadow-2xl ring-1',
              t.kind === 'error'
                ? 'bg-rose-50/90 text-rose-800 ring-rose-200'
                : 'bg-slate-50/90 text-slate-800 ring-slate-200'
            )}
            role="status"
          >
            {t.message}
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-5xl px-4 py-10 md:py-14 space-y-8">
        {/* Hero Card */}
        <Card>
          <div className="px-6 py-7 md:px-8 md:py-9 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600/10 to-fuchsia-600/10 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/20 shadow-sm">
                Real-time • SSE
              </div>
              <h1 className="mt-3 text-2xl md:text-3xl font-semibold tracking-tight">
                Image Analyzer <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-fuchsia-600">Pro</span>
              </h1>
              <p className="mt-2 text-sm md:text-base text-gray-600">
                Upload an image and watch results flow in live—no page refreshes, no waiting around.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {status && (
                <span
                  className={classNames(
                    'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white shadow',
                    'bg-gradient-to-r', statusInfo.pill
                  )}
                >
                  {statusInfo.label}
                </span>
              )}
              {(jobId || status || result) && (
                <GhostButton onClick={clearAll} title="Reset session">Reset</GhostButton>
              )}
            </div>
          </div>
        </Card>

        {/* Error banners */}
        {errors.length > 0 && (
          <div className="space-y-3">
            {errors.map((e) => (
              <Card key={e.id} className="border border-rose-200">
                <div className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 inline-block h-2.5 w-2.5 rounded-full bg-rose-500 shadow" />
                    <div className="flex-1">
                      <div className="font-medium text-rose-800">Error: {e.msg}</div>
                      {e.detail && (
                        <pre className="mt-1 whitespace-pre-wrap text-xs text-rose-900/80">{e.detail}</pre>
                      )}
                    </div>
                    <GhostButton className="text-rose-700" onClick={() => dismissError(e.id)}>Dismiss</GhostButton>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Upload */}
        <Card>
          <div className="px-6 pt-6">
            <SectionTitle title="Upload" subtitle="PNG, JPG or JPEG up to a few MB." />
          </div>

          <div className="px-6 pb-6">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={classNames(
                'relative mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 transition',
                'bg-white/70 backdrop-blur-sm shadow-inner',
                dragOver ? 'border-fuchsia-400/80 ring-4 ring-fuchsia-100' : 'border-gray-300 hover:border-indigo-300/80'
              )}
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Upload image"
              />
              <div className="pointer-events-none text-center">
                <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-gradient-to-br from-indigo-100 to-fuchsia-100 ring-1 ring-black/5 shadow flex items-center justify-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 16V8m0 0l-3 3m3-3l3 3M4 16.5V9a3 3 0 013-3h10a3 3 0 013 3v7.5A2.5 2.5 0 0117.5 19h-11A2.5 2.5 0 014 16.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <p className="text-sm">
                  <span className="font-semibold">Click to upload</span> or drag & drop
                </p>
                <p className="text-xs text-gray-500 mt-1">We’ll show a preview and handle the rest.</p>
              </div>
            </div>

            {data.image && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-[auto,1fr,auto] items-center gap-4 rounded-2xl bg-white/70 p-4 ring-1 ring-gray-200 shadow-sm">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="h-20 w-20 rounded-xl object-cover ring-1 ring-black/5 shadow"
                  />
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{data.image.name}</div>
                  <div className="text-xs text-gray-500">{formatBytes(data.image.size)} • {data.image.type || 'image'}</div>
                </div>
                <GhostButton onClick={() => setFile(null)}>Remove</GhostButton>
              </div>
            )}

            <div className="mt-5 flex items-center justify-end">
              <PrimaryButton
                onClick={submitWithFetch}
                disabled={!data.image || uploading}
              >
                {(uploading || status === 'pending' || status === 'processing') && (
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
                )}
                {uploading ? 'Uploading…' : 'Upload & Analyze'}
              </PrimaryButton>
            </div>
          </div>
        </Card>

        {/* Status */}
        {(jobId || status) && (
          <Card>
            <div className="px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="text-sm">
                <span className="font-medium text-gray-800">Status:</span>{' '}
                <span className={classNames('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow bg-gradient-to-r', statusInfo.pill)}>
                  {statusInfo.label}
                </span>
                {jobId && <span className="ml-3 text-gray-500">Job ID: {jobId}</span>}
              </div>
              {(status === 'processing' || status === 'pending') && (
                <div className="flex items-center gap-3 text-xs text-gray-600">
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-transparent" />
                  Waiting for result…
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Result */}
        {result && (
          <Card>
            <div className="px-6 pt-6">
              <SectionTitle title="Result" subtitle="" />
            </div>
            <div className="px-6 pb-6">
              <div className="mt-4 rounded-xl bg-slate-100 text-slate-900 ring-1 ring-black/10 shadow-inner">
                <div className="p-4 text-xs md:text-sm overflow-auto max-h-[60vh] whitespace-nowrap">
                  {(() => {
                    try {
                      // If result is JSON, parse it
                      const parsed =
                        typeof result === "string" ? JSON.parse(result) : result;

                      return (
                        <ReactMarkdown>
                          {parsed.summary}
                        </ReactMarkdown>
                      );
                    } catch (e) {
                      // fallback: show raw JSON
                      return (
                        <pre>
                          {typeof result === "string"
                            ? result
                            : JSON.stringify(result, null, 2)}
                        </pre>
                      );
                    }
                  })()}
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
