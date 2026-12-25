const STORAGE_KEY = "tiny-app-starter-state-v1";
const FEEDBACK_KEY = "tiny-app-starter-feedback-v1";

const toolLabels = {
  lovable: "Lovable",
  codex: "Codex",
  claude: "Claude Code",
  generic: "Generic AI builder",
  unknown: "Recommended path"
};

const startingPointLabels = {
  idea_only: "idea only",
  rough_spec: "rough description",
  has_examples: "examples or screenshots",
  has_code: "existing code",
  stuck_after_trying: "stuck after trying"
};

const comfortLabels = {
  beginner: "beginner",
  somewhat_comfortable: "somewhat comfortable",
  technical: "technical"
};

const templates = {
  landing_page: {
    label: "Landing page",
    description: "Business, service, course, product, event",
    defaultProblem: "understand the offer and send an inquiry",
    features: ["clear headline and offer", "service or product sections", "contact or inquiry form"],
    screens: ["one responsive landing page"],
    done: [
      "The page loads without errors.",
      "A visitor can understand the offer in the first screen.",
      "The main button or form shows a clear success state.",
      "The layout looks okay on mobile.",
      "There are no fake buttons that do nothing."
    ]
  },
  booking_page: {
    label: "Booking page",
    description: "Yoga class, consultation, salon, workshop",
    defaultProblem: "see available options and send a booking request",
    features: ["class or service list", "pricing and timing details", "booking request form"],
    screens: ["booking overview", "service details", "request confirmation"],
    done: [
      "The page loads without errors.",
      "A visitor can see service details, timings, and pricing.",
      "A visitor can fill the booking form.",
      "The form shows a success message.",
      "The layout looks okay on mobile."
    ]
  },
  calculator: {
    label: "Calculator",
    description: "Budget, pricing, savings, eligibility",
    defaultProblem: "enter a few numbers and see a useful result",
    features: ["simple input form", "instant calculation", "clear result summary"],
    screens: ["calculator page", "result state"],
    done: [
      "The page loads without errors.",
      "The user can enter values.",
      "The result updates correctly for simple examples.",
      "Invalid or empty inputs are handled gracefully.",
      "The layout looks okay on mobile."
    ]
  },
  tracker: {
    label: "Tracker",
    description: "Habits, baby expenses, workouts, tasks",
    defaultProblem: "add entries and see a simple summary",
    features: ["entry form", "list of recent entries", "basic totals or progress"],
    screens: ["entry screen", "summary screen"],
    done: [
      "The page loads without errors.",
      "The user can add a new entry.",
      "New entries appear in a list.",
      "A simple total or progress summary updates.",
      "The layout looks okay on mobile."
    ]
  },
  directory: {
    label: "Directory",
    description: "Tutors, vendors, recipes, properties",
    defaultProblem: "browse sample listings and narrow them down",
    features: ["sample listing cards", "basic filter", "request or contact button"],
    screens: ["directory list", "listing detail", "request form"],
    done: [
      "The page loads without errors.",
      "The user can browse sample listings.",
      "The user can filter or search the list.",
      "A request or contact action shows a success message.",
      "The layout looks okay on mobile."
    ]
  },
  form_dashboard: {
    label: "Form + dashboard",
    description: "Leads, feedback, applications, requests",
    defaultProblem: "submit information and see a simple summary",
    features: ["submission form", "sample submissions list", "basic status summary"],
    screens: ["form screen", "simple summary view"],
    done: [
      "The page loads without errors.",
      "The user can submit the form.",
      "The form shows a success message.",
      "The summary view updates or uses clear sample data.",
      "The layout looks okay on mobile."
    ]
  },
  checklist: {
    label: "Checklist app",
    description: "Planning, onboarding, travel, study",
    defaultProblem: "work through a clear list of tasks",
    features: ["task checklist", "progress indicator", "add or mark tasks complete"],
    screens: ["checklist screen", "progress state"],
    done: [
      "The page loads without errors.",
      "The user can check and uncheck tasks.",
      "Progress updates visibly.",
      "The user can add or reset simple tasks if needed.",
      "The layout looks okay on mobile."
    ]
  },
  not_sure: {
    label: "Not sure",
    description: "Let the app choose the safest tiny shape",
    defaultProblem: "complete one simple useful action",
    features: ["clear page", "one simple form or action", "success message"],
    screens: ["one simple page", "success state"],
    done: [
      "The page loads without errors.",
      "The main action is visible.",
      "The main action can be completed.",
      "The success state is clear.",
      "The layout looks okay on mobile."
    ]
  }
};

const starterExamples = [
  {
    title: "Baby expense tracker",
    description: "Track diapers, food, doctor visits, and monthly totals",
    idea: "A baby expense tracker for parents to record baby-related expenses and see monthly totals.",
    appType: "tracker",
    audience: "parents tracking baby expenses",
    problem: "record expenses and see monthly totals",
    features: ["add an expense with category and amount", "show recent expenses", "show monthly total by category"],
    excluded: ["login", "bank integrations", "shared family accounts"],
    style: "calm, clean, mobile-friendly"
  },
  {
    title: "Home budget calculator",
    description: "Enter income and expenses, then see what remains",
    idea: "A home budget calculator that helps a family understand monthly income, expenses, and remaining savings.",
    appType: "calculator",
    audience: "families planning monthly spending",
    problem: "enter income and expenses and see remaining savings",
    features: ["income and expense inputs", "remaining balance calculation", "simple savings suggestion"],
    excluded: ["bank sync", "accounts", "charts that require real data"],
    style: "plain, trustworthy, easy to read"
  },
  {
    title: "Meal planner",
    description: "Plan meals for the week with a simple shopping list",
    idea: "A meal planner for busy families to choose meals for the week and make a simple shopping list.",
    appType: "checklist",
    audience: "busy families planning meals",
    problem: "choose weekly meals and see a shopping checklist",
    features: ["weekly meal list", "shopping checklist", "mark items complete"],
    excluded: ["nutrition database", "accounts", "recipe import"],
    style: "warm, simple, practical"
  },
  {
    title: "Class booking page",
    description: "Show class details and collect booking requests",
    idea: "A booking page for a yoga teacher where visitors can see class types, timings, pricing, and send a booking request.",
    appType: "booking_page",
    audience: "people interested in yoga classes",
    problem: "see class options and send a booking request",
    features: ["class types and timings", "pricing section", "booking request form"],
    excluded: ["payments", "login", "teacher admin dashboard"],
    style: "calm, airy, welcoming"
  },
  {
    title: "Small business landing page",
    description: "Explain a service and collect inquiries",
    idea: "A small business landing page that explains the service, shows benefits, and collects inquiries.",
    appType: "landing_page",
    audience: "potential customers",
    problem: "understand the service and send an inquiry",
    features: ["hero section with offer", "service details", "contact form"],
    excluded: ["blog", "payments", "customer portal"],
    style: "professional, clear, friendly"
  },
  {
    title: "Reading list tracker",
    description: "Add books, mark status, and see progress",
    idea: "A reading list tracker for someone who wants to add books, mark reading status, and see progress.",
    appType: "tracker",
    audience: "readers tracking books",
    problem: "track books and reading progress",
    features: ["add a book", "mark reading status", "show progress count"],
    excluded: ["social sharing", "accounts", "book API"],
    style: "quiet, focused, tidy"
  },
  {
    title: "Gift planner",
    description: "Track gift ideas, budget, and bought status",
    idea: "A gift planner that helps someone track gift ideas, budget, and whether each gift is bought.",
    appType: "tracker",
    audience: "people planning gifts",
    problem: "organize gift ideas and track what is bought",
    features: ["add gift ideas", "track budget", "mark gifts as bought"],
    excluded: ["shopping integrations", "accounts", "payment tracking"],
    style: "bright, organized, cheerful"
  },
  {
    title: "Daily habit tracker",
    description: "Check off habits and see today progress",
    idea: "A daily habit tracker for a person who wants to check off simple habits and see daily progress.",
    appType: "tracker",
    audience: "people building daily habits",
    problem: "check off habits and see daily progress",
    features: ["habit checklist", "daily progress indicator", "reset for a new day"],
    excluded: ["accounts", "notifications", "analytics dashboard"],
    style: "minimal, encouraging, fast"
  }
];

