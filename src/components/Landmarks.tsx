import {
  LANDMARKS,
  landmarkSpot,
  type Hobby,
  type Landmark,
} from "../data/landmarks";
import type { Planet } from "../data/planets";
import type { Placement } from "../utils/placement";
import { GameRoom } from "./landmarks/Arcade";
import { Den } from "./landmarks/Den";
import { FootballRoom } from "./landmarks/Football";
import { Hut } from "./landmarks/Hut";
import { MusicRoom } from "./landmarks/Music";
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
    case "den":
      return (
        <Den
          planet={planet}
          spot={spot}
          roof={landmark.roof}
          sign={landmark.sign}
          link={landmark.link}
        >
          <Inside hobby={landmark.hobby} />
        </Den>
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

/** What's inside a den, for its hobby. */
function Inside({ hobby }: { hobby: Hobby }) {
  switch (hobby) {
    case "music":
      return <MusicRoom />;
    case "football":
      return <FootballRoom />;
    case "games":
      return <GameRoom />;
  }
}
