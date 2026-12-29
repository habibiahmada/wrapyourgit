import { type ArchetypeId, EDITION_YEAR } from "@wyg/schema";
import { ARCHETYPE_LABELS, STOP_TITLES } from "@wyg/video/copy";
import { OPENINGS } from "@wyg/video/letter";
import Image from "next/image";
import type { ReactNode } from "react";
import { Art } from "@/components/art";
import { SignInNote } from "@/components/site/sign-in-note";
import { FrameReel } from "./frame-reel";
import { ACT_IMAGES, RIDE_IMAGES } from "./frames";
import { MiniIsoCluster } from "./iso-backdrop";

/*
 * Landing sections in the GitHub-dark isometric style (DESIGN.md). Under all of them runs one
 * floor (`.iso-field` on <main>: wall lines that never break), and each section lays its own
 * motif over it (`band motif-*` in globals.css), split from the next by a border. Every
 * fact comes from the product itself: STOP_TITLES, metrics.md, letter.ts, sampleRecap.
 */

const heading = "text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl";
const lead = "max-w-xl text-lg text-muted";

/** The world's stops in story order: the object keeps STOP_TITLES' declaration order. */
const STOPS = Object.entries(STOP_TITLES);

/**
 * The 14 stops grouped into 3 narrative acts so the viewer reads 3 clear cards instead of a
 * 14-item wall. Each card shows a wide 16:9 scene from the ride plus its real stops from
 * `STOP_TITLES`.
 */
const STORY_ACTS = [
  {
    act: "Act 01",
    title: "Arrival & the whole year",
    summary:
      "Your first day, the private work you did, the whole year from above, then your busiest day.",
    image: ACT_IMAGES[0],
    imageAlt:
      "Act 01 scene: the rail winding past every station, seen from above, with 1,284 contributions on a billboard",
    stops: STOPS.slice(0, 5),
  },
  {
    act: "Act 02",
    title: "Rhythm, craft & community",
    summary: "Your weekdays, your languages, your projects, stars, pull requests and reviews.",
    image: ACT_IMAGES[1],
    imageAlt: "Act 02 scene: seven wagons on a siding, one per weekday, Tuesdays carrying the most",
    stops: STOPS.slice(5, 10),
  },
  {
    act: "Act 03",
    title: "Identity, comparison & letter",
    summary: "Your archetype, this year against last, and a letter from Cell.",
    image: ACT_IMAGES[2],
    imageAlt:
      "Act 03 scene: the Builder's city block, Cell in a hard hat beside a crane, by the rail",
    stops: STOPS.slice(10, 14),
  },
] as const;

/** Frames from the public sample at 4:5 (scripts/landing-frames.ts). */
const FRAMES = [
  {
    file: "hello",
    alt: "Hello: Cell at the controls of a small green engine under a board reading 2026, @octo-sample, public GitHub activity only",
  },
  {
    file: "first-day",
    alt: "Your first day: a wall of the year's squares with the first one lit, and that square on a plinth, Friday, Jan 2",
  },
  {
    file: "city",
    alt: "Your year from above: the rail winds past every station under a billboard, this year you made 1,284 contributions",
  },
  {
    file: "busiest",
    alt: "Your busiest day: a green tower with a number-one plate beside a calendar page for Jan 3, 8 contributions on Saturday",
  },
  {
    file: "rhythm",
    alt: "Your rhythm: seven wagons on a siding, one per weekday, loaded by their counts, Tuesdays carried the most",
  },
  {
    file: "languages",
    alt: "Languages: blocks as tall as their share, TypeScript 42%, JavaScript 28%, Python 18%, everything else 12%",
  },
  {
    file: "projects",
    alt: "Projects: a stack of shipping containers, one per repository, trailmix 312 commits on top and a private repository unnamed",
  },
  {
    file: "community",
    alt: "Community: a domed observatory with 128 stars earned this year on its hall and 12 forks on the sign",
  },
  {
    file: "engineering",
    alt: "Pull requests and reviews: a rail junction under a board, 64 pull requests sent, 51 merged, 40 reviews given",
  },
  {
    file: "archetype",
    alt: "Your archetype: this year you were a Builder, Cell in a hard hat in a city block where a crane raises a building",
  },
  {
    file: "versus",
    alt: "Year over year: 2025's 1,031 contributions beside 2026's 1,284, up 25%, January 1 to December 31 in both years",
  },
  {
    file: "closing",
    alt: "The last stop: a party on a plaza, Dec 31, that was your 2026, with 1,284 contributions, Builder and 186 active days by a gold trophy",
  },
] as const;

