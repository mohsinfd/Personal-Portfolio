if (process.env.APP_RUNTIME_MODE === "production" || process.env.VERCEL_ENV === "production") {
  await import("./preflight-prod.mjs");
} else {
  console.log("SkinSherpa local/demo build: production preflight skipped.");
}
