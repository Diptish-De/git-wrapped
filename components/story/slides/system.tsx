"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { calendarLayout, pixelTextLayout } from "@/lib/layouts";
import { INVALID_LOGIN_MESSAGE, LOGIN_RE, normalizeLogin } from "@/lib/login";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Reveal } from "../ui";

/* ------------------------------------------------------------------ loading */

function LoadingContent({ ctx }: SlideProps) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <Frame>
      <Slot className="min-h-0 flex-1" />
      <div className="pt-6" role="status">
        {/* As big as the intro's headline: it's the first thing on screen, and it's in the HTML. */}
        <p className="type-display text-[clamp(2.8rem,13vw,8.5rem)] [overflow-wrap:anywhere]">
          Fetching @{ctx.login}&rsquo;s year…
        </p>
        <p className="type-body mt-3 text-[1.1rem] sm:text-xl">
          {slow ? "GitHub is taking its time. Still going." : "Rebuilding 365 days, one square at a time."}
        </p>
      </div>
    </Frame>
  );
}

export const loadingSlide: SlideDef = {
  id: "loading",
  title: "Loading",
  theme: themes.loading,
  pulse: true,
  layout: (input) => calendarLayout(input, { labels: false, scale: () => 0.8, opacity: () => 0.6 }),
  Content: LoadingContent,
};

/* -------------------------------------------------------------------- error */

export type StoryError = { code: string; message: string };

function TryAgain({ initial }: { initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  function submit(e: FormEvent) {
    e.preventDefault();
    const login = normalizeLogin(value);
    if (!LOGIN_RE.test(login)) {
      setError(login ? INVALID_LOGIN_MESSAGE : "Type a GitHub username first.");
      return;
    }
    router.push(`/u/${encodeURIComponent(login)}`);
  }
  return (
    <form onSubmit={submit} noValidate className="mt-6 max-w-xl" data-no-nav>
      <label htmlFor="retry-login" className="type-body mb-2 block">
        Try another username
      </label>
      <div className="flex gap-2">
        <input
          id="retry-login"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "retry-error" : undefined}
          className="type-display h-14 min-w-0 flex-1 rounded-none border-2 border-ink bg-paper px-4 text-[1.4rem] text-ink"
        />
        <button type="submit" className="type-display h-14 shrink-0 bg-ink px-5 text-[1.15rem] text-paper">
          Show my year
        </button>
      </div>
      <p id="retry-error" role="alert" className="type-body mt-2 min-h-[1.4em]">
        {error}
      </p>
    </form>
  );
}

/**
 * A wrong username gets a box to fix it. A hiccup (rate limit, GitHub or the network) gets a
 * button to try the same one again. A missing token is for whoever runs the app: no retry helps.
 */
export function errorSlide(err: StoryError, login: string, retry: () => void): SlideDef {
  const lost = err.code === "not_found" || err.code === "invalid_login";
  const transient = !lost && err.code !== "no_token";
  return {
    id: `error-${err.code}`,
    title: "Something went wrong",
    theme: themes.error,
    layout: (input) => pixelTextLayout(input, lost ? "?" : "!", { valign: "end", maxPitch: 26 }),
    Content: () => (
      <Frame className="select-text">
        <Slot className="min-h-0 flex-1" />
        <Reveal delay={0.2} className="pt-6">
          <Item as="h2" className="type-display max-w-[18ch] text-[clamp(2rem,8vw,4.2rem)]">
            {err.message}
          </Item>
          <Item>
            {lost && <TryAgain initial={err.code === "not_found" ? login : ""} />}
            {transient && (
              <button
                type="button"
                onClick={retry}
                data-no-nav
                className="type-display mt-6 mb-5 h-14 bg-ink px-6 text-[1.15rem] text-paper"
              >
                Try again
              </button>
            )}
            <div className={lost || transient ? "" : "mt-6"}>
              <Link href="/" className="type-body underline underline-offset-4">
                Back to the start
              </Link>
            </div>
          </Item>
        </Reveal>
      </Frame>
    ),
  };
}
