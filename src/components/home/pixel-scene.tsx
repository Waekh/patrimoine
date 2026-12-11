"use client";

import { useState } from "react";
import type { Cents } from "@/lib/finance/money";
import { categoryColorVar, formatDate, formatEur } from "./format";

export type SceneBuilding = {
  id: string;
  name: string;
  classLabel: string;
  value: Cents;
  colorIndex: number;
  paidRentLastMonth: boolean;
  lastMonthRent: Cents;
};

export type SceneLoan = {
  name: string;
  repaidShare: number;
  lastDueDate: string | null;
};

type Props = {
  buildings: SceneBuilding[];
  loan: SceneLoan | null;
};

const VIEW_W = 640;
const VIEW_H = 260;
const GROUND_Y = 176;
const ROAD_Y = 204;
const ROAD_LEFT = 44;
const ROAD_RIGHT = 596;
const MILESTONES = [0.1, 0.25, 0.5, 0.75, 1];

const STARS = [
  { x: 42, y: 24, delay: "" },
  { x: 118, y: 16, delay: "pixel-coin-delay-1" },
  { x: 220, y: 30, delay: "pixel-coin-delay-2" },
  { x: 344, y: 18, delay: "" },
  { x: 468, y: 26, delay: "pixel-coin-delay-1" },
  { x: 580, y: 20, delay: "pixel-coin-delay-2" },
];

