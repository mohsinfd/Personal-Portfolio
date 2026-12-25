package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputFilter;
import android.view.View;
import android.view.WindowManager;
import android.widget.CheckBox;
import android.widget.EditText;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Three-step local derivative. No persisted draft, attachments, contacts or implicit sending. */
public final class HelperBriefActivity extends Activity {
    static final String EXTRA_NOTE_ID = "helper_note_id";
    static final String EXTRA_EXAMPLE = "helper_fictional_example";
    private static final int OPEN = 1701, DESTINATION = 1702, EXPORT = 1703;
    private static final IncidentDossierExportScope.StructuredSection[] SECTIONS = {
        IncidentDossierExportScope.StructuredSection.CONTEXT,
        IncidentDossierExportScope.StructuredSection.DETAILS,
        IncidentDossierExportScope.StructuredSection.RECOLLECTION,
        IncidentDossierExportScope.StructuredSection.PEOPLE,
        IncidentDossierExportScope.StructuredSection.PROPERTY_DOCUMENTS,
        IncidentDossierExportScope.StructuredSection.INJURIES
    };
    private static final int[] LABELS = { R.string.brief_context, R.string.brief_details,
        R.string.brief_recollection, R.string.brief_people, R.string.brief_property, R.string.brief_injuries };
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private DeviceCredentialAuthorization authorization;
    private IncidentNote note;
    private String noteId;
    private boolean example, external, busy;
    private JourneyUi ui;
    private EditText request;
    private final List<CheckBox> checks = new ArrayList<>();
    private HelperBriefDocument preview;
    private Uri destination;
    private String draft = "";
    private final boolean[] selected = new boolean[SECTIONS.length];

    @Override protected void onCreate(Bundle state) {
        LanguageController.apply(this);
        super.onCreate(state);
        example = getIntent().getBooleanExtra(EXTRA_EXAMPLE, false);
        if (!example) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        noteId = getIntent().getStringExtra(EXTRA_NOTE_ID);
        try { authorization = new DeviceCredentialAuthorization(this); }
        catch (RuntimeException e) { authorization = null; }
        if (example) {
            draft = getString(R.string.collab_example_request);
            editor();
        } else locked(R.string.vault_unlock_message);
        // No automatic sensitive continuation after process recreation.
    }

