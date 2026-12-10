import type { RecapData } from "@wyg/schema";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OWNER_CARD } from "@/app/recap/end-screen";
import { ExportPanel } from "@/app/recap/export-panel";
import { seenLine } from "@/badge/seen";
import { LoadingCell } from "@/components/loading-cell";
import {
  FallbackTransition,
  PageTransition,
  RevealTransition,
} from "@/components/site/page-transition";
import { SiteHeader } from "@/components/site/site-header";
import { getCurrentUser } from "@/server/auth";
import { getPrivateNamesChoice, showFilesReminder, storyData } from "@/server/privacy";
import { isHidden } from "@/server/public-recaps";
import { seenAt } from "@/server/readme-store";
import { getRecap } from "@/server/recaps";
import { recapPath } from "@/server/routes";
import { nextSyncAt } from "@/server/sync-policy";
import { siteUrl } from "@/site";
import { InstallPrivate } from "./install-private";
import { ReadmeImages } from "./readme-images";
import { Activity } from "./sections/activity";
import { Hero } from "./sections/hero";
import { Impact } from "./sections/impact";
import { Journey } from "./sections/journey";
import { LanguagesDonut } from "./sections/languages-donut";
import { Panel } from "./sections/panel";
import { Starred } from "./sections/starred";
import { StatTiles } from "./sections/stat-tiles";
import { TrendChart } from "./sections/trend-chart";
import { YearVersus } from "./sections/year-versus";

/*
 * The signed-in home is the year read as analytics (#272); the story at /<login> tells it as a
 * ride. One column of sections, each in the form its data needs: the hero with the archetype,
 * the headline numbers with contributions leading, the calendar beside the languages donut, the
 * months as an area beside this year against last, then impact beside stars, a closing band,
 * and the tools (files, README, private repositories). The archetype's reason is in the hero's
 * card; a panel of its rules said little more. Every figure is
 * from the recap, and every change says what it compares with. The illustrations are Sculta
 * renders in the ride's palette (components/icons/dash-art.ts), so the page stays in its world.
 */

/**
 * No instant-navigation check (Next 16.3+, dev only). The page exists only for a signed-in
 * owner: it redirects without a session and renders at request time for the sync cooldown, so
 * the check cannot render it and reported errors in dev. Next's docs give this opt-out for
 * segments gated by sign-in; it does not change prerendering.
 */
export const instant = false;

/** Signed-in only: nothing here for search engines. */
export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default function DashboardPage() {
  return (
    // The landing's isometric floor, faint and full width, so the tool stands in the same place (#203).
    <div className="iso-field iso-faint flex flex-1 flex-col">
      <Suspense
        fallback={
          <FallbackTransition>
            <LoadingCell label="Opening your dashboard…" />
          </FallbackTransition>
        }
      >
        <RevealTransition>
          <Dashboard />
        </RevealTransition>
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  // Request-time render: the sync cooldown below depends on the current time.
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/");
  const recap = await getRecap(user.id);
  // No recap yet: the owner's own page builds it on the first visit, so that is where to go.
  if (!recap) redirect(recapPath(user.login));
  const retryAt = nextSyncAt(recap.syncedAt, new Date());
  // Unanswered counts as hidden: the files never name a private repository before the owner says so.
  const [choice, publicHidden, readmeSeenAt] = await Promise.all([
    getPrivateNamesChoice(user.id),
    isHidden(user.githubId),
    seenAt(user.id),
  ]);
  const showNames = choice ?? false;
  const { data } = recap;

  return (
    <>
      <SiteHeader variant="app" current="dashboard" />

      <PageTransition>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
          <Hero
            data={data}
            avatarUrl={user.avatarUrl}
            login={user.login}
            syncedAt={recap.syncedAt}
            retryAt={retryAt}
          />
          <StatTiles data={data} />

          <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Activity data={data} />
            <LanguagesDonut data={data} />
          </div>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TrendChart data={data} />
            <YearVersus data={data} />
          </div>
          {/* Impact's four tiles and the five starred rows stand about as tall, so they share a row. */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Impact data={data} />
            <Starred data={data} />
          </div>

          <div className="mt-10">
            <Journey data={data} login={user.login} />
          </div>

          <div className="mt-10 grid items-start gap-6 lg:grid-cols-2">
            <div className="grid min-w-0 gap-6">
              <Files
                data={storyData(data, showNames)}
                privateNames={showFilesReminder(choice, data)}
              />
              <InstallPrivate />
            </div>
            <Panel
              id="readme-title"
              title="Put it in your README"
              icon="readme"
              meta="Badge, card or snake"
            >
              <ReadmeImages
                site={siteUrl()}
                login={user.login}
                year={data.meta.year}
                hidden={publicHidden}
                seenLine={seenLine(readmeSeenAt)}
              />
            </Panel>
          </div>
        </main>
      </PageTransition>
    </>
  );
}

/**
 * The story's files, made in this browser. Every file leaves the site, so `data` is the owner's
 * story projection: private names only when they chose to show them (ADR-0017).
 */
function Files({ data, privateNames }: { data: RecapData; privateNames: boolean }) {
  return (
    <Panel id="files-title" title="Download your story" icon="download">
      <div className="p-5">
        <ExportPanel data={data} privateNames={privateNames} card={OWNER_CARD} />
        <p className="mt-3 text-sm text-muted">
          MP4, PNG slides or PDF, made in this browser
          {privateNames ? "." : ", without private repository names."}
        </p>
      </div>
    </Panel>
  );
}
