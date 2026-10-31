import { GitHubProject } from '../types';

export const DEMOS_DATA: GitHubProject[] = [
  {
    title: "great.cards",
    subtitle: "Live credit-card decision product",
    artifactType: "Product",
    output: "Live",
    description: "Card recommendations built around actual spending, reward rates, fees, and category trade-offs.",
    repoUrl: "https://great.cards",
    cta: "Open site",
    imageUrl: "/assets/great-cards-product.png",
    imageAlt: "great.cards Beat My Card product showing a searchable credit-card catalogue"
  },
  {
    title: "Gauntlet: Breachline",
    subtitle: "Turn-based tactical game prototype",
    artifactType: "Game prototype",
    output: "Private build",
    description: "An original bomb-site mission built around concealed movement, synchronized entries, held angles, trades, and a timed disarm.",
    imageUrl: "/assets/gauntlet-breachline.png",
    imageAlt: "Gauntlet Breachline tactical game showing three operators staged around an industrial bomb site"
  },
  {
    title: "A Union Before Midnight",
    subtitle: "Independent India campaign for Darkest Hour",
    artifactType: "Game mod",
    output: "V3.4.1 open beta",
    description: "A 1933 alternate-history campaign with 210 India-focused entries, five strategic routes, and automated checks for events, balance, and assets.",
    repoUrl: "https://github.com/mohsinfd/a-union-before-midnight",
    cta: "View repository",
    imageUrl: "https://raw.githubusercontent.com/mohsinfd/a-union-before-midnight/main/assets/a-union-before-midnight-banner.png",
    imageAlt: "A Union Before Midnight alternate-history campaign banner"
  }
];
