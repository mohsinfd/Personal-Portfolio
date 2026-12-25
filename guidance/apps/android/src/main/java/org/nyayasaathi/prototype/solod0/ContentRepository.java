package org.nyayasaathi.prototype.solod0;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class ContentRepository {
    private static final String CONTENT_FILE = "private-demo-content.json";

    private ContentRepository() {
    }

    static ContentPack load(Context context) throws ContentException {
        try {
            JSONObject root = readAsset(context, CONTENT_FILE);
            JSONArray claimValues = root.getJSONArray("claims");
            List<Claim> claims = new ArrayList<>();
            Set<String> knownClaimIds = new LinkedHashSet<>();
            for (int index = 0; index < claimValues.length(); index += 1) {
                Claim claim = Claim.fromJson(claimValues.getJSONObject(index));
                if (!knownClaimIds.add(claim.claimId)) {
                    throw new JSONException("Duplicate source claim");
                }
                claims.add(claim);
            }

            JSONArray resultValues = root.getJSONArray("encounter_results");
            Map<String, EncounterResult> encounterResults = new LinkedHashMap<>();
            for (int index = 0; index < resultValues.length(); index += 1) {
                EncounterResult result =
                    EncounterResult.fromJson(resultValues.getJSONObject(index));
                if (result.sourceClaimIds.isEmpty()) {
                    throw new JSONException("Encounter result has no official source");
                }
                for (String claimId : result.sourceClaimIds) {
                    if (!knownClaimIds.contains(claimId)) {
                        throw new JSONException("Encounter result has an unknown source");
                    }
                }
                addUnique(encounterResults, result);
            }
            return new ContentPack(
                root.getString("content_status"),
                Instant.parse(root.getString("review_due_at")),
                claims,
                encounterResults
            );
        } catch (IOException | JSONException | RuntimeException exception) {
            throw new ContentException();
        }
    }

    private static JSONObject readAsset(Context context, String filename)
        throws IOException, JSONException {
        try (InputStream input = context.getAssets().open(filename);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            return new JSONObject(output.toString(StandardCharsets.UTF_8.name()));
        }
    }

    private static void addUnique(
        Map<String, EncounterResult> encounterResults,
        EncounterResult result
    ) throws JSONException {
        if (encounterResults.containsKey(result.scenario)) {
            throw new JSONException("Duplicate encounter scenario");
        }
        encounterResults.put(result.scenario, result);
    }

    private static String bulletList(List<String> values) {
        StringBuilder result = new StringBuilder();
        for (String value : values) {
            if (result.length() > 0) {
                result.append("\n\n");
            }
            result.append("• ").append(value);
        }
        return result.toString();
    }

    static final class ContentPack {
        final String contentStatus;
        final Instant reviewDueAt;
        final List<Claim> claims;
        final Map<String, EncounterResult> encounterResults;

        ContentPack(
            String contentStatus,
            Instant reviewDueAt,
            List<Claim> claims,
            Map<String, EncounterResult> encounterResults
        ) {
            this.contentStatus = contentStatus;
            this.reviewDueAt = reviewDueAt;
            this.claims = claims;
            this.encounterResults = encounterResults;
        }

        EncounterResult encounterResultFor(String scenario) {
            return encounterResults.get(scenario);
        }

        String joinSources(List<String> claimIds) {
            List<String> values = new ArrayList<>();
            for (Claim claim : claimsForIds(claimIds)) {
                values.add(
                    claim.sourceTitle + " — " + claim.provision + "\n" + claim.officialUrl
                );
            }
            return bulletList(values);
        }

        String latestSourceCheck(List<String> claimIds) {
            String latest = "";
            for (Claim claim : claimsForIds(claimIds)) {
                if (claim.contentVerifiedAt.compareTo(latest) > 0) {
                    latest = claim.contentVerifiedAt;
                }
            }
            return latest.length() >= 10 ? latest.substring(0, 10) : latest;
        }

        boolean isStale(Instant now) {
            return !now.isBefore(reviewDueAt);
        }

        private List<Claim> claimsForIds(List<String> claimIds) {
            Set<String> wanted = new LinkedHashSet<>(claimIds);
            List<Claim> matches = new ArrayList<>();
            for (Claim claim : claims) {
                if (wanted.contains(claim.claimId)) {
                    matches.add(claim);
                }
            }
            return matches;
        }
    }

    static final class LocalizedText {
        final String english;
        final String hindi;

        LocalizedText(String english, String hindi) {
            this.english = english;
            this.hindi = hindi;
        }

        String text(String language) {
            return "hi".equals(language) ? hindi : english;
        }

        static LocalizedText fromJson(JSONObject value) throws JSONException {
            return new LocalizedText(value.getString("en"), value.getString("hi"));
        }
    }

    static final class EncounterResult {
        final String scenario;
        final String family;
        final LocalizedText title;
        final LocalizedText sayThis;
        final LocalizedText doNow;
        final LocalizedText avoid;
        final LocalizedText knowLimit;
        final LocalizedText sourceStatus;
        final List<String> sourceClaimIds;

        EncounterResult(
            String scenario,
            String family,
            LocalizedText title,
            LocalizedText sayThis,
            LocalizedText doNow,
            LocalizedText avoid,
            LocalizedText knowLimit,
            LocalizedText sourceStatus,
            List<String> sourceClaimIds
        ) {
            this.scenario = scenario;
            this.family = family;
            this.title = title;
            this.sayThis = sayThis;
            this.doNow = doNow;
            this.avoid = avoid;
            this.knowLimit = knowLimit;
            this.sourceStatus = sourceStatus;
            this.sourceClaimIds = sourceClaimIds;
        }

        static EncounterResult fromJson(JSONObject value) throws JSONException {
            return new EncounterResult(
                value.getString("scenario"),
                value.optString("family", ""),
                value.has("title")
                    ? LocalizedText.fromJson(value.getJSONObject("title"))
                    : null,
                LocalizedText.fromJson(value.getJSONObject("say_this")),
                LocalizedText.fromJson(value.getJSONObject("do_now")),
                LocalizedText.fromJson(value.getJSONObject("avoid")),
                LocalizedText.fromJson(value.getJSONObject("know_limit")),
                value.has("source_status")
                    ? LocalizedText.fromJson(value.getJSONObject("source_status"))
                    : null,
                stringList(value.getJSONArray("source_claim_ids"))
            );
        }
    }

    static final class Claim {
        final String claimId;
        final String scenario;
        final String sourceTitle;
        final String officialUrl;
        final String provision;
        final String contentVerifiedAt;

        Claim(
            String claimId,
            String scenario,
            String sourceTitle,
            String officialUrl,
            String provision,
            String contentVerifiedAt
        ) {
            this.claimId = claimId;
            this.scenario = scenario;
            this.sourceTitle = sourceTitle;
            this.officialUrl = officialUrl;
            this.provision = provision;
            this.contentVerifiedAt = contentVerifiedAt;
        }

        static Claim fromJson(JSONObject value) throws JSONException {
            return new Claim(
                value.getString("claim_id"),
                value.getString("scenario"),
                value.getString("source_title"),
                value.getString("official_url"),
                value.getString("provision"),
                value.getString("content_verified_at")
            );
        }
    }

    private static List<String> stringList(JSONArray values) throws JSONException {
        List<String> result = new ArrayList<>();
        for (int index = 0; index < values.length(); index += 1) {
            result.add(values.getString(index));
        }
        return result;
    }

    static final class ContentException extends Exception {
        private static final long serialVersionUID = 1L;
    }
}
