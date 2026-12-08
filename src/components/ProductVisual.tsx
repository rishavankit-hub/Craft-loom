import { useEffect, useState } from 'react';
import type { ArtworkPreset } from '../types.ts';

interface ProductVisualProps {
  artwork: ArtworkPreset;
  imageUrl?: string;
  title: string;
  batchCode?: string;
  fulfillmentLabel?: string;
  className?: string;
}

const SAFE_UPLOAD_URL = /^\/api\/uploads\/img-[a-f0-9-]{36}\.(jpg|png|webp)$/;

interface BotanicalPalette {
  bg: string;
  accent: string;
  ink: string;
  secondary: string;
  label: string;
}

const BOTANICAL_PALETTES: Record<Exclude<ArtworkPreset, 'photo_tomatoes' | 'photo_harvest'>, BotanicalPalette> = {
  botanical_tomato_powder: {
    bg: '#F3EAE3',
    accent: '#C94418',
    ink: '#2F1912',
    secondary: '#E6B8A2',
    label: 'SOLAR MILLED',
  },
  botanical_onion: {
    bg: '#F1ECF0',
    accent: '#823556',
    ink: '#291520',
    secondary: '#D9C0CC',
    label: 'SOLAR FLAKES',
  },
  botanical_potato: {
    bg: '#F3F0E6',
    accent: '#9A6D22',
    ink: '#2B2314',
    secondary: '#DFD2B2',
    label: 'BLANCHED SLICES',
  },
  botanical_herbs: {
    bg: '#E8EFE9',
    accent: '#23583B',
    ink: '#12291C',
    secondary: '#B9D1C0',
    label: 'SHADE-CURED HERBS',
  },
  botanical_marigold: {
    bg: '#F6EFE1',
    accent: '#D66B14',
    ink: '#311E0C',
    secondary: '#EFC985',
    label: 'PRESSED PETALS',
  },
  botanical_rose_hibiscus: {
    bg: '#F4E9EC',
    accent: '#A92842',
    ink: '#2D1017',
    secondary: '#E2B3BE',
    label: 'WHOLE CALYCES',
  },
  botanical_jasmine: {
    bg: '#EEF1EC',
    accent: '#3F634C',
    ink: '#17281E',
    secondary: '#CED9CE',
    label: 'PRESSED BUDS',
  },
  craft_resin_tray: {
    bg: '#F4EDE1',
    accent: '#C96B16',
    ink: '#291E12',
    secondary: '#E3C998',
    label: 'HANDCAST RESIN CRAFT',
  },
  craft_framed_art: {
    bg: '#EFECE6',
    accent: '#983148',
    ink: '#241B19',
    secondary: '#D6C7B8',
    label: 'BOTANICAL WALL ART',
  },
  craft_botanical_candle: {
    bg: '#F3ECE6',
    accent: '#B44234',
    ink: '#2A1914',
    secondary: '#E4C8B4',
    label: 'BEESWAX & PETALS',
  },
  art_doodle: {
    bg: '#FAF7F0',
    accent: '#2E6F5E',
    ink: '#1E2A24',
    secondary: '#DCE9E2',
    label: 'HAND-DRAWN DOODLE',
  },
  art_painting: {
    bg: '#F2F5F2',
    accent: '#2E6F5E',
    ink: '#1C2B24',
    secondary: '#D5E5DC',
    label: 'ORIGINAL PAINTING',
  },
  art_sketch: {
    bg: '#F5F4F0',
    accent: '#49544F',
    ink: '#222825',
    secondary: '#DDDCD5',
    label: 'PENCIL & CHARCOAL',
  },
  art_pottery: {
    bg: '#F5EFE9',
    accent: '#B86B5E',
    ink: '#2F211D',
    secondary: '#E6D3C7',
    label: 'HANDMADE POTTERY',
  },
  art_paper_craft: {
    bg: '#F4F1EA',
    accent: '#3F7665',
    ink: '#23312B',
    secondary: '#D9E4DC',
    label: 'PAPER & CARDS',
  },
  art_embroidery: {
    bg: '#F6F3ED',
    accent: '#2E6F5E',
    ink: '#26302B',
    secondary: '#E3D9C8',
    label: 'HAND EMBROIDERY',
  },
  art_poster_print: {
    bg: '#EFF3F0',
    accent: '#26594C',
    ink: '#1A2722',
    secondary: '#D0DFD6',
    label: 'WALL ART PRINT',
  },
};

