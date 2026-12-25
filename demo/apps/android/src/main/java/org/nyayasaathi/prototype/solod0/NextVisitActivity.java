package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputFilter;
import android.view.View;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.Spinner;
import java.text.DateFormat;
import java.util.Date;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Private, explicit-save follow-through. No deadlines, notifications or communications. */
public final class NextVisitActivity extends Activity {
    static final String EXTRA_NOTE_ID = "next_visit_note_id";
    static final String EXTRA_EXAMPLE = "next_visit_example";
    private static final int OPEN = 1801;
    private static final int[] LABELS = {R.string.visit_step, R.string.visit_bring,
        R.string.visit_questions, R.string.visit_timing, R.string.visit_result};
    private static final int[] HINTS = {R.string.visit_step_hint, R.string.visit_bring_hint,
        R.string.visit_questions_hint, R.string.visit_timing_hint, R.string.visit_result_hint};
    private static final int[] OUTCOMES = {R.string.visit_planned, R.string.visit_completed,
        R.string.visit_return, R.string.visit_redirected, R.string.visit_no_response, R.string.visit_unsure};
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final EditText[] fields = new EditText[5];
    private DeviceCredentialAuthorization authorization;
    private String noteId;
    private IncidentNote note;
    private IncidentTimelineEvent pendingSnapshot;
    private JourneyUi ui;
    private Spinner outcome;
    private boolean external, example, editing, busy;
    private int generation;

    @Override protected void onCreate(Bundle state) {
        LanguageController.apply(this);
        super.onCreate(state);
        example = getIntent().getBooleanExtra(EXTRA_EXAMPLE, false);
        if (!example) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        noteId = getIntent().getStringExtra(EXTRA_NOTE_ID);
        try { authorization = new DeviceCredentialAuthorization(this); }
        catch (RuntimeException unavailable) { authorization = null; }
        if (android.os.Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::leave);
        if (example) showExample(); else locked(R.string.vault_unlock_message);
    }

    private void header() {
        ui = new JourneyUi(this);
        ui.text(example ? R.string.collab_fiction : R.string.visit_private, R.style.EyebrowText);
        ui.text(R.string.visit_title, R.style.ScreenTitle);
    }

