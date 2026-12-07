"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { trackBlock } from "@/lib/analytics/track";
import { isVercelOptimizableImage, safeImageSource } from "@/lib/utils/public-url";
import type { VideoConfig } from "@/lib/blocks/config";

interface VideoBlockProps {
  id: string;
  title: string;
  config: VideoConfig;
  thumbnail?: string | null;
}

/**
 * Click-to-load facade: no third-party resource is requested until the visitor
 * sees the provider disclosure and chooses to load the video.
 */
export default function VideoBlock({ id, title, config, thumbnail }: VideoBlockProps) {
  const [playing, setPlaying] = useState(false);
  const cover = safeImageSource(thumbnail);
  const isYoutube = config.provider === "youtube";
  const src = isYoutube
    ? `https://www.youtube-nocookie.com/embed/${config.videoId}?autoplay=1&rel=0`
    : `https://www.tiktok.com/embed/v2/${config.videoId}`;
  const aspectClass = isYoutube
    ? `aspect-video ${playing ? "" : "min-h-52"}`
    : "aspect-[9/16] max-h-[640px]";

  return (
    <figure className="w-full overflow-hidden rounded-2xl border border-border bg-bg-card">
      <div className={`relative w-full ${aspectClass}`}>
        {playing ? (
          <iframe
            src={src}
            title={title}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div className="absolute inset-0 bg-black">
            {cover && (
              <Image
                src={cover}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 480px"
                className="object-cover opacity-35"
                unoptimized={!isVercelOptimizableImage(cover)}
              />
            )}
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 bg-black/75 px-5 py-4 text-center text-white">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-black shadow-lg">
                <Play size={24} fill="currentColor" />
              </span>
              <p className="max-w-lg text-sm text-white/80">
                Este vídeo está hospedado no {isYoutube ? "YouTube" : "TikTok"}. Ao carregar, o provedor receberá dados técnicos da sua conexão e poderá usar cookies próprios.
              </p>
              <button
                type="button"
                onClick={() => { setPlaying(true); trackBlock(id); }}
                aria-label={`Carregar vídeo externo: ${title}`}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-black transition-opacity hover:opacity-90"
              >
                Carregar vídeo do {isYoutube ? "YouTube" : "TikTok"}
              </button>
              <a
                href={isYoutube
                  ? "https://policies.google.com/privacy?hl=pt-BR"
                  : "https://www.tiktok.com/legal/page/row/privacy-policy/pt-BR"}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-white/70 underline underline-offset-2"
              >
                Política de privacidade do {isYoutube ? "YouTube" : "TikTok"}
              </a>
            </div>
          </div>
        )}
      </div>
      <figcaption className="px-4 py-2.5 text-sm font-medium text-text">{title}</figcaption>
    </figure>
  );
}
