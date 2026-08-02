import { SelectedWork } from '../types';

export const WORK_DATA: SelectedWork[] = [
  {
    id: "bankkaro",
    title: "BankKaro / great.cards",
    rootProblem: "Card and loan discovery had too much listing logic and not enough decision logic.",
    built: [
      "great.cards recommendations and category calculators",
      "card and loan API journeys for lenders and partners",
      "whitelabel demos, statement parsing, and benefit-data checks"
    ],
    whyItMattered: "The same product logic could support consumer decisions, partner demos, and new distribution without a fresh build each time.",
    links: [
      { label: "great.cards", href: "https://great.cards" },
      { label: "BankKaro", href: "https://bankkaro.com" },
    ],
  },
  {
    id: "fanclash",
    title: "FanClash",
    rootProblem: "Fantasy eSports was behaving too much like cricket fantasy with different names.",
    built: [
      "real-time fantasy format around live gameplay",
      "product and analytics rhythm around engagement, payers, and retention",
      "computer-vision scoring where dependable live data was missing"
    ],
    whyItMattered: "The product moved away from a cricket-fantasy copy and closer to how eSports actually feels."
  }
];