    private void locked(int message) {
        clearPrivate();
        header();
        ui.text(message, R.style.ContextText);
        ui.button(R.string.vault_unlock_action, true, v -> unlock());
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private void unlock() {
        if (busy || external || authorization == null || noteId == null) {
            message(R.string.vault_unlock_failed); return;
        }
        DeviceCredentialAuthorization.BeginResult result = authorization.begin(
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT, noteId, OPEN,
            getString(R.string.vault_unlock_title), getString(R.string.vault_unlock_message));
        if (!result.hasPrompt()) {
            message(result.status == DeviceCredentialAuthorization.BeginStatus.DEVICE_CREDENTIAL_NOT_CONFIGURED
                ? R.string.vault_unlock_no_secure_lock
                : result.status == DeviceCredentialAuthorization.BeginStatus.ACTIVE_CAPTURE_NOT_INTERRUPTED
                    ? R.string.vault_unlock_active_capture : R.string.vault_unlock_failed);
            return;
        }
        external = true;
        try { startActivityForResult(result.intent, OPEN); }
        catch (ActivityNotFoundException failure) {
            external = false; authorization.cancelPending(); message(R.string.vault_unlock_failed);
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != OPEN) return;
        external = false;
        if (authorization == null || authorization.consumeResult(OPEN, result,
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT, noteId)
            != DeviceCredentialAuthorization.Result.AUTHORIZED) {
            locked(R.string.vault_unlock_cancelled); return;
        }
        load();
    }

    private void load() {
        busy = true;
        final int token = ++generation;
        header();
        ui.text(R.string.visit_loading, R.style.StatusText);
        ui.add(new android.widget.ProgressBar(this));
        io.execute(() -> {
            IncidentNote found = null;
            try {
                for (IncidentNote candidate : new EncryptedNotebookStore(this).load())
                    if (candidate.id.equals(noteId)) { found = candidate; break; }
            } catch (Exception failure) { /* No private diagnostics. */ }
            final IncidentNote loaded = found;
            runOnUiThread(() -> {
                if (!current(token)) return;
                busy = false;
                if (loaded == null) { locked(R.string.visit_unavailable); return; }
                if (loaded.isActive()) { locked(R.string.incident_dossier_active_unavailable); return; }
                note = loaded;
                overview(false);
            });
        });
    }

    private void overview(boolean historyVisible) {
        editing = false;
        clearFields();
        header();
        ui.text(R.string.visit_intro, R.style.ContextText);
        NextVisitPlan latest = NextVisitPlan.latest(note);
        List<IncidentTimelineEvent> history = NextVisitPlan.history(note);
        if (latest == null) {
            ui.text(R.string.visit_empty_title, R.style.SectionTitle);
            ui.text(R.string.visit_empty_body, R.style.BodyText);
            ui.button(R.string.visit_create, true, v -> editor(null));
        } else {
            display(latest, history.get(history.size() - 1));
            ui.button(R.string.visit_update, true, v -> editor(latest));
            ui.button(R.string.visit_another, false, v -> editor(null));
        }
        ui.text(R.string.visit_storage_notice, R.style.ContextText);
        ui.text(getString(R.string.visit_capacity, note.timelineEvents.size(), IncidentNote.MAX_TIMELINE_EVENTS), R.style.ContextText);
        if (history.size() > 1) {
            ui.button(historyVisible ? R.string.visit_hide_history : R.string.visit_history, false,
                v -> overview(!historyVisible));
            if (historyVisible) for (int i = history.size() - 2; i >= 0; i--) {
                IncidentTimelineEvent entry = history.get(i);
                display(NextVisitPlan.parse(entry.text), entry);
            }
        }
        ui.button(R.string.brief_title, false, v -> startActivity(new Intent(this, HelperBriefActivity.class)
            .putExtra(HelperBriefActivity.EXTRA_NOTE_ID, noteId)));
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private void display(NextVisitPlan plan, IncidentTimelineEvent event) {
        ui.text(OUTCOMES[plan.outcome.ordinal()], R.style.SectionTitle);
        ui.text(plan.step, R.style.ScriptText);
        if (event != null) ui.text(getString(R.string.visit_recorded,
            DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT)
                .format(new Date(event.createdAtEpochMs))), R.style.ContextText);
        String[] values = plan.fields();
        for (int i = 1; i < values.length; i++) {
            if (values[i].isEmpty()) continue;
            ui.text(LABELS[i], R.style.SectionTitle);
            ui.text(values[i], R.style.BodyText);
        }
    }

    private void editor(NextVisitPlan existing) {
        editing = true;
        header();
        ui.text(R.string.visit_editor_notice, R.style.ContextText);
        String[] values = existing == null ? new String[] {"", "", "", "", ""} : existing.fields();
        for (int i = 0; i < fields.length; i++) {
            android.widget.TextView label = ui.text(LABELS[i], R.style.SectionTitle);
            EditText field = new EditText(this, null, 0, R.style.PrivateNoteInput);
            field.setId(View.generateViewId());
            label.setLabelFor(field.getId());
            field.setHint(HINTS[i]);
            field.setContentDescription(getString(LABELS[i]));
            field.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            field.setMinLines(2);
            field.setFilters(new InputFilter[] {new InputFilter.LengthFilter(NextVisitPlan.LIMITS[i])});
            field.setSaveEnabled(false);
            field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
            field.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI
                | android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
            field.setLongClickable(false);
            field.setText(values[i]);
            fields[i] = field;
            ui.add(field);
        }
        android.widget.TextView label = ui.text(R.string.visit_outcome, R.style.SectionTitle);
        outcome = new Spinner(this);
        outcome.setId(View.generateViewId());
        label.setLabelFor(outcome.getId());
        outcome.setContentDescription(getString(R.string.visit_outcome));
        outcome.setSaveEnabled(false);
        outcome.setMinimumHeight(ui.dp(56));
        String[] options = new String[OUTCOMES.length];
        for (int i = 0; i < options.length; i++) options[i] = getString(OUTCOMES[i]);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, options);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        outcome.setAdapter(adapter);
        outcome.setSelection(existing == null ? 0 : existing.outcome.ordinal());
        ui.add(outcome);
        ui.text(R.string.visit_storage_notice, R.style.ContextText);
        ui.button(R.string.visit_save, true, v -> save());
        ui.button(android.R.string.cancel, false, v -> cancelEdit());
    }

