/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
/**
 * Server-rendered share images (satori via next/og): the 1080×1920 story card and the
 * 1200×630 link preview. Same data and proportions as the card on the summary slide.
 * Satori only does flexbox, so every box with more than one child says `display: flex`.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CSSProperties } from "react";
import { avatarAt, CARD, cardData, PREVIEW, STORY, totalSize, type CardData } from "./card";
import { GAP } from "./layouts";
import { color } from "./tokens";
import type { Wrap } from "./types";

/* ------------------------------------------------------------------- assets */

type Font = { name: string; data: Buffer; weight: 400 | 600 | 700 | 800; style: "normal" };

let fonts: Promise<Font[]> | null = null;

/** Static instances of the site's fonts, read once per server instance. */
function loadFonts(): Promise<Font[]> {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/BricolageGrotesque-CondensedExtraBold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/BricolageGrotesque-SemiCondensedBold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/InstrumentSans-Regular.ttf")),
    readFile(join(process.cwd(), "assets/fonts/InstrumentSans-SemiBold.ttf")),
  ]).then(([hero, display, body, bodyBold]) => [
    { name: "Hero", data: hero, weight: 800, style: "normal" },
    { name: "Display", data: display, weight: 700, style: "normal" },
    { name: "Body", data: body, weight: 400, style: "normal" },
    { name: "Body", data: bodyBold, weight: 600, style: "normal" },
  ]);
  fonts.catch(() => (fonts = null));
  return fonts;
}

