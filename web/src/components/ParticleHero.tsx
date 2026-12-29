"use client";

import { useEffect, useRef } from "react";

const BUCKET_COUNT = 6;
const BUCKET_ALPHAS = [0.1, 0.21, 0.35, 0.54, 0.76, 0.96] as const;

// Classic 4x4 ordered Bayer dithering threshold matrix (0..15)
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

function bayerThreshold(ix: number, iy: number): number {
  const bx = ((ix % 4) + 4) & 3;
  const by = ((iy % 4) + 4) & 3;
  return (BAYER_4X4[by][bx] + 0.5) / 16;
}

/** Deterministic Mulberry32 PRNG so the point cloud is cohesive across loads. */
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function insideCapsule(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number
): number {
  const d = distToSegment(px, py, ax, ay, bx, by);
  if (d > r) return 0;
  return 0.44 + 0.56 * Math.pow(d / r, 0.72);
}

function sampleFigureMask(lx: number, ly: number, facing: 1 | -1): number {
  const headX = facing * 0.008;
  const headY = 0.375;
  const headDist = Math.hypot((lx - headX) * 1.15, ly - headY);
  if (headDist <= 0.029) {
    return 0.5 + 0.5 * (headDist / 0.029);
  }

  let hit = 0;
  hit = Math.max(
    hit,
    insideCapsule(lx, ly, 0, 0.19, facing * 0.006, 0.325, 0.044)
  );
  hit = Math.max(hit, insideCapsule(lx, ly, -0.006, 0.1, 0.006, 0.21, 0.04));
  hit = Math.max(hit, insideCapsule(lx, ly, -0.017, 0.0, -0.013, 0.14, 0.022));
  hit = Math.max(hit, insideCapsule(lx, ly, 0.017, 0.0, 0.013, 0.14, 0.022));

  const reachShoulderX = facing * 0.032;
  const reachElbowX = facing * 0.088;
  const reachHandX = facing * 0.136;
  hit = Math.max(
    hit,
    insideCapsule(lx, ly, reachShoulderX, 0.315, reachElbowX, 0.312, 0.017)
  );
  hit = Math.max(
    hit,
    insideCapsule(lx, ly, reachElbowX, 0.312, reachHandX, 0.316, 0.014)
  );
  hit = Math.max(
    hit,
    insideCapsule(
      lx,
      ly,
      -facing * 0.034,
      0.312,
      -facing * 0.068,
      0.205,
      0.015
    )
  );

  return hit;
}

interface CloudBuffers {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  alpha: Float32Array;
  size: Float32Array;
  phase: Float32Array;
  kind: Uint8Array; // 0 = sky star, 1 = terrain, 2 = ghost figure, 3 = bright figure, 4 = energy bridge
  bridgeOriginY: number;
}

