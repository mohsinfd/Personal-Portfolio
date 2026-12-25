package org.nyayasaathi.prototype.solod0;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

final class CoverageMatcher {
    private static final String CONTENT_FILE = "private-demo-content.json";
    private static volatile List<Card> cachedCards;

    private CoverageMatcher() {
    }

    static String match(Context context, String description) {
        String query = normalize(description);
        if (query.isEmpty()) {
            return null;
        }

        Card bestCard = null;
        int bestScore = 0;
        boolean ambiguous = false;
        for (Card card : cards(context)) {
            int bestCardScore = searchScore(
                query,
                normalize(card.title.text(LanguageController.currentCode()))
            );
            for (String alias : card.aliases) {
                bestCardScore = Math.max(
                    bestCardScore,
                    searchScore(query, normalize(alias))
                );
            }
            if (bestCardScore > bestScore) {
                bestScore = bestCardScore;
                bestCard = card;
                ambiguous = false;
            } else if (
                bestCardScore > 0 &&
                bestCardScore == bestScore &&
                bestCard != null &&
                !bestCard.scenario.equals(card.scenario)
            ) {
                ambiguous = true;
            }
        }
        return bestCard == null || ambiguous ? null : bestCard.scenario;
    }

    static boolean isCoverageScenario(Context context, String scenario) {
        if (scenario == null) {
            return false;
        }
        for (Card card : cards(context)) {
            if (card.scenario.equals(scenario)) {
                return true;
            }
        }
        return false;
    }

    static String title(Context context, String scenario) {
        for (Card card : cards(context)) {
            if (card.scenario.equals(scenario)) {
                return card.title.text(LanguageController.currentCode());
            }
        }
        return null;
    }

    static List<String> familyIds(Context context) {
        Set<String> families = new LinkedHashSet<>();
        for (Card card : cards(context)) {
            families.add(card.family);
        }
        return Collections.unmodifiableList(new ArrayList<>(families));
    }

    static List<Card> cardsForFamily(Context context, String family) {
        List<Card> matches = new ArrayList<>();
        for (Card card : cards(context)) {
            if (card.family.equals(family)) {
                matches.add(card);
            }
        }
        return Collections.unmodifiableList(matches);
    }

    static List<Card> searchCards(Context context, String description) {
        String query = normalize(description);
        if (query.isEmpty()) {
            return Collections.emptyList();
        }
        List<ScoredCard> matches = new ArrayList<>();
        for (Card card : cards(context)) {
            int bestScore = searchScore(query, normalize(card.title.text(
                LanguageController.currentCode()
            )));
            for (String alias : card.aliases) {
                bestScore = Math.max(bestScore, searchScore(query, normalize(alias)));
            }
            if (bestScore > 0) {
                matches.add(new ScoredCard(card, bestScore));
            }
        }
        matches.sort(
            Comparator.comparingInt((ScoredCard value) -> value.score)
                .reversed()
                .thenComparing(value -> value.card.scenario)
        );
        List<Card> cards = new ArrayList<>();
        for (ScoredCard match : matches) {
            cards.add(match.card);
        }
        return Collections.unmodifiableList(cards);
    }

    private static int searchScore(String query, String candidate) {
        if (candidate.isEmpty()) {
            return 0;
        }
        if (query.equals(candidate)) {
            return 100000 + candidate.length();
        }
        if (candidate.contains(query)) {
            return 10000 + query.length();
        }
        if (query.contains(candidate)) {
            return 5000 + candidate.length();
        }
        int queryTokenCount = 0;
        int matchingTokens = 0;
        for (String token : query.split(" ")) {
            if (token.length() >= 3) {
                queryTokenCount += 1;
                if (candidate.contains(token)) {
                    matchingTokens += 1;
                }
            }
        }
        if (queryTokenCount > 1 && matchingTokens < 2) {
            return 0;
        }
        return matchingTokens * 100;
    }

    static List<Card> cards(Context context) {
        List<Card> existing = cachedCards;
        if (existing != null) {
            return existing;
        }
        synchronized (CoverageMatcher.class) {
            if (cachedCards == null) {
                cachedCards = Collections.unmodifiableList(loadCards(context));
            }
            return cachedCards;
        }
    }

    private static List<Card> loadCards(Context context) {
        List<Card> result = new ArrayList<>();
        try (InputStream input = context.getAssets().open(CONTENT_FILE);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            JSONObject root = new JSONObject(
                output.toString(StandardCharsets.UTF_8.name())
            );
            JSONArray values = root.getJSONArray("encounter_results");
            for (int index = 0; index < values.length(); index += 1) {
                JSONObject value = values.getJSONObject(index);
                List<String> aliases = new ArrayList<>();
                JSONObject aliasGroups = value.getJSONObject("aliases");
                appendStrings(aliases, aliasGroups.getJSONArray("en"));
                appendStrings(aliases, aliasGroups.getJSONArray("hi"));
                result.add(new Card(
                    value.getString("scenario"),
                    value.getString("family"),
                    ContentRepository.LocalizedText.fromJson(
                        value.getJSONObject("title")
                    ),
                    aliases
                ));
            }
        } catch (Exception ignored) {
            return Collections.emptyList();
        }
        return result;
    }

    private static void appendStrings(List<String> target, JSONArray values)
        throws Exception {
        for (int index = 0; index < values.length(); index += 1) {
            target.add(values.getString(index));
        }
    }

    private static String normalize(String value) {
        if (value == null) {
            return "";
        }
        String normalized = Normalizer.normalize(
            value.toLowerCase(Locale.ROOT),
            Normalizer.Form.NFC
        );
        StringBuilder result = new StringBuilder();
        boolean previousSpace = true;
        for (int offset = 0; offset < normalized.length();) {
            int codePoint = normalized.codePointAt(offset);
            int type = Character.getType(codePoint);
            boolean kept = Character.isLetterOrDigit(codePoint) ||
                type == Character.NON_SPACING_MARK ||
                type == Character.COMBINING_SPACING_MARK;
            if (kept) {
                result.appendCodePoint(codePoint);
                previousSpace = false;
            } else if (!previousSpace) {
                result.append(' ');
                previousSpace = true;
            }
            offset += Character.charCount(codePoint);
        }
        return result.toString().trim();
    }

    static final class Card {
        final String scenario;
        final String family;
        final ContentRepository.LocalizedText title;
        final List<String> aliases;

        Card(
            String scenario,
            String family,
            ContentRepository.LocalizedText title,
            List<String> aliases
        ) {
            this.scenario = scenario;
            this.family = family;
            this.title = title;
            this.aliases = Collections.unmodifiableList(aliases);
        }
    }

    private static final class ScoredCard {
        final Card card;
        final int score;

        ScoredCard(Card card, int score) {
            this.card = card;
            this.score = score;
        }
    }
}
