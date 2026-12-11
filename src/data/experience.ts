export type Role = { title: string; dates: string };

export type Experience = {
  id: string;
  name: string; // short name, for the hut's sign
  fullName: string;
  roles: Role[]; // newest first
  // What I did there, in my words. (The person at its hut tells
  // you about it too: see npcs.ts.)
  about: string[];
  roof: string; // the hut's roof color
};

/** Groups I'm part of (or was), newest first. Each gets a hut. */
export const EXPERIENCE: Experience[] = [
  {
    id: "hackpsu",
    name: "HackPSU",
    fullName: "HackPSU",
    roles: [
      {
        title: "Communications Director",
        dates: "Dec 2026 – present",
      },
      { title: "Marketing Organizer", dates: "Aug – Dec 2026" },
    ],
    about: [
      "HackPSU runs Penn State's largest student-run hackathon.",
      "As Communications Director, I run our communications and " +
        "messaging, and relay hackathon news to Penn State students, " +
        "school departments, and other universities.",
      "Before that, as a marketing organizer, I promoted the " +
        "hackathon across social media.",
    ],
    roof: "#4f7fd9",
  },
  {
    id: "ccsg",
    name: "CCSG",
    fullName: "Council of Commonwealth Student Governments",
    roles: [
      {
        title: "Student Affairs Director",
        dates: "Sep 2026 – present",
      },
    ],
    about: [
      "CCSG serves students at Penn State's Commonwealth Campuses.",
      "I work with delegates to make sure students at every Penn " +
        "State campus are accounted for.",
      "In student affairs, I work to improve students' lives outside " +
        "the classroom.",
    ],
    roof: "#e0574a",
  },
  {
    id: "pickleball",
    name: "Pickleball Club",
    fullName: "Penn State Behrend Pickleball Club",
    roles: [
      { title: "President", dates: "Jan – May 2026" },
      { title: "Vice President", dates: "Aug – Dec 2025" },
    ],
    about: [
      "I ran intramural tournaments throughout the semester.",
      "I worked with other clubs to get more students involved and " +
        "active.",
    ],
    roof: "#4fae6b",
  },
  {
    id: "behrend-sga",
    name: "Behrend SGA",
    fullName: "Penn State Behrend Student Government Association",
    roles: [{ title: "Senator", dates: "Sep 2025 – May 2026" }],
    about: [
      "I advocated for students and served as a liaison between the " +
        "student body and administrators.",
      "I was a voting member of the Senate.",
    ],
    roof: "#9b6fd6",
  },
];