function buildPointCloud(): CloudBuffers {
  const rand = createRng(20261212);
  const maxPoints = 7200;

  const x = new Float32Array(maxPoints);
  const y = new Float32Array(maxPoints);
  const z = new Float32Array(maxPoints);
  const alpha = new Float32Array(maxPoints);
  const size = new Float32Array(maxPoints);
  const phase = new Float32Array(maxPoints);
  const kind = new Uint8Array(maxPoints);

  let idx = 0;

  const pushPoint = (
    px: number,
    py: number,
    pz: number,
    pa: number,
    ps: number,
    pk: number
  ) => {
    if (idx >= maxPoints) return;
    x[idx] = px;
    y[idx] = py;
    z[idx] = pz;
    alpha[idx] = pa;
    size[idx] = ps;
    phase[idx] = rand() * Math.PI * 2;
    kind[idx] = pk;
    idx++;
  };

  // 1. Atmospheric dust & stars
  for (let i = 0; i < 230; i++) {
    pushPoint(
      (rand() - 0.5) * 2.6,
      0.26 + rand() * 0.74,
      0.85 + rand() * 1.15,
      0.13 + rand() * 0.4,
      0.75 + rand() * 0.9,
      0
    );
  }

  // 2. Bayer-dithered sculptural rolling terrain ridges
  const terrainHeight = (tx: number, tz: number) => {
    const diagonal = -0.18 * tx + 0.12;
    const ridge1 = Math.exp(-Math.pow((tz - (0.62 + 0.25 * tx)) * 3.1, 2));
    const ridge2 = Math.exp(-Math.pow((tz - (1.02 - 0.14 * tx)) * 2.5, 2));
    const ripple =
      0.06 * Math.sin(tx * 3.2 + tz * 2.1) +
      0.035 * Math.cos(tx * 5.8 - tz * 3.4);
    return -0.22 + diagonal * 0.32 + ridge1 * 0.22 + ridge2 * 0.16 + ripple;
  };

  const cols = 122;
  const rows = 46;
  for (let r = 0; r < rows; r++) {
    const tz = 0.2 + (r / (rows - 1)) * 1.48;
    for (let c = 0; c < cols; c++) {
      const tx = -1.36 + (c / (cols - 1)) * 2.72 + (rand() - 0.5) * 0.018;
      const zJitter = tz + (rand() - 0.5) * 0.025;
      const ty = terrainHeight(tx, zJitter);

      const crest =
        Math.exp(-Math.pow((zJitter - (0.62 + 0.25 * tx)) * 4.2, 2)) +
        0.78 * Math.exp(-Math.pow((zJitter - (1.02 - 0.14 * tx)) * 3.4, 2));

      const edgeFade = Math.max(0, 1 - Math.pow(Math.abs(tx) / 1.44, 2.2));
      const depthFade = Math.max(0.18, 1 - (zJitter - 0.2) / 1.78);
      const density = Math.min(0.98, (0.2 + crest * 0.72) * edgeFade);

      // 4x4 Bayer ordered dithering gives halftone stipple rhythm
      if (density < bayerThreshold(c, r) * 0.88 && rand() > 0.14) continue;

      const lum = Math.min(0.92, (0.14 + crest * 0.54) * edgeFade * depthFade);
      pushPoint(
        tx,
        ty + (rand() - 0.5) * 0.01,
        zJitter,
        lum,
        0.78 + crest * 0.85,
        1
      );
    }
  }

  // 3. Left figure (ethereal agent silhouette reaching right, Bayer-stippled)
  const leftBaseX = -0.155;
  const leftBaseZ = 0.88;
  const leftBaseY = terrainHeight(leftBaseX, leftBaseZ) - 0.01;
  let attempts = 0;
  let spawnedLeft = 0;
  while (spawnedLeft < 560 && attempts < 6200) {
    attempts++;
    const lx = (rand() - 0.5) * 0.34;
    const ly = rand() * 0.43;
    const shade = sampleFigureMask(lx, ly, 1);
    if (shade > 0) {
      const gx = Math.floor((lx + 0.2) * 160);
      const gy = Math.floor(ly * 160);
      if (shade * 0.96 >= bayerThreshold(gx, gy)) {
        pushPoint(
          leftBaseX + lx,
          leftBaseY + ly,
          leftBaseZ + (rand() - 0.5) * 0.03,
          0.22 + shade * 0.38,
          0.9 + rand() * 0.65,
          2
        );
        spawnedLeft++;
      }
    }
  }

  // 4. Right figure (crisp luminous silhouette reaching left)
  const rightBaseX = 0.155;
  const rightBaseZ = 0.82;
  const rightBaseY = terrainHeight(rightBaseX, rightBaseZ) - 0.01;
  attempts = 0;
  let spawnedRight = 0;
  while (spawnedRight < 800 && attempts < 8200) {
    attempts++;
    const lx = (rand() - 0.5) * 0.34;
    const ly = rand() * 0.43;
    const shade = sampleFigureMask(lx, ly, -1);
    if (shade > 0) {
      const gx = Math.floor((lx + 0.2) * 180);
      const gy = Math.floor(ly * 180);
      if (shade >= bayerThreshold(gx, gy) * 0.72) {
        pushPoint(
          rightBaseX + lx,
          rightBaseY + ly,
          rightBaseZ + (rand() - 0.5) * 0.03,
          0.48 + shade * 0.5,
          0.95 + rand() * 0.82,
          3
        );
        spawnedRight++;
      }
    }
  }

  // 5. Shimmering particle stream connecting the two reaching hands
  const bridgeOriginY = (leftBaseY + rightBaseY) * 0.5 + 0.315;
  for (let i = 0; i < 120; i++) {
    const t = rand();
    const bx = -0.028 + t * 0.056;
    const by = bridgeOriginY + (rand() - 0.5) * 0.024;
    const bz = 0.85 + (rand() - 0.5) * 0.022;
    pushPoint(bx, by, bz, 0.36 + rand() * 0.54, 0.8 + rand() * 0.85, 4);
  }

  return {
    count: idx,
    x,
    y,
    z,
    alpha,
    size,
    phase,
    kind,
    bridgeOriginY,
  };
}