/** The avatar inlined as a data URI, so one slow or missing image can't break the card. */
async function loadAvatar(url: string, size: number): Promise<string | null> {
  if (url.startsWith("data:")) return url;
  try {
    const res = await fetch(avatarAt(url, size), { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------- type */

const hero = (size: number): CSSProperties => ({
  fontFamily: "Hero",
  fontWeight: 800,
  fontSize: size,
  lineHeight: 0.8,
  letterSpacing: -0.015 * size,
  color: color.butter,
});
const display = (size: number): CSSProperties => ({
  fontFamily: "Display",
  fontWeight: 700,
  fontSize: size,
  lineHeight: 0.95,
  letterSpacing: -0.035 * size,
});
const body = (size: number, weight: 400 | 600 = 400): CSSProperties => ({
  fontFamily: "Body",
  fontWeight: weight,
  fontSize: size,
  lineHeight: 1.3,
});
const oneLine: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

/* ---------------------------------------------------------------- pieces */

function Avatar({ src, size }: { src: string | null; size: number }) {
  const style: CSSProperties = { width: size, height: size, borderRadius: size * 0.08, background: color.butter };
  return src ? <img src={src} width={size} height={size} style={style} /> : <div style={style} />;
}

/** The year as halftone squares: size is intensity, like the calendar in the story. */
function MiniGrid({ grid, width }: { grid: number[]; width: number }) {
  const pitch = width / CARD.cols;
  const full = pitch * (1 - GAP);
  const weeks = Array.from({ length: Math.ceil(grid.length / 7) }, (_, w) => grid.slice(w * 7, w * 7 + 7));
  return (
    <div style={{ display: "flex", width, height: pitch * 7 }}>
      {weeks.map((week, w) => (
        <div key={w} style={{ display: "flex", flexDirection: "column", width: pitch }}>
          {week.map((v, d) => {
            const s = v < 0 ? 0 : Math.max(1, full * v);
            const inset = (full - s) / 2;
            return (
              <div key={d} style={{ display: "flex", width: pitch, height: pitch }}>
                {s > 0 && (
                  <div
                    style={{
                      marginLeft: inset,
                      marginTop: inset,
                      width: s,
                      height: s,
                      borderRadius: Math.min(s * 0.14, 6),
                      background: color.butter,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value, labelSize, valueSize, accent }: {
  label: string;
  value: string;
  labelSize: number;
  valueSize: number;
  accent?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
      <div style={body(labelSize)}>{label}</div>
      <div style={{ ...display(valueSize), ...oneLine, marginTop: valueSize * 0.12, color: accent ? color.butter : color.paper }}>
        {value}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ layouts */

/** 1080×1920, for stories. Mirrors components/share/CardFace.tsx. */
function StoryCard({ d, avatar }: { d: CardData; avatar: string | null }) {
  const u = STORY.width / 100; // 1 card percent
  const pad = CARD.pad * 100 * u;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: pad,
        background: color.plum,
        color: color.paper,
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <Avatar src={avatar} size={15 * u} />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 4 * u, minWidth: 0, flex: 1 }}>
          <div style={{ ...display(6.4 * u), ...oneLine }}>{`@${d.login}`}</div>
          <div style={{ ...body(4.2 * u), marginTop: 0.6 * u }}>{`${d.year} on GitHub`}</div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
        <div style={hero(totalSize(d.total) * u)}>{d.total}</div>
        <div style={{ ...display(6.4 * u), marginTop: 1.6 * u }}>{d.totalLabel}</div>
      </div>

      <div style={{ display: "flex" }}>
        {d.stats.map((s, i) => (
          <div key={s.label} style={{ display: "flex", flex: 1, marginLeft: i ? 4 * u : 0 }}>
            <Stat label={s.label} value={s.value} labelSize={3.8 * u} valueSize={6.6 * u} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", marginTop: 6 * u }}>
        <Stat label="Coder personality" value={d.personality} labelSize={3.8 * u} valueSize={9 * u} accent />
      </div>

      <div style={{ display: "flex", marginTop: CARD.gridGap * 100 * u }}>
        <MiniGrid grid={d.grid} width={STORY.width - 2 * pad} />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginTop: CARD.footerGap * 100 * u,
          height: CARD.footer * 100 * u,
          ...body(3.4 * u),
          lineHeight: 1,
        }}
      >
        <div style={{ display: "flex" }}>
          made by<span style={{ fontWeight: 600, marginLeft: "0.25em" }}>AMIGOS.</span>
        </div>
        <div style={{ display: "flex" }}>{`git wrapped ${d.year}`}</div>
      </div>
    </div>
  );
}

/** 1200×630, the link preview. */
function PreviewCard({ d, avatar }: { d: CardData; avatar: string | null }) {
  const pad = 64;
  const inner = PREVIEW.width - 2 * pad;
  const left = 560;
  const totalPx = Math.min(190, (totalSize(d.total) / ((1 - 2 * CARD.pad) * 100)) * (left - 20));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: pad,
        background: color.plum,
        color: color.paper,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", minWidth: 0, flex: 1 }}>
          <Avatar src={avatar} size={84} />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 24, minWidth: 0, flex: 1 }}>
            <div style={{ ...display(44), ...oneLine }}>{`@${d.login}`}</div>
            <div style={{ ...body(24), marginTop: 6 }}>{`${d.year} on GitHub`}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", marginLeft: 24 }}>
          <div style={display(30)}>{`git wrapped ${d.year}`}</div>
          <div style={{ display: "flex", ...body(22), marginTop: 6 }}>
            made by<span style={{ fontWeight: 600, marginLeft: 6 }}>AMIGOS.</span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", width: left }}>
          <div style={hero(totalPx)}>{d.total}</div>
          <div style={{ ...display(40), marginTop: 12 }}>{d.totalLabel}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: inner - left - 48 }}>
          <div style={{ display: "flex" }}>
            {d.stats.map((s, i) => (
              <div key={s.label} style={{ display: "flex", flex: 1, marginLeft: i ? 24 : 0 }}>
                <Stat label={s.label} value={s.value} labelSize={22} valueSize={42} />
              </div>
            ))}
          </div>
          <div style={{ display: "flex", marginTop: 22 }}>
            <Stat label="Coder personality" value={d.personality} labelSize={22} valueSize={54} accent />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", marginTop: 32 }}>
        <MiniGrid grid={d.grid} width={inner} />
      </div>
    </div>
  );
}

/** 1200×630 for the site itself, and for any year we couldn't load. */
function SiteCard({ year }: { year: number }) {
  // A quiet field of squares growing toward the right: the landing page's grid, at rest.
  const grid = Array.from({ length: CARD.cols * 7 }, (_, i) => {
    const w = Math.floor(i / 7);
    const wave = (Math.sin(w * 0.37 + (i % 7) * 0.9) + 1) / 2;
    return 0.18 + 0.82 * Math.pow(w / (CARD.cols - 1), 1.6) * wave;
  });
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        background: color.cobalt,
        color: color.paper,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <div style={display(112)}>git wrapped</div>
          <div style={{ ...hero(112), marginLeft: 28 }}>{String(year)}</div>
        </div>
        <div style={{ ...body(32), marginTop: 18 }}>Your year on GitHub, rebuilt from your own commits.</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <MiniGrid grid={grid} width={PREVIEW.width - 128} />
        <div style={{ display: "flex", ...body(22), marginTop: 22 }}>
          made by<span style={{ fontWeight: 600, marginLeft: 6 }}>AMIGOS.</span>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- API */

type Options = { headers?: Record<string, string> };

export async function storyImage(wrap: Wrap, { headers }: Options = {}) {
  const d = cardData(wrap);
  const [f, avatar] = await Promise.all([loadFonts(), loadAvatar(d.avatarUrl, 240)]);
  return new ImageResponse(<StoryCard d={d} avatar={avatar} />, { ...STORY, fonts: f, headers });
}

export async function previewImage(wrap: Wrap, { headers }: Options = {}) {
  const d = cardData(wrap);
  const [f, avatar] = await Promise.all([loadFonts(), loadAvatar(d.avatarUrl, 168)]);
  return new ImageResponse(<PreviewCard d={d} avatar={avatar} />, { ...PREVIEW, fonts: f, headers });
}

export async function siteImage(year: number) {
  return new ImageResponse(<SiteCard year={year} />, { ...PREVIEW, fonts: await loadFonts() });
}