    private void save() {
        if (busy || !editing || note == null) return;
        final NextVisitPlan draft;
        try {
            draft = new NextVisitPlan(fields[0].getText().toString(), fields[1].getText().toString(),
                fields[2].getText().toString(), fields[3].getText().toString(),
                NextVisitPlan.Outcome.values()[outcome.getSelectedItemPosition()], fields[4].getText().toString());
        } catch (RuntimeException invalid) { message(R.string.visit_invalid); return; }
        if (pendingSnapshot == null || !pendingSnapshot.text.equals(draft.encode()))
            pendingSnapshot = IncidentTimelineEvent.create(System.currentTimeMillis(), draft.encode());
        final IncidentTimelineEvent snapshot = pendingSnapshot;
        final IncidentNote expected = note;
        final IncidentNote replacement;
        try { replacement = NextVisitPlan.append(expected, snapshot); }
        catch (IllegalArgumentException full) { message(R.string.visit_full); return; }
        busy = true;
        final int token = ++generation;
        clearFields();
        header();
        ui.text(R.string.visit_saving, R.style.StatusText);
        ui.add(new android.widget.ProgressBar(this));
        io.execute(() -> {
            int status = R.string.visit_failed;
            IncidentNote saved = null;
            try {
                EncryptedNotebookStore store = new EncryptedNotebookStore(this);
                // An earlier uncertain write can be recognized without appending a duplicate.
                for (IncidentNote candidate : store.load()) {
                    if (!candidate.id.equals(expected.id)) continue;
                    for (IncidentTimelineEvent event : candidate.timelineEvents)
                        if (event.sameContent(snapshot)) saved = candidate;
                }
                if (saved == null) {
                    if (store.replaceIfCurrent(expected, replacement)) saved = replacement;
                    else status = R.string.visit_changed;
                }
            } catch (Exception failure) { /* No private diagnostics. */ }
            final IncidentNote result = saved;
            final int failureMessage = status;
            runOnUiThread(() -> {
                if (!current(token)) return;
                busy = false;
                if (result != null) {
                    note = result; pendingSnapshot = null; overview(false); message(R.string.visit_saved);
                } else if (failureMessage == R.string.visit_changed) {
                    locked(R.string.visit_changed);
                } else { editor(draft); message(failureMessage); }
            });
        });
    }

    private void showExample() {
        header();
        ui.language(v -> LanguageController.toggle(this));
        ui.text(R.string.visit_example_notice, R.style.ContextText);
        display(new NextVisitPlan(getString(R.string.visit_example_step), getString(R.string.visit_example_bring),
            getString(R.string.visit_example_questions), getString(R.string.visit_example_timing),
            NextVisitPlan.Outcome.RETURN, getString(R.string.visit_example_result)), null);
        ui.text(R.string.visit_example_end, R.style.ContextText);
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private void cancelEdit() {
        new AlertDialog.Builder(this).setMessage(R.string.visit_discard)
            .setNegativeButton(R.string.visit_keep_editing, null)
            .setPositiveButton(R.string.visit_discard_action, (d, w) -> overview(false)).show();
    }

    private void leave() {
        if (busy) { message(R.string.visit_saving); return; }
        if (!editing) { finish(); return; }
        new AlertDialog.Builder(this).setMessage(R.string.visit_discard)
            .setNegativeButton(R.string.visit_keep_editing, null)
            .setPositiveButton(R.string.visit_discard_action, (d, w) -> finish()).show();
    }

    @Override public void onBackPressed() { leave(); }

    private boolean current(int token) { return token == generation && !isFinishing() && !isDestroyed(); }

    private void clearFields() {
        for (int i = 0; i < fields.length; i++) {
            if (fields[i] != null) fields[i].setText("");
            fields[i] = null;
        }
        outcome = null;
    }

    private void clearPrivate() {
        generation++;
        note = null; pendingSnapshot = null; editing = false; busy = false;
        clearFields();
    }

    private void message(int id) {
        if (!isFinishing()) new AlertDialog.Builder(this).setMessage(id)
            .setPositiveButton(android.R.string.ok, null).show();
    }

    @Override protected void onPause() {
        super.onPause();
        // Home -> Recents -> return may resume before onStop is delivered.
        // Only our credential prompt may temporarily leave this surface unlocked.
        if (!example && !external) {
            if (authorization != null) authorization.cancelPending();
            locked(R.string.visit_reopen);
        }
    }

    @Override protected void onDestroy() {
        clearPrivate();
        if (authorization != null) authorization.cancelPending();
        io.shutdown();
        super.onDestroy();
    }
}
