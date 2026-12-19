"use client";

import { Player, type PlayerRef } from "@remotion/player";
import { renderMediaOnWeb, renderStillOnWeb } from "@remotion/web-renderer";
import { VIDEO_FORMATS, VIDEO_FPS } from "@wyg/schema";
import { sampleRecap } from "@wyg/video/sample";
import { RideSpike3D, SPIKE_FRAMES } from "@wyg/video/spike3d";
import { useEffect, useId, useRef, useState } from "react";

/** Remotion's Free License, as in recap/exports.ts (ADR-0016). */
const LICENSE_KEY = "free-license";
const FORMATS = ["16x9", "9x16"] as const;
type Format = (typeof FORMATS)[number];
const PROPS = { data: sampleRecap };

type Result = { format: Format; seconds: number; url: string };

/** Frames a second the page paints while the player plays, over the last second. */
function useFps(running: boolean) {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    if (!running) return;
    let frames = 0;
    let since = performance.now();
    let id = 0;
    const tick = (now: number) => {
      frames++;
      if (now - since >= 1000) {
        setFps((frames * 1000) / (now - since));
        frames = 0;
        since = now;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [running]);
  return fps;
}

export function Spike3DGate() {
  const [format, setFormat] = useState<Format>("16x9");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [failure, setFailure] = useState("");
  const [still, setStill] = useState("");
  const [playing, setPlaying] = useState(false);
  const player = useRef<PlayerRef>(null);
  const formatId = useId();
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => setInBrowser(true), []);
  const fps = useFps(playing);
  const size = VIDEO_FORMATS[format];

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const play = () => setPlaying(true);
    const pause = () => setPlaying(false);
    p.addEventListener("play", play);
    p.addEventListener("pause", pause);
    return () => {
      p.removeEventListener("play", play);
      p.removeEventListener("pause", pause);
    };
  });

  /** One frame through the same capture path as the MP4, to see the WebGL canvas makes it in. */
  async function capture() {
    setBusy(true);
    setFailure("");
    try {
      const result = await renderStillOnWeb({
        frame: SPIKE_FRAMES - 30,
        inputProps: PROPS,
        composition: {
          id: `spike3d-${format}`,
          width: size.width,
          height: size.height,
          fps: VIDEO_FPS,
          durationInFrames: SPIKE_FRAMES,
          defaultProps: PROPS,
          component: RideSpike3D,
        },
      });
      setStill(await result.url());
    } catch (error) {
      setFailure(`Capturing failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  }

  async function render() {
    setBusy(true);
    setFailure("");
    const started = performance.now();
    try {
      const output = await renderMediaOnWeb({
        container: "mp4",
        videoCodec: "h264",
        licenseKey: LICENSE_KEY,
        inputProps: PROPS,
        onProgress: ({ renderedFrames }: { renderedFrames: number }) =>
          setProgress(`${renderedFrames} of ${SPIKE_FRAMES} frames`),
        composition: {
          id: `spike3d-${format}`,
          width: size.width,
          height: size.height,
          fps: VIDEO_FPS,
          durationInFrames: SPIKE_FRAMES,
          defaultProps: PROPS,
          component: RideSpike3D,
        },
      });
      const blob = await output.getBlob();
      const seconds = (performance.now() - started) / 1000;
      setResults((all) => [...all, { format, seconds, url: URL.createObjectURL(blob) }]);
    } catch (error) {
      setFailure(`Rendering failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">Story ride in three.js: spike</h1>
      <p className="max-w-prose text-muted">
        Development only (#311). The streak&apos;s stop in three.js. Play it to see the frame rate,
        or render it as an MP4 and compare its time a frame with the current ride on /recap/ride.
      </p>

      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={formatId} className="text-sm font-semibold">
            Format
          </label>
          <select
            id={formatId}
            value={format}
            disabled={busy}
            onChange={(event) => setFormat(event.target.value as Format)}
            className="min-h-11 cursor-pointer rounded-md border border-line bg-surface px-3 text-fg disabled:cursor-not-allowed"
          >
            {FORMATS.map((id) => (
              <option key={id} value={id}>
                {id} ({VIDEO_FORMATS[id].width} × {VIDEO_FORMATS[id].height})
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={render}
          className="min-h-11 cursor-pointer rounded-md border border-line bg-overlay px-4 font-semibold text-fg hover:bg-surface active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
        >
          Render as MP4
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={capture}
          className="min-h-11 cursor-pointer rounded-md border border-line bg-overlay px-4 font-semibold text-fg hover:bg-surface active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
        >
          Capture one frame
        </button>
        <output className="min-h-11 content-center text-sm tabular-nums">
          {playing && fps !== null ? `Playing at ${fps.toFixed(0)} fps` : "Press play to measure"}
        </output>
      </div>

      <div aria-live="polite" className="min-h-6 text-sm">
        {busy ? `Rendering (${format}): ${progress}` : ""}
        {failure}
      </div>

      {still && (
        // biome-ignore lint/performance/noImgElement: a blob URL made in the browser, not an asset
        <img
          src={still}
          alt="The spike's frame as the MP4 export captures it"
          width={size.width}
          height={size.height}
          className="h-auto w-full max-w-2xl"
        />
      )}

      {inBrowser ? (
        <Player
          key={format}
          ref={player}
          component={RideSpike3D}
          inputProps={PROPS}
          durationInFrames={SPIKE_FRAMES}
          fps={VIDEO_FPS}
          compositionWidth={size.width}
          compositionHeight={size.height}
          controls
          loop
          style={{
            width: "100%",
            maxHeight: "70vh",
            aspectRatio: `${size.width} / ${size.height}`,
          }}
        />
      ) : (
        <p className="text-muted">Loading the player.</p>
      )}

      <table className="w-full border-collapse text-left text-sm">
        <caption className="pb-2 text-left font-semibold">Renders so far</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-4">
              Format
            </th>
            <th scope="col" className="py-2 pr-4">
              Seconds
            </th>
            <th scope="col" className="py-2 pr-4">
              ms a frame
            </th>
            <th scope="col" className="py-2">
              File
            </th>
          </tr>
        </thead>
        <tbody>
          {results.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-3 text-muted">
                Nothing rendered yet.
              </td>
            </tr>
          ) : (
            results.map((result) => (
              <tr key={result.url} className="border-b border-line">
                <td className="py-2 pr-4">{result.format}</td>
                <td className="py-2 pr-4 tabular-nums">{result.seconds.toFixed(1)}</td>
                <td className="py-2 pr-4 tabular-nums">
                  {((result.seconds * 1000) / SPIKE_FRAMES).toFixed(1)}
                </td>
                <td className="py-2">
                  <a
                    href={result.url}
                    download={`spike3d-${result.format}.mp4`}
                    className="text-blue underline"
                  >
                    Save the MP4
                  </a>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </main>
  );
}
