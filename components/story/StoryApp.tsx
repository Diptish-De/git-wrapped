"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildCells } from "@/lib/cells";
import type { Wrap, WrapErrorBody } from "@/lib/types";
import { YEAR } from "@/lib/year";
import { sfx } from "../sound/sfx";
import { buildDeck } from "./deck";
import { errorSlide, loadingSlide, type StoryError } from "./slides/system";
import { Story } from "./Story";
import type { StoryCtx } from "./types";

type State = { status: "loading" } | { status: "ready"; wrap: Wrap } | { status: "error"; error: StoryError };

/** Long enough to watch the grid fill in, short enough not to feel like waiting. */
const MIN_LOADING_MS = 1100;

/** Key this by login: a different user starts again from the loading slide. */
export function StoryApp({ login }: { login: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const started = performance.now();
    const settle = (next: State) => {
      const wait = Math.max(0, MIN_LOADING_MS - (performance.now() - started));
      window.setTimeout(() => {
        if (ctrl.signal.aborted) return;
        if (next.status === "ready") sfx.arrive();
        else sfx.uhoh();
        setState(next);
      }, wait);
    };
    fetch(`/api/wrap?login=${encodeURIComponent(login)}`, { signal: ctrl.signal })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as Wrap | WrapErrorBody | null;
        if (res.ok && body && "user" in body) return settle({ status: "ready", wrap: body });
        const e = body && "error" in body ? body.error : null;
        settle({
          status: "error",
          error: {
            code: e?.code ?? "upstream",
            message: e?.message ?? "Something went wrong talking to GitHub. Try again in a moment.",
          },
        });
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        settle({
          status: "error",
          error: { code: "network", message: "We couldn’t reach the server. Check your connection and try again." },
        });
      });
    return () => ctrl.abort();
  }, [login, attempt]);

  const wrap = state.status === "ready" ? state.wrap : null;

  const ctx: StoryCtx = useMemo(
    () => ({
      login: wrap?.user.login ?? login,
      wrap,
      cells: buildCells(
        wrap?.year ?? YEAR,
        wrap ? { counts: wrap.counts, levels: wrap.levels, elapsedDays: wrap.stats.elapsedDays } : undefined,
      ),
    }),
    [wrap, login],
  );

  const deck = useMemo(() => {
    if (state.status === "ready") return buildDeck(state.wrap);
    if (state.status === "error") return [errorSlide(state.error, login, retry)];
    return [loadingSlide];
  }, [state, login, retry]);

  return <Story deck={deck} ctx={ctx} />;
}
