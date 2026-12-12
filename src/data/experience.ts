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
        title: "Director of Communications",
        dates: "Nov 2026 – present",
      },
      { title: "Marketing Team Organizer", dates: "Sep – Nov 2026" },
    ],
    about: [
      "HackPSU runs Penn State's largest hackathon, twice a year.",
      "I handle messaging for the organization: to students, school " +
        "departments, hackers, and other universities.",
      "Before that, on the marketing team, I made content and tracked " +
        "analytics to grow our reach online.",
    ],
    roof: "#4f7fd9",
  },
  {
    id: "ccsg",
    name: "CCSG",
    fullName: "Council of Commonwealth Student Governments",
    roles: [
      {
        title: "Director of Student Affairs",
        dates: "Sep 2026 – present",
      },
    ],
    about: [
      "I coordinate student life, advocacy, and programming across " +
        "Penn State's Commonwealth Campuses.",
      "I'm also on the Constitutional Review Committee.",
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
    id: "math-ta",
    name: "Math TA",
    fullName: "Penn State Behrend",
    roles: [
      {
        title: "Undergraduate Teaching Assistant",
        dates: "Sep 2025 – May 2026",
      },
    ],
    about: [
      "I graded and helped students in MATH 140 and 141 (Calculus I " +
        "and II) with the algebra, geometry, and trig underneath.",
    ],
    roof: "#e8a23a",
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
