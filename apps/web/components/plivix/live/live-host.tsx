/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useContext, useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { useParams, usePathname } from "next/navigation";
import { useSWRConfig } from "swr";
import { useUser } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { StoreContext } from "@/lib/store-context";
import { plivixService } from "@/services/plivix.service";
import type { TLive, TNotice } from "@/services/plivix.service";
import { watchWrites } from "@/services/writes";
import { ChatNews } from "./chat-news";
import { MonitorNotice } from "./monitor-notice";
import { useKeepPush, usePush } from "../push";
import { isInstalledApp, watchPull } from "./refresh";
import { isTyping, refreshPage, setPageLoader } from "./refresh-page";
import { canTell, showMessage, tellOutside, useNews } from "./use-news";
import { allKeys, changedSpaces, keysToLoad, listOn } from "./what-to-load";

const LOOK_EVERY = 4_000;
/** Nobody sees the page, but the count on its icon still has to be right */
const LOOK_EVERY_HIDDEN = 30_000;
/** On a device that the server can't send notifications to, the app itself has to notice in time */
const LOOK_EVERY_TELLING = 5_000;

/** On a phone each page has its own top bar, and a page that is kept behind it has one too */
const bottomOfTopBar = () =>
  Math.max(
    0,
    ...[...document.querySelectorAll(".plivix-chrome")]
      .map((bar) => bar.getBoundingClientRect())
      .filter(({ top, width, height }) => width > window.innerWidth / 2 && height < 100 && top < 100)
      .map(({ bottom }) => bottom)
  );

/** Does its work, and gives false when it has to be tried again at the next look */
type TJob = () => Promise<boolean>;

let isDragging = false;
const watchDragging = () => {
  const start = () => void (isDragging = true);
  const end = () => void (isDragging = false);
  window.addEventListener("dragstart", start);
  window.addEventListener("dragend", end);
  window.addEventListener("drop", end);
  return () => {
    window.removeEventListener("dragstart", start);
    window.removeEventListener("dragend", end);
    window.removeEventListener("drop", end);
  };
};

/**
 * Lives next to every page of the workspace, and keeps what is on the screen up to date. Every few seconds it asks
 * what changed, and loads only that again: the open list, the open task, the sidebar, the inbox.
 */