const rescueDefinitions = [
  {
    key: "asked_question",
    title: "The tool asked me a question",
    description: "Let the AI choose the safest beginner answer."
  },
  {
    key: "too_complex",
    title: "The app is too complex",
    description: "Shrink the build back to the first demo."
  },
  {
    key: "bad_design",
    title: "The design looks bad",
    description: "Ask for a cleaner design without changing the app."
  },
  {
    key: "app_broke",
    title: "The app broke",
    description: "Stop new work and repair the current version."
  },
  {
    key: "error_message",
    title: "I see an error message",
    description: "Ask the tool to explain and fix one error at a time."
  },
  {
    key: "dont_know_next",
    title: "I do not know what to do next",
    description: "Get the next small action only."
  },
  {
    key: "changed_liked",
    title: "It changed something I liked",
    description: "Restore the good part and keep the current progress."
  },
  {
    key: "improve",
    title: "It works, now improve it",
    description: "Make one safe upgrade after the demo works."
  }
];

const inferenceRules = [
  { template: "booking_page", terms: ["booking", "appointment", "class", "consultation", "salon", "workshop", "schedule"] },
  { template: "calculator", terms: ["calculator", "calculate", "budget", "price", "pricing", "savings", "eligibility", "estimate"] },
  { template: "tracker", terms: ["tracker", "track", "habit", "expense", "workout", "task", "progress", "log"] },
  { template: "directory", terms: ["directory", "marketplace", "airbnb", "listings", "vendors", "tutors", "properties", "recipes"] },
  { template: "form_dashboard", terms: ["form", "leads", "feedback", "applications", "requests", "submissions", "dashboard"] },
  { template: "checklist", terms: ["checklist", "planner", "plan", "onboarding", "travel", "study", "steps"] },
  { template: "landing_page", terms: ["landing", "website", "homepage", "business", "service", "course", "event"] }
];

const toolCoaching = {
  lovable: [
    "Use a frontend-first prompt with mock data.",
    "Tell it not to add auth, payments, or backend until the first preview works.",
    "Ask for one small testable chunk, then inspect the preview."
  ],
  codex: [
    "Ask for a small runnable app and manual test steps.",
    "Tell it to keep the stack simple and list changed files.",
    "Do not let it chase deployment, database, or auth during the first run."
  ],
  claude: [
    "Start by asking it to inspect the folder and explain the structure.",
    "Require a small plan before file edits.",
    "Use the approval moment to reject scope creep."
  ],
  generic: [
    "Describe pages, fields, behavior, and sample data plainly.",
    "Ask for a simple web app, not a platform.",
    "Keep every request tied to one visible user action."
  ]
};

let state = getDefaultState();
let currentStep = 0;
let latestPromptPack = null;

const wizard = document.querySelector("#wizard");
const outputView = document.querySelector("#outputView");
const stepPanels = Array.from(document.querySelectorAll(".step-panel"));
const stepItems = Array.from(document.querySelectorAll("#stepList li"));
const prevButton = document.querySelector("#prevButton");
const nextButton = document.querySelector("#nextButton");
const generateButton = document.querySelector("#generateButton");
const resetButton = document.querySelector("#resetButton");
const sideNote = document.querySelector("#sideNote");

function getDefaultState() {
  return {
    intent: {
      idea: "",
      audience: "",
      problem: "",
      appType: "not_sure",
      mustHaveFeatures: [],
      excludedForV1: [],
      stylePreference: "",
      references: [],
      toolChoice: "unknown",
      comfortLevel: "beginner",
      startingPoint: "idea_only"
    }
  };
}

function init() {
  renderStarterExamples();
  renderTemplates();
  restoreState();
  applyStateToInputs();
  bindEvents();
  updateAll();
}

function bindEvents() {
  document.querySelectorAll("[data-choice-group]").forEach((group) => {
    group.addEventListener("click", (event) => {
      const button = event.target.closest("[data-value]");
      if (!button) return;
      group.querySelectorAll("[data-value]").forEach((item) => item.classList.remove("is-selected"));
      button.classList.add("is-selected");
      collectStateFromInputs();
      persistState();
      updateAll();
    });
  });

  document.querySelector("#templateGrid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-template]");
    if (!button) return;
    document.querySelectorAll("[data-template]").forEach((item) => item.classList.remove("is-selected"));
    button.classList.add("is-selected");
    const templateKey = button.dataset.template;
    state.intent.appType = templateKey;
    maybePrefillFromTemplate(templateKey);
    collectStateFromInputs();
    persistState();
    updateAll();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-coach-action]");
    if (!button) return;
    applyCoachAction(button.dataset.coachAction);
  });

  document.querySelectorAll("input, textarea, select").forEach((input) => {
    input.addEventListener("input", () => {
      collectStateFromInputs();
      persistState();
      updateAll();
    });
  });

  nextButton.addEventListener("click", () => {
    collectStateFromInputs();
    if (!validateCurrentStep()) return;
    currentStep = Math.min(currentStep + 1, stepPanels.length - 1);
    updateAll(true);
  });

  prevButton.addEventListener("click", () => {
    currentStep = Math.max(currentStep - 1, 0);
    updateAll(true);
  });

  resetButton.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = getDefaultState();
    currentStep = 0;
    latestPromptPack = null;
    applyStateToInputs();
    wizard.classList.remove("hidden");
    outputView.classList.add("hidden");
    updateAll(true);
  });

  generateButton.addEventListener("click", () => {
    collectStateFromInputs();
    if (!validateCurrentStep()) return;
    latestPromptPack = generatePromptPack(state.intent);
    renderOutput(latestPromptPack);
    wizard.classList.add("hidden");
    outputView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.querySelector("#editAnswersButton").addEventListener("click", () => {
    outputView.classList.add("hidden");
    wizard.classList.remove("hidden");
    updateAll(true);
  });

  document.querySelector(".tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    const tab = button.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach((item) => item.classList.toggle("is-active", item === button));
    document.querySelectorAll("[data-tab-panel]").forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.tabPanel === tab);
    });
  });

  outputView.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy-target]");
    if (!button) return;
    const target = document.querySelector(`#${button.dataset.copyTarget}`);
    if (!target) return;
    await copyText(target.textContent);
    showCopied(button);
  });

  document.querySelector("#doctorButton").addEventListener("click", runPromptDoctor);
  document.querySelector("#saveFeedbackButton").addEventListener("click", saveFeedback);
}

function renderStarterExamples() {
  const grid = document.querySelector("#exampleGrid");
  grid.replaceChildren();

  starterExamples.forEach((example) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "example-button";
    button.innerHTML = `<strong>${escapeHtml(example.title)}</strong><span>${escapeHtml(example.description)}</span>`;
    button.addEventListener("click", () => {
      state.intent.idea = example.idea;
      state.intent.appType = example.appType;
      state.intent.audience = example.audience;
      state.intent.problem = example.problem;
      state.intent.mustHaveFeatures = example.features;
      state.intent.excludedForV1 = example.excluded;
      state.intent.stylePreference = example.style;
      applyStateToInputs();
      currentStep = 1;
      persistState();
      updateAll(true);
    });
    grid.append(button);
  });
}