export function ParticleHero({
  scrollProgressRef,
  className = "h-[380px] sm:h-[460px] lg:h-[530px]",
}: {
  scrollProgressRef?: React.RefObject<number>;
  className?: string;
} = {}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const cloud = buildPointCloud();
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // Pre-allocate flat typed-array draw buckets -> zero GC allocations per frame
    const bucketX = Array.from(
      { length: BUCKET_COUNT },
      () => new Float32Array(cloud.count)
    );
    const bucketY = Array.from(
      { length: BUCKET_COUNT },
      () => new Float32Array(cloud.count)
    );
    const bucketS = Array.from(
      { length: BUCKET_COUNT },
      () => new Float32Array(cloud.count)
    );
    const bucketCounts = new Uint16Array(BUCKET_COUNT);

    let width = container.clientWidth || 1200;
    let height = container.clientHeight || 520;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!container || !canvas) return;
      width = container.clientWidth || 1200;
      height = container.clientHeight || 520;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();

    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let pointerInfluence = 0;
    let targetPointerInfluence = 0;
    let scrollFactor = 0;

    // Radial dither shockwave triggered on click/tap inside hero
    let pulseOriginX = 0;
    let pulseOriginZ = 0.85;
    let pulseAge = 99;

    let isVisible = true;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const triggerPulse = (clientX: number, clientY: number) => {
      if (reduceMotion) return;
      const rect = container.getBoundingClientRect();
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      pulseOriginX = Math.max(-1.2, Math.min(1.2, nx * 1.1));
      pulseOriginZ = Math.max(0.25, Math.min(1.65, 0.85 + ny * 0.45));
      pulseAge = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reduceMotion) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetMouseX = Math.max(-1, Math.min(1, nx));
      targetMouseY = Math.max(-1, Math.min(1, ny));

      const rect = container.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      targetPointerInfluence = inside ? 1 : 0.35;
    };

    const onScroll = () => {
      if (!scrollProgressRef) {
        scrollFactor = Math.max(0, Math.min(1, window.scrollY / 420));
      }
    };

    const drawFrame = (timeSec: number) => {
      if (scrollProgressRef) {
        scrollFactor = Math.max(0, Math.min(1, scrollProgressRef.current ?? 0));
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const fov = Math.min(width, height * 1.45) * (0.92 + scrollFactor * 0.42);
      const camZ = 1.05 - scrollFactor * 0.34;
      const centerX = width * 0.5;
      const centerY = height * (0.62 - scrollFactor * 0.08);

      const yaw = smoothMouseX * 0.068 + Math.sin(scrollFactor * Math.PI) * 0.11;
      const pitch = smoothMouseY * 0.038 + scrollFactor * 0.055;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      // Map cursor to 3D field focal point on the terrain
      const cursorFieldX = smoothMouseX * 1.1;
      const cursorFieldZ = 0.85 + smoothMouseY * 0.42;
      const waveRadius = pulseAge * 1.55;
      const waveActive = pulseAge < 1.8;

      bucketCounts.fill(0);

      for (let i = 0; i < cloud.count; i++) {
        const k = cloud.kind[i];
        let px = cloud.x[i];
        let py = cloud.y[i];
        const pz = cloud.z[i];
        const ph = cloud.phase[i];
        let lumBoost = 1;

        if (!reduceMotion) {
          if (k === 1) {
            // Ambient ridge breath + interactive cursor magnetic wave
            py += Math.sin(timeSec * 0.72 + px * 2.5 + pz * 1.7) * 0.012;

            const dCursor = Math.hypot(px - cursorFieldX, (pz - cursorFieldZ) * 0.9);
            if (dCursor < 0.48 && pointerInfluence > 0.02) {
              const falloff = 1 - dCursor / 0.48;
              const ripple =
                Math.sin(dCursor * 18 - timeSec * 4.4) * 0.016 + 0.028;
              py += falloff * falloff * ripple * pointerInfluence;
              lumBoost += falloff * 0.55 * pointerInfluence;
            }

            if (waveActive) {
              const dPulse = Math.hypot(px - pulseOriginX, pz - pulseOriginZ);
              const band = Math.exp(-Math.pow((dPulse - waveRadius) * 7.5, 2));
              if (band > 0.04) {
                const decay = Math.max(0, 1 - pulseAge / 1.8);
                py += band * 0.036 * decay;
                lumBoost += band * 0.9 * decay;
              }
            }
          } else if (k === 2 || k === 3) {
            py += Math.sin(timeSec * 0.95 + ph) * 0.0028;
            px += Math.cos(timeSec * 0.62 + ph) * 0.0014;
            if (waveActive) {
              const dPulse = Math.hypot(px - pulseOriginX, pz - pulseOriginZ);
              const band = Math.exp(-Math.pow((dPulse - waveRadius) * 7.5, 2));
              lumBoost += band * 0.45 * Math.max(0, 1 - pulseAge / 1.8);
            }
          } else if (k === 4) {
            // Continuous directional packets streaming left <-> right between hands
            const flow = ((ph / (Math.PI * 2) + timeSec * 0.34) % 1 + 1) % 1;
            const arcT = flow * 2 - 1;
            px = arcT * 0.034;
            const arch = (1 - arcT * arcT) * 0.012;
            py =
              cloud.bridgeOriginY +
              arch +
              Math.sin(timeSec * 2.4 + ph) * 0.0045;
            lumBoost = 0.85 + 0.65 * (1 - Math.abs(arcT));
          }
        }

        const rzBase = pz - 0.85;
        const rx = px * cosY - rzBase * sinY;
        const rz = px * sinY + rzBase * cosY + 0.85 + camZ;
        if (rz <= 0.15) continue;

        const scale = fov / rz;
        const sx = centerX + rx * scale;
        const sy = centerY - (py + pitch * 0.35) * scale;

        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

        const bottomFade =
          sy > height * 0.78
            ? Math.max(0, 1 - (sy - height * 0.78) / (height * 0.22))
            : 1;

        let lum = cloud.alpha[i] * bottomFade * lumBoost;
        if (!reduceMotion) {
          if (k === 0) {
            lum *= 0.68 + 0.32 * Math.sin(timeSec * 1.45 + ph);
          } else if (k === 4) {
            lum *= 0.8 + 0.25 * Math.sin(timeSec * 2.8 + ph);
          }
        }

        if (lum <= 0.04) continue;

        const b = Math.min(BUCKET_COUNT - 1, (lum * BUCKET_COUNT) | 0);
        const slot = bucketCounts[b];
        bucketX[b][slot] = sx;
        bucketY[b][slot] = sy;
        bucketS[b][slot] =
          cloud.size[i] *
          Math.max(0.65, Math.min(1.5, 1.55 / rz)) *
          (lumBoost > 1.2 ? 1.18 : 1);
        bucketCounts[b] = slot + 1;
      }

      for (let b = 0; b < BUCKET_COUNT; b++) {
        const len = bucketCounts[b];
        if (len === 0) continue;
        ctx.fillStyle = `rgba(245, 245, 245, ${BUCKET_ALPHAS[b]})`;
        const xs = bucketX[b];
        const ys = bucketY[b];
        const ss = bucketS[b];
        for (let j = 0; j < len; j++) {
          const sz = ss[j];
          ctx.fillRect(xs[j], ys[j], sz, sz);
        }
      }

      // Subtle quantized contact flare between hands (monochrome atmospheric bloom)
      if (!reduceMotion) {
        const bridgeRx = 0;
        const bridgeRz = 0.85 + camZ;
        const bridgeScale = fov / bridgeRz;
        const bx = centerX + bridgeRx * bridgeScale;
        const by = centerY - (cloud.bridgeOriginY + pitch * 0.35) * bridgeScale;
        const flare = 0.14 + 0.08 * Math.sin(timeSec * 2.4);
        const radius = 26 + 6 * Math.sin(timeSec * 1.9);
        const grad = ctx.createRadialGradient(bx, by, 1, bx, by, radius);
        grad.addColorStop(0, `rgba(255, 255, 255, ${flare.toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx, by, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (isVisible && !document.hidden) {
        elapsed += dt;
        pulseAge = Math.min(99, pulseAge + dt);
        const damping = 1 - Math.exp(-5.0 * dt);
        smoothMouseX += (targetMouseX - smoothMouseX) * damping;
        smoothMouseY += (targetMouseY - smoothMouseY) * damping;
        pointerInfluence += (targetPointerInfluence - pointerInfluence) * damping;
        drawFrame(elapsed);
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onWindowClick = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("a, button, input, [role='dialog']")) return;
      const rect = container.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        triggerPulse(e.clientX, e.clientY);
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reduceMotion) drawFrame(0);
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onWindowClick, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    drawFrame(0);
    if (!reduceMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onWindowClick);
      window.removeEventListener("scroll", onScroll);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [scrollProgressRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none relative w-full overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#080808] via-[#080808]/75 to-transparent" />
    </div>
  );
}
