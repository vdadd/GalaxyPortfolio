import type { Planet } from "../../data/planets";
import { VENUES, type VenueId } from "../../data/venues";
import type { Placement } from "../../utils/placement";
import { Arcade } from "./Arcade";
import { Bandstand } from "./Bandstand";
import { Classroom } from "./Classroom";
import { FootballField } from "./FootballField";
import { HackTent } from "./HackTent";
import { OutdoorGym } from "./OutdoorGym";
import { Pavilion } from "./Pavilion";
import { PickleballPark } from "./PickleballPark";
import { Crew, VenueSign } from "./parts";
import { SenateHall } from "./SenateHall";

type Props = {
  planet: Planet;
  spot: Placement;
  venue: VenueId;
  sign: string[];
  link?: string;
};

/** A venue: its building, its sign out front, and its crew. */
export function Venue({ planet, spot, venue, sign, link }: Props) {
  return (
    <group>
      <Building planet={planet} spot={spot} venue={venue} />
      <VenueSign planet={planet} at={VENUES[venue].sign} lines={sign} link={link} />
      <Crew venue={venue} />
    </group>
  );
}

function Building({ planet, spot, venue }: Omit<Props, "sign" | "link">) {
  switch (venue) {
    case "hackpsu":
      return <HackTent planet={planet} spot={spot} />;
    case "ccsg":
      return <Pavilion planet={planet} spot={spot} />;
    case "pickleball":
      return <PickleballPark planet={planet} spot={spot} />;
    case "math-ta":
      return <Classroom planet={planet} spot={spot} />;
    case "behrend-sga":
      return <SenateHall planet={planet} spot={spot} />;
    case "music":
      return <Bandstand planet={planet} spot={spot} />;
    case "gym":
      return <OutdoorGym />;
    case "football":
      return <FootballField />;
    case "games":
      return <Arcade planet={planet} spot={spot} />;
  }
}
