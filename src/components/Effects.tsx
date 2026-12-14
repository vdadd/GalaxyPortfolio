import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import {
  Bloom,
  BrightnessContrast,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  HueSaturation,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { ToneMappingMode, type ChromaticAberrationEffect } from "postprocessing";
import { Vector2, Vector3 } from "three";
import { PLANETS } from "../data/planets";
import { player, useTravel } from "../store";

// On the title screen, the camera looks at the first planet; it stays
// sharp and the planets behind it go soft, like a camera lens.
const TITLE_FOCUS = new Vector3(...PLANETS[0].position);

// Landing with a thud splits the colours at the screen's edges for a
// moment, like a jolt to the lens: this far at first, fading over
// about a third of a second.
const JOLT = 0.006;
const JOLT_FADE = 9;
// How far the colours split right now; the effect reads it each frame.
const SPLIT = new Vector2();

/**
 * Everything done to the picture after it's drawn: soft shading in
 * corners and creases, a glow around bright lights, the colour grade,
 * and smoothing of jagged edges. Steps down on slow computers.
 */
export function Effects() {
  const started = useTravel((s) => s.started);
  // On a slow computer, drop the shading in creases, the costliest step.
  const [fast, setFast] = useState(true);
  const jolt = useRef<ChromaticAberrationEffect>(null);

  useFrame(() => {
    const effect = jolt.current;
    if (!effect) return;
    const since = performance.now() / 1000 - player.thudAt;
    const amount = since >= 0 ? JOLT * Math.exp(-since * JOLT_FADE) : 0;
    SPLIT.set(amount, amount * 0.6);
    effect.offset = SPLIT;
  });

  return (
    <>
      <PerformanceMonitor onDecline={() => setFast(false)} onIncline={() => setFast(true)} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        {/* Soft shadows in corners and creases, where light can't reach:
            under eaves, between roots, where feet meet the ground. */}
        <N8AO
          enabled={fast}
          halfRes
          aoRadius={0.9}
          distanceFalloff={0.5}
          intensity={1.4}
          quality="performance"
          color="#1d2a4a"
        />
        {/* Only the title screen gets the soft background. */}
        {started ? <></> : <DepthOfField target={TITLE_FOCUS} worldFocusRange={60} bokehScale={3} />}
        {/* A glow around things brighter than white: the sun, lamps,
            Launch Stars, sparkles. Ordinary sunlit surfaces stay crisp. */}
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={1.1} luminanceSmoothing={0.25} radius={0.7} />
        <ChromaticAberration ref={jolt} offset={SPLIT} radialModulation modulationOffset={0.3} />
        {/* The colour grade: a touch richer and punchier. */}
        <HueSaturation saturation={0.08} />
        <BrightnessContrast contrast={0.06} />
        {/* Brings very bright light back into range while keeping
            ordinary colours as they were painted. */}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.32} darkness={0.42} />
        <SMAA />
      </EffectComposer>
    </>
  );
}