    private void locked(int message) {
        clearPrivate();
        ui = new JourneyUi(this);
        ui.text(R.string.brief_title, R.style.ScreenTitle);
        ui.text(message, R.style.ContextText);
        ui.button(R.string.vault_unlock_action, true, v -> begin(OPEN,
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT, noteId));
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private void editor() {
        preview = null;
        ui = new JourneyUi(this);
        if (example) ui.text(R.string.collab_fiction, R.style.EyebrowText);
        ui.text(R.string.brief_title, R.style.ScreenTitle);
        ui.text(R.string.brief_intro, R.style.ContextText);
        ui.text(R.string.brief_request_label, R.style.SectionTitle);
        request = new EditText(this, null, 0, R.style.PrivateNoteInput);
        request.setHint(R.string.brief_request_hint);
        request.setContentDescription(getString(R.string.brief_request_label));
        request.setFilters(new InputFilter[] { new InputFilter.LengthFilter(1200) });
        request.setSaveEnabled(false);
        request.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        request.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI
            | android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        request.setText(draft);
        if (example) { request.setKeyListener(null); request.setFocusable(false); }
        ui.add(request);
        ui.text(R.string.brief_draft_notice, R.style.ContextText);
        ui.text(R.string.brief_select, R.style.SectionTitle);
        ui.text(R.string.brief_select_notice, R.style.ContextText);
        checks.clear();
        for (int i = 0; i < SECTIONS.length; i++) {
            CheckBox check = new CheckBox(this);
            check.setText(LABELS[i]);
            check.setTextSize(17);
            check.setMinHeight(ui.dp(52));
            check.setSaveEnabled(false);
            check.setChecked(selected[i]);
            checks.add(check);
            ui.add(check);
        }
        ui.button(R.string.brief_preview, true, v -> makePreview());
        ui.button(R.string.collab_back, false, v -> finish());
    }

    private void makePreview() {
        draft = request.getText().toString().trim();
        boolean any = !draft.isEmpty();
        List<String> paragraphs = new ArrayList<>();
        paragraphs.add(getString(R.string.brief_request_heading) + "\n" +
            (draft.isEmpty() ? getString(R.string.brief_request_missing) : draft));
        StringBuilder scope = new StringBuilder(getString(R.string.brief_scope));
        int selectedCount = 0;
        for (int i = 0; i < SECTIONS.length; i++) {
            selected[i] = checks.get(i).isChecked();
            if (!selected[i]) continue;
            any = true;
            selectedCount++;
            scope.append("\n• ").append(getString(LABELS[i]));
            String value = example
                ? getString(i == 2 ? R.string.brief_example_account : R.string.brief_example_missing)
                : IncidentCaseSummaryFormatter.formatDossierSection(this, note, Collections.emptyList(), SECTIONS[i]);
            paragraphs.add(getString(LABELS[i]) + "\n" + value);
        }
        if (!any) { message(R.string.brief_empty); return; }
        if (selectedCount == 0) scope.append("\n").append(getString(R.string.brief_no_sections));
        paragraphs.add(0, scope.toString());
        paragraphs.add(getString(R.string.brief_limits_heading) + "\n" + getString(R.string.brief_limits_body));
        try {
            preview = new HelperBriefDocument(getString(R.string.brief_title),
                getString(example ? R.string.collab_fiction : R.string.brief_notice), paragraphs);
        } catch (IllegalArgumentException e) { message(R.string.brief_limit); return; }
        showPreview();
    }

    private void showPreview() {
        // The editor is no longer in the view hierarchy; preview is immutable.
        ui = new JourneyUi(this);
        ui.text(preview.notice, R.style.EyebrowText);
        ui.text(preview.title, R.style.ScreenTitle);
        for (String paragraph : preview.paragraphs) ui.text(paragraph, R.style.BodyText);
        ui.button(R.string.brief_save, true, v -> confirmDestination());
        ui.button(R.string.brief_edit, false, v -> editor());
        ui.button(R.string.visit_title, false, v -> new AlertDialog.Builder(this)
            .setMessage(R.string.visit_discard)
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.visit_title, (d, w) -> startActivity(
                new Intent(this, NextVisitActivity.class)
                    .putExtra(NextVisitActivity.EXTRA_NOTE_ID, noteId)
                    .putExtra(NextVisitActivity.EXTRA_EXAMPLE, example))).show());
    }