function renderTemplates() {
  const grid = document.querySelector("#templateGrid");
  grid.replaceChildren();

  Object.entries(templates).forEach(([key, template]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "template-card";
    button.dataset.template = key;
    button.innerHTML = `
      <span class="template-icon"><svg class="icon"><use href="#icon-wand"></use></svg></span>
      <strong>${escapeHtml(template.label)}</strong>
      <span>${escapeHtml(template.description)}</span>
    `;
    grid.append(button);
  });
}

function collectStateFromInputs() {
  state.intent.idea = document.querySelector("#idea").value.trim();
  state.intent.audience = document.querySelector("#audience").value.trim();
  state.intent.problem = document.querySelector("#problem").value.trim();
  state.intent.stylePreference = document.querySelector("#stylePreference").value.trim();
  state.intent.references = parseList(document.querySelector("#references").value);
  state.intent.excludedForV1 = parseList(document.querySelector("#excludedForV1").value);
  state.intent.mustHaveFeatures = Array.from(document.querySelectorAll(".feature-input"))
    .map((input) => input.value.trim())
    .filter(Boolean)
    .slice(0, 3);

  state.intent.startingPoint = getSelectedValue("startingPoint") || "idea_only";
  state.intent.toolChoice = getSelectedValue("toolChoice") || "unknown";
  state.intent.comfortLevel = getSelectedValue("comfortLevel") || "beginner";
  state.intent.appType = getSelectedTemplate() || state.intent.appType || "not_sure";
}

function applyStateToInputs() {
  document.querySelector("#idea").value = state.intent.idea || "";
  document.querySelector("#audience").value = state.intent.audience || "";
  document.querySelector("#problem").value = state.intent.problem || "";
  document.querySelector("#stylePreference").value = state.intent.stylePreference || "";
  document.querySelector("#references").value = (state.intent.references || []).join(", ");
  document.querySelector("#excludedForV1").value = (state.intent.excludedForV1 || []).join(", ");

  const featureInputs = Array.from(document.querySelectorAll(".feature-input"));
  featureInputs.forEach((input, index) => {
    input.value = state.intent.mustHaveFeatures[index] || "";
  });

  setChoice("startingPoint", state.intent.startingPoint || "idea_only");
  setChoice("toolChoice", state.intent.toolChoice || "unknown");
  setChoice("comfortLevel", state.intent.comfortLevel || "beginner");
  setSelectedTemplate(state.intent.appType || "not_sure");
}

