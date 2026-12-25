package org.nyayasaathi.prototype.solod0;

import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;

/** Runs actual production classes in a separate synthetic-only Android UID. */
public final class NextVisitAndroidTest extends android.app.Activity {
    private int checks;
    @Override public void onCreate(android.os.Bundle state) {
        super.onCreate(state);
        new Thread(() -> {
            String result;
            try { test(); result = "PASS NEXT_VISIT_ANDROID_ASSERTIONS=" + checks; }
            catch (Throwable failure) { result = "FAIL " + failure.getClass().getSimpleName() + ": " + failure.getMessage(); }
            try (FileOutputStream output = new FileOutputStream(new File(getExternalFilesDir(null), "result.txt"))) {
                output.write(result.getBytes(StandardCharsets.UTF_8));
            } catch (Exception ignored) {}
            runOnUiThread(this::finish);
        }).start();
    }
    private void check(boolean value, String label) {
        if (!value) throw new AssertionError(label);
        checks++;
    }
    private void invalid(Runnable action) {
        try { action.run(); throw new AssertionError("accepted invalid follow-up"); }
        catch (IllegalArgumentException expected) { checks++; }
    }
    private NextVisitPlan plan(String step, NextVisitPlan.Outcome outcome) {
        return new NextVisitPlan(step, "Synthetic copy", "Synthetic question?", "Date uncertain", outcome, "Synthetic result");
    }
    private IncidentTimelineEvent event(NextVisitPlan plan, long time) {
        return new IncidentTimelineEvent(UUID.randomUUID().toString(), time, time, time, plan.encode());
    }
    private String repeat(String character, int count) {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < count; i++) text.append(character);
        return text.toString();
    }
    private void test() throws Exception {
        for (NextVisitPlan.Outcome outcome : NextVisitPlan.Outcome.values()) {
            NextVisitPlan original = plan("Synthetic next step", outcome);
            check(NextVisitPlan.parse(original.encode()).encode().equals(original.encode()), "outcome roundtrip");
        }
        NextVisitPlan hindi = new NextVisitPlan("काल्पनिक अगला कदम", "दस्तावेज़", "क्या बाकी है?", "तारीख़ पक्की नहीं",
            NextVisitPlan.Outcome.RETURN, "काल्पनिक नतीजा");
        check(NextVisitPlan.parse(hindi.encode()).step.equals(hindi.step), "Hindi retained");
        check(plan("  Synthetic\nstep\t  ", NextVisitPlan.Outcome.PLANNED).step.equals("Synthetic step"), "multiline normalized");
        invalid(() -> plan("  ", NextVisitPlan.Outcome.PLANNED));
        invalid(() -> plan("x", null));
        invalid(() -> plan("bad\u0000text", NextVisitPlan.Outcome.PLANNED));
        invalid(() -> plan("bad\u202etext", NextVisitPlan.Outcome.PLANNED));
        invalid(() -> plan(repeat("x", 161), NextVisitPlan.Outcome.PLANNED));
        invalid(() -> new NextVisitPlan("x", repeat("x", 141), "", "", NextVisitPlan.Outcome.PLANNED, ""));
        invalid(() -> new NextVisitPlan("x", "", repeat("x", 121), "", NextVisitPlan.Outcome.PLANNED, ""));
        invalid(() -> new NextVisitPlan("x", "", "", repeat("x", 101), NextVisitPlan.Outcome.PLANNED, ""));
        invalid(() -> new NextVisitPlan("x", "", "", "", NextVisitPlan.Outcome.PLANNED, repeat("x", 161)));
        NextVisitPlan max = new NextVisitPlan(repeat("x", 160), repeat("x", 140), repeat("x", 120), repeat("x", 100),
            NextVisitPlan.Outcome.REDIRECTED, repeat("x", 160));
        check(max.encode().length() <= 1000 && NextVisitPlan.parse(max.encode()) != null, "all maxima fit existing timeline");
        check(NextVisitPlan.parse("ordinary user note") == null, "legacy note ignored");
        check(NextVisitPlan.parse(hindi.encode() + "\nextra") == null, "trailing field denied");
        check(NextVisitPlan.parse(hindi.encode().replace("[v1]", "[v2]")) == null, "unknown version ignored");
        check(NextVisitPlan.parse(hindi.encode().replace("Status / स्थिति: ", "Wrong: ")) == null, "malformed status denied");
        for (int i = 0; i < hindi.encode().length(); i++) {
            check(NextVisitPlan.parse(hindi.encode().substring(0, i)) == null, "truncated note not recognized");
        }

        IncidentNote active = IncidentNote.create(1000, "delhi", "unknown", "", "", "", "SYNTHETIC ONLY", "");
        IncidentNote base = active.ended(2000);
        IncidentTimelineEvent old = IncidentTimelineEvent.create(1500, "SYNTHETIC legacy timeline note");
        base = base.withTimelineEvents(Collections.singletonList(old));
        final IncidentTimelineEvent first = event(hindi, 4000);
        invalid(() -> NextVisitPlan.append(active, first));
        IncidentNote one = NextVisitPlan.append(base, first);
        check(base.timelineEvents.size() == 1 && one.timelineEvents.size() == 2, "append leaves original immutable");
        check(one.timelineEvents.get(0).sameContent(old), "legacy note preserved");
        check(NextVisitPlan.append(one, first) == one, "same-id retry no-op");
        check(NextVisitPlan.append(one, event(hindi, 5000)) == one, "same-content save no-op");
        invalid(() -> NextVisitPlan.append(one, new IncidentTimelineEvent(first.id, 4000, 4000, 4000,
            plan("different", NextVisitPlan.Outcome.PLANNED).encode())));
        IncidentNote two = NextVisitPlan.append(one, event(plan("Synthetic later plan", NextVisitPlan.Outcome.NO_RESPONSE), 3000));
        check(NextVisitPlan.latest(two).outcome == NextVisitPlan.Outcome.NO_RESPONSE, "clock reversal cannot reorder latest");
        check(NextVisitPlan.history(two).size() == 2, "history excludes ordinary notes");
        check(two.timelineEvents.get(1).sameContent(first), "earlier snapshot unchanged");
        check(IncidentNote.fromJson(two.toJson(4), 4).sameContent(two), "schema4 exact roundtrip");
        check(NextVisitPlan.latest(IncidentNote.fromJson(two.toJson(3), 3)).step.equals("Synthetic later plan"), "older reader still sees readable timeline");
        List<IncidentTimelineEvent> full = new ArrayList<>();
        for (int i = 0; i < 50; i++) full.add(IncidentTimelineEvent.create(1000, "Synthetic " + i));
        IncidentNote atLimit = base.withTimelineEvents(full);
        invalid(() -> NextVisitPlan.append(atLimit, first));
        check(atLimit.timelineEvents.size() == 50, "full timeline unchanged");

        EncryptedNotebookStore store = new EncryptedNotebookStore(this);
        // Only this test APK's UID and synthetic contents are written.
        store.save(Collections.singletonList(base));
        check(store.replaceIfCurrent(base, one), "atomic encrypted save");
        check(new EncryptedNotebookStore(this).load().get(0).sameContent(one), "encrypted reload exact");
        check(!store.replaceIfCurrent(base, two), "stale write rejected");
        check(store.load().get(0).sameContent(one), "stale write leaves durable data intact");
        check(store.replaceIfCurrent(one, two), "outcome update saved");
        String disk = new String(java.nio.file.Files.readAllBytes(new File(getNoBackupFilesDir(),
            "private_incident_notebook.v1.enc").toPath()), StandardCharsets.ISO_8859_1);
        check(!disk.contains("Synthetic later plan") && !disk.contains("Next visit"), "notebook not plaintext");
        String summary = IncidentCaseSummaryFormatter.format(this, two, Collections.emptyList());
        check(summary.contains("Synthetic later plan") && summary.contains(hindi.step), "summary preserves follow-up history");
        ByteArrayOutputStream archiveBytes = new ByteArrayOutputStream();
        WholeVaultArchive.prepare(this).writeTo(archiveBytes);
        WholeVaultArchive.Snapshot restored = WholeVaultArchive.validate(new ByteArrayInputStream(archiveBytes.toByteArray()));
        check(restored.incidents.size() == 1 && restored.incidents.get(0).sameContent(two), "actual whole-vault archive roundtrip");
        EncryptedIncidentAttachmentStore attachments = new EncryptedIncidentAttachmentStore(this);
        try (IncidentPackExporter.PreparedPackage pack = IncidentPackExporter.prepare(this, two, Collections.emptyList(), attachments)) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            IncidentPackExporter.writePrepared(pack, attachments, bytes);
            java.util.zip.ZipInputStream zip = new java.util.zip.ZipInputStream(new ByteArrayInputStream(bytes.toByteArray()));
            boolean found = false;
            for (java.util.zip.ZipEntry entry; (entry = zip.getNextEntry()) != null;) {
                if (!entry.getName().equals("incident.json")) continue;
                ByteArrayOutputStream content = new ByteArrayOutputStream();
                byte[] buffer = new byte[2048];
                for (int n; (n = zip.read(buffer)) != -1;) content.write(buffer, 0, n);
                org.json.JSONObject json = new org.json.JSONObject(content.toString("UTF-8"));
                // The actual package wraps the canonical note with its schema.
                check(content.toString("UTF-8").contains("Synthetic later plan"), "incident package includes follow-up");
                found = true;
            }
            zip.close();
            check(found, "incident export payload present");
        }
        store.save(Collections.emptyList());
        check(!store.replaceIfCurrent(two, one), "deleted note cannot be resurrected");
        check(store.load().isEmpty(), "deleted note remains absent");
        store.save(Collections.singletonList(two));
        // The only published test result contains count/status, never a private record.
    }
}