const useLive = (workspaceSlug: string) => {
  const pathname = usePathname();
  const { mutate } = useSWRConfig();
  // Not `useIssues` and the like: what is open matters when a job runs, not when this was drawn
  const { issue: tasks, workspaceNotification: inbox } = useContext(StoreContext);
  const showNews = useNews(workspaceSlug);
  const router = useAppRouter();
  const { state: pushState } = usePush();
  const isTelling = pushState !== undefined && pushState !== "on";
  const [notice, setNotice] = useState<TNotice | null>(null);

  /** The task in the window, or the one that has the page for itself */
  const openTask = () => {
    const { peekIssue, issue } = tasks.issueDetail;
    if (peekIssue) return { id: peekIssue.issueId, projectId: peekIssue.projectId };
    const [, key] = /\/browse\/([^/]+)/.exec(pathnameNow.current) ?? [];
    const id = key && issue.getIssueIdByIdentifier(key);
    const projectId = id && issue.getIssueById(id)?.project_id;
    return id && projectId ? { id, projectId } : undefined;
  };

  const refreshTask = async (spaces: string[]) => {
    const open = openTask();
    if (!open || !spaces.includes(open.projectId)) return true;
    if (!watchWrites()()) return false;
    if (isTyping()) {
      // What the others say still shows, but nothing moves under the hands of the person
      const { comment, activity } = tasks.issueDetail;
      await Promise.all([
        comment.fetchComments(workspaceSlug, open.projectId, open.id),
        activity.fetchActivities(workspaceSlug, open.projectId, open.id),
      ]);
      return false;
    }
    await mutate((key) =>
      Array.isArray(key) ? key[0] === "peek-issue" : typeof key === "string" && key.startsWith("ISSUE_DETAIL_")
    );
    return true;
  };

  const refreshList = async () => {
    if (isDragging) return false;
    const open = listOn(pathnameNow.current);
    return !open || tasks[open.list].refreshIssues();
  };

  const jobsFor = (before: TLive, now: TLive): [name: string, job: TJob][] => {
    const jobs: [string, TJob][] = [];
    const keys = keysToLoad(before, now);
    if (keys.length)
      jobs.push([
        `data ${keys.join()}`,
        async () => {
          await mutate((key) => typeof key === "string" && keys.some((names) => names.test(key)));
          return true;
        },
      ]);
    const spaces = changedSpaces(before.tasks, now.tasks);
    const projectId = listOn(pathnameNow.current)?.projectId;
    if (spaces.length && (!projectId || spaces.includes(projectId))) jobs.push(["list", refreshList]);
    if (spaces.length) jobs.push([`task ${spaces.join()}`, () => refreshTask(spaces)]);
    if (before.inbox !== now.inbox && pathnameNow.current.startsWith(`/${workspaceSlug}/notifications`))
      jobs.push(["inbox", () => inbox.refreshInbox(workspaceSlug)]);
    return jobs;
  };

  /** What the server sends to other devices, on one that it can't reach */
  const tellNews = async (before: TLive, now: TLive) => {
    if (!isTelling || !canTell()) return;
    const { reaction, notice: asked } = now;
    const isInChat = !document.hidden && !!reaction && window.location.pathname === reaction.url.split("?")[0];
    if (reaction && reaction.id > (before.reaction?.id ?? 0) && !isInChat)
      showMessage({ ...reaction, id: reaction.tag, onOpen: () => router.push(reaction.url) });
    if (!document.hidden) return;
    // In a page that someone looks at, this one is a card
    if (asked && asked.id !== before.notice?.id) await tellOutside(asked);
    if (before.chat !== now.chat) await mutate(`PLIVIX_CHANNELS_${workspaceSlug}`);
  };

  /** The person asked for it, so everything is loaded again, also what no change was seen in */
  const loadPage = async () => {
    const now = await plivixService.live(workspaceSlug);
    inbox.setUnread(now.unread, now.unread_mentions);
    const keys = allKeys(now);
    await Promise.all([
      mutate((key) => {
        const name: unknown = Array.isArray(key) ? key[0] : key;
        return typeof name === "string" && keys.some((names) => names.test(name));
      }),
      refreshTask(Object.keys(now.tasks)),
      refreshList(),
      pathnameNow.current.startsWith(`/${workspaceSlug}/notifications`) && inbox.refreshInbox(workspaceSlug),
    ]);
  };

  // The loop below starts once and always uses what the last render knows
  const pathnameNow = useRef(pathname);
  const latest = useRef({ jobsFor, showNews, loadPage, tellNews, isTelling });
  useEffect(() => {
    pathnameNow.current = pathname;
    latest.current = { jobsFor, showNews, loadPage, tellNews, isTelling };
  });

  useEffect(() => watchDragging(), []);
  useEffect(() => setPageLoader(() => latest.current.loadPage()), []);
  useEffect(() => {
    if (!isInstalledApp()) return;
    return watchPull({
      refresh: refreshPage,
      className: "border border-subtle-1 bg-layer-2 text-accent-primary",
      top: bottomOfTopBar,
    });
  }, []);

  useEffect(() => {
    let before: TLive | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isLooking = false;
    let isOver = false;
    let wasDown = false;
    const waiting = new Map<string, TJob>();

    const look = async () => {
      if (isLooking) return;
      isLooking = true;
      clearTimeout(timer);
      try {
        const isUntouched = watchWrites();
        const now = await plivixService.live(workspaceSlug);
        if (isOver) return;
        if (isUntouched()) inbox.setUnread(now.unread, now.unread_mentions);
        if (before) for (const [name, job] of latest.current.jobsFor(before, now)) waiting.set(name, job);
        void latest.current.showNews(now.newest);
        if (before) latest.current.tellNews(before, now).catch(() => {});
        // The same one again must not draw the page again
        setNotice((shown) => (shown?.id === now.notice?.id ? shown : (now.notice ?? null)));
        before = now;
        // SWR gives up on what it asks for again and again after a few failures, such as while a new version starts
        if (wasDown) void mutate((key) => typeof key === "string" && /^PLIVIX_(CHANNELS|THREADS|OFFICE)_/.test(key));
        wasDown = false;
      } catch {
        // No internet, or a new version is starting. The next look finds what changed meanwhile.
        wasDown = true;
      }
      if (!document.hidden)
        await Promise.all(
          [...waiting].map(async ([name, job]) => {
            // A job that fails is not tried again: the next change brings a new one
            const isDone = await job().catch(() => true);
            if (isDone && waiting.get(name) === job) waiting.delete(name);
          })
        );
      isLooking = false;
      if (isOver) return;
      const hiddenPause = latest.current.isTelling && canTell() ? LOOK_EVERY_TELLING : LOOK_EVERY_HIDDEN;
      timer = setTimeout(() => void look(), document.hidden ? hiddenPause : LOOK_EVERY);
    };

    const lookNow = () => void (document.hidden || look());
    void look();
    document.addEventListener("visibilitychange", lookNow);
    window.addEventListener("focus", lookNow);
    window.addEventListener("online", lookNow);
    return () => {
      isOver = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", lookNow);
      window.removeEventListener("focus", lookNow);
      window.removeEventListener("online", lookNow);
    };
  }, [workspaceSlug, mutate, inbox]);

  return notice;
};

export const LiveHost = observer(function LiveHost() {
  const { workspaceSlug } = useParams();
  const slug = workspaceSlug?.toString() ?? "";
  const { data: me } = useUser();
  const notice = useLive(slug);
  useKeepPush(me?.id);
  return (
    <>
      <ChatNews workspaceSlug={slug} />
      {notice && <MonitorNotice key={notice.id} notice={notice} />}
    </>
  );
});