export function StorySection() {
  return (
    <section
      id="story"
      aria-labelledby="story-title"
      className="band motif-lattice reach-left relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-end">
          <h2 id="story-title" className={`reveal-heading ${heading}`}>
            Your year as a city, <span className="text-green">in three acts.</span>
          </h2>
          <p className={`reveal-right ${lead}`}>
            Every day becomes a building, and a train rides through {STOPS.length} stops of your
            year.
          </p>
        </div>

        <div className="stagger mt-14 grid gap-6 lg:grid-cols-3">
          {STORY_ACTS.map((item) => (
            <article
              key={item.act}
              className="reveal glass-card glass-card-interactive flex flex-col justify-between rounded-xl p-3"
            >
              <div>
                <div className="overflow-clip rounded-lg border border-line bg-canvas">
                  <Image
                    src={item.image}
                    alt={item.imageAlt}
                    sizes="(min-width: 1024px) 360px, 90vw"
                    className="aspect-video h-auto w-full object-cover"
                  />
                </div>
                <h3 className="mt-3 px-1 text-lg font-bold text-fg">{item.title}</h3>
                <p className="mt-1 px-1 pb-1 text-sm leading-relaxed text-muted">{item.summary}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Dedicated section for the real 4:5 story frames so the reel breathes in its own chamber
 * instead of crowding the 3-act overview above.
 */
export function SampleReelSection() {
  const frames = FRAMES.map((frame) => ({
    file: frame.file,
    src: RIDE_IMAGES[frame.file],
    alt: frame.alt,
  }));

  return (
    <section
      aria-labelledby="reel-title"
      className="band motif-dots reach-center relative overflow-clip py-16 sm:py-20"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <h2 id="reel-title" className="sr-only">
          Frames from a sample story
        </h2>
      </div>

      <div className="reveal-zoom relative z-10">
        <FrameReel frames={frames} />
      </div>
    </section>
  );
}

/**
 * 3-card metrics contract section: explains how numbers are counted (1-3 items per section).
 */
export function MetricsTrioSection() {
  const items = [
    {
      title: "Every day gets a building",
      detail:
        "Commits, pull requests, reviews and issues combine into one daily height. Your longest streak and busiest day are pinned on the grid.",
    },
    {
      title: "Languages by work done, not repo bytes",
      detail:
        "A vendored bundle never steals your top language. Shares come from the repositories you actually committed to in 2026.",
    },
    {
      title: "Measured against the exact same window",
      detail:
        "Running your recap mid-year compares Jan 1 through today against Jan 1 through that same date last year, and labels estimated values clearly.",
    },
  ] as const;

  return (
    <section
      aria-labelledby="metrics-title"
      className="band motif-hatch reach-right relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
          <div>
            <h2 id="metrics-title" className={`reveal-heading ${heading}`}>
              Every number is <span className="text-green">explainable.</span>
            </h2>
          </div>
          <p className={`reveal-right ${lead}`}>
            What GitHub doesn't give us shows as unavailable, never as 0. Anything worked out from
            partial data is labelled an estimate.
          </p>
        </div>

        <div className="stagger mt-14 grid gap-6 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.title}
              className="reveal glass-card glass-card-interactive flex flex-col justify-between rounded-xl p-6"
            >
              <div>
                <h3 className="text-xl font-bold text-fg">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/*
 * Six archetypes from docs/analytics/metrics.md §Archetypes, split across TWO sections of 3 cards
 * each so neither section carries more than 3 items.
 */
const ARCHETYPES_CRAFT: ReadonlyArray<{
  id: ArchetypeId;
  rule: string;
}> = [
  {
    id: "builder",
    rule: "3+ repositories created, or commits are your main signal across the year.",
  },
  {
    id: "consistent",
    rule: "200+ active days, or a 30+ day streak on your contribution calendar.",
  },
  {
    id: "explorer",
    rule: "6+ programming languages with at least 3% commit share each.",
  },
];

const ARCHETYPES_COMMUNITY: ReadonlyArray<{
  id: ArchetypeId;
  rule: string;
}> = [
  {
    id: "collaborator",
    rule: "Reviews + pull requests make up 25%+ of your total activity, with 20+ reviews.",
  },
  {
    id: "night-owl",
    rule: "35%+ of your commits land between 22:00 and 04:59 in your local timezone.",
  },
  {
    id: "open-sourcer",
    rule: "80%+ public contributions across 5+ repositories, or 50+ stars earned this year.",
  },
];

export function ArchetypesSection() {
  return (
    <section
      id="archetypes"
      aria-labelledby="archetypes-title"
      className="band motif-dots reach-full relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <h2 id="archetypes-title" className={`reveal-heading ${heading}`}>
              What kind of builder were you?
            </h2>
          </div>
          <p className={`reveal-right ${lead}`}>
            One archetype, picked by plain rules, with the facts from your year that earned it.
          </p>
        </div>

        <ul className="stagger mt-14 grid gap-6 lg:grid-cols-3">
          {ARCHETYPES_CRAFT.map(({ id, rule }) => (
            <li
              key={id}
              className="reveal glass-card glass-card-interactive flex flex-col overflow-clip rounded-xl"
            >
              <div className="relative flex items-center justify-center border-b border-line bg-canvas/70 px-6 py-8">
                <Art id={`skin-${id}`} alt="" className="reveal-float w-full max-w-[250px]" />
              </div>
              <div className="p-6">
                <h3 className="text-xl font-bold text-fg">{ARCHETYPE_LABELS[id]}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{rule}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ArchetypesCommunitySection() {
  return (
    <section
      aria-labelledby="archetypes-community-title"
      className="band motif-lattice reach-bottom relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <h2 id="archetypes-community-title" className={`reveal-heading ${heading}`}>
              Or known by your hours &amp; reach.
            </h2>
          </div>
          <p className={`reveal-right ${lead}`}>
            Reviewing for others, working late, or building in public.
          </p>
        </div>

        <ul className="stagger mt-14 grid gap-6 lg:grid-cols-3">
          {ARCHETYPES_COMMUNITY.map(({ id, rule }) => (
            <li
              key={id}
              className="reveal glass-card glass-card-interactive flex flex-col overflow-clip rounded-xl"
            >
              <div className="relative flex items-center justify-center border-b border-line bg-canvas/70 px-6 py-8">
                <Art id={`skin-${id}`} alt="" className="reveal-float w-full max-w-[250px]" />
              </div>
              <div className="p-6">
                <h3 className="text-xl font-bold text-fg">{ARCHETYPE_LABELS[id]}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{rule}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/*
 * Two real openings from packages/video/src/scenes/letter.ts, plus one closing note.
 */
const LETTERS: ReadonlyArray<{
  id: ArchetypeId;
  line: string;
}> = [
  { id: "builder", line: OPENINGS.busy[0] ?? "" },
  { id: "consistent", line: OPENINGS.steady[0] ?? "" },
  { id: "night-owl", line: OPENINGS.quiet[0] ?? "" },
];

export function LetterSection() {
  return (
    <section
      aria-labelledby="letter-title"
      className="band motif-dots reach-left relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="letter-title" className={`reveal-heading ${heading}`}>
            Then Cell writes you a letter.
          </h2>
          <p className={`reveal mt-6 ${lead}`}>
            A short note at the end of the ride, filled with your numbers. Written from our own
            templates, never by a language model.
          </p>
          <div className="reveal-zoom mt-10">
            <Art id="iso-letter" alt="" className="mx-auto w-full max-w-md" />
          </div>
        </div>

        {/* Three GitHub-style comment boxes on an isometric staircase */}
        <div className="stagger space-y-5 lg:col-span-7">
          {LETTERS.map(({ id, line }, i) => (
            <figure
              key={id}
              className={`reveal glass-card glass-card-interactive overflow-clip rounded-xl ${
                i === 1 ? "lg:ml-8" : i === 2 ? "lg:ml-16" : ""
              }`}
            >
              <figcaption className="border-b border-line px-4 py-2.5 text-sm text-muted">
                To a {ARCHETYPE_LABELS[id]}
              </figcaption>
              <blockquote className="p-5 font-serif text-lg leading-relaxed text-fg italic">
                &ldquo;{line}&rdquo;
              </blockquote>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Simplified section for the interactive player & 4 video export shapes (#keep anchor).
 * Concise text, unboxed 4-screen stage illustration, and 3 clean summary cards.
 */
export function VideoExportSection() {
  const specs = [
    {
      title: "Interactive web player",
      detail: "Tap through at your own pace, or let it ride with music.",
    },
    {
      title: "Four aspect ratios",
      detail: "MP4 at 30 fps, sized for stories, feeds and screens.",
    },
    {
      title: "Rendered in your browser",
      detail: "Made on your device. No queue, no upload.",
    },
  ] as const;

  return (
    <section
      id="keep"
      aria-labelledby="keep-title"
      className="band motif-hatch reach-right relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <h2 id="keep-title" className={`reveal-heading ${heading}`}>
              Watch it play, or export <span className="text-green">four video shapes.</span>
            </h2>
            <p className={`reveal mt-4 ${lead}`}>
              One story in 9:16, 4:5, 1:1 or 16:9, made in your browser.
            </p>
          </div>
          <div className="reveal-zoom flex justify-center lg:justify-end">
            <MiniIsoCluster kind="video" className="h-auto w-full max-w-md" />
          </div>
        </div>

        <div className="stagger mt-12 grid gap-6 lg:grid-cols-3">
          {specs.map((spec) => (
            <div
              key={spec.title}
              className="reveal glass-card glass-card-interactive rounded-xl p-6"
            >
              <h3 className="text-lg font-bold text-fg">{spec.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{spec.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Each keepsake's icon: 24px grid, 2px square-capped strokes, drawn here so they share one hand. */
const KEEP = [
  {
    name: "Slides",
    detail: "Every stop as a PNG, one by one or in a ZIP.",
    // A stack of prints: the front one framed, with a sun and a hill on it.
    icon: (
      <>
        <path d="M7 3h14v14" />
        <rect x="3" y="7" width="14" height="14" />
        <circle cx="8" cy="12" r="1.5" />
        <path d="m3 19 5-4 3 2 3-3 3 3" />
      </>
    ),
  },
  {
    name: "PDF",
    detail: "The whole story in one document.",
    // A page with its corner folded and three lines of text.
    icon: (
      <>
        <path d="M14 3H5v18h14V8z" />
        <path d="M14 3v5h5M8.5 12.5h7M8.5 16h7M8.5 9h3" />
      </>
    ),
  },
  {
    name: "Share card",
    detail: "A card for your links, and a public page at your username.",
    // Three linked nodes, the usual sign for sharing.
    icon: (
      <>
        <circle cx="18" cy="5.5" r="2.5" />
        <circle cx="6" cy="12" r="2.5" />
        <circle cx="18" cy="18.5" r="2.5" />
        <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
      </>
    ),
  },
] as const;

export function KeepSection() {
  return (
    <section
      aria-labelledby="take-title"
      className="band motif-lattice reach-left relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12">
        {/*
          Three real frames as plates in one isometric stack: every plate shares the same centre and
          tilt, and only rises by a fixed step, so the edges line up like a pile of prints.
        */}
        <div aria-hidden="true" className="reveal-tilt lg:col-span-5">
          <div className="relative mx-auto h-96 w-full max-w-md sm:h-[30rem]">
            {(["city", "community", "closing"] as const).map((file, i) => (
              <div
                key={file}
                style={{
                  transform: `translate(-50%, -50%) translateY(${(1 - i) * 3.5}rem) rotateX(55deg) rotateZ(-45deg)`,
                  boxShadow:
                    "-8px 8px 0 #141716, -9px 9px 0 #2f3532, -18px 22px 30px rgba(1,4,9,0.7)",
                }}
                className="absolute top-1/2 left-1/2 w-48 overflow-clip border border-green/40 bg-surface sm:w-64"
              >
                <Image
                  src={RIDE_IMAGES[file]}
                  alt=""
                  sizes="256px"
                  className="aspect-[4/5] h-auto w-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          <h2 id="take-title" className={`reveal-heading ${heading}`}>
            Take your year with you.
          </h2>
          <p className={`reveal mt-6 ${lead}`}>
            Besides the video: every stop as an image, one PDF, and a card for your links.
          </p>

          <dl className="stagger mt-10 space-y-6">
            {KEEP.map(({ name, detail, icon }) => (
              <div key={name} className="reveal flex max-w-xl items-start justify-between gap-6">
                <div>
                  <dt className="text-lg font-bold text-fg">{name}</dt>
                  <dd className="mt-1 text-muted">{detail}</dd>
                </div>
                {/* The icon only echoes the name beside it, so screen readers skip it. */}
                <span
                  aria-hidden
                  className="flex size-12 shrink-0 items-center justify-center rounded-full border border-green/40 bg-surface text-green"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className="size-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="square"
                  >
                    {icon}
                  </svg>
                </span>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const README_IMAGES = [
  {
    name: "Badge",
    detail: "Your year and up to four numbers on one line.",
  },
  {
    name: "Card",
    detail: "Your archetype beside your numbers, with a compact layout for phones.",
  },
  {
    name: "Snake",
    detail: "Your graph, eaten one day at a time.",
  },
] as const;

/**
 * The README images (ADR-0035), shown as they sit in a profile README: the three real SVGs from
 * the sample recap (scripts/badge-samples.ts), loaded lazily since they are below the fold.
 */
export function ReadmeSection() {
  return (
    <section
      id="readme"
      aria-labelledby="readme-title"
      className="band motif-hatch reach-right relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        {/* Text beside the README frame, so the frame is only as wide as the images in it. */}
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <h2 id="readme-title" className={`reveal-heading ${heading}`}>
              Put your year in your <span className="text-green">README.</span>
            </h2>
            <p className={`reveal mt-6 ${lead}`}>
              A badge, a card or a snake for any GitHub username, built from public activity only.
              Sign in to copy yours from your dashboard.
            </p>
            <dl className="stagger mt-10 grid gap-6 sm:grid-cols-3 lg:grid-cols-1">
              {README_IMAGES.map(({ name, detail }) => (
                <div key={name} className="reveal">
                  <dt className="text-lg font-bold text-fg">{name}</dt>
                  <dd className="mt-1 text-muted">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="reveal overflow-hidden rounded-xl border border-line bg-head lg:col-span-7">
            <div className="border-b border-line px-5 py-3 font-mono text-sm text-muted">
              README.md
            </div>
            <div className="grid justify-items-start gap-6 p-5 select-none sm:p-8">
              {/* Plain <img>: the SVGs animate as they do in a README, which next/image would stop. */}
              {/* biome-ignore lint/performance/noImgElement: the real README image, animation and all */}
              <img
                src="/landing/readme-badge.svg"
                width={499}
                height={28}
                loading="lazy"
                decoding="async"
                alt="A sample badge: 2026, 1,284 contributions, longest streak 24 days, top language TypeScript"
                draggable={false}
                className="h-auto max-w-full"
              />
              {/* On a phone the compact card, as a README can offer it with <picture> (ADR-0035). */}
              <picture>
                <source
                  media="(max-width: 600px)"
                  srcSet="/landing/readme-card-compact.svg"
                  width={360}
                  height={360}
                />
                <img
                  src="/landing/readme-card.svg"
                  width={720}
                  height={200}
                  loading="lazy"
                  decoding="async"
                  alt="A sample card: the Builder archetype's city beside 1,284 contributions, a 24-day longest streak and TypeScript"
                  draggable={false}
                  className="h-auto max-w-full"
                />
              </picture>
              {/* biome-ignore lint/performance/noImgElement: the real README image, animation and all */}
              <img
                src="/landing/readme-snake.svg"
                width={670}
                height={152}
                loading="lazy"
                decoding="async"
                alt="A sample contribution graph with a snake eating its green squares"
                draggable={false}
                className="h-auto max-w-full"
              />
            </div>
            <figcaption className="border-t border-line px-5 py-3 text-sm text-muted">
              Sample data from the story&apos;s sample recap, @octo-sample.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

const PRIVACY = [
  {
    title: "Your code stays unread",
    detail:
      "Signing in asks GitHub for no repository permissions. We read the counts GitHub keeps about your activity, and your token stays encrypted on our server.",
  },
  {
    title: "Private work stays private",
    detail:
      "Private contributions count in your own total. Your public page is read separately from public activity and never names a private repository.",
  },
  {
    title: "Hide it or delete it",
    detail:
      "In Settings, hide your public page, or delete your data and revoke our access to GitHub in one step.",
  },
] as const;

export function PrivacySection() {
  return (
    <section
      id="privacy"
      aria-labelledby="privacy-title"
      className="band motif-dots reach-right relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 id="privacy-title" className={`reveal-heading ${heading}`}>
            Read-only, and <span className="text-green">yours to delete.</span>
          </h2>
          <p className={`reveal mt-6 ${lead}`}>
            Public pages only show what is already public on GitHub.
          </p>

          <dl className="stagger mt-10 space-y-6">
            {PRIVACY.map(({ title, detail }) => (
              <div key={title} className="reveal">
                <dt className="text-lg font-bold text-fg">{title}</dt>
                <dd className="mt-1 max-w-xl text-muted">{detail}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 text-sm text-muted">
            <a
              href="/privacy"
              className="font-medium text-blue underline decoration-blue/40 underline-offset-4 hover:decoration-blue"
            >
              Read the full privacy policy →
            </a>
          </p>
        </div>

        <div className="reveal-zoom lg:col-span-5">
          <Art id="iso-privacy" alt="" className="mx-auto w-full max-w-md" />
        </div>
      </div>
    </section>
  );
}

/** Exported so `page.tsx` can build matching `FAQPage` structured data from one source. */
export const FAQ = [
  {
    q: "Can I see a recap without signing in?",
    a: `Yes. Type any GitHub username at the top of this page to watch a recap of its public ${EDITION_YEAR} activity. Sign in only to include your private contributions.`,
  },
  {
    q: "Does WrapYourGit read my code?",
    a: "No. Signing in asks GitHub for no repository permissions, and it only reads the counts GitHub keeps about your activity.",
  },
  {
    q: "Are private repositories included?",
    a: "Your contributions to private repositories, your own and your organisations', count toward your total. Your public page and its card never name them. Your own story and files show their names only if you choose to, in Settings.",
  },
  {
    q: "Why is my active-days number slightly different from my GitHub profile?",
    a: "Your yearly total matches the profile. On a few days GitHub's public graph files one contribution on the neighbouring day, so active days can differ by one or two.",
  },
  {
    q: "Can I download the video?",
    a: "Yes. Make an MP4, every stop as a PNG in a ZIP, or one PDF, each in 9:16, 4:5, 1:1 or 16:9, plus a share card. They are made in your browser, so keep the tab open while a video renders.",
  },
  {
    q: "Can I put my recap in my GitHub README?",
    a: "Yes. Every GitHub username has three images built from its public recap: a badge at /<username>/badge.svg, a card at /<username>/card.svg and a snake that eats your contribution graph at /<username>/snake.svg. Sign in to pick their options and copy the Markdown from your dashboard.",
  },
  {
    q: "How do I hide my page or delete my data?",
    a: "Sign in and open Settings. Hide my public recap takes your page down. Delete my data removes your recap and account, hides your public recap and revokes WrapYourGit's access to GitHub.",
  },
] as const;

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="band motif-hatch reach-sides relative overflow-clip py-24 sm:py-32"
    >
      {/* One centred column: the heading over the list, nothing beside them. */}
      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-8">
        <h2 id="faq-title" className={`reveal-heading text-center ${heading}`}>
          Questions people ask.
        </h2>

        <div className="reveal mt-12 divide-y divide-line rounded-lg border border-line bg-surface text-left">
          {FAQ.map(({ q, a }, i) => (
            <details key={q} open={i === 0} className="faq-item group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-fg select-none [&::-webkit-details-marker]:hidden">
                <span>{q}</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="size-4 shrink-0 fill-muted group-open:rotate-90 group-open:fill-green motion-safe:transition-transform motion-safe:duration-200"
                >
                  <path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" />
                </svg>
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ClosingSection({ action }: { action: ReactNode }) {
  return (
    <section
      aria-labelledby="closing-title"
      className="band motif-dots reach-center relative overflow-clip py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-[1fr_1.15fr]">
        <div className="reveal-left">
          <h2 id="closing-title" className={heading}>
            Your {EDITION_YEAR}, <span className="text-green">told back to you.</span>
          </h2>
          <p className={`mt-4 ${lead}`}>
            One sign-in, a short wait while we read your year, and the story is ready.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">{action}</div>
          <SignInNote />
        </div>
        <div className="reveal-zoom">
          <Art id="iso-closing" alt="" className="w-full" />
        </div>
      </div>
    </section>
  );
}
