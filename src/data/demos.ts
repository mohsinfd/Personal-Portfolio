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
    title: "CS2 Tactics: Banana Execute",
    subtitle: "Scenario-first tactical prototype",
    artifactType: "Game prototype",
    output: "Public repository",
    description: "A turn-based 3v3 Banana execute with utility, contact decisions, trades, plant timing, and deterministic replay.",
    repoUrl: "https://github.com/mohsinfd/cstactics2",
    cta: "View repository",
    imageUrl: "/assets/cstactics2-banana-execute.png",
    imageAlt: "CS2 Tactics Banana Execute prototype showing a planned 3v3 attack on B site"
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
