import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PLANETS } from "./data/planets";
import { Planet } from "./components/Planet";
import { TravelMenu } from "./components/TravelMenu";
import { CameraRig } from "./components/CameraRig";
import { SunnySky } from "./components/SunnySky";
import { Haze } from "./components/Haze";
import { Clouds } from "./components/Clouds";
import { Player } from "./components/Player";
import { Dialogue } from "./components/Dialogue";
import { TitleCard } from "./components/TitleCard";
import { VoiceToggle } from "./components/VoiceToggle";
import { SunLight } from "./components/SunLight";
import { Effects } from "./components/Effects";
import { DayNight } from "./components/DayNight";
import { TimeToggle } from "./components/TimeToggle";
import { ShardCounter } from "./components/ShardCounter";

export default function App() {
  // A white cover over the whole screen, labels included, that fades
  // in while the camera is inside a cloud.
  const veil = useRef<HTMLDivElement>(null);

  // Clouds calls this every frame.
  const whiteout = (amount: number) => {
    const style = veil.current?.style;
    // Rounded to hundredths, written the way the browser stores it.
    const opacity = String(Math.round(amount * 100) / 100);
    // Only touch the page when it changes.
    if (style && style.opacity !== opacity) style.opacity = opacity;
  };

  return (
    <>
      {/* Shadows use soft-edged filtering. The picture is smoothed by
          Effects afterwards, so the canvas itself skips it. */}
      <Canvas
        camera={{ position: [0, 30, 120], fov: 55, far: 3000 }}
        shadows="percentage"
        dpr={[1, 1.75]}
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }}
      >
        <DayNight />
        <SunnySky />
        <SunLight />
        <Haze />
        <Clouds onWhiteout={whiteout} />

        {PLANETS.map((p) => (
          <Planet key={p.id} data={p} />
        ))}
        <Player />

        {/* makeDefault registers these controls in R3F state, so
            CameraRig can steer them. */}
        <OrbitControls makeDefault enablePan={false} />
        <CameraRig />
        <Effects />
      </Canvas>
      <div ref={veil} className="cloud-veil" />
      <TravelMenu />
      <Dialogue />
      <TitleCard />
      <VoiceToggle />
      <TimeToggle />
      <ShardCounter />
    </>
  );
}