function updateAll(scrollToTop = false) {
  stepPanels.forEach((panel, index) => panel.classList.toggle("is-active", index === currentStep));
  stepItems.forEach((item, index) => {
    item.classList.toggle("is-active", index === currentStep);
    item.classList.toggle("is-complete", index < currentStep);
  });

  prevButton.disabled = currentStep === 0;
  nextButton.classList.toggle("hidden", currentStep === stepPanels.length - 1);
  generateButton.classList.toggle("hidden", currentStep !== stepPanels.length - 1);

  updateToolRecommendation();
  updatePreview();
  updateSideNote();
  renderCoachPanels();

  if (scrollToTop) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function analyzeIntent(intent) {
  const text = getIntentText(intent);
  const inferredTemplate = inferTemplateFromText(text);
  const selectedTemplate = getTemplate(intent.appType);
  const selectedTool = intent.toolChoice === "unknown" ? recommendTool(intent) : intent.toolChoice;
  const oversize = detectOversizedIdea(intent);
  const suggestedFeatures = suggestFeatures(intent, inferredTemplate);
  const suggestedExclusions = suggestExclusions(intent, oversize);
  const missing = [];
  const risks = [];

  if (!intent.audience) {
    missing.push("who this is for");
  }
  if (!intent.problem) {
    missing.push("the one action the user should complete");
  }
  if (!intent.stylePreference) {
    missing.push("visual style");
  }
  if (!intent.mustHaveFeatures.length) {
    missing.push("the 3 must-have behaviors");
  }

  if (oversize.isOversized) {
    risks.push({
      title: "The idea is platform-sized",
      detail: oversize.message,
      fix: "Turn it into one visible demo with sample data and one request action."
    });
  }

  const riskyFeatures = (intent.mustHaveFeatures || []).filter((feature) =>
    ["login", "payment", "database", "auth", "chat", "review", "admin", "integration"].some((term) =>
      feature.toLowerCase().includes(term)
    )
  );
  if (riskyFeatures.length) {
    risks.push({
      title: "Some features pull the AI into backend work too early",
      detail: `Move ${joinList(riskyFeatures)} out of the first version.`,
      fix: "Keep mock data until the user can click through the first app."
    });
  }

  if (intent.appType !== "not_sure" && inferredTemplate !== "not_sure" && inferredTemplate !== intent.appType) {
    risks.push({
      title: "Template mismatch",
      detail: `This sounds more like a ${getTemplate(inferredTemplate).label.toLowerCase()} than a ${selectedTemplate.label.toLowerCase()}.`,
      fix: `Use ${getTemplate(inferredTemplate).label} unless you have a reason not to.`
    });
  }

  if (intent.toolChoice === "unknown") {
    risks.push({
      title: "Tool choice is undecided",
      detail: `For this starting point, ${toolLabels[selectedTool]} is the safer first path.`,
      fix: "Use the recommended tool prompt first, then switch tools only after the first version works."
    });
  }

  if (!risks.length) {
    risks.push({
      title: "Main risk is over-prompting",
      detail: "The scope is small enough. The danger is asking for improvements before the first demo works.",
      fix: "Paste once, test the main action, then use rescue prompts only if needed."
    });
  }

  const strategy = buildCoachStrategy(intent, selectedTool, inferredTemplate, oversize, missing);

  return {
    inferredTemplate,
    selectedTool,
    suggestedFeatures,
    suggestedExclusions,
    missing,
    risks,
    strategy,
    learning: buildLearningNotes(intent, selectedTool, oversize)
  };
}

function renderCoachPanels() {
  const analysis = analyzeIntent(state.intent);
  renderLiveCoachPanel(analysis);
  renderTemplateCoachPanel(analysis);
  renderScopeCoachPanel(analysis);
  renderToolCoachPanel(analysis);
  renderPreviewCoachPanel(analysis);
}

function renderLiveCoachPanel(analysis) {
  const target = document.querySelector("#liveCoachPanel");
  if (!state.intent.idea) {
    target.innerHTML = `
      <div class="coach-head">
        <div>
          <strong>Coach read</strong>
          <p>Type an idea and I will look for the first-build shape, likely scope traps, and the safest next decision.</p>
        </div>
      </div>
    `;
    return;
  }

  const topRisk = analysis.risks[0];
  target.innerHTML = `
    <div class="coach-head">
      <div>
        <strong>Coach read</strong>
        <p>This is not just a prompt. The app is checking what the AI builder is likely to misunderstand.</p>
      </div>
      <button type="button" class="coach-button" data-coach-action="apply_best_guess">Use coach guess</button>
    </div>
    <div class="coach-grid">
      ${coachCard("Best first shape", getTemplate(analysis.inferredTemplate).label, "The prompt should ask for this pattern first.")}
      ${coachCard("Likely trap", topRisk.title, topRisk.fix)}
      ${coachCard("Next missing decision", analysis.missing[0] || "None", analysis.missing.length ? "Add this before pasting." : "Ready to keep moving.")}
    </div>
  `;
}

function renderTemplateCoachPanel(analysis) {
  const target = document.querySelector("#templateCoachPanel");
  const inferred = getTemplate(analysis.inferredTemplate);
  const selected = getTemplate(state.intent.appType);
  const mismatch = state.intent.appType !== "not_sure" && analysis.inferredTemplate !== "not_sure" && analysis.inferredTemplate !== state.intent.appType;
  target.innerHTML = `
    <div class="coach-head">
      <div>
        <strong>Pattern diagnosis</strong>
        <p>${mismatch ? `Your selected template is ${selected.label}, but the idea reads more like ${inferred.label}.` : `The safest first pattern looks like ${inferred.label}.`}</p>
      </div>
      <button type="button" class="coach-button" data-coach-action="use_template">Use ${escapeHtml(inferred.label)}</button>
    </div>
  `;
}

function renderScopeCoachPanel(analysis) {
  const target = document.querySelector("#scopeCoachPanel");
  target.innerHTML = `
    <div class="coach-head">
      <div>
        <strong>Scope coach</strong>
        <p>The first paste should make the builder avoid the traps that usually make beginners feel lost.</p>
      </div>
      <div class="coach-actions">
        <button type="button" class="coach-button" data-coach-action="use_features">Use suggested features</button>
        <button type="button" class="coach-button" data-coach-action="use_exclusions">Use suggested exclusions</button>
      </div>
    </div>
    <div class="coach-grid">
      ${coachCard("Keep in v1", joinList(analysis.suggestedFeatures), "These are visible and testable.")}
      ${coachCard("Push later", joinList(analysis.suggestedExclusions), "These usually create setup questions too early.")}
      ${coachCard("Missing", analysis.missing.length ? joinList(analysis.missing) : "nothing critical", "Missing details are helpful, but not blockers.")}
    </div>
  `;
}

function renderToolCoachPanel(analysis) {
  const target = document.querySelector("#toolCoachPanel");
  const notes = toolCoaching[analysis.selectedTool] || toolCoaching.generic;
  target.innerHTML = `
    <div class="coach-head">
      <div>
        <strong>How to use ${escapeHtml(toolLabels[analysis.selectedTool])} well</strong>
        <p>${escapeHtml(getToolReason(state.intent, analysis.selectedTool))}</p>
      </div>
    </div>
    <div class="coach-grid">
      ${notes.map((note, index) => coachCard(`Rule ${index + 1}`, note, "This keeps the tool from wandering.")).join("")}
    </div>
  `;
}

function renderPreviewCoachPanel(analysis) {
  const target = document.querySelector("#previewCoachPanel");
  target.innerHTML = `
    <div class="coach-head">
      <div>
        <strong>Coach verdict before you paste</strong>
        <p>The generated prompt will explicitly protect against these likely failure modes.</p>
      </div>
    </div>
    <div class="coach-grid">
      ${analysis.risks.slice(0, 3).map((risk) => coachCard(risk.title, risk.detail, risk.fix)).join("")}
    </div>
  `;
}

function coachCard(label, value, detail) {
  return `
    <div class="coach-card">
      <strong>${escapeHtml(label)}</strong>
      <span>${escapeHtml(value)}</span>
      <span>${escapeHtml(detail)}</span>
    </div>
  `;
}

function applyCoachAction(action) {
  const analysis = analyzeIntent(state.intent);

  if (action === "use_template" || action === "apply_best_guess") {
    state.intent.appType = analysis.inferredTemplate;
    setSelectedTemplate(analysis.inferredTemplate);
    maybePrefillFromTemplate(analysis.inferredTemplate);
  }

  if (action === "use_features" || action === "apply_best_guess") {
    state.intent.mustHaveFeatures = analysis.suggestedFeatures.slice(0, 3);
  }

  if (action === "use_exclusions" || action === "apply_best_guess") {
    state.intent.excludedForV1 = analysis.suggestedExclusions;
  }

  applyStateToInputs();
  collectStateFromInputs();
  persistState();
  updateAll();
}

function getIntentText(intent) {
  return [
    intent.idea,
    intent.audience,
    intent.problem,
    intent.appType,
    ...(intent.mustHaveFeatures || []),
    ...(intent.excludedForV1 || []),
    intent.stylePreference
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function inferTemplateFromText(text) {
  let best = { template: "not_sure", score: 0 };
  inferenceRules.forEach((rule) => {
    const score = rule.terms.reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0);
    if (score > best.score) {
      best = { template: rule.template, score };
    }
  });
  return best.score ? best.template : state.intent.appType || "not_sure";
}

function suggestFeatures(intent, inferredTemplate) {
  const oversize = detectOversizedIdea(intent);
  if (oversize.features) return oversize.features.slice(0, 3);
  const typedFeatures = (intent.mustHaveFeatures || []).filter(Boolean);
  const safeTyped = splitFeatures(typedFeatures, [], inferredTemplate).kept;
  const templateFeatures = getTemplate(inferredTemplate).features;
  return uniqueList([...safeTyped, ...templateFeatures]).slice(0, 3);
}

function suggestExclusions(intent, oversize) {
  const riskyFromText = [];
  const text = getIntentText(intent);
  [
    ["login", "login"],
    ["sign up", "accounts"],
    ["auth", "authentication"],
    ["payment", "payments"],
    ["stripe", "payments"],
    ["database", "real database"],
    ["supabase", "real database"],
    ["firebase", "real database"],
    ["chat", "chat"],
    ["review", "reviews"],
    ["dashboard", "admin dashboard"],
    ["admin", "admin dashboard"],
    ["integration", "integrations"],
    ["api", "external APIs"]
  ].forEach(([term, exclusion]) => {
    if (text.includes(term)) riskyFromText.push(exclusion);
  });

  return uniqueList([
    ...(intent.excludedForV1 || []),
    ...(oversize.exclusions || []),
    ...riskyFromText,
    "login",
    "payments",
    "real database",
    "complex backend",
    "third-party integrations"
  ]).slice(0, 9);
}

function buildCoachStrategy(intent, selectedTool, inferredTemplate, oversize, missing) {
  const strategy = [
    `Start with ${getTemplate(inferredTemplate).label.toLowerCase()} because it gives the AI builder a familiar app shape.`,
    `Use ${toolLabels[selectedTool]} with a paste that names the screens, features, exclusions, and manual checks.`,
    "Ask for mock data first so the tool produces a visible app before it creates setup work."
  ];

  if (oversize.isOversized) {
    strategy.unshift("Shrink the idea before pasting because broad platform prompts make AI builders add too much too early.");
  }

  if (missing.length) {
    strategy.push(`If the builder asks questions, let it choose beginner-safe defaults for ${joinList(missing)}.`);
  } else {
    strategy.push("Do not keep improving after the first run until the definition of done is met.");
  }

  return strategy;
}

function buildLearningNotes(intent, selectedTool, oversize) {
  const notes = [
    "A good first AI-builder prompt is mostly scope control, not fancy wording.",
    "The first app should prove one user action with sample data.",
    "When the AI asks a technical setup question, it is often a sign the prompt allowed too much too soon."
  ];

  if (selectedTool === "lovable") {
    notes.push("For Lovable, the safe move is frontend first, backend later.");
  }

  if (selectedTool === "codex" || selectedTool === "claude") {
    notes.push("For coding agents, the safe move is inspect, plan, approve, then edit.");
  }

  if (oversize.isOversized) {
    notes.push("Large marketplace ideas should become directories, calculators, forms, or landing pages for the first build.");
  }

  return uniqueList(notes).slice(0, 5);
}

function updateSideNote() {
  const recommendation = recommendTool(state.intent);
  const template = getTemplate(state.intent.appType);
  const start = startingPointLabels[state.intent.startingPoint] || "idea only";
  sideNote.innerHTML = `
    <strong>Current path</strong>
    <span>${escapeHtml(template.label)} from ${escapeHtml(start)}. Recommended tool: ${escapeHtml(toolLabels[recommendation])}.</span>
  `;
}

function updateToolRecommendation() {
  const recommendation = recommendTool(state.intent);
  const target = document.querySelector("#toolRecommendation");
  const reason = getToolReason(state.intent, recommendation);
  target.innerHTML = `<strong>Recommended path: ${escapeHtml(toolLabels[recommendation])}.</strong> ${escapeHtml(reason)}`;
}

function updatePreview() {
  const confidence = calculateConfidence(state.intent);
  renderConfidence(confidence);

  const tiny = buildTinyV1(state.intent);
  const preview = document.querySelector("#previewBox");
  preview.replaceChildren();

  if (tiny.isOversized) {
    const warning = document.createElement("div");
    warning.className = "tag warn";
    warning.textContent = "Your first build was too big, so it was shrunk.";
    preview.append(warning);
  }

  const summary = document.createElement("p");
  summary.textContent = tiny.summary;
  preview.append(summary);

  if (tiny.shrinkMessage) {
    const shrink = document.createElement("p");
    shrink.textContent = tiny.shrinkMessage;
    preview.append(shrink);
  }

  const tags = document.createElement("div");
  tags.className = "preview-tags";
  [
    `Template: ${tiny.template.label}`,
    `Tool: ${toolLabels[tiny.selectedTool]}`,
    `Screens: ${tiny.screens.length}`,
    `Features: ${tiny.features.length}`
  ].forEach((text) => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = text;
    tags.append(tag);
  });
  preview.append(tags);

  const exclusions = document.createElement("p");
  exclusions.textContent = `Excluded from v1: ${joinList(tiny.excludedFromV1)}.`;
  preview.append(exclusions);
}

function renderConfidence(confidence) {
  const wrap = document.querySelector("#confidenceWrap");
  wrap.replaceChildren();

  const head = document.createElement("div");
  head.className = "meter-head";
  head.innerHTML = `<strong>Your idea is ready to build: ${confidence.percent}%</strong><span>${escapeHtml(confidence.message)}</span>`;

  const meter = document.createElement("div");
  meter.className = "meter";
  const fill = document.createElement("span");
  fill.style.width = `${confidence.percent}%`;
  meter.append(fill);

  const list = document.createElement("ul");
  list.className = "confidence-list";
  confidence.items.forEach((item) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.status)}</strong>`;
    list.append(li);
  });

  wrap.append(head, meter, list);
}

function validateCurrentStep() {
  if (currentStep === 0 && !document.querySelector("#idea").value.trim()) {
    document.querySelector("#idea").focus();
    sideNote.innerHTML = "<strong>Add an idea</strong><span>Type a short idea or pick one starter example.</span>";
    return false;
  }
  return true;
}

function maybePrefillFromTemplate(templateKey) {
  const template = getTemplate(templateKey);
  const featureInputs = Array.from(document.querySelectorAll(".feature-input"));
  const hasFeatures = featureInputs.some((input) => input.value.trim());
  if (!hasFeatures) {
    featureInputs.forEach((input, index) => {
      input.value = template.features[index] || "";
    });
  }
  if (!document.querySelector("#problem").value.trim()) {
    document.querySelector("#problem").value = template.defaultProblem;
  }
}

function generatePromptPack(intent) {
  const analysis = analyzeIntent(intent);
  const tiny = buildTinyV1(intent);
  const context = buildPromptContext(intent, tiny, analysis);
  const toolSpecificPrompts = {
    lovable: buildLovablePrompt(context),
    codex: buildCodexPrompt(context),
    claude: buildClaudePrompt(context),
    generic: buildGenericPrompt(context)
  };

  const firstPrompt = toolSpecificPrompts[tiny.selectedTool] || toolSpecificPrompts.generic;

  return {
    tinyV1Summary: tiny.summary,
    title: tiny.appName,
    selectedTool: tiny.selectedTool,
    excludedFromV1: tiny.excludedFromV1,
    firstPrompt,
    doNotBuildYetPrompt: buildDoNotBuildYetPrompt(context),
    toolSpecificPrompts,
    nextStepGuide: buildNextStepGuide(tiny),
    iterationPrompts: buildIterationPrompts(context),
    qaChecklist: buildQaChecklist(tiny),
    rescuePrompts: buildRescuePrompts(context),
    definitionOfDone: tiny.definitionOfDone,
    advancedPrompts: buildAdvancedPrompts(context),
    coachStrategy: analysis.strategy,
    riskMap: analysis.risks,
    learning: analysis.learning
  };
}

function buildTinyV1(intent) {
  const inferredTemplate = inferTemplateFromText(getIntentText(intent));
  const templateKey = intent.appType === "not_sure" ? inferredTemplate : intent.appType;
  const template = getTemplate(templateKey);
  const selectedTool = intent.toolChoice === "unknown" ? recommendTool(intent) : intent.toolChoice;
  const oversize = detectOversizedIdea(intent);
  const appName = deriveAppName(intent, template, oversize);
  const fallbackFeatures = oversize.features || template.features;
  const featureSplit = splitFeatures(intent.mustHaveFeatures, fallbackFeatures, templateKey);
  const features = featureSplit.kept.slice(0, 3);
  const movedLater = featureSplit.movedLater;
  const screens = (oversize.screens || template.screens).slice(0, 3);
  const userExcluded = intent.excludedForV1 || [];
  const defaultExcluded = [
    "login",
    "payments",
    "real database",
    "complex backend",
    "third-party integrations"
  ];
  const excludedFromV1 = uniqueList([
    ...userExcluded,
    ...movedLater,
    ...(oversize.exclusions || []),
    ...defaultExcluded
  ]).slice(0, 10);

  const audience = intent.audience || "the first user";
  const action = intent.problem || template.defaultProblem;
  const style = intent.stylePreference || "clean, simple, mobile-friendly";

  const summary = `A ${template.label.toLowerCase()} for ${audience} that helps them ${action}. The first version will include ${joinList(features)} across ${joinList(screens)}. It will use sample data where needed, feel ${style}, and skip ${joinList(excludedFromV1)}.`;

  return {
    appName,
    template,
    selectedTool,
    features,
    screens,
    excludedFromV1,
    summary,
    shrinkMessage: oversize.message,
    isOversized: oversize.isOversized,
    definitionOfDone: buildDefinitionOfDone(template, features),
    style,
    audience,
    action
  };
}

function detectOversizedIdea(intent) {
  const text = `${intent.idea} ${intent.mustHaveFeatures.join(" ")} ${intent.problem}`.toLowerCase();
  const oversizedTerms = [
    "airbnb",
    "uber",
    "marketplace",
    "social network",
    "platform",
    "chat",
    "payments",
    "subscription",
    "multi user",
    "multi-user",
    "admin dashboard",
    "reviews",
    "advanced search"
  ];
  const isOversized = oversizedTerms.some((term) => text.includes(term));

  if (text.includes("airbnb") && text.includes("tutor")) {
    return {
      isOversized: true,
      features: ["5 sample tutor cards", "subject filter", "booking request form"],
      screens: ["tutor directory", "tutor detail", "request confirmation"],
      exclusions: ["tutor dashboards", "student accounts", "chat", "reviews", "advanced search"],
      message: "That sounds like a large marketplace. The tiny version should be a simple tutor directory with sample tutors, subject filters, and a booking request form."
    };
  }

  if (isOversized) {
    return {
      isOversized: true,
      features: ["sample cards or rows", "one simple filter", "request form or success action"],
      screens: ["browse page", "details view", "request confirmation"],
      exclusions: ["multi-user roles", "admin dashboards", "chat", "reviews", "advanced search"],
      message: "The original idea has platform-sized pieces. The tiny version keeps one user type, one main action, and no complex backend."
    };
  }

  return {
    isOversized: false,
    features: null,
    screens: null,
    exclusions: [],
    message: ""
  };
}

function splitFeatures(features, fallbackFeatures, appType) {
  const riskyTerms = ["login", "payment", "database", "integration", "admin", "account", "auth", "chat", "review"];
  const movedLater = [];
  const kept = [];

  (features || []).forEach((feature) => {
    const lower = feature.toLowerCase();
    const risky = riskyTerms.some((term) => lower.includes(term));
    const allowedDashboard = appType === "form_dashboard" && lower.includes("dashboard");
    if (risky && !allowedDashboard) {
      movedLater.push(feature);
    } else {
      kept.push(feature);
    }
  });

  const fallback = fallbackFeatures.filter((feature) => !kept.includes(feature));
  return {
    kept: [...kept, ...fallback].slice(0, 3),
    movedLater
  };
}

function buildPromptContext(intent, tiny, analysis) {
  return {
    appName: tiny.appName,
    idea: intent.idea || tiny.appName,
    template: tiny.template.label,
    audience: tiny.audience,
    action: tiny.action,
    features: tiny.features,
    screens: tiny.screens,
    excluded: tiny.excludedFromV1,
    style: tiny.style,
    references: intent.references || [],
    startingPoint: startingPointLabels[intent.startingPoint] || "idea only",
    comfort: comfortLabels[intent.comfortLevel] || "beginner",
    summary: tiny.summary,
    coachStrategy: analysis.strategy,
    riskMap: analysis.risks,
    learning: analysis.learning
  };
}

function formatCoachGuardrails(context) {
  return `Coach guardrails:
- ${context.coachStrategy.join("\n- ")}

Likely traps to avoid:
- ${context.riskMap.map((risk) => `${risk.title}: ${risk.fix}`).join("\n- ")}`;
}

function buildLovablePrompt(context) {
  return `I want to build a tiny first version of this app in Lovable.

App: ${context.appName}
Plain-English summary: ${context.summary}

${formatCoachGuardrails(context)}

Build the frontend first using mock data. Do not add login, payments, a real database, third-party integrations, or a complex backend yet.

Create only these screens:
- ${context.screens.join("\n- ")}

Include only these features:
- ${context.features.join("\n- ")}

Intentionally exclude from v1:
- ${context.excluded.join("\n- ")}

Style: ${context.style}
Reference notes: ${context.references.length ? context.references.join(", ") : "none"}

Build this as a small testable chunk. After building, tell me exactly what I should click or check manually. If anything is unclear, ask only the minimum questions needed to keep this tiny first version simple.`;
}

function buildCodexPrompt(context) {
  return `Create a small, runnable web app for this tiny first version.

App: ${context.appName}
Plain-English summary: ${context.summary}

${formatCoachGuardrails(context)}

Use the simplest stack available in this workspace. If there is no existing project, create a simple static HTML/CSS/JavaScript app that runs locally in a browser.

Scope rules:
- One user type: ${context.audience}
- One main action: ${context.action}
- Three screens max: ${context.screens.join(", ")}
- Use mock/sample data where needed.
- Do not add ${context.excluded.join(", ")}.

Must include:
- ${context.features.join("\n- ")}

Style: ${context.style}

After building, list changed files, explain how to run it, and give manual test steps. Keep explanations beginner-friendly.`;
}

function buildClaudePrompt(context) {
  return `You are in a project folder. First inspect the project and explain the structure in beginner-friendly language.

Goal: build a tiny first version of ${context.appName}.
Summary: ${context.summary}

${formatCoachGuardrails(context)}

Before modifying files, propose a small implementation plan and wait for my approval.

The approved tiny v1 should follow these rules:
- One user type: ${context.audience}
- One main action: ${context.action}
- Three screens max: ${context.screens.join(", ")}
- Use mock/sample data where needed.
- Do not add ${context.excluded.join(", ")}.

Must include:
- ${context.features.join("\n- ")}

Style: ${context.style}

When I approve, make the smallest safe changes, then explain how to run and manually test the app.`;
}

function buildGenericPrompt(context) {
  return `Create a simple tiny web app.

App: ${context.appName}
What it should do: ${context.summary}

${formatCoachGuardrails(context)}

Make only these screens:
- ${context.screens.join("\n- ")}

Make only these features:
- ${context.features.join("\n- ")}

Do not build these yet:
- ${context.excluded.join("\n- ")}

Use placeholder/sample data. Keep the words clear, the layout mobile-friendly, and the design ${context.style}. After creating it, tell me what I should click to check that it works.`;
}

function buildDoNotBuildYetPrompt(context) {
  return `Before building, restate the app in simple language, list the screens, list the features you will include, list what you will intentionally exclude from v1, and wait for my approval.

Use this tiny v1 scope:
${context.summary}`;
}

function buildNextStepGuide(tiny) {
  return [
    `The tool may ask a clarification question, generate a plan, start building, show files, show a preview, or produce an error.`,
    `If it asks a question, use the Stuck tab and copy "The tool asked me a question."`,
    `If it starts adding ${tiny.excludedFromV1.slice(0, 3).join(", ")}, use the Stuck tab and copy "The app is too complex."`,
    `Once the preview appears, test the main action: ${tiny.action}.`,
    "Stop when the definition of done is met. Extra prompting can make the first version worse."
  ];
}

function buildDefinitionOfDone(template, features) {
  const featureChecks = features.slice(0, 2).map((feature) => `The app includes ${feature}.`);
  return uniqueList([...template.done, ...featureChecks]).slice(0, 7);
}

function buildQaChecklist(tiny) {
  return [
    "Open the app preview or local page.",
    "Check that the first screen explains the app clearly.",
    `Try the main action: ${tiny.action}.`,
    "Use one realistic example input.",
    "Check mobile width if the tool has a preview toggle.",
    "Confirm there are no buttons that look clickable but do nothing.",
    `Confirm v1 did not add ${tiny.excludedFromV1.slice(0, 4).join(", ")}.`
  ];
}

function buildRescuePrompts(context) {
  return {
    asked_question: `Answer the clarification questions for me using the simplest beginner-safe choices. Keep the tiny v1 scope: ${context.summary}. Do not add advanced features, backend, login, payments, or integrations unless they are absolutely required.`,
    too_complex: `Simplify this app. Keep only the minimum version needed for a first working demo. Remove advanced features, login, payments, dashboards, integrations, and anything not needed for the main user action. Before making changes, tell me what you will remove and why.`,
    bad_design: `Improve only the visual design. Keep the same app structure and features. Make it ${context.style}, easy to scan, mobile-friendly, and polished. Do not add new features or change the main flow.`,
    app_broke: `Stop adding new features. First find what broke, explain it in simple language, and fix only that issue. After the fix, tell me exactly what to test to confirm the app works again.`,
    error_message: `I see an error message. Explain what it means in beginner-friendly language, identify the likely cause, and fix one error at a time. Do not redesign or add features while fixing it.`,
    dont_know_next: `Tell me the next one small action to take. Do not give me a long list. Use the current tiny v1 goal: ${context.summary}.`,
    changed_liked: `You changed something I liked. Restore the previous version of that part while keeping any fixes that are still needed. Before editing, tell me what you will restore and what you will keep.`,
    improve: `The first version works. Suggest three small improvements, then recommend only one to do next. Do not add login, payments, database, or complex backend yet.`
  };
}

function buildIterationPrompts(context) {
  return [
    `Make the copy clearer for ${context.audience}. Keep the same features and do not add new screens.`,
    `Improve the mobile layout. Keep the same content and main action.`,
    `Review this tiny v1 against the definition of done and list only the gaps.`,
    `Make the main action easier to find. Do not add new functionality.`
  ];
}

function buildAdvancedPrompts(context) {
  return [
    {
      title: "Add real data later",
      text: `The first version works. Propose the smallest safe way to replace mock data with real saved data. Explain the tradeoffs first and wait for my approval before changing anything.`
    },
    {
      title: "Prepare to publish",
      text: `Review this app for anything that would confuse a first visitor. Fix broken links, fake buttons, unclear labels, and mobile layout issues. Do not add new features.`
    },
    {
      title: "Add one feature safely",
      text: `I want to add one feature to ${context.appName}. First ask me what feature matters most, then propose the smallest testable version before building.`
    },
    {
      title: "Turn the app into a clearer demo",
      text: `Polish this as a demo for a first-time user. Keep the tiny v1 scope, improve labels and empty states, and add sample content that makes the app feel real.`
    }
  ];
}

function renderOutput(pack) {
  document.querySelector("#outputTitle").textContent = pack.title;
  document.querySelector("#selectedToolLabel").textContent = `Paste into ${toolLabels[pack.selectedTool]}`;
  document.querySelector("#firstPromptText").textContent = pack.firstPrompt;
  document.querySelector("#doNotBuildYetText").textContent = pack.doNotBuildYetPrompt;

  const summaryBand = document.querySelector("#summaryBand");
  summaryBand.replaceChildren();
  const summary = document.createElement("p");
  summary.textContent = pack.tinyV1Summary;
  const excluded = document.createElement("p");
  excluded.textContent = `Save for later: ${joinList(pack.excludedFromV1)}.`;
  summaryBand.append(summary, excluded);

  renderList("#nextStepGuide", pack.nextStepGuide);
  renderList("#definitionOfDone", pack.definitionOfDone);
  renderList("#qaChecklist", pack.qaChecklist);
  renderQuickRescues(pack.rescuePrompts);
  renderRescuePrompts(pack.rescuePrompts);
  renderAdvancedPrompts(pack.advancedPrompts);
  renderToolPrompts(pack.toolSpecificPrompts);
  renderList("#coachStrategyList", pack.coachStrategy);
  renderRiskMap(pack.riskMap);
  renderList("#learningList", pack.learning);
}

function renderList(selector, items) {
  const list = document.querySelector(selector);
  list.replaceChildren();
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  });
}

function renderRiskMap(risks) {
  const target = document.querySelector("#riskMapList");
  target.replaceChildren();

  risks.forEach((risk) => {
    const card = document.createElement("article");
    card.className = "risk-card";
    const title = document.createElement("strong");
    title.textContent = risk.title;
    const detail = document.createElement("span");
    detail.textContent = risk.detail;
    const fix = document.createElement("span");
    fix.textContent = `Coach move: ${risk.fix}`;
    card.append(title, detail, fix);
    target.append(card);
  });
}

function renderRescuePrompts(prompts) {
  const grid = document.querySelector("#rescueGrid");
  grid.replaceChildren();

  rescueDefinitions.forEach((definition) => {
    const id = `rescue-${definition.key}`;
    const card = document.createElement("article");
    card.className = "rescue-card";

    const title = document.createElement("h3");
    title.textContent = definition.title;
    const description = document.createElement("span");
    description.textContent = definition.description;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.dataset.copyTarget = id;
    copy.innerHTML = `<svg class="icon"><use href="#icon-copy"></use></svg>Copy`;
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "View paste";
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.id = id;
    code.textContent = prompts[definition.key];
    pre.append(code);
    details.append(summary, pre);

    card.append(title, description, copy, details);
    grid.append(card);
  });
}

function renderQuickRescues(prompts) {
  const grid = document.querySelector("#quickRescueGrid");
  grid.replaceChildren();

  [
    ["asked_question", "If it asks you a question"],
    ["too_complex", "If the result is too complicated"],
    ["app_broke", "If something breaks"]
  ].forEach(([key, title]) => {
    const definition = rescueDefinitions.find((item) => item.key === key);
    const id = `quick-rescue-${key}`;
    const card = document.createElement("article");
    card.className = "quick-rescue-card";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const description = document.createElement("p");
    description.textContent = definition ? definition.description : "Use this to get unstuck.";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.dataset.copyTarget = id;
    copy.innerHTML = `<svg class="icon"><use href="#icon-copy"></use></svg>Copy`;
    const hidden = document.createElement("code");
    hidden.id = id;
    hidden.className = "hidden";
    hidden.textContent = prompts[key];
    card.append(heading, description, copy, hidden);
    grid.append(card);
  });
}

function renderAdvancedPrompts(prompts) {
  const target = document.querySelector("#advancedPrompts");
  target.replaceChildren();

  prompts.forEach((prompt, index) => {
    const id = `advanced-${index}`;
    const item = document.createElement("div");
    item.className = "advanced-item";
    const heading = document.createElement("div");
    heading.className = "section-heading slim";
    heading.innerHTML = `<strong>${escapeHtml(prompt.title)}</strong>`;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.dataset.copyTarget = id;
    copy.innerHTML = `<svg class="icon"><use href="#icon-copy"></use></svg>Copy`;
    heading.append(copy);
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.id = id;
    code.textContent = prompt.text;
    pre.append(code);
    item.append(heading, pre);
    target.append(item);
  });
}

function renderToolPrompts(prompts) {
  const target = document.querySelector("#toolPromptList");
  target.replaceChildren();

  Object.entries(prompts).forEach(([tool, prompt]) => {
    const id = `tool-prompt-${tool}`;
    const wrapper = document.createElement("div");
    wrapper.className = "tool-prompt";
    const header = document.createElement("header");
    const title = document.createElement("strong");
    title.textContent = toolLabels[tool];
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-button";
    copy.dataset.copyTarget = id;
    copy.innerHTML = `<svg class="icon"><use href="#icon-copy"></use></svg>Copy`;
    header.append(title, copy);
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.id = id;
    code.textContent = prompt;
    pre.append(code);
    wrapper.append(header, pre);
    target.append(wrapper);
  });
}

function calculateConfidence(intent) {
  const featureCount = (intent.mustHaveFeatures || []).length;
  const tool = intent.toolChoice || "unknown";
  const items = [
    {
      label: "Clear user",
      status: intent.audience ? "Good" : "Missing",
      score: intent.audience ? 1 : 0
    },
    {
      label: "Clear app type",
      status: intent.appType && intent.appType !== "not_sure" ? "Good" : "Okay",
      score: intent.appType && intent.appType !== "not_sure" ? 1 : 0.65
    },
    {
      label: "Features",
      status: featureCount === 0 ? "Missing" : featureCount <= 3 ? "Good" : "Too many",
      score: featureCount === 0 ? 0 : featureCount <= 3 ? 1 : 0.45
    },
    {
      label: "Style",
      status: intent.stylePreference ? "Good" : "Optional",
      score: intent.stylePreference ? 1 : 0.65
    },
    {
      label: "Tool choice",
      status: tool === "unknown" ? "Recommended" : "Good",
      score: tool === "unknown" ? 0.75 : 1
    }
  ];
  const score = items.reduce((sum, item) => sum + item.score, 0);
  const percent = Math.round((score / items.length) * 100);
  const message = percent >= 80 ? "Ready enough. Keep it small." : "You can continue, but one more detail will help.";
  return { items, percent, message };
}

function recommendTool(intent) {
  if (intent.toolChoice && intent.toolChoice !== "unknown") {
    return intent.toolChoice;
  }
  if (intent.startingPoint === "has_code") {
    return intent.comfortLevel === "beginner" ? "claude" : "codex";
  }
  if (intent.startingPoint === "stuck_after_trying") {
    return "lovable";
  }
  if (intent.comfortLevel === "technical") {
    return "codex";
  }
  return "lovable";
}

function getToolReason(intent, recommendation) {
  if (intent.toolChoice && intent.toolChoice !== "unknown") {
    return "The generated first paste will be tuned for that tool.";
  }
  if (recommendation === "lovable") {
    return "It is the simplest visual path when you are starting from an idea or are unsure.";
  }
  if (recommendation === "claude") {
    return "It can inspect an existing project first and explain what it finds before editing.";
  }
  if (recommendation === "codex") {
    return "It is a strong fit when you are comfortable with a runnable code project.";
  }
  return "This keeps the language plain for a browser-based AI builder.";
}

function getTemplate(key) {
  return templates[key] || templates.not_sure;
}

function getSelectedValue(groupName) {
  const selected = document.querySelector(`[data-choice-group="${groupName}"] .is-selected[data-value]`);
  return selected ? selected.dataset.value : "";
}

function getSelectedTemplate() {
  const selected = document.querySelector("[data-template].is-selected");
  return selected ? selected.dataset.template : "not_sure";
}

function setChoice(groupName, value) {
  const group = document.querySelector(`[data-choice-group="${groupName}"]`);
  if (!group) return;
  group.querySelectorAll("[data-value]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.value === value);
  });
}

function setSelectedTemplate(value) {
  document.querySelectorAll("[data-template]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.template === value);
  });
}

function parseList(value) {
  return (value || "")
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function uniqueList(items) {
  const seen = new Set();
  const result = [];
  items.filter(Boolean).forEach((item) => {
    const key = item.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(item);
  });
  return result;
}

function joinList(items) {
  const clean = uniqueList(items || []);
  if (clean.length === 0) return "nothing extra";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(", ")}, and ${clean[clean.length - 1]}`;
}

