/* eslint-disable @next/next/no-img-element */
import type { CardData } from "@/lib/card";
import { CARD, cardGridHeight, totalSize } from "@/lib/card";
import type { Rect } from "@/lib/layouts";

export const avatarAt = (url: string, size: number) =>
  url.startsWith("data:") ? url : `${url}${url.includes("?") ? "&" : "?"}s=${size}`;

const em = (fraction: number) => `${fraction * 100}em`;

/**
 * The words on the share card, sized in "card percent" (1em = 1% of the card's width) so it
 * scales to any size. The mini calendar is not drawn here: on the summary slide the story's own
 * squares land in the space left for it.
 */
export function CardFace({ data, card }: { data: CardData; card: Rect }) {
  return (
    <div
      className="absolute flex flex-col text-paper"
      style={{
        left: card.x,
        top: card.y,
        width: card.w,
        height: card.h,
        fontSize: card.w / 100,
        padding: em(CARD.pad),
      }}
    >
      <div className="flex items-center" style={{ gap: "4em" }}>
        <img
          src={avatarAt(data.avatarUrl, 160)}
          alt={`@${data.login}'s avatar`}
          width={64}
          height={64}
          className="shrink-0 bg-butter"
          style={{ width: "15em", height: "15em", borderRadius: "1.2em" }}
        />
        <div className="min-w-0">
          <div className="type-display truncate" style={{ fontSize: "6.4em" }}>
            @{data.login}
          </div>
          <div className="type-body" style={{ fontSize: "4.2em", marginTop: "0.15em" }}>
            {data.year} on GitHub
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <div className="type-hero type-number text-butter" style={{ fontSize: `${totalSize(data.total)}em` }}>
          {data.total}
        </div>
        <div className="type-display" style={{ fontSize: "6.4em", marginTop: "0.25em" }}>
          {data.totalLabel}
        </div>
      </div>

      <div className="grid grid-cols-2" style={{ gap: "4em" }}>
        {data.stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <div className="type-body" style={{ fontSize: "3.8em" }}>
              {s.label}
            </div>
            <div className="type-display truncate" style={{ fontSize: "6.6em", marginTop: "0.12em" }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: "6em" }}>
        <div className="type-body" style={{ fontSize: "3.8em" }}>
          Coder personality
        </div>
        <div className="type-display text-butter" style={{ fontSize: "9em", marginTop: "0.08em" }}>
          {data.personality}
        </div>
      </div>

      {/* The mini calendar lands here. */}
      <div className="shrink-0" style={{ height: em(CARD.gridGap + cardGridHeight + CARD.footerGap) }} />

      <div className="flex shrink-0 items-end justify-between" style={{ height: em(CARD.footer) }}>
        <span className="type-body leading-none" style={{ fontSize: "3.4em" }}>
          made by <span className="font-semibold">AMIGOS.</span>
        </span>
        <span className="type-body leading-none" style={{ fontSize: "3.4em" }}>
          git wrapped {data.year}
        </span>
      </div>
    </div>
  );
}
