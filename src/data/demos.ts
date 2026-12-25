import { GitHubProject } from "../types";

export const DEMOS_DATA: GitHubProject[] = [
  {
    title: "Gauntlet: Breachline",
    subtitle: "Turn-based tactics",
    output: "Private build",
    description:
      "An original bomb-site mission: concealed movement, synchronized entries, held angles, and a timed disarm.",
    imageUrl: "/assets/gauntlet-breachline.webp",
    imageAlt:
      "Gauntlet Breachline gameplay, with three operators preparing an entry into an industrial bomb site",
  },
  {
    title: "A Union Before Midnight",
    subtitle: "Alternate-history game mod",
    output: "V3.4.1 open beta",
    description:
      "A 1933 India campaign for Darkest Hour, with five strategic routes and 210 India-focused entries.",
    repoUrl: "https://github.com/mohsinfd/a-union-before-midnight",
    cta: "Repository",
    imageUrl: "/assets/a-union-before-midnight.webp",
    imageAlt:
      "A Union Before Midnight campaign artwork showing an alternate-history India",
  },
];
