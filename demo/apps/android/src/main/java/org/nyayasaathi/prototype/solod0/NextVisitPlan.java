package org.nyayasaathi.prototype.solod0;

import java.util.ArrayList;
import java.util.List;

/** Readable, bounded composition of existing user timeline notes; no new vault schema. */
final class NextVisitPlan {
    static final int[] LIMITS = {160, 140, 120, 100, 160};
    private static final String HEADER = "Next visit / अगली मुलाकात [v1]\n"
        + "User note, not verified / आपकी नोट, सत्यापित नहीं\n";
    private static final String[] KEYS = {"Step / कदम: ", "Bring / साथ लाएँ: ",
        "Ask / सवाल: ", "When or source / समय या स्रोत: ", "Result / नतीजा: "};
    private static final String STATUS = "Status / स्थिति: ";

    enum Outcome {
        PLANNED("Planned / योजना"), COMPLETED("Completed / पूरा हुआ"),
        RETURN("Return needed / फिर जाना है"), REDIRECTED("Redirected / दूसरी जगह भेजा गया"),
        NO_RESPONSE("No response / जवाब नहीं मिला"), UNSURE("Unsure / निश्चित नहीं");
        final String label;
        Outcome(String label) { this.label = label; }
    }

    final String step, preparation, questions, timing, result;
    final Outcome outcome;

    NextVisitPlan(String step, String preparation, String questions, String timing,
                  Outcome outcome, String result) {
        this.step = clean(step, LIMITS[0]);
        this.preparation = clean(preparation, LIMITS[1]);
        this.questions = clean(questions, LIMITS[2]);
        this.timing = clean(timing, LIMITS[3]);
        this.result = clean(result, LIMITS[4]);
        if (this.step.isEmpty() || outcome == null) throw new IllegalArgumentException("missing step");
        this.outcome = outcome;
        if (encode().length() > IncidentTimelineEvent.MAX_TEXT_LENGTH)
            throw new IllegalArgumentException("follow-up too long");
    }

    String[] fields() { return new String[] {step, preparation, questions, timing, result}; }

    String encode() {
        StringBuilder text = new StringBuilder(HEADER);
        String[] values = fields();
        for (int i = 0; i < values.length; i++) text.append(KEYS[i]).append(values[i]).append('\n');
        return text.append(STATUS).append(outcome.label).toString();
    }

    static NextVisitPlan parse(String text) {
        if (text == null || !text.startsWith(HEADER)) return null;
        String[] lines = text.substring(HEADER.length()).split("\n", -1);
        if (lines.length != KEYS.length + 1) return null;
        String[] values = new String[KEYS.length];
        for (int i = 0; i < KEYS.length; i++) {
            if (!lines[i].startsWith(KEYS[i])) return null;
            values[i] = lines[i].substring(KEYS[i].length());
        }
        for (Outcome outcome : Outcome.values()) {
            if (!(STATUS + outcome.label).equals(lines[KEYS.length])) continue;
            try {
                NextVisitPlan plan = new NextVisitPlan(values[0], values[1], values[2], values[3], outcome, values[4]);
                return plan.encode().equals(text) ? plan : null;
            } catch (IllegalArgumentException invalid) { return null; }
        }
        return null;
    }

    static List<IncidentTimelineEvent> history(IncidentNote note) {
        List<IncidentTimelineEvent> entries = new ArrayList<>();
        for (IncidentTimelineEvent event : note.timelineEvents)
            if (parse(event.text) != null) entries.add(event);
        return entries;
    }

    static NextVisitPlan latest(IncidentNote note) {
        List<IncidentTimelineEvent> entries = history(note);
        return entries.isEmpty() ? null : parse(entries.get(entries.size() - 1).text);
    }

    /** Preserve every prior row. The caller atomically replaces the expected note. */
    static IncidentNote append(IncidentNote note, IncidentTimelineEvent snapshot) {
        if (note == null || note.isActive() || snapshot == null || parse(snapshot.text) == null)
            throw new IllegalArgumentException("invalid follow-up snapshot");
        for (IncidentTimelineEvent existing : note.timelineEvents) {
            if (!existing.id.equals(snapshot.id)) continue;
            if (!existing.sameContent(snapshot)) throw new IllegalArgumentException("snapshot id conflict");
            return note;
        }
        NextVisitPlan latest = latest(note);
        if (latest != null && latest.encode().equals(snapshot.text)) return note;
        if (note.timelineEvents.size() >= IncidentNote.MAX_TIMELINE_EVENTS)
            throw new IllegalArgumentException("timeline full");
        List<IncidentTimelineEvent> events = new ArrayList<>(note.timelineEvents);
        events.add(snapshot);
        return note.withTimelineEvents(events);
    }

    private static String clean(String value, int limit) {
        if (value == null) throw new IllegalArgumentException("missing field");
        String text = value.replace('\r', ' ').replace('\n', ' ').replace('\t', ' ')
            .replace('\u2028', ' ').replace('\u2029', ' ').trim();
        if (text.length() > limit) throw new IllegalArgumentException("field too long");
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (Character.isISOControl(c) || (c >= '\u202a' && c <= '\u202e')
                || (c >= '\u2066' && c <= '\u2069'))
                throw new IllegalArgumentException("control character");
        }
        return text;
    }
}