function deriveAppName(intent, template, oversize) {
  const text = (intent.idea || "").toLowerCase();
  if (text.includes("airbnb") && text.includes("tutor")) return "Tutor Directory Starter";
  if (text.includes("yoga")) return "Yoga Booking Starter";
  if (text.includes("baby")) return "Baby Expense Starter";
  if (text.includes("budget")) return "Budget Calculator Starter";
  if (text.includes("meal")) return "Meal Planner Starter";
  if (oversize.isOversized && template.label === "Directory") return "Simple Directory Starter";
  return `${template.label} Starter`;
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function restoreState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state = {
      ...getDefaultState(),
      ...parsed,
      intent: {
        ...getDefaultState().intent,
        ...(parsed.intent || {})
      }
    };
  } catch {
    state = getDefaultState();
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function showCopied(button) {
  const original = button.innerHTML;
  button.innerHTML = `<svg class="icon"><use href="#icon-check"></use></svg>Copied`;
  window.setTimeout(() => {
    button.innerHTML = original;
  }, 1200);
}

function runPromptDoctor() {
  const input = document.querySelector("#doctorInput").value.trim();
  const result = diagnosePromptProblem(input, latestPromptPack || generatePromptPack(state.intent));
  const target = document.querySelector("#doctorResult");
  target.classList.remove("hidden");
  target.innerHTML = "";

  const title = document.createElement("h3");
  title.textContent = result.title;
  const reason = document.createElement("p");
  reason.textContent = result.reason;
  const action = document.createElement("p");
  action.textContent = result.action;
  const heading = document.createElement("div");
  heading.className = "section-heading slim";
  heading.innerHTML = "<strong>Paste this next</strong>";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "copy-button";
  copy.dataset.copyTarget = "doctorPaste";
  copy.innerHTML = `<svg class="icon"><use href="#icon-copy"></use></svg>Copy`;
  heading.append(copy);
  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.id = "doctorPaste";
  code.textContent = result.paste;
  pre.append(code);
  target.append(title, reason, action, heading, pre);
}

function diagnosePromptProblem(input, pack) {
  const text = input.toLowerCase();
  const fallback = pack.rescuePrompts.dont_know_next;

  if (!text) {
    return {
      title: "I need the confusing bit",
      reason: "Prompt Doctor works best when you paste the exact question, error, or draft prompt.",
      action: "For now, ask the AI builder for only one next action.",
      paste: fallback
    };
  }

  if (containsAny(text, ["database", "supabase", "firebase", "sql", "schema", "table", "backend", "server"])) {
    return {
      title: "The tool is pulling you into backend setup",
      reason: "That usually happens when the first prompt leaves room for real data too early.",
      action: "Push backend work later and get the visible mock-data version working first.",
      paste: `Pause backend setup. Build the frontend first with mock data only. Keep the current tiny v1 scope: ${pack.tinyV1Summary}. Do not add database tables, authentication, server code, integrations, or deployment steps yet. After the frontend works, tell me what I should click to test it.`
    };
  }

  if (containsAny(text, ["auth", "login", "sign in", "sign up", "account", "permission"])) {
    return {
      title: "The tool is adding accounts too early",
      reason: "Login is almost never needed for the first visible demo.",
      action: "Replace accounts with a simple form or sample user state.",
      paste: `Remove login, sign up, authentication, and account setup from this first version. Use a simple sample user or mock state if needed. Keep only the main user action from this tiny v1: ${pack.tinyV1Summary}. Before editing, tell me what auth-related pieces you will remove.`
    };
  }

  if (containsAny(text, ["stripe", "payment", "checkout", "subscription", "billing"])) {
    return {
      title: "The tool is starting payment work",
      reason: "Payments create setup, accounts, and compliance decisions before the app proves its basic flow.",
      action: "Use a fake success state instead of a real payment flow.",
      paste: `Do not implement real payments yet. Replace payment, checkout, billing, and subscription work with a simple demo button that shows a success message. Keep the first version focused on this tiny v1: ${pack.tinyV1Summary}.`
    };
  }

  if (containsAny(text, ["error", "failed", "module not found", "cannot find", "undefined", "crash", "blank", "not working"])) {
    return {
      title: "This is a repair moment, not a feature moment",
      reason: "When an app breaks, adding more instructions usually makes it worse.",
      action: "Ask the tool to fix one issue and then give a manual test.",
      paste: pack.rescuePrompts.error_message
    };
  }

  if (containsAny(text, ["which", "what should", "choose", "clarify", "question", "?"])) {
    return {
      title: "The tool needs a beginner-safe default",
      reason: "The user should not have to decide technical details before seeing the first demo.",
      action: "Let the AI answer its own question with the smallest safe choice.",
      paste: pack.rescuePrompts.asked_question
    };
  }

  if (containsAny(text, ["too many", "complex", "complicated", "dashboard", "admin", "roles", "marketplace"])) {
    return {
      title: "The scope is expanding",
      reason: "The first version should be one user, one main action, and three screens max.",
      action: "Shrink back to the tiny demo.",
      paste: pack.rescuePrompts.too_complex
    };
  }

  if (containsAny(text, ["ugly", "bad design", "looks bad", "messy", "polish", "layout"])) {
    return {
      title: "This is a design-only pass",
      reason: "The safest design fix changes visuals without changing the app behavior.",
      action: "Ask for visual polish only.",
      paste: pack.rescuePrompts.bad_design
    };
  }

  return {
    title: "Use the next-small-step recovery",
    reason: "I do not see a specific technical trap, so the safest move is to ask for one next action.",
    action: "Keep the tool from giving a long confusing list.",
    paste: fallback
  };
}

function containsAny(text, terms) {
  return terms.some((term) => text.includes(term));
}

function saveFeedback() {
  const feedback = {
    createdAt: new Date().toISOString(),
    idea: state.intent.idea,
    tool: document.querySelector("#feedbackTool").value,
    worked: document.querySelector("#feedbackWorked").value,
    knewNextPaste: document.querySelector("#feedbackNext").value,
    complexity: document.querySelector("#feedbackComplexity").value,
    stuck: document.querySelector("#feedbackStuck").value.trim(),
    wouldReuse: document.querySelector("#feedbackReuse").checked
  };

  const existing = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || "[]");
  existing.push(feedback);
  localStorage.setItem(FEEDBACK_KEY, JSON.stringify(existing));
  document.querySelector("#feedbackStatus").textContent = "Feedback saved in this browser.";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

init();