export function PixelScene({ buildings, loan }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const maxVal = Math.max(...buildings.map((b) => b.value), 1);
  const count = Math.max(buildings.length, 1);
  const slotW = (VIEW_W - 88) / count;
  const buildingW = Math.max(36, Math.min(76, Math.floor(slotW * 0.62)));

  const hovered = buildings.find((b) => b.id === hoveredId) ?? null;

  const progress = loan ? Math.min(Math.max(loan.repaidShare, 0), 1) : 0;
  const heroX = Math.round(ROAD_LEFT + (ROAD_RIGHT - ROAD_LEFT) * progress);

  return (
    <section className="glass relative overflow-hidden p-4 sm:p-5" aria-label="Scène patrimoniale en pixel art">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-pixel text-xs tracking-widest text-fg-muted uppercase">Cité patrimoniale</h2>
        <p className="text-xs text-fg-subtle">
          Survole un immeuble pour voir sa valorisation
        </p>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-auto w-full select-none rounded-lg border border-border bg-bg/70"
          shapeRendering="crispEdges"
          role="img"
          aria-label="Immeubles représentant les actifs et route du prêt"
        >
          {/* Étoiles du ciel */}
          {STARS.map((s, i) => (
            <rect
              key={i}
              x={s.x}
              y={s.y}
              width="4"
              height="4"
              fill="var(--fg-subtle)"
              className={`pixel-star ${s.delay}`}
            />
          ))}

          {/* Sol / pelouse pixel */}
          <rect x="0" y={GROUND_Y} width={VIEW_W} height="6" fill="var(--gain)" opacity="0.55" />
          <rect x="0" y={GROUND_Y + 6} width={VIEW_W} height={VIEW_H - GROUND_Y - 6} fill="var(--surface-strong)" opacity="0.6" />

          {/* Immeubles des actifs */}
          {buildings.map((b, i) => {
            const h = Math.max(28, Math.round((b.value / maxVal) * 108));
            const x = Math.round(44 + i * slotW + (slotW - buildingW) / 2);
            const y = GROUND_Y - h;
            const color = categoryColorVar(b.colorIndex);
            const cols = Math.max(2, Math.floor((buildingW - 10) / 12));
            const rows = Math.max(1, Math.floor((h - 14) / 14));
            const isHovered = hoveredId === b.id;

            return (
              <g
                key={b.id}
                tabIndex={0}
                role="button"
                aria-label={`${b.name} (${b.classLabel}) : ${formatEur(b.value)}`}
                onMouseEnter={() => setHoveredId(b.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === b.id ? null : prev))}
                onFocus={() => setHoveredId(b.id)}
                onBlur={() => setHoveredId((prev) => (prev === b.id ? null : prev))}
                className="cursor-pointer outline-none"
              >
                {/* Pièces qui tombent si la SCPI a versé un loyer le dernier mois */}
                {b.paidRentLastMonth && (
                  <g aria-hidden="true">
                    <g className="pixel-coin">
                      <rect x={x + Math.floor(buildingW * 0.25)} y={y - 16} width="8" height="8" fill="#f2a600" />
                      <rect x={x + Math.floor(buildingW * 0.25) + 2} y={y - 14} width="4" height="4" fill="#ffe17d" />
                    </g>
                    <g className="pixel-coin pixel-coin-delay-1">
                      <rect x={x + Math.floor(buildingW * 0.6)} y={y - 24} width="8" height="8" fill="#f2a600" />
                      <rect x={x + Math.floor(buildingW * 0.6) + 2} y={y - 22} width="4" height="4" fill="#ffe17d" />
                    </g>
                  </g>
                )}

                {/* Contour / surbrillance au survol */}
                {isHovered && (
                  <rect x={x - 3} y={y - 3} width={buildingW + 6} height={h + 3} fill="none" stroke="var(--fg)" strokeWidth="2" />
                )}

                {/* Corps de l'immeuble */}
                <rect x={x} y={y} width={buildingW} height={h} fill={color} />
                {/* Ombre latérale pixel */}
                <rect x={x + buildingW - 6} y={y} width="6" height={h} fill="#000000" opacity="0.22" />
                {/* Toit crénelé */}
                <rect x={x + 4} y={y - 4} width={buildingW - 8} height="4" fill={color} />

                {/* Fenêtres pixel */}
                {Array.from({ length: rows }, (_, r) =>
                  Array.from({ length: cols }, (_, c) => (
                    <rect
                      key={`${r}-${c}`}
                      x={x + 6 + c * 12}
                      y={y + 6 + r * 14}
                      width="6"
                      height="6"
                      fill="var(--bg)"
                      opacity={isHovered ? 0.95 : 0.72}
                    />
                  )),
                )}

                {/* Porte */}
                <rect x={x + Math.floor(buildingW / 2) - 4} y={GROUND_Y - 10} width="8" height="10" fill="var(--bg)" opacity="0.85" />
              </g>
            );
          })}

          {/* Route du prêt */}
          {loan && (
            <g>
              {/* Chaussée */}
              <rect x={ROAD_LEFT - 12} y={ROAD_Y} width={ROAD_RIGHT - ROAD_LEFT + 24} height="16" fill="var(--border-strong)" />
              <rect x={ROAD_LEFT - 12} y={ROAD_Y + 2} width={ROAD_RIGHT - ROAD_LEFT + 24} height="12" fill="var(--bg)" opacity="0.7" />
              {/* Portion parcourue */}
              <rect
                x={ROAD_LEFT}
                y={ROAD_Y + 6}
                width={Math.max(4, heroX - ROAD_LEFT)}
                height="4"
                fill="var(--accent)"
              />
              {/* Pointillés restants */}
              {Array.from({ length: 18 }, (_, i) => {
                const dx = ROAD_LEFT + i * 32;
                if (dx <= heroX || dx >= ROAD_RIGHT - 8) return null;
                return <rect key={i} x={dx} y={ROAD_Y + 7} width="12" height="2" fill="var(--fg-subtle)" opacity="0.5" />;
              })}

              {/* Drapeaux aux paliers */}
              {MILESTONES.map((m) => {
                const fx = Math.round(ROAD_LEFT + (ROAD_RIGHT - ROAD_LEFT) * m);
                const reached = progress >= m - 1e-9;
                return (
                  <g key={m}>
                    <rect x={fx} y={ROAD_Y - 16} width="2" height="16" fill={reached ? "var(--fg)" : "var(--fg-subtle)"} />
                    <rect
                      x={fx + 2}
                      y={ROAD_Y - 16}
                      width="10"
                      height="6"
                      fill={reached ? "var(--gain)" : "var(--fg-subtle)"}
                      opacity={reached ? 1 : 0.45}
                    />
                    <text
                      x={fx}
                      y={ROAD_Y + 30}
                      textAnchor="middle"
                      fontSize="9"
                      fill={reached ? "var(--fg)" : "var(--fg-subtle)"}
                      fontFamily="var(--font-mono), monospace"
                    >
                      {Math.round(m * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* Personnage pixel art */}
              <g className="pixel-hero" transform={`translate(${heroX - 6}, ${ROAD_Y - 14})`}>
                {/* Tête */}
                <rect x="3" y="0" width="6" height="5" fill="#ffd2a6" />
                {/* Casquette / cheveux */}
                <rect x="2" y="-2" width="8" height="3" fill="var(--accent)" />
                {/* Torse */}
                <rect x="2" y="5" width="8" height="6" fill="var(--accent)" />
                {/* Jambes */}
                <rect x="2" y="11" width="3" height="4" fill="var(--fg)" />
                <rect x="7" y="11" width="3" height="4" fill="var(--fg)" />
              </g>

              {/* Date de fin de route */}
              {loan.lastDueDate && (
                <text
                  x={ROAD_RIGHT}
                  y={ROAD_Y + 44}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--fg-muted)"
                  fontFamily="var(--font-mono), monospace"
                >
                  Fin : {formatDate(loan.lastDueDate)}
                </text>
              )}
            </g>
          )}
        </svg>

        {/* Bulle au survol */}
        {hovered && (
          <div
            role="status"
            className="pointer-events-none absolute top-3 right-3 rounded-lg border border-border-strong bg-surface-strong/95 px-3 py-2 text-xs shadow-lg"
          >
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 shrink-0"
                style={{ backgroundColor: categoryColorVar(hovered.colorIndex) }}
              />
              <span className="font-medium text-fg">{hovered.name}</span>
              <span className="text-fg-subtle">· {hovered.classLabel}</span>
            </div>
            <p className="amount mt-1 text-sm font-medium text-fg">{formatEur(hovered.value)}</p>
            {hovered.paidRentLastMonth && (
              <p className="mt-0.5 text-gain">
                Loyer dernier mois : <span className="amount">+{formatEur(hovered.lastMonthRent, true)}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
