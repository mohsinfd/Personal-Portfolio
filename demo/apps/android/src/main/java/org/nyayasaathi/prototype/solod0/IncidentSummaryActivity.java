package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.view.View;
import android.view.WindowManager;
import android.widget.TextView;
import android.widget.Toast;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public final class IncidentSummaryActivity extends Activity {
    static final String EXTRA_NOTE_ID = "incident_summary_note_id";
    static final int RESULT_EXPORT_PACK = RESULT_FIRST_USER + 41;
    private static final int REQUEST_OPEN = 1411;
    private static final int REQUEST_COPY = 1412;
    private static final int REQUEST_SHARE = 1413;
    private static final String OPERATION_COPY = "copy";
    private static final String OPERATION_SHARE = "share";

    private String noteId;
    private String summary;
    private DeviceCredentialAuthorization authorization;
    private String pendingOperation;
    private String pendingTarget;
    private boolean unlocked;
    private boolean promptAfterResume = true;

    @Override
    public void onCreate(Bundle state) {
        LanguageController.apply(this);
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        setContentView(R.layout.activity_incident_summary);
        SystemBarInsets.apply(findViewById(R.id.incident_summary_root));

        noteId = getIntent().getStringExtra(EXTRA_NOTE_ID);
        try {
            authorization = new DeviceCredentialAuthorization(this);
            authorization.restoreState(state);
        } catch (RuntimeException exception) {
            authorization = null;
            promptAfterResume = false;
        }
        findViewById(R.id.incident_summary_unlock).setOnClickListener(
            ignored -> requestOpenAuthorization()
        );
        findViewById(R.id.incident_summary_edit).setOnClickListener(
            ignored -> editDetails()
        );
        findViewById(R.id.incident_summary_copy).setOnClickListener(
            ignored -> copy()
        );
        findViewById(R.id.incident_summary_share).setOnClickListener(
            ignored -> share()
        );
        findViewById(R.id.incident_summary_export).setOnClickListener(
            ignored -> requestExport()
        );
        findViewById(R.id.incident_summary_dossier).setOnClickListener(
            ignored -> openDossier()
        );
        findViewById(R.id.incident_summary_helper).setOnClickListener(ignored -> {
            if (!unlocked || summary == null || noteId == null) return;
            startActivity(new Intent(this, HelperBriefActivity.class)
                .putExtra(HelperBriefActivity.EXTRA_NOTE_ID, noteId));
        });
        findViewById(R.id.incident_summary_next_visit).setOnClickListener(ignored -> {
            if (!unlocked || summary == null || noteId == null) return;
            startActivity(new Intent(this, NextVisitActivity.class)
                .putExtra(NextVisitActivity.EXTRA_NOTE_ID, noteId));
        });
        findViewById(R.id.incident_summary_back).setOnClickListener(
            ignored -> finish()
        );
        closeSensitiveSurface();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (unlocked) {
            loadSummary();
        } else if (
            promptAfterResume && authorization != null && noteId != null &&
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
    }

    private void loadSummary() {
        summary = null;
        if (noteId != null) {
            try {
                IncidentNote note = null;
                for (IncidentNote candidate : new EncryptedNotebookStore(this).load()) {
                    if (noteId.equals(candidate.id)) {
                        note = candidate;
                        break;
                    }
                }
                if (note != null) {
                    List<IncidentAttachment> attachments =
                        new EncryptedIncidentAttachmentStore(this).list(note.id);
                    summary = IncidentCaseSummaryFormatter.format(
                        this,
                        note,
                        attachments
                    );
                }
            } catch (Exception ignored) {
                summary = null;
            }
        }

        boolean available = summary != null;
        TextView status = findViewById(R.id.incident_summary_status);
        TextView text = findViewById(R.id.incident_summary_text);
        if (available) {
            text.setText(summary);
            status.setVisibility(View.GONE);
        } else {
            text.setText("");
            status.setText(R.string.incident_summary_unavailable);
            status.setVisibility(View.VISIBLE);
        }
        findViewById(R.id.incident_summary_edit).setEnabled(available);
        findViewById(R.id.incident_summary_copy).setEnabled(available);
        findViewById(R.id.incident_summary_share).setEnabled(available);
        findViewById(R.id.incident_summary_export).setEnabled(available);
        findViewById(R.id.incident_summary_dossier).setEnabled(available);
        findViewById(R.id.incident_summary_helper).setEnabled(available);
        findViewById(R.id.incident_summary_next_visit).setEnabled(available);
    }

    private void editDetails() {
        if (noteId == null || summary == null) {
            return;
        }
        Intent editor = new Intent(this, NoteEditorActivity.class);
        editor.putExtra(NoteEditorActivity.EXTRA_NOTE_ID, noteId);
        startActivity(editor);
    }

    private void copy() {
        if (summary == null) {
            return;
        }
        new AlertDialog.Builder(this)
            .setTitle(R.string.incident_summary_copy_title)
            .setMessage(R.string.incident_summary_copy_warning)
            .setPositiveButton(
                R.string.incident_summary_copy,
                (dialog, which) -> authorizeExternalization(OPERATION_COPY)
            )
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void share() {
        if (summary == null) {
            return;
        }
        new AlertDialog.Builder(this)
            .setTitle(R.string.incident_summary_share_title)
            .setMessage(R.string.incident_summary_share_warning)
            .setPositiveButton(
                R.string.continue_to_share,
                (dialog, which) -> authorizeExternalization(OPERATION_SHARE)
            )
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void requestOpenAuthorization() {
        if (noteId == null) {
            showAuthorizationStatus(R.string.vault_unlock_failed);
            return;
        }
        beginAuthorization(
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
            noteId,
            REQUEST_OPEN,
            R.string.vault_unlock_message
        );
    }

    private void authorizeExternalization(String operation) {
        if (!unlocked || summary == null || noteId == null) return;
        pendingOperation = operation;
        pendingTarget = externalizationTarget(operation, summary);
        DeviceCredentialAuthorization.Action action = OPERATION_COPY.equals(operation)
            ? DeviceCredentialAuthorization.Action.SHARE_INCIDENT
            : DeviceCredentialAuthorization.Action.SHARE_INCIDENT;
        int requestCode = OPERATION_COPY.equals(operation)
            ? REQUEST_COPY
            : REQUEST_SHARE;
        if (!beginAuthorization(
            action,
            pendingTarget,
            requestCode,
            R.string.vault_unlock_externalize_message
        )) {
            clearPendingOperation();
        }
    }

    private boolean beginAuthorization(
        DeviceCredentialAuthorization.Action action,
        String target,
        int requestCode,
        int description
    ) {
        if (authorization == null) {
            showAuthorizationStatus(R.string.vault_unlock_failed);
            return false;
        }
        DeviceCredentialAuthorization.BeginResult result = authorization.begin(
            action,
            target,
            requestCode,
            getString(R.string.vault_unlock_title),
            getString(description)
        );
        if (result.hasPrompt()) {
            try {
                startActivityForResult(result.intent, result.requestCode);
                return true;
            } catch (ActivityNotFoundException exception) {
                authorization.cancelPending();
                showAuthorizationStatus(R.string.vault_unlock_failed);
                return false;
            }
        }
        if (
            result.status == DeviceCredentialAuthorization.BeginStatus
                .DEVICE_CREDENTIAL_NOT_CONFIGURED
        ) {
            showAuthorizationStatus(R.string.vault_unlock_no_secure_lock);
        } else if (
            result.status == DeviceCredentialAuthorization.BeginStatus
                .ACTIVE_CAPTURE_NOT_INTERRUPTED
        ) {
            showAuthorizationStatus(R.string.vault_unlock_active_capture);
        } else {
            showAuthorizationStatus(R.string.vault_unlock_failed);
        }
        return false;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_OPEN) {
            if (authorization == null || noteId == null) return;
            DeviceCredentialAuthorization.Result result =
                authorization.consumeResult(
                    requestCode,
                    resultCode,
                    DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
                    noteId
                );
            if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
                unlocked = true;
                findViewById(R.id.incident_summary_unlock).setVisibility(View.GONE);
                loadSummary();
            } else {
                closeSensitiveSurface();
                showAuthorizationResult(result);
            }
            return;
        }
        if (requestCode != REQUEST_COPY && requestCode != REQUEST_SHARE) return;
        String operation = pendingOperation;
        String target = pendingTarget;
        if (
            authorization == null || operation == null || target == null ||
            summary == null
        ) {
            clearPendingOperation();
            showAuthorizationStatus(R.string.vault_unlock_failed);
            return;
        }
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            requestCode,
            resultCode,
            DeviceCredentialAuthorization.Action.SHARE_INCIDENT,
            target
        );
        if (result != DeviceCredentialAuthorization.Result.AUTHORIZED) {
            clearPendingOperation();
            showAuthorizationResult(result);
            return;
        }
        loadSummary();
        if (
            summary == null ||
            !target.equals(externalizationTarget(operation, summary))
        ) {
            clearPendingOperation();
            showAuthorizationStatus(R.string.vault_unlock_failed);
            return;
        }
        clearPendingOperation();
        if (OPERATION_COPY.equals(operation)) performCopy();
        else if (OPERATION_SHARE.equals(operation)) performShare();
    }

    private void performCopy() {
        ClipboardManager clipboard =
            (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        ClipData clip = ClipData.newPlainText(
            getString(R.string.saved_summary_clip_label),
            summary
        );
        if (Build.VERSION.SDK_INT >= 33) {
            PersistableBundle extras = new PersistableBundle();
            extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
            clip.getDescription().setExtras(extras);
        }
        clipboard.setPrimaryClip(clip);
        Toast.makeText(
            this,
            R.string.incident_summary_copied,
            Toast.LENGTH_SHORT
        ).show();
    }

    private void performShare() {
        Intent share = new Intent(Intent.ACTION_SEND);
        share.setType("text/plain");
        share.putExtra(Intent.EXTRA_TEXT, summary);
        try {
            startActivity(Intent.createChooser(
                share,
                getString(R.string.incident_summary_share_chooser)
            ));
        } catch (ActivityNotFoundException exception) {
            Toast.makeText(this, R.string.no_share_app, Toast.LENGTH_SHORT).show();
        }
    }

    private void closeSensitiveSurface() {
        unlocked = false;
        summary = null;
        ((TextView) findViewById(R.id.incident_summary_text)).setText("");
        findViewById(R.id.incident_summary_unlock).setVisibility(View.VISIBLE);
        findViewById(R.id.incident_summary_edit).setEnabled(false);
        findViewById(R.id.incident_summary_copy).setEnabled(false);
        findViewById(R.id.incident_summary_share).setEnabled(false);
        findViewById(R.id.incident_summary_export).setEnabled(false);
        findViewById(R.id.incident_summary_dossier).setEnabled(false);
        findViewById(R.id.incident_summary_helper).setEnabled(false);
        findViewById(R.id.incident_summary_next_visit).setEnabled(false);
    }

    private void showAuthorizationResult(DeviceCredentialAuthorization.Result result) {
        if (result == DeviceCredentialAuthorization.Result.DENIED_OR_CANCELLED) {
            showAuthorizationStatus(R.string.vault_unlock_cancelled);
        } else if (
            result ==
                DeviceCredentialAuthorization.Result.ACTIVE_CAPTURE_NOT_INTERRUPTED
        ) {
            showAuthorizationStatus(R.string.vault_unlock_active_capture);
        } else {
            showAuthorizationStatus(R.string.vault_unlock_failed);
        }
    }

    private void showAuthorizationStatus(int message) {
        TextView value = findViewById(R.id.incident_summary_status);
        value.setText(message);
        value.setVisibility(View.VISIBLE);
    }

    private String externalizationTarget(String operation, String value) {
        return noteId + ":" + operation + ":" + sha256(value);
    }

    private static String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = value.getBytes(StandardCharsets.UTF_8);
            byte[] hashed = digest.digest(encoded);
            Arrays.fill(encoded, (byte) 0);
            StringBuilder output = new StringBuilder();
            for (byte item : hashed) {
                output.append(String.format(Locale.ROOT, "%02x", item & 0xff));
            }
            Arrays.fill(hashed, (byte) 0);
            return output.toString();
        } catch (Exception exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    private void clearPendingOperation() {
        pendingOperation = null;
        pendingTarget = null;
    }

    private void requestExport() {
        if (summary == null) {
            return;
        }
        setResult(RESULT_EXPORT_PACK);
        finish();
    }

    private void openDossier() {
        if (noteId == null || summary == null) return;
        Intent intent = new Intent(this, IncidentDossierActivity.class);
        intent.putExtra(IncidentDossierActivity.EXTRA_NOTE_ID, noteId);
        startActivity(intent);
    }
}
