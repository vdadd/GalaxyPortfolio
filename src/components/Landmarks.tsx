import { useMemo } from "react";
import { FOOTPRINT, LANDMARKS, type Landmark } from "../data/landmarks";
import type { Planet } from "../data/planets";
import { standFacingView, type Placement } from "../utils/placement";
import { Arcade } from "./landmarks/Arcade";
import { Cottage } from "./landmarks/Cottage";
import { Goalpost } from "./landmarks/Goalpost";
import { Gym } from "./landmarks/Gym";
import { Hut } from "./landmarks/Hut";
import { Music } from "./landmarks/Music";
import { Signpost } from "./landmarks/Signpost";
import { Workshop } from "./landmarks/Workshop";

/** Every landmark on one planet, each standing on the ground. */
export function Landmarks({ planet }: { planet: Planet }) {
  const landmarks = LANDMARKS[planet.id] ?? [];
  return (
    <>
      {landmarks.map((landmark, i) => (
        <Standing key={i} planet={planet} landmark={landmark} />
      ))}
    </>
  );
}

type StandingProps = { planet: Planet; landmark: Landmark };

/** One landmark, stood up on its planet facing the camera. */
function Standing({ planet, landmark }: StandingProps) {
  const spot = useMemo(
    () =>
      standFacingView(
        planet,
        landmark.direction,
        FOOTPRINT[landmark.kind],
      ),
    [planet, landmark],
  );
  return (
    <group position={spot.position} quaternion={spot.quaternion}>
      <Model planet={planet} landmark={landmark} spot={spot} />
    </group>
  );
}

type ModelProps = StandingProps & { spot: Placement };

/** The 3D model for a landmark's kind. */
function Model({ planet, landmark, spot }: ModelProps) {
  switch (landmark.kind) {
    case "signpost":
      return (
        <Signpost
          planet={planet}
          spot={spot}
          arrows={landmark.arrows}
        />
      );
    case "hut":
      return (
        <Hut
          roof={landmark.roof}
          size={landmark.size}
          sign={landmark.sign}
          flag={landmark.flag}
        />
      );
    case "cottage":
      return <Cottage />;
    case "workshop":
      return <Workshop />;
    case "music":
      return <Music />;
    case "gym":
      return (
        <Gym
          planetId={planet.id}
          link={landmark.link}
          sign={landmark.sign}
        />
      );
    case "goalpost":
      return <Goalpost />;
    case "arcade":
      return <Arcade />;
  }
}
