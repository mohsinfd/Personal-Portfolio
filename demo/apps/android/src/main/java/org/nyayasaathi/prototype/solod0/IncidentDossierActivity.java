package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Credential-gated structured After record and deliberately scoped export UI. */
public final class IncidentDossierActivity extends Activity {
    static final String EXTRA_NOTE_ID = "incident_dossier_note_id";

    private static final int REQUEST_OPEN = 1301;
    private static final int REQUEST_EXPORT_AUTH = 1302;
    private static final int REQUEST_EXPORT_DESTINATION = 1303;

    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final Map<IncidentDossierExportScope.StructuredSection, CheckBox>
        sectionChecks = new EnumMap<>(
            IncidentDossierExportScope.StructuredSection.class
        );
    private final Map<String, CheckBox> attachmentChecks =
        new LinkedHashMap<>();

    private DeviceCredentialAuthorization authorization;
    private EncryptedNotebookStore notebookStore;
    private EncryptedIncidentAttachmentStore attachmentStore;
    private String noteId;
    private IncidentNote note;
    private List<IncidentAttachment> attachments = new ArrayList<>();
    private IncidentDossierExportScope pendingExportScope;
    private String pendingExportTarget;
    private boolean unlocked;
    private boolean busy;
    private boolean promptAfterResume = true;

    private TextView status;
    private TextView context;
    private Button unlockButton;
    private Button exportButton;
    private Button addRecollection;
    private Button addPerson;
    private Button addProperty;
    private Button addInjury;
    private LinearLayout recollectionContainer;
    private LinearLayout peopleContainer;
    private LinearLayout propertyContainer;
    private LinearLayout injuriesContainer;
    private LinearLayout evidenceContainer;
    private LinearLayout attachmentScopeContainer;

