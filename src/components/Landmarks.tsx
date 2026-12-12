import { LANDMARKS, landmarkSpot, type Landmark } from "../data/landmarks";
import type { Planet } from "../data/planets";
import type { Placement } from "../utils/placement";
import { House } from "./landmarks/House";
import { Hut } from "./landmarks/Hut";
import { Signpost } from "./landmarks/Signpost";
import { Workshop } from "./landmarks/Workshop";
import { Venue } from "./venues/Venue";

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

/** One landmark, stood up on its planet. */
function Standing({ planet, landmark }: StandingProps) {
  const spot = landmarkSpot(planet, landmark);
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
    case "workshop":
      return <Workshop />;
    case "house":
      return (
        <House
          theme={landmark.theme}
          focus={landmark.focus}
          level={landmark.level}
          variant={landmark.variant}
        />
      );
    case "venue":
      return (
        <Venue
          planet={planet}
          spot={spot}
          venue={landmark.venue}
          sign={landmark.sign}
          link={landmark.link}
        />
      );
  }
}

