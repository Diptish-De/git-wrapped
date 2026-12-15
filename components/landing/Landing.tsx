"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { INVALID_LOGIN_MESSAGE, LOGIN_RE, normalizeLogin } from "@/lib/login";
import { color } from "@/lib/tokens";
import { sfx } from "../sound/sfx";
import { SoundToggle } from "../sound/SoundToggle";
import { RippleGrid, type RippleHandle } from "./RippleGrid";

let measurer: CanvasRenderingContext2D | null = null;

export function Landing({ demo, initialLogin = "" }: { demo: boolean; initialLogin?: string }) {
  const router = useRouter();
  const grid = useRef<RippleHandle>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialLogin);
  const [error, setError] = useState<string | null>(null);
  const [going, setGoing] = useState(false);

  /** Ripple out from wherever the caret is. */
  function rippleFromCaret(strength: number) {
    const el = input.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    measurer ??= document.createElement("canvas").getContext("2d");
    let textW = 0;
    if (measurer) {
      measurer.font = cs.font;
      textW = measurer.measureText(el.value).width;
    }
    const left = rect.left + parseFloat(cs.paddingLeft);
    const x = Math.min(left + textW, rect.right - parseFloat(cs.paddingRight));
    grid.current?.ripple(x, rect.top + rect.height / 2, strength);
  }

  // One soft ripple on arrival, so the grid announces itself as alive.
  useEffect(() => {
    const id = window.setTimeout(() => rippleFromCaret(0.9), 350);
    return () => window.clearTimeout(id);
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const login = normalizeLogin(value);
    if (!login) {
      setError("Type a GitHub username first. Yours, or a friend’s.");
      sfx.uhoh();
      input.current?.focus();
      return;
    }
    if (!LOGIN_RE.test(login)) {
      setError(INVALID_LOGIN_MESSAGE);
      sfx.uhoh();
      input.current?.focus();
      return;
    }
    setGoing(true);
    rippleFromCaret(1.6);
    sfx.launch();
    router.push(`/u/${encodeURIComponent(login)}`);
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-cobalt text-paper">
      <RippleGrid ref={grid} color={color.paper} />

      <main className="relative mx-auto flex min-h-dvh max-w-[1400px] flex-col justify-between px-5 pt-6 pb-5 sm:px-10 sm:pt-10 sm:pb-8">
        <div className="flex items-center justify-between gap-4">
          <p className="type-body text-[0.95rem] sm:text-base">Another app nobody asked for.</p>
          <SoundToggle className="text-[0.95rem] sm:text-base" />
        </div>

        <div className="py-8">
          <h1 className="type-hero text-[clamp(5.2rem,27vw,8rem)] sm:text-[clamp(8rem,15.5vw,15.5rem)]">
            <span className="block">git wrapped</span>
            <span className="type-number mt-[0.08em] block text-butter">2026</span>
          </h1>

          <p className="type-body mt-5 max-w-[22ch] text-[1.35rem] sm:mt-7 sm:max-w-none sm:text-[1.6rem]">
            Your year on GitHub, rebuilt from your own commits.
          </p>

          <form onSubmit={onSubmit} noValidate className="mt-7 sm:mt-9">
            <label htmlFor="login" className="type-body mb-2 block text-base">
              Your GitHub username
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-0">
              <div className="relative flex-1 sm:max-w-[34rem]">
                <span
                  aria-hidden
                  className="type-display pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[1.6rem] text-ink/45 sm:left-5 sm:text-[2rem]"
                >
                  @
                </span>
                <input
                  ref={input}
                  id="login"
                  name="login"
                  value={value}
                  onChange={(e) => {
                    const grew = e.target.value.length >= value.length;
                    setValue(e.target.value);
                    setError(null);
                    rippleFromCaret(grew ? 1 : 0.45);
                    sfx.key(e.target.value.length, grew);
                  }}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  placeholder="octocat"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "login-error" : undefined}
                  className="type-display h-16 w-full rounded-none bg-paper pr-4 pl-11 text-[1.6rem] text-ink placeholder:text-[#625f5a] focus-visible:outline-butter sm:h-20 sm:pl-14 sm:text-[2rem]"
                />
              </div>
              <button
                type="submit"
                disabled={going}
                className="type-display h-16 shrink-0 bg-butter px-7 text-[1.35rem] text-ink transition-colors hover:bg-paper focus-visible:outline-paper active:translate-y-px disabled:opacity-80 sm:h-20 sm:px-9 sm:text-[1.6rem]"
              >
                {going ? "Opening your year…" : "Show my year"}
              </button>
            </div>
            <p id="login-error" role="alert" className="type-body mt-3 min-h-[1.5em] text-[1.05rem] text-butter">
              {error}
            </p>
          </form>
        </div>

        <footer className="type-body flex flex-col gap-1 text-[0.95rem] sm:flex-row sm:items-end sm:justify-between sm:text-base">
          <p>
            Made by <span className="font-semibold">AMIGOS.</span>
          </p>
          {demo ? (
            <p>
              Running on made-up demo data. Try <span className="font-semibold">streaky</span>,{" "}
              <span className="font-semibold">panic</span>, <span className="font-semibold">weekender</span> or{" "}
              <span className="font-semibold">zero</span>.
            </p>
          ) : (
            <p>Built on public GitHub data.</p>
          )}
        </footer>
      </main>
    </div>
  );
}