    private void confirmDestination() {
        if (busy || preview == null) return;
        new AlertDialog.Builder(this).setTitle(R.string.brief_save)
            .setMessage(example ? R.string.brief_demo_save_notice : R.string.brief_warning)
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.incident_dossier_export_choose, (d, w) -> {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE,
                        example ? "nyaya-saathi-FICTIONAL-example.pdf" : "nyaya-saathi-help-request.pdf");
                external = true;
                try { startActivityForResult(intent, DESTINATION); }
                catch (ActivityNotFoundException e) { external = false; message(R.string.incident_pack_no_file_picker); }
            }).show();
    }

    private void begin(int code, DeviceCredentialAuthorization.Action action, String target) {
        if (busy || authorization == null || target == null) { message(R.string.vault_unlock_failed); return; }
        DeviceCredentialAuthorization.BeginResult result = authorization.begin(action, target, code,
            getString(R.string.vault_unlock_title), getString(code == OPEN
                ? R.string.vault_unlock_message : R.string.vault_unlock_externalize_message));
        if (!result.hasPrompt()) {
            int message = result.status == DeviceCredentialAuthorization.BeginStatus.DEVICE_CREDENTIAL_NOT_CONFIGURED
                ? R.string.vault_unlock_no_secure_lock
                : result.status == DeviceCredentialAuthorization.BeginStatus.ACTIVE_CAPTURE_NOT_INTERRUPTED
                    ? R.string.vault_unlock_active_capture : R.string.vault_unlock_failed;
            external = false;
            message(message);
            return;
        }
        external = true;
        try { startActivityForResult(result.intent, result.requestCode); }
        catch (ActivityNotFoundException e) {
            authorization.cancelPending(); external = false; message(R.string.vault_unlock_failed);
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        external = false;
        if (code == OPEN) {
            if (authorization == null || authorization.consumeResult(OPEN, result,
                DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT, noteId) != DeviceCredentialAuthorization.Result.AUTHORIZED) {
                locked(R.string.vault_unlock_cancelled); return;
            }
            try {
                note = findNote();
                if (note == null || note.isActive()) { locked(R.string.incident_dossier_active_unavailable); return; }
                editor();
            } catch (Exception e) { locked(R.string.brief_changed); }
        } else if (code == DESTINATION) {
            destination = result == RESULT_OK && data != null ? data.getData() : null;
            if (destination == null || preview == null) { message(R.string.incident_dossier_export_cancelled); return; }
            if (example) writePdf();
            else begin(EXPORT, DeviceCredentialAuthorization.Action.EXPORT_INCIDENT, preview.authorizationTarget);
        } else if (code == EXPORT) {
            if (preview == null || authorization == null || authorization.consumeResult(EXPORT, result,
                DeviceCredentialAuthorization.Action.EXPORT_INCIDENT, preview.authorizationTarget) != DeviceCredentialAuthorization.Result.AUTHORIZED) {
                destination = null; message(R.string.vault_unlock_cancelled); return;
            }
            writePdf();
        }
    }

    private IncidentNote findNote() throws Exception {
        for (IncidentNote candidate : new EncryptedNotebookStore(this).load())
            if (candidate.id.equals(noteId)) return candidate;
        return null;
    }

    private void writePdf() {
        if (busy || preview == null || destination == null) return;
        final HelperBriefDocument snapshot = preview;
        final IncidentNote expected = note;
        final Uri target = destination;
        busy = true;
        ui = new JourneyUi(this);
        ui.text(R.string.brief_title, R.style.ScreenTitle);
        ui.text(R.string.incident_dossier_export_working, R.style.StatusText);
        ui.add(new android.widget.ProgressBar(this));
        io.execute(() -> {
            boolean success = false;
            try {
                if (example) writeSnapshot(snapshot, target);
                else WholeVaultStoreGate.withOrdinaryAccess(this, () -> {
                    if (expected == null || !expected.sameContent(findNote()))
                        throw new IllegalStateException("changed record");
                    // Hold the same gate as deletion/restore through the explicitly authorized copy.
                    writeSnapshot(snapshot, target);
                    return null;
                });
                success = true;
            } catch (Exception e) { /* No private exception or path logging. */ }
            final boolean completed = success;
            runOnUiThread(() -> {
                busy = false; destination = null;
                if (isFinishing() || isDestroyed()) return;
                if (!example && note == null) return; // Backgrounding already locked the screen.
                if (preview != null) showPreview();
                message(completed ? R.string.brief_saved : R.string.brief_failed);
            });
        });
    }

    private void writeSnapshot(HelperBriefDocument snapshot, Uri target) throws Exception {
        try (OutputStream output = getContentResolver().openOutputStream(target, "wt")) {
            if (output == null) throw new java.io.IOException("missing destination");
            HelperBriefPdf.write(snapshot, output);
            output.flush();
        }
    }

    private void message(int id) {
        if (!isFinishing()) new AlertDialog.Builder(this).setMessage(id).setPositiveButton(android.R.string.ok, null).show();
    }

    private void clearPrivate() {
        note = null; preview = null; destination = null; draft = "";
        if (request != null) request.setText("");
        request = null; checks.clear();
        java.util.Arrays.fill(selected, false);
    }

    @Override protected void onStop() {
        super.onStop();
        if (!example && !external) locked(R.string.vault_unlock_message);
    }

    @Override protected void onDestroy() {
        clearPrivate();
        if (authorization != null) authorization.cancelPending();
        io.shutdown();
        super.onDestroy();
    }
}