function BotanicalIllustration({ artwork }: { artwork: keyof typeof BOTANICAL_PALETTES }) {
  const palette = BOTANICAL_PALETTES[artwork];

  return (
    <svg
      viewBox="0 0 400 300"
      className="h-full w-full"
      role="img"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="400" height="300" fill={palette.bg} />
      {/* Subtle solar-tray grid texture */}
      <g stroke={palette.ink} strokeOpacity="0.06" strokeWidth="1">
        <line x1="0" y1="75" x2="400" y2="75" />
        <line x1="0" y1="150" x2="400" y2="150" />
        <line x1="0" y1="225" x2="400" y2="225" />
        <line x1="100" y1="0" x2="100" y2="300" />
        <line x1="200" y1="0" x2="200" y2="300" />
        <line x1="300" y1="0" x2="300" y2="300" />
      </g>

      {/* Center botanical study */}
      {artwork === 'botanical_tomato_powder' && (
        <g transform="translate(200 148)">
          <circle r="76" fill={palette.secondary} fillOpacity="0.55" />
          <path d="M-70 32 Q0 -72 70 32 Z" fill={palette.accent} />
          <path d="M-54 32 Q0 -44 54 32 Z" fill="#DF5C2D" />
          <circle cx="-18" cy="6" r="2.2" fill="#F8E4D8" />
          <circle cx="14" cy="-6" r="2" fill="#F8E4D8" />
          <circle cx="4" cy="14" r="2.5" fill="#F8E4D8" />
          <circle cx="-30" cy="20" r="1.8" fill="#F8E4D8" />
          <circle cx="28" cy="18" r="2" fill="#F8E4D8" />
          <path d="M-84 34 L84 34" stroke={palette.ink} strokeWidth="2" strokeLinecap="round" />
          <circle cx="0" cy="-42" r="20" fill="none" stroke={palette.ink} strokeWidth="1.5" strokeDasharray="3 4" />
        </g>
      )}

      {artwork === 'botanical_onion' && (
        <g transform="translate(200 150)">
          <circle r="74" fill={palette.secondary} fillOpacity="0.48" />
          <g fill="none" stroke={palette.accent} strokeWidth="2.2">
            <ellipse cx="-26" cy="-10" rx="34" ry="22" transform="rotate(-18 -26 -10)" />
            <ellipse cx="-26" cy="-10" rx="23" ry="14" transform="rotate(-18 -26 -10)" strokeOpacity="0.7" />
            <ellipse cx="-26" cy="-10" rx="12" ry="7" transform="rotate(-18 -26 -10)" strokeOpacity="0.5" />
            <ellipse cx="28" cy="14" rx="36" ry="23" transform="rotate(22 28 14)" />
            <ellipse cx="28" cy="14" rx="24" ry="15" transform="rotate(22 28 14)" strokeOpacity="0.7" />
            <ellipse cx="28" cy="14" rx="12" ry="7" transform="rotate(22 28 14)" strokeOpacity="0.5" />
          </g>
          <path d="M-12 -52 C-4 -38 8 -34 22 -42" stroke={palette.ink} strokeWidth="1.5" fill="none" />
        </g>
      )}

      {artwork === 'botanical_potato' && (
        <g transform="translate(200 150)">
          <circle r="74" fill={palette.secondary} fillOpacity="0.45" />
          <ellipse cx="-30" cy="12" rx="44" ry="30" fill="#FAF5E8" stroke={palette.accent} strokeWidth="2.5" />
          <ellipse cx="22" cy="-12" rx="46" ry="32" fill="#FFFBF2" stroke={palette.accent} strokeWidth="2.5" />
          <ellipse cx="22" cy="-12" rx="34" ry="22" fill="none" stroke={palette.secondary} strokeWidth="1.5" strokeDasharray="4 4" />
          <ellipse cx="4" cy="28" rx="38" ry="24" fill="#F5ECD7" stroke={palette.accent} strokeWidth="2.2" />
        </g>
      )}

      {artwork === 'botanical_herbs' && (
        <g transform="translate(200 154)">
          <circle r="74" fill={palette.secondary} fillOpacity="0.42" />
          <path d="M0 64 C0 10 -4 -30 0 -68" stroke={palette.ink} strokeWidth="2" fill="none" />
          {[
            { x: 0, y: 34, rot: -42 },
            { x: 0, y: 34, rot: 42 },
            { x: 0, y: 6, rot: -46 },
            { x: 0, y: 6, rot: 46 },
            { x: 0, y: -22, rot: -40 },
            { x: 0, y: -22, rot: 40 },
            { x: 0, y: -48, rot: 0 },
          ].map((leaf, i) => (
            <path
              key={i}
              d="M0 0 C-14 -10 -14 -28 0 -38 C14 -28 14 -10 0 0 Z"
              fill={i % 2 === 0 ? palette.accent : '#32724F'}
              transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot})`}
            />
          ))}
        </g>
      )}

      {artwork === 'botanical_marigold' && (
        <g transform="translate(200 150)">
          <circle r="76" fill={palette.secondary} fillOpacity="0.42" />
          {Array.from({ length: 12 }).map((_, i) => (
            <ellipse
              key={i}
              cx="0"
              cy="-38"
              rx="14"
              ry="26"
              fill={i % 2 === 0 ? palette.accent : '#E98A15'}
              fillOpacity="0.92"
              transform={`rotate(${i * 30})`}
            />
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <ellipse
              key={i}
              cx="0"
              cy="-18"
              rx="10"
              ry="16"
              fill="#F5B73B"
              transform={`rotate(${i * 45 + 15})`}
            />
          ))}
          <circle r="12" fill={palette.ink} />
        </g>
      )}

      {artwork === 'botanical_rose_hibiscus' && (
        <g transform="translate(200 150)">
          <circle r="76" fill={palette.secondary} fillOpacity="0.45" />
          {Array.from({ length: 5 }).map((_, i) => (
            <path
              key={i}
              d="M0 0 C-26 -20 -34 -56 0 -66 C34 -56 26 -20 0 0 Z"
              fill={palette.accent}
              fillOpacity={0.82 + (i % 2) * 0.14}
              transform={`rotate(${i * 72})`}
            />
          ))}
          <circle r="11" fill="#F2C14E" />
          <line x1="0" y1="0" x2="0" y2="-36" stroke="#F7E3AF" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="0" cy="-38" r="4" fill="#F2C14E" />
        </g>
      )}

      {artwork === 'botanical_jasmine' && (
        <g transform="translate(200 150)">
          <circle r="74" fill={palette.secondary} fillOpacity="0.42" />
          <path d="M-56 44 Q-10 8 56 -40" stroke={palette.accent} strokeWidth="2" fill="none" />
          {[
            { cx: -28, cy: 14, scale: 0.9 },
            { cx: 8, cy: -8, scale: 1.08 },
            { cx: 40, cy: -28, scale: 0.85 },
          ].map((bud, idx) => (
            <g key={idx} transform={`translate(${bud.cx} ${bud.cy}) scale(${bud.scale})`}>
              {Array.from({ length: 6 }).map((_, p) => (
                <ellipse
                  key={p}
                  cx="0"
                  cy="-15"
                  rx="6"
                  ry="14"
                  fill="#FFFDF9"
                  stroke={palette.accent}
                  strokeWidth="1.2"
                  transform={`rotate(${p * 60})`}
                />
              ))}
              <circle r="4.5" fill="#D4A63B" />
            </g>
          ))}
        </g>
      )}

      {artwork === 'craft_resin_tray' && (
        <g transform="translate(200 148)">
          <rect
            x="-102"
            y="-64"
            width="204"
            height="128"
            rx="20"
            fill="#FBF7EE"
            stroke="#C79642"
            strokeWidth="3"
          />
          <rect
            x="-92"
            y="-54"
            width="184"
            height="108"
            rx="14"
            fill={palette.secondary}
            fillOpacity="0.34"
          />
          {/* Brass handles */}
          <path
            d="M-108 -18 L-116 -18 Q-122 0 -116 18 L-108 18"
            fill="none"
            stroke="#9C6F25"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M108 -18 L116 -18 Q122 0 116 18 L108 18"
            fill="none"
            stroke="#9C6F25"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Embedded pressed marigolds and fern */}
          <path d="M-64 34 Q-18 -8 58 -24" stroke="#2F5E41" strokeWidth="2.2" fill="none" />
          {[-42, -20, 4, 28].map((x, idx) => (
            <ellipse
              key={idx}
              cx={x}
              cy={16 - idx * 10}
              rx="10"
              ry="4.5"
              fill="#3F7453"
              transform={`rotate(${-35 + idx * 5} ${x} ${16 - idx * 10})`}
            />
          ))}
          <g transform="translate(-32 -14)">
            {Array.from({ length: 8 }).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-14"
                rx="6"
                ry="11"
                fill={i % 2 === 0 ? palette.accent : '#EB9B23'}
                transform={`rotate(${i * 45})`}
              />
            ))}
            <circle r="5" fill={palette.ink} />
          </g>
          <g transform="translate(36 16) scale(0.85)">
            {Array.from({ length: 8 }).map((_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-14"
                rx="6"
                ry="11"
                fill={i % 2 === 0 ? '#E88A1A' : palette.accent}
                transform={`rotate(${i * 45})`}
              />
            ))}
            <circle r="5" fill={palette.ink} />
          </g>
        </g>
      )}

      {artwork === 'craft_framed_art' && (
        <g transform="translate(200 148)">
          {/* Teak wooden frame */}
          <rect
            x="-76"
            y="-92"
            width="152"
            height="184"
            rx="4"
            fill="#6A482E"
            stroke={palette.ink}
            strokeWidth="2"
          />
          <rect x="-64" y="-80" width="128" height="160" fill="#FBF8F1" />
          <rect
            x="-54"
            y="-70"
            width="108"
            height="140"
            fill="none"
            stroke="#D6C7B8"
            strokeWidth="1.2"
          />
          {/* Pressed hibiscus + jasmine bouquet */}
          <path d="M0 54 C-4 14 4 -24 0 -46" stroke="#3B6148" strokeWidth="2" fill="none" />
          <path d="M0 18 Q-24 4 -34 -14" stroke="#3B6148" strokeWidth="1.6" fill="none" />
          <path d="M0 4 Q24 -10 34 -28" stroke="#3B6148" strokeWidth="1.6" fill="none" />
          <g transform="translate(0 -32)">
            {Array.from({ length: 5 }).map((_, i) => (
              <path
                key={i}
                d="M0 0 C-14 -10 -18 -28 0 -34 C18 -28 14 -10 0 0 Z"
                fill={palette.accent}
                fillOpacity="0.9"
                transform={`rotate(${i * 72})`}
              />
            ))}
            <circle r="5" fill="#F2C14E" />
          </g>
          {[
            { x: -32, y: -14 },
            { x: 32, y: -26 },
            { x: -18, y: 20 },
          ].map((pos, idx) => (
            <g key={idx} transform={`translate(${pos.x} ${pos.y})`}>
              {Array.from({ length: 6 }).map((_, p) => (
                <ellipse
                  key={p}
                  cx="0"
                  cy="-7"
                  rx="3"
                  ry="6.5"
                  fill="#FFFDF9"
                  stroke="#3B6148"
                  strokeWidth="0.9"
                  transform={`rotate(${p * 60})`}
                />
              ))}
              <circle r="2.2" fill="#D4A63B" />
            </g>
          ))}
        </g>
      )}

      {artwork === 'craft_botanical_candle' && (
        <g transform="translate(200 156)">
          <ellipse cx="0" cy="58" rx="98" ry="16" fill={palette.secondary} fillOpacity="0.55" />
          {/* Left short candle */}
          <rect x="-78" y="-6" width="44" height="62" rx="6" fill="#F6E6C6" stroke="#C5A368" strokeWidth="1.5" />
          <ellipse cx="-56" cy="-6" rx="22" ry="6" fill="#FBF0D9" stroke="#C5A368" strokeWidth="1.2" />
          <path d="M-56 -12 Q-51 -24 -56 -32 Q-61 -24 -56 -12 Z" fill="#E88B28" />
          <circle cx="-64" cy="22" r="4" fill={palette.accent} fillOpacity="0.85" />
          <circle cx="-48" cy="36" r="3.5" fill="#3F6D4F" fillOpacity="0.85" />
          {/* Center tall candle */}
          <rect x="-26" y="-42" width="52" height="98" rx="7" fill="#FAF0DA" stroke="#C5A368" strokeWidth="1.8" />
          <ellipse cx="0" cy="-42" rx="26" ry="7" fill="#FFF7E8" stroke="#C5A368" strokeWidth="1.3" />
          <path d="M0 -48 Q6 -64 0 -74 Q-6 -64 0 -48 Z" fill="#F0A52B" />
          <circle cx="-8" cy="-4" r="5.5" fill={palette.accent} fillOpacity="0.85" />
          <circle cx="10" cy="14" r="4.5" fill={palette.accent} fillOpacity="0.72" />
          <ellipse cx="-6" cy="26" rx="7" ry="3" fill="#3F6D4F" transform="rotate(-24 -6 26)" />
          {/* Right medium candle */}
          <rect x="34" y="-18" width="44" height="74" rx="6" fill="#F3DFB9" stroke="#C5A368" strokeWidth="1.5" />
          <ellipse cx="56" cy="-18" rx="22" ry="6" fill="#FAF0DA" stroke="#C5A368" strokeWidth="1.2" />
          <path d="M56 -24 Q61 -36 56 -44 Q51 -36 56 -24 Z" fill="#E88B28" />
          <circle cx="52" cy="12" r="4" fill={palette.accent} fillOpacity="0.8" />
          <circle cx="64" cy="30" r="3.5" fill="#D49A2A" fillOpacity="0.85" />
        </g>
      )}

      {artwork === 'art_doodle' && (
        <g transform="translate(200 148)">
          {/* Sketchbook sheet */}
          <rect
            x="-96"
            y="-82"
            width="192"
            height="164"
            rx="10"
            fill="#FFFDF8"
            stroke={palette.ink}
            strokeWidth="2"
          />
          {/* Whimsical hand-drawn doodles: clouds, stars, sun, cup, leaf, swirls */}
          <g fill="none" stroke={palette.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Smiling sun */}
            <circle cx="-54" cy="-42" r="14" fill="#F6D88C" stroke={palette.ink} />
            <path d="M-54 -64 V-59 M-54 -25 V-20 M-76 -42 H-71 M-37 -42 H-32 M-69 -57 L-65 -53 M-43 -31 L-39 -27" />
            {/* Coffee cup doodle */}
            <path d="M-12 -22 H26 V10 Q26 24 7 24 Q-12 24 -12 10 Z" fill={palette.secondary} />
            <path d="M26 -14 Q40 -14 40 -2 Q40 10 26 10" />
            <path d="M0 -34 Q5 -42 0 -48 M12 -34 Q17 -42 12 -48" stroke="#B86B5E" />
            {/* Botanical leaf & swirl */}
            <path d="M-64 46 C-56 12 -26 2 -14 34 C-34 52 -56 54 -64 46 Z" fill="#A9DFCA" />
            <path d="M-64 46 L-28 24" />
            {/* Little stars & squiggle */}
            <path d="M52 -46 L55 -38 L63 -35 L55 -32 L52 -24 L49 -32 L41 -35 L49 -38 Z" fill="#B86B5E" stroke="none" />
            <path d="M44 26 Q54 12 64 26 T80 26" stroke={palette.accent} strokeWidth="2.4" />
            {/* Tiny heart & geometric loops */}
            <path d="M54 50 C48 42 38 46 44 54 L54 62 L64 54 C70 46 60 42 54 50 Z" fill="#E8B7AB" />
            <circle cx="-22" cy="-44" r="5" />
            <circle cx="24" cy="48" r="7" strokeDasharray="3 3" />
          </g>
        </g>
      )}

      {artwork === 'art_painting' && (
        <g transform="translate(200 148)">
          {/* Stretched canvas */}
          <rect x="-92" y="-82" width="184" height="164" rx="4" fill="#FCFBF7" stroke="#C4B6A2" strokeWidth="2.5" />
          <clipPath id="paint-clip">
            <rect x="-82" y="-72" width="164" height="144" rx="2" />
          </clipPath>
          <g clipPath="url(#paint-clip)">
            {/* Soft watercolor sky */}
            <rect x="-82" y="-72" width="164" height="144" fill="#E7EFEA" />
            <circle cx="38" cy="-32" r="24" fill="#E8B8A2" fillOpacity="0.85" />
            {/* Layered painterly hills */}
            <path d="M-86 18 Q-36 -26 18 14 T88 6 L88 76 L-86 76 Z" fill="#7EA897" fillOpacity="0.7" />
            <path d="M-86 38 Q-12 -4 52 36 T90 28 L90 76 L-86 76 Z" fill="#2E6F5E" fillOpacity="0.85" />
            <path d="M-86 58 Q10 34 86 56 L86 76 L-86 76 Z" fill="#1F4A3E" />
          </g>
        </g>
      )}

      {artwork === 'art_sketch' && (
        <g transform="translate(200 148)">
          {/* Sketch paper with gentle shading */}
          <rect x="-86" y="-84" width="172" height="168" rx="3" fill="#FAF9F5" stroke="#B7B4AA" strokeWidth="1.5" />
          {/* Graphite botanical vase study */}
          <g fill="none" stroke={palette.ink} strokeLinecap="round">
            <path d="M-24 54 C-38 26 -30 -4 -14 -14 L-12 -32 H12 L14 -14 C30 -4 38 26 24 54 Z" strokeWidth="2" />
            {/* Pencil hatching lines */}
            <path d="M-18 14 L-6 8 M-20 24 L-4 16 M-18 34 L-2 26 M-14 44 L2 36" strokeOpacity="0.45" strokeWidth="1.2" />
            {/* Sketched branches */}
            <path d="M0 -32 C-4 -50 -22 -64 -38 -66" strokeWidth="1.7" />
            <path d="M2 -32 C10 -52 28 -62 42 -60" strokeWidth="1.7" />
            <path d="M-18 -54 C-26 -58 -30 -48 -18 -46" strokeWidth="1.4" />
            <path d="M20 -52 C30 -56 34 -44 22 -42" strokeWidth="1.4" />
            {/* Table horizon line */}
            <line x1="-66" y1="54" x2="66" y2="54" strokeOpacity="0.45" strokeWidth="1.3" />
          </g>
        </g>
      )}

      {artwork === 'art_pottery' && (
        <g transform="translate(200 152)">
          <ellipse cx="0" cy="56" rx="92" ry="14" fill={palette.secondary} fillOpacity="0.7" />
          {/* Tall stoneware bud vase */}
          <path
            d="M-54 50 C-68 20 -64 -14 -42 -26 L-40 -54 H-20 L-18 -26 C4 -14 8 20 -6 50 Z"
            fill="#D89882"
            stroke={palette.ink}
            strokeWidth="2"
          />
          <path d="M-56 12 Q-30 22 -4 12" fill="none" stroke="#F8F3EC" strokeWidth="2.5" strokeOpacity="0.7" />
          {/* Hand-thrown sage ceramic mug */}
          <rect x="8" y="-2" width="54" height="52" rx="10" fill="#6F9A8A" stroke={palette.ink} strokeWidth="2" />
          <path d="M62 10 C78 10 78 38 62 38" fill="none" stroke={palette.ink} strokeWidth="3.5" strokeLinecap="round" />
          {/* Speckled clay glaze dots */}
          <circle cx="24" cy="18" r="1.8" fill="#FAF6F0" />
          <circle cx="42" cy="30" r="1.5" fill="#FAF6F0" />
          <circle cx="34" cy="40" r="1.6" fill="#2F211D" fillOpacity="0.45" />
          <circle cx="-32" cy="-6" r="1.8" fill="#FAF6F0" />
        </g>
      )}

      {artwork === 'art_paper_craft' && (
        <g transform="translate(200 148)">
          {/* Layered handmade cards */}
          <rect x="-86" y="-56" width="124" height="114" rx="6" fill="#E3ECE5" stroke="#89A99A" strokeWidth="1.5" transform="rotate(-7 -24 0)" />
          <rect x="-46" y="-62" width="128" height="122" rx="6" fill="#FFFDF8" stroke={palette.ink} strokeWidth="1.8" transform="rotate(4 18 0)" />
          {/* Origami paper bird */}
          <g transform="translate(18 -6) rotate(4)">
            <polygon points="-32,12 4,-26 14,10" fill="#2E6F5E" />
            <polygon points="4,-26 36,-10 14,10" fill="#7EC3AC" />
            <polygon points="-32,12 14,10 -6,28" fill="#B86B5E" />
            <polygon points="14,10 38,20 12,24" fill="#D89485" />
          </g>
        </g>
      )}

      {artwork === 'art_embroidery' && (
        <g transform="translate(200 148)">
          {/* Wooden embroidery hoop */}
          <rect x="-9" y="-92" width="18" height="12" rx="3" fill="#B99164" stroke="#6E4E2E" strokeWidth="1.5" />
          <circle r="76" fill="#FAF5EA" stroke="#B99164" strokeWidth="8" />
          <circle r="70" fill="none" stroke="#8C6740" strokeWidth="1.5" />
          {/* Stitched botanical stem & French-knot flowers */}
          <path d="M-2 46 C-4 10 4 -22 0 -46" stroke="#2E6F5E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          {[
            { x: -16, y: 18, rot: -40 },
            { x: 16, y: 8, rot: 40 },
            { x: -16, y: -12, rot: -35 },
            { x: 16, y: -22, rot: 35 },
          ].map((leaf, i) => (
            <ellipse
              key={i}
              cx={leaf.x}
              cy={leaf.y}
              rx="14"
              ry="6"
              fill="#4B8B77"
              transform={`rotate(${leaf.rot} ${leaf.x} ${leaf.y})`}
            />
          ))}
          <circle cx="0" cy="-46" r="8" fill="#B86B5E" />
          <circle cx="-24" cy="-32" r="5.5" fill="#D89485" />
          <circle cx="24" cy="-36" r="5.5" fill="#D89485" />
          <circle cx="0" cy="-46" r="2.5" fill="#F5D590" />
        </g>
      )}

      {artwork === 'art_poster_print' && (
        <g transform="translate(200 148)">
          {/* Warm oak gallery frame */}
          <rect x="-68" y="-88" width="136" height="176" rx="4" fill="#9D7A56" stroke={palette.ink} strokeWidth="2" />
          <rect x="-56" y="-76" width="112" height="152" fill="#FBF9F4" />
          {/* Minimalist arch & sun graphic print */}
          <path d="M-38 56 V-12 A38 38 0 0 1 38 -12 V56 Z" fill="#DCE9E2" />
          <circle cx="0" cy="-16" r="18" fill="#B86B5E" />
          <path d="M-38 32 Q0 8 38 32 V56 H-38 Z" fill="#2E6F5E" />
          <line x1="-38" y1="64" x2="18" y2="64" stroke={palette.ink} strokeOpacity="0.4" strokeWidth="2" />
        </g>
      )}

      {/* Subtle printed archive caption at bottom */}
      <text
        x="24"
        y="276"
        fill={palette.ink}
        fillOpacity="0.6"
        fontSize="10"
        fontFamily="IBM Plex Mono, monospace"
        letterSpacing="1.2"
      >
        {palette.label}
      </text>
    </svg>
  );
}

export function ProductVisual({
  artwork,
  imageUrl,
  title,
  batchCode,
  fulfillmentLabel,
  className = '',
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const safeUploadedUrl =
    typeof imageUrl === 'string' && SAFE_UPLOAD_URL.test(imageUrl.trim())
      ? imageUrl.trim()
      : null;

  useEffect(() => {
    setImgFailed(false);
  }, [safeUploadedUrl, artwork]);

  const photoPath =
    safeUploadedUrl ??
    (artwork === 'craft_resin_tray'
      ? '/src/assets/images/craft_resin_tray_photo_1796624209001.jpg'
      : artwork === 'craft_framed_art'
        ? '/src/assets/images/craft_framed_wall_art_1796624210666.jpg'
        : artwork === 'craft_botanical_candle'
          ? '/src/assets/images/craft_botanical_candles_1796624210491.jpg'
          : artwork === 'photo_tomatoes'
            ? '/assets/ppt/dried_tomatoes_jar.jpg'
            : artwork === 'photo_harvest'
              ? '/src/assets/images/artisan_workshop_story_1796624207721.jpg'
              : null);

  if (photoPath && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[var(--bg-subtle)] ${className}`}>
        <img
          src={photoPath}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {batchCode && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-4 py-3">
            <p className="font-mono text-[11px] tracking-wide text-white/95 tabular-nums">
              {batchCode}
              {fulfillmentLabel ? ` · ${fulfillmentLabel}` : ''}
            </p>
          </div>
        )}
      </div>
    );
  }

  const fallbackArtwork: keyof typeof BOTANICAL_PALETTES =
    artwork === 'photo_tomatoes' || artwork === 'photo_harvest'
      ? 'craft_resin_tray'
      : artwork;

  return (
    <div className={`relative overflow-hidden bg-[var(--bg-subtle)] ${className}`}>
      <BotanicalIllustration artwork={fallbackArtwork} />
      {batchCode && (
        <div className="pointer-events-none absolute right-4 bottom-3">
          <p className="font-mono text-[11px] text-[#14261C]/65 tabular-nums">
            {batchCode}
            {fulfillmentLabel ? ` · ${fulfillmentLabel}` : ''}
          </p>
        </div>
      )}
    </div>
  );
}