    @Override
    protected void onCreate(Bundle state) {
        LanguageController.apply(this);
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        setContentView(R.layout.activity_incident_dossier);
        SystemBarInsets.apply(findViewById(R.id.incident_dossier_root));

        noteId = getIntent().getStringExtra(EXTRA_NOTE_ID);
        notebookStore = new EncryptedNotebookStore(this);
        attachmentStore = new EncryptedIncidentAttachmentStore(this);
        status = findViewById(R.id.incident_dossier_status);
        context = findViewById(R.id.incident_dossier_context);
        unlockButton = findViewById(R.id.incident_dossier_unlock);
        exportButton = findViewById(R.id.incident_dossier_export);
        addRecollection = findViewById(R.id.incident_dossier_add_recollection);
        addPerson = findViewById(R.id.incident_dossier_add_person);
        addProperty = findViewById(R.id.incident_dossier_add_property);
        addInjury = findViewById(R.id.incident_dossier_add_injury);
        recollectionContainer = findViewById(
            R.id.incident_dossier_recollection_container
        );
        peopleContainer = findViewById(R.id.incident_dossier_people_container);
        propertyContainer = findViewById(
            R.id.incident_dossier_property_container
        );
        injuriesContainer = findViewById(
            R.id.incident_dossier_injuries_container
        );
        evidenceContainer = findViewById(
            R.id.incident_dossier_evidence_container
        );
        attachmentScopeContainer = findViewById(
            R.id.incident_dossier_attachment_scope_container
        );

        bindSectionChecks();
        findViewById(R.id.incident_dossier_language).setOnClickListener(
            ignored -> LanguageController.toggle(this)
        );
        findViewById(R.id.incident_dossier_back).setOnClickListener(
            ignored -> finish()
        );
        unlockButton.setOnClickListener(ignored -> requestOpenAuthorization());
        addRecollection.setOnClickListener(
            ignored -> openEditor(AfterRecordEditorActivity.TYPE_RECOLLECTION, null)
        );
        addPerson.setOnClickListener(
            ignored -> openEditor(AfterRecordEditorActivity.TYPE_PERSON, null)
        );
        addProperty.setOnClickListener(
            ignored -> openEditor(
                AfterRecordEditorActivity.TYPE_PROPERTY_DOCUMENT,
                null
            )
        );
        addInjury.setOnClickListener(
            ignored -> openEditor(AfterRecordEditorActivity.TYPE_INJURY, null)
        );
        exportButton.setOnClickListener(ignored -> confirmExport());
        findViewById(R.id.incident_dossier_next_visit).setOnClickListener(ignored -> {
            if (!unlocked || busy || note == null) return;
            startActivity(new Intent(this, NextVisitActivity.class)
                .putExtra(NextVisitActivity.EXTRA_NOTE_ID, note.id));
        });
        findViewById(R.id.incident_dossier_helper_brief).setOnClickListener(ignored -> {
            if (!unlocked || busy || note == null) return;
            startActivity(new Intent(this, HelperBriefActivity.class)
                .putExtra(HelperBriefActivity.EXTRA_NOTE_ID, note.id));
        });

        try {
            authorization = new DeviceCredentialAuthorization(this);
            authorization.restoreState(state);
        } catch (RuntimeException exception) {
            authorization = null;
            promptAfterResume = false;
            showStatus(R.string.vault_unlock_failed);
        }
        setSensitiveControlsEnabled(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (unlocked) {
            if (!busy) refresh();
        } else if (
            promptAfterResume && authorization != null &&
            !authorization.hasPendingRequest()
        ) {
            promptAfterResume = false;
            requestOpenAuthorization();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle output) {
        super.onSaveInstanceState(output);
        if (authorization != null) authorization.saveState(output);
        // Unlocked state and prepared export scope are deliberately not saved.
        // A process restart therefore performs no sensitive continuation.
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_OPEN) {
            consumeOpenResult(resultCode);
            return;
        }
        if (requestCode == REQUEST_EXPORT_AUTH) {
            consumeExportAuthorization(resultCode);
            return;
        }
        if (requestCode == REQUEST_EXPORT_DESTINATION) {
            Uri destination = data == null ? null : data.getData();
            if (
                resultCode == RESULT_OK && destination != null &&
                pendingExportScope != null && pendingExportTarget != null
            ) {
                exportTo(destination, pendingExportScope, pendingExportTarget);
            } else {
                clearPendingExport();
                showStatus(R.string.incident_dossier_export_cancelled);
            }
        }
    }

    private void bindSectionChecks() {
        bindSection(
            IncidentDossierExportScope.StructuredSection.CONTEXT,
            R.id.dossier_scope_context
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.GUIDANCE_AND_SOURCES,
            R.id.dossier_scope_guidance
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.TIMELINE,
            R.id.dossier_scope_timeline
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.DETAILS,
            R.id.dossier_scope_details
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.RECOLLECTION,
            R.id.dossier_scope_recollection
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.PEOPLE,
            R.id.dossier_scope_people
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.PROPERTY_DOCUMENTS,
            R.id.dossier_scope_property
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.INJURIES,
            R.id.dossier_scope_injuries
        );
        bindSection(
            IncidentDossierExportScope.StructuredSection.ATTACHMENT_INVENTORY,
            R.id.dossier_scope_attachment_inventory
        );
    }

    private void bindSection(
        IncidentDossierExportScope.StructuredSection section,
        int id
    ) {
        CheckBox checkBox = findViewById(id);
        checkBox.setChecked(false);
        sectionChecks.put(section, checkBox);
    }

    private void requestOpenAuthorization() {
        if (busy || authorization == null || noteId == null) {
            showStatus(R.string.vault_unlock_failed);
            return;
        }
        beginAuthorization(
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
            noteId,
            REQUEST_OPEN,
            R.string.vault_unlock_message
        );
    }

    private void consumeOpenResult(int resultCode) {
        if (authorization == null || noteId == null) return;
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_OPEN,
            resultCode,
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
            noteId
        );
        if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
            unlocked = true;
            unlockButton.setVisibility(View.GONE);
            setSensitiveControlsEnabled(true);
            refresh();
        } else {
            unlocked = false;
            unlockButton.setVisibility(View.VISIBLE);
            showAuthorizationResult(result);
        }
    }

    private void refresh() {
        if (!unlocked || busy) return;
        try {
            IncidentNote loaded = findNote(notebookStore.load(), noteId);
            if (loaded == null || loaded.isActive()) {
                note = null;
                attachments = new ArrayList<>();
                clearRenderedData();
                showStatus(
                    loaded == null
                        ? R.string.incident_dossier_unavailable
                        : R.string.incident_dossier_active_unavailable
                );
                setSensitiveControlsEnabled(false);
                return;
            }
            note = loaded;
            attachments = attachmentStore.list(note.id);
            render();
            status.setVisibility(View.GONE);
            setSensitiveControlsEnabled(true);
        } catch (Exception exception) {
            note = null;
            attachments = new ArrayList<>();
            clearRenderedData();
            showStatus(R.string.incident_dossier_unavailable);
            setSensitiveControlsEnabled(false);
        }
    }

    private void render() {
        context.setText(getString(
            R.string.incident_dossier_context_format,
            NotebookLabels.city(this, note.city),
            NotebookLabels.scenario(this, note.scenario),
            NotebookLabels.time(note.createdAtEpochMs)
        ));
        renderRecollection();
        renderPeople();
        renderPropertyDocuments();
        renderInjuries();
        renderAttachments();
        addRecollection.setEnabled(
            !busy && note.recollectionAnswers.size() < IncidentNote.MAX_RECOLLECTION_ANSWERS
        );
        addPerson.setEnabled(!busy && note.people.size() < IncidentNote.MAX_PEOPLE);
        addProperty.setEnabled(
            !busy && note.propertyDocuments.size() < IncidentNote.MAX_PROPERTY_DOCUMENTS
        );
        addInjury.setEnabled(!busy && note.injuries.size() < IncidentNote.MAX_INJURIES);
    }

    private void renderRecollection() {
        recollectionContainer.removeAllViews();
        if (note.recollectionAnswers.isEmpty()) {
            addEmpty(recollectionContainer);
            return;
        }
        for (IncidentRecollectionAnswer value : note.recollectionAnswers) {
            addRecordButton(
                recollectionContainer,
                getString(
                    R.string.incident_dossier_recollection_row_format,
                    AfterRecordLabels.prompt(this, value.promptKey),
                    value.answer,
                    AfterRecordLabels.provenance(
                        this,
                        value.source,
                        value.confidence
                    )
                ),
                AfterRecordEditorActivity.TYPE_RECOLLECTION,
                value.id
            );
        }
    }

    private void renderPeople() {
        peopleContainer.removeAllViews();
        if (note.people.isEmpty()) {
            addEmpty(peopleContainer);
            return;
        }
        for (IncidentPerson value : note.people) {
            addRecordButton(
                peopleContainer,
                getString(
                    R.string.incident_dossier_person_row_format,
                    AfterRecordLabels.role(this, value.role),
                    AfterRecordLabels.personDisplay(this, value),
                    joinNonEmpty(
                        value.rankOrPosition,
                        value.badgeOrIdentifier,
                        value.unitOrStation,
                        value.description
                    ),
                    AfterRecordLabels.provenance(
                        this,
                        value.source,
                        value.confidence
                    )
                ),
                AfterRecordEditorActivity.TYPE_PERSON,
                value.id
            );
        }
    }

    private void renderPropertyDocuments() {
        propertyContainer.removeAllViews();
        if (note.propertyDocuments.isEmpty()) {
            addEmpty(propertyContainer);
            return;
        }
        for (IncidentPropertyDocument value : note.propertyDocuments) {
            String when = value.eventAtEpochMs == 0L
                ? getString(R.string.after_time_unknown)
                : NotebookLabels.time(value.eventAtEpochMs);
            addRecordButton(
                propertyContainer,
                getString(
                    R.string.incident_dossier_property_row_format,
                    AfterRecordLabels.propertyKind(this, value.kind),
                    AfterRecordLabels.propertyAction(this, value.action),
                    AfterRecordLabels.receipt(this, value.receiptStatus),
                    value.itemOrDocument + " · " + when +
                        (value.notes.isEmpty() ? "" : "\n" + value.notes),
                    AfterRecordLabels.provenance(
                        this,
                        value.source,
                        value.confidence
                    )
                ),
                AfterRecordEditorActivity.TYPE_PROPERTY_DOCUMENT,
                value.id
            );
        }
    }

    private void renderInjuries() {
        injuriesContainer.removeAllViews();
        if (note.injuries.isEmpty()) {
            addEmpty(injuriesContainer);
            return;
        }
        for (IncidentInjury value : note.injuries) {
            String detail = value.description;
            if (!value.careNote.isEmpty()) detail += "\n" + value.careNote;
            addRecordButton(
                injuriesContainer,
                getString(
                    R.string.incident_dossier_injury_row_format,
                    AfterRecordLabels.bodyArea(this, value.bodyAreaCode),
                    AfterRecordLabels.urgentCare(this, value.urgentCareNeeded),
                    detail,
                    AfterRecordLabels.provenance(
                        this,
                        value.source,
                        value.confidence
                    )
                ),
                AfterRecordEditorActivity.TYPE_INJURY,
                value.id
            );
        }
    }

    private void renderAttachments() {
        evidenceContainer.removeAllViews();
        attachmentScopeContainer.removeAllViews();
        attachmentChecks.clear();
        if (attachments.isEmpty()) {
            addEmpty(evidenceContainer);
            TextView none = new TextView(this);
            none.setText(R.string.incident_dossier_no_attachments_for_scope);
            none.setTextAppearance(this, R.style.ContextText);
            attachmentScopeContainer.addView(none);
            return;
        }
        for (IncidentAttachment value : attachments) {
            View row = LayoutInflater.from(this).inflate(
                R.layout.item_incident_attachment,
                evidenceContainer,
                false
            );
            ((TextView) row.findViewById(R.id.incident_pack_item_title)).setText(
                value.displayName
            );
            ((TextView) row.findViewById(R.id.incident_pack_item_meta)).setText(
                getString(
                    R.string.incident_dossier_attachment_row_format,
                    value.mimeType,
                    formatBytes(value.byteCount),
                    value.sha256,
                    NotebookLabels.time(value.addedAtEpochMs)
                )
            );
            row.findViewById(R.id.incident_pack_item_review).setVisibility(View.GONE);
            row.findViewById(R.id.incident_pack_item_remove).setVisibility(View.GONE);
            evidenceContainer.addView(row);

            CheckBox checkBox = new CheckBox(this);
            checkBox.setText(value.displayName + " · " + formatBytes(value.byteCount));
            checkBox.setMinHeight(dp(48));
            checkBox.setChecked(false);
            checkBox.setSaveEnabled(false);
            attachmentChecks.put(value.id, checkBox);
            attachmentScopeContainer.addView(checkBox);
        }
    }

    private void addRecordButton(
        LinearLayout container,
        String label,
        String type,
        String recordId
    ) {
        Button button = (Button) LayoutInflater.from(this).inflate(
            R.layout.item_incident_note,
            container,
            false
        );
        button.setText(label);
        button.setOnClickListener(
            ignored -> openEditor(type, recordId)
        );
        container.addView(button);
    }

    private void addEmpty(LinearLayout container) {
        TextView value = new TextView(this);
        value.setText(R.string.incident_dossier_empty_section);
        value.setTextAppearance(this, R.style.ContextText);
        container.addView(value);
    }

    private void openEditor(String type, String recordId) {
        if (!unlocked || busy || note == null) return;
        Intent intent = new Intent(this, AfterRecordEditorActivity.class);
        intent.putExtra(AfterRecordEditorActivity.EXTRA_NOTE_ID, note.id);
        intent.putExtra(AfterRecordEditorActivity.EXTRA_RECORD_TYPE, type);
        if (recordId != null) {
            intent.putExtra(AfterRecordEditorActivity.EXTRA_RECORD_ID, recordId);
        }
        startActivity(intent);
    }

    private void confirmExport() {
        if (!unlocked || busy || note == null) return;
        final IncidentDossierExportScope scope;
        try {
            scope = selectedScope();
        } catch (IllegalArgumentException exception) {
            showStatus(R.string.incident_dossier_export_too_many_attachments);
            return;
        }
        if (scope == null) {
            showStatus(R.string.incident_dossier_export_no_scope);
            return;
        }
        new AlertDialog.Builder(this)
            .setTitle(R.string.incident_dossier_export_title)
            .setMessage(R.string.incident_dossier_export_warning)
            .setPositiveButton(
                R.string.incident_dossier_export_choose,
                (dialog, which) -> requestExportAuthorization(scope)
            )
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private IncidentDossierExportScope selectedScope() {
        IncidentDossierExportScope.Builder builder =
            IncidentDossierExportScope.builder();
        int selected = 0;
        for (Map.Entry<IncidentDossierExportScope.StructuredSection, CheckBox>
            entry : sectionChecks.entrySet()) {
            if (entry.getValue().isChecked()) {
                builder.includeStructuredSection(entry.getKey());
                selected += 1;
            }
        }
        for (Map.Entry<String, CheckBox> entry : attachmentChecks.entrySet()) {
            if (entry.getValue().isChecked()) {
                builder.includeAttachmentId(entry.getKey());
                selected += 1;
            }
        }
        return selected == 0 ? null : builder.build();
    }

    private void requestExportAuthorization(IncidentDossierExportScope scope) {
        pendingExportScope = scope;
        pendingExportTarget = exportTarget(note.id, scope);
        boolean launched = beginAuthorization(
            DeviceCredentialAuthorization.Action.EXPORT_INCIDENT,
            pendingExportTarget,
            REQUEST_EXPORT_AUTH,
            R.string.vault_unlock_externalize_message
        );
        if (!launched) clearPendingExport();
    }

    private void consumeExportAuthorization(int resultCode) {
        if (
            authorization == null || pendingExportScope == null ||
            pendingExportTarget == null
        ) {
            clearPendingExport();
            showStatus(R.string.vault_unlock_failed);
            return;
        }
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_EXPORT_AUTH,
            resultCode,
            DeviceCredentialAuthorization.Action.EXPORT_INCIDENT,
            pendingExportTarget
        );
        if (result != DeviceCredentialAuthorization.Result.AUTHORIZED) {
            clearPendingExport();
            showAuthorizationResult(result);
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType("application/zip");
        picker.putExtra(
            Intent.EXTRA_TITLE,
            getString(R.string.incident_dossier_export_name)
        );
        try {
            startActivityForResult(picker, REQUEST_EXPORT_DESTINATION);
        } catch (ActivityNotFoundException exception) {
            clearPendingExport();
            showStatus(R.string.incident_pack_no_file_picker);
        }
    }

    private void exportTo(
        Uri destination,
        IncidentDossierExportScope scope,
        String expectedTarget
    ) {
        setBusy(true);
        ioExecutor.execute(() -> {
            boolean success = false;
            try {
                IncidentNote preparedNote = findNote(notebookStore.load(), noteId);
                if (
                    preparedNote == null || preparedNote.isActive() ||
                    !expectedTarget.equals(exportTarget(preparedNote.id, scope))
                ) {
                    throw new IncidentDossierExporter.ExportException();
                }
                List<IncidentAttachment> preparedAttachments =
                    attachmentStore.list(preparedNote.id);
                try (IncidentDossierExporter.PreparedDossier prepared =
                    IncidentDossierExporter.prepare(
                        preparedNote,
                        preparedAttachments,
                        attachmentStore,
                        scope,
                        new IncidentDossierContentAdapter(this)
                    )) {
                    IncidentNote current = findNote(notebookStore.load(), noteId);
                    if (current == null || !preparedNote.sameContent(current)) {
                        throw new IncidentDossierExporter.ExportException();
                    }
                    try (OutputStream output = getContentResolver()
                        .openOutputStream(destination, "wt")) {
                        if (output == null) {
                            throw new IncidentDossierExporter.ExportException();
                        }
                        IncidentDossierExporter.writePrepared(
                            prepared,
                            attachmentStore,
                            output
                        );
                        output.flush();
                    }
                }
                success = true;
            } catch (Exception exception) {
                success = false;
            }
            boolean completed = success;
            runOnUiThread(() -> {
                clearPendingExport();
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                showStatus(
                    completed
                        ? R.string.incident_dossier_export_success
                        : R.string.incident_dossier_export_failed
                );
                if (completed) clearScopeChecks();
                refresh();
            });
        });
    }

    private boolean beginAuthorization(
        DeviceCredentialAuthorization.Action action,
        String target,
        int requestCode,
        int message
    ) {
        if (authorization == null) {
            showStatus(R.string.vault_unlock_failed);
            return false;
        }
        DeviceCredentialAuthorization.BeginResult result = authorization.begin(
            action,
            target,
            requestCode,
            getString(R.string.vault_unlock_title),
            getString(message)
        );
        if (result.hasPrompt()) {
            try {
                startActivityForResult(result.intent, result.requestCode);
                return true;
            } catch (ActivityNotFoundException exception) {
                authorization.cancelPending();
                showStatus(R.string.vault_unlock_failed);
                return false;
            }
        }
        switch (result.status) {
            case DEVICE_CREDENTIAL_NOT_CONFIGURED:
                showStatus(R.string.vault_unlock_no_secure_lock);
                break;
            case ACTIVE_CAPTURE_NOT_INTERRUPTED:
                showStatus(R.string.vault_unlock_active_capture);
                break;
            default:
                showStatus(R.string.vault_unlock_failed);
                break;
        }
        return false;
    }

    private void showAuthorizationResult(DeviceCredentialAuthorization.Result result) {
        if (result == DeviceCredentialAuthorization.Result.DENIED_OR_CANCELLED) {
            showStatus(R.string.vault_unlock_cancelled);
        } else if (
            result ==
                DeviceCredentialAuthorization.Result.ACTIVE_CAPTURE_NOT_INTERRUPTED
        ) {
            showStatus(R.string.vault_unlock_active_capture);
        } else {
            showStatus(R.string.vault_unlock_failed);
        }
    }

    private void setSensitiveControlsEnabled(boolean enabled) {
        boolean value = enabled && !busy;
        exportButton.setEnabled(value);
        findViewById(R.id.incident_dossier_helper_brief).setEnabled(value);
        findViewById(R.id.incident_dossier_next_visit).setEnabled(value);
        addRecollection.setEnabled(value);
        addPerson.setEnabled(value);
        addProperty.setEnabled(value);
        addInjury.setEnabled(value);
        for (CheckBox checkBox : sectionChecks.values()) {
            checkBox.setEnabled(value);
        }
        for (CheckBox checkBox : attachmentChecks.values()) {
            checkBox.setEnabled(value);
        }
        unlockButton.setVisibility(unlocked ? View.GONE : View.VISIBLE);
    }

    private void setBusy(boolean value) {
        busy = value;
        setSensitiveControlsEnabled(unlocked && note != null);
        if (value) showStatus(R.string.incident_dossier_export_working);
    }

    private void clearRenderedData() {
        context.setText("");
        recollectionContainer.removeAllViews();
        peopleContainer.removeAllViews();
        propertyContainer.removeAllViews();
        injuriesContainer.removeAllViews();
        evidenceContainer.removeAllViews();
        attachmentScopeContainer.removeAllViews();
        attachmentChecks.clear();
    }

    private void clearScopeChecks() {
        for (CheckBox checkBox : sectionChecks.values()) {
            checkBox.setChecked(false);
        }
        for (CheckBox checkBox : attachmentChecks.values()) {
            checkBox.setChecked(false);
        }
    }

    private void clearPendingExport() {
        pendingExportScope = null;
        pendingExportTarget = null;
    }

    private void showStatus(int message) {
        status.setText(message);
        status.setVisibility(View.VISIBLE);
    }

    private static IncidentNote findNote(List<IncidentNote> notes, String id) {
        if (id == null) return null;
        for (IncidentNote candidate : notes) {
            if (id.equals(candidate.id)) return candidate;
        }
        return null;
    }

    private static String exportTarget(
        String noteId,
        IncidentDossierExportScope scope
    ) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = scope.canonicalJson().getBytes(StandardCharsets.UTF_8);
            byte[] hashed = digest.digest(bytes);
            StringBuilder output = new StringBuilder(noteId).append(':');
            for (byte value : hashed) {
                output.append(String.format(Locale.ROOT, "%02x", value & 0xff));
            }
            return output.toString();
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    private static String joinNonEmpty(String... values) {
        StringBuilder output = new StringBuilder();
        for (String value : values) {
            if (value == null || value.trim().isEmpty()) continue;
            if (output.length() > 0) output.append(" · ");
            output.append(value);
        }
        return output.toString();
    }

    private static String formatBytes(long value) {
        if (value < 1024L) return value + " B";
        if (value < 1024L * 1024L) {
            return String.format(Locale.ROOT, "%.1f KiB", value / 1024.0);
        }
        return String.format(
            Locale.ROOT,
            "%.1f MiB",
            value / (1024.0 * 1024.0)
        );
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        ioExecutor.shutdownNow();
    }
}
