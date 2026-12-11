import { Canvas } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { PLANETS } from "./data/planets";
import { Planet } from "./components/Planet";
import { TravelMenu } from "./components/TravelMenu";
import { CameraRig } from "./components/CameraRig";

export default function App() {
  return (
    <>
      <Canvas camera={{ position: [0, 8, 34], fov: 55 }}>
        <color attach="background" args={["#0d1d3a"]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 20, 10]} intensity={2} />
        <Stars radius={120} depth={60} count={4000} factor={4} fade />

        {PLANETS.map((p) => (
          <Planet key={p.id} data={p} />
        ))}

        {/* makeDefault registers these controls in R3F state so CameraRig can steer them */}
        <OrbitControls makeDefault enablePan={false} minDistance={10} maxDistance={70} />
        <CameraRig />
      </Canvas>
      <TravelMenu />
    </>
  );
}
