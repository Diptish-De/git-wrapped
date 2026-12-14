import type { Metadata } from "next";
import { Suspense } from "react";
import { StoryApp } from "@/components/story/StoryApp";
import { YEAR } from "@/lib/year";

export async function generateMetadata({ params }: PageProps<"/u/[login]">): Promise<Metadata> {
  const { login } = await params;
  const name = decodeURIComponent(login);
  const title = `@${name}'s ${YEAR} on GitHub · git wrapped`;
  const description = `@${name}'s year on GitHub, rebuilt from their own commits. Made by AMIGOS.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default function WrapPage({ params }: PageProps<"/u/[login]">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-plum" />}>
      {params.then(({ login }) => (
        <StoryApp key={login} login={decodeURIComponent(login)} />
      ))}
    </Suspense>
  );
}
