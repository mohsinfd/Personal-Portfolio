export interface WorkCase {
  id: string;
  company: string;
  category: string;
  period: string;
  role: string;
  headline: string;
  summary: string;
  proof: string;
  context: string;
  scope: string;
  decisions: { title: string; body: string }[];
  outcomes: { value: string; label: string; detail: string }[];
  conclusion: string;
  links: { label: string; href: string }[];
}

export const WORK_DATA: WorkCase[] = [
  {
    id: "bankkaro",
    company: "BankKaro + great.cards",
    category: "Consumer fintech",
    period: "Jun 2024 - present",
    role: "Associate Director of Product / Product Lead, BankKaro",
    headline: "Helping people choose a card, not just find one.",
    summary:
      "Led a cards-and-loans platform from its first version through recommendation logic, lender integrations, and partner launches.",
    proof:
      "Credit cards: 2 API integrations. Loans: 20+ lenders onboarded, with more than 5 API integrations.",
    context:
      "A card catalogue tells you what exists. It does not necessarily help you choose. Reward rates, spending categories, fees, and caps all change the answer. At the same time, BankKaro needed to support lenders and distribution partners, not just one consumer-facing website.",
    scope:
      "I led product strategy, platform design, UX direction, loan-lender onboarding, and launch readiness. I also used AI-assisted prototyping to make partner demos concrete before committing to full build cycles.",
    decisions: [
      {
        title: "Start with the maths.",
        body: "For great.cards, recommendations had to work against actual spending, card economics, and category-specific rules. The calculators made those trade-offs visible instead of leaving the user to work them out from a list of benefits.",
      },
      {
        title: "Keep the logic separate from the frontend.",
        body: "An API-first approach meant the same recommendation and calculator logic could support consumer journeys, partner demos, and whitelabel versions. We did not need to recreate the product for each distribution conversation.",
      },
      {
        title: "Treat integrations as part of the experience.",
        body: "Bank partnerships were already in place across the credit-card offering. The two credit-card API journeys covered SBI and Axis. Loan-lender onboarding and API integrations were a separate part of the platform. In both cases, partner constraints affected what we could promise the user.",
      },
    ],
    outcomes: [
      {
        value: "20+ lenders",
        label: "Onboarded to the loan platform",
        detail: "More than 5 loan-lender API integrations.",
      },
      {
        value: "great.cards",
        label: "Live consumer product",
        detail: "Spend-based recommendations and category calculators.",
      },
      {
        value: "2 card APIs",
        label: "SBI and Axis credit-card journeys",
        detail:
          "Bank partnerships were already in place across the credit-card offering.",
      },
    ],
    conclusion:
      "The work produced a live consumer product, reusable recommendation logic, lender integrations, and whitelabel versions for partners.",
    links: [
      { label: "Open great.cards", href: "https://great.cards" },
      { label: "Open BankKaro", href: "https://bankkaro.com" },
    ],
  },
  {
    id: "fanclash",
    company: "FanClash",
    category: "Fantasy esports",
    period: "Jul 2022 - Aug 2023",
    role: "Head of Product",
    headline: "Fantasy that moves with the match.",
    summary:
      "Led product and analytics as we moved from static fantasy mechanics toward a format built around live esports.",
    proof:
      "A 12-person product and analytics team. DAU grew from 3K to 40K+ in six months.",
    context:
      "A lot of fantasy esports still behaved like cricket fantasy with different player names. But esports moves at a different pace. The product needed a reason for people to stay involved while the match was happening, not just select a team and leave.",
    scope:
      "I led a 12-person product and analytics team, set the KPI and experimentation rhythm, and stayed involved in the game mechanics. The roadmap focused on engagement, paying users, and retention rather than feature volume.",
    decisions: [
      {
        title: "Make the match part of the product.",
        body: "We shipped a real-time fantasy format around live gameplay. Engagement time increased from about 40 seconds to about 120 seconds, giving us a more useful signal than simply counting feature launches.",
      },
      {
        title: "Use the same measures to make decisions.",
        body: "KPI reviews and experiments gave product and analytics a shared way to judge the work. Engagement, paying-user growth, and retention mattered more than keeping a long roadmap busy.",
      },
      {
        title: "Work on the missing data, too.",
        body: "Some esports titles did not offer dependable structured scoring data. We built a B2B computer-vision scoring engine to address that gap instead of treating it as something outside the product problem.",
      },
    ],
    outcomes: [
      {
        value: "3K to 40K+",
        label: "Daily active users",
        detail: "Growth over six months.",
      },
      {
        value: "25% to 40%",
        label: "Month-on-month retention",
        detail: "During the product and analytics programme.",
      },
      {
        value: "40s to 120s",
        label: "Engagement time",
        detail: "For the real-time fantasy format.",
      },
    ],
    conclusion:
      "Paying users also grew by 300%. These were outcomes from the wider product and analytics programme, not a claim that one feature caused all of the growth.",
    links: [],
  },
];
