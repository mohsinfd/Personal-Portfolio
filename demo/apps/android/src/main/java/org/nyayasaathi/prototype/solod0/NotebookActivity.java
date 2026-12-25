package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.method.HideReturnsTransformationMethod;
import android.text.method.PasswordTransformationMethod;
import android.view.LayoutInflater;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class NotebookActivity extends Activity {
    private static final int REQUEST_RESTORE_ENCRYPTED_PACKAGE = 1001;
    private static final int REQUEST_OPEN_VAULT = 1002;
    private static final int REQUEST_AUTHORIZE_RESTORE = 1003;
    private static final int REQUEST_AUTHORIZE_DELETE = 1004;
    private static final int REQUEST_CREATE_WHOLE_VAULT = 1005;
    private static final int REQUEST_OPEN_WHOLE_VAULT = 1006;
    private static final int REQUEST_AUTHORIZE_WHOLE_VAULT_EXPORT = 1007;
    private static final int REQUEST_AUTHORIZE_WHOLE_VAULT_RESTORE = 1008;
    private static final int MIN_PACKAGE_PASSPHRASE_CHARS = 12;
    private static final int MAX_PACKAGE_PASSPHRASE_CHARS = 128;
    private static final int MIN_VAULT_PASSPHRASE_CHARS = 12;
    private static final int MAX_VAULT_PASSPHRASE_CHARS = 256;
    private static final String WHOLE_VAULT_EXPORT_TARGET_PREFIX =
        "whole_vault_export_v1:";
    private static final String WHOLE_VAULT_RESTORE_TARGET_PREFIX =
        "whole_vault_restore_v1:";

    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private EncryptedNotebookStore store;
    private DeviceCredentialAuthorization authorization;
    private LinearLayout notesContainer;
    private TextView emptyState;
    private TextView status;
    private TextView vaultStatus;
    private Button unlockButton;
    private Button restoreButton;
    private Button deleteEverythingButton;
    private Button vaultMigrationExportButton;
    private Button vaultMigrationRestoreButton;
    private TextView vaultMigrationStatus;
    private ProgressBar vaultMigrationProgress;
    private Uri pendingRestoreUri;
    private String pendingRestoreTarget;
    private Uri pendingVaultMigrationUri;
    private String pendingVaultMigrationTarget;
    private String pendingExportFingerprint;
    private VaultMigrationFlow vaultMigrationFlow = VaultMigrationFlow.NONE;
    private AlertDialog vaultMigrationPassphraseDialog;
    private EditText vaultMigrationPassphraseInput;
    private EditText vaultMigrationPassphraseConfirmation;
    private boolean unlocked;
    private boolean busy;
    private boolean refreshPending;
    private boolean vaultMigrationRecoveryComplete;
    private boolean resumed;
    private boolean promptAfterResume = true;

    private enum VaultMigrationFlow {
        NONE,
        EXPORT_AUTHORIZATION,
        EXPORT_PICKER,
        RESTORE_PICKER,
        RESTORE_AUTHORIZATION
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        LanguageController.apply(this);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        setContentView(R.layout.activity_notebook);
        SystemBarInsets.apply(findViewById(R.id.notebook_screen_root));

        store = new EncryptedNotebookStore(this);
        notesContainer = findViewById(R.id.notebook_notes_container);
        emptyState = findViewById(R.id.notebook_empty);
        status = findViewById(R.id.notebook_status);
        vaultStatus = findViewById(R.id.notebook_vault_status);
        unlockButton = findViewById(R.id.notebook_unlock_button);
        restoreButton = findViewById(R.id.encrypted_package_restore_button);
        deleteEverythingButton = findViewById(R.id.delete_everything_button);
        vaultMigrationExportButton = findViewById(
            R.id.vault_migration_export_button
        );
        vaultMigrationRestoreButton = findViewById(
            R.id.vault_migration_restore_button
        );
        vaultMigrationStatus = findViewById(R.id.vault_migration_status);
        vaultMigrationProgress = findViewById(R.id.vault_migration_progress);

        findViewById(R.id.notebook_language_button).setOnClickListener(
            ignored -> {
                clearVaultMigrationContinuation(true);
                dismissVaultMigrationPassphraseDialog();
                LanguageController.toggle(this);
            }
        );
        findViewById(R.id.notebook_back_button).setOnClickListener(
            ignored -> finish()
        );
        unlockButton.setOnClickListener(ignored -> requestOpenAuthorization());
        deleteEverythingButton.setOnClickListener(
            ignored -> confirmDeleteEverything()
        );
        restoreButton.setOnClickListener(
            ignored -> chooseEncryptedPackageForRestore()
        );
        vaultMigrationExportButton.setOnClickListener(
            ignored -> prepareWholeVaultExport()
        );
        vaultMigrationRestoreButton.setOnClickListener(
            ignored -> chooseWholeVaultForRestore()
        );

        try {
            authorization = new DeviceCredentialAuthorization(this);
            authorization.restoreState(savedInstanceState);
        } catch (RuntimeException exception) {
            authorization = null;
            promptAfterResume = false;
            showStatus(R.string.vault_unlock_failed);
        }
        closeSensitiveSurface();
        recoverWholeVaultMigrationBeforeAccess();
        if (!PrototypeGuard.isActive()) {
            showStatus(R.string.prototype_expired);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (!vaultMigrationRecoveryComplete) {
            return;
        }
        if (unlocked) {
            refreshNotesAndInventory();
        } else if (
            promptAfterResume && authorization != null &&
            !authorization.hasPendingRequest()
        ) {
            promptAfterResume = false;
            requestOpenAuthorization();
        }
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle output) {
        clearVaultMigrationContinuation(true);
        dismissVaultMigrationPassphraseDialog();
        super.onSaveInstanceState(output);
        if (authorization != null) authorization.saveState(output);
        // Unlocked state and one-shot sensitive continuations are not saved.
    }

    private void recoverWholeVaultMigrationBeforeAccess() {
        vaultMigrationRecoveryComplete = false;
        setBusy(true);
        showVaultMigrationStatus(R.string.vault_migration_recovery, true);
        ioExecutor.execute(() -> {
            WholeVaultMigrationCoordinator.Result result = null;
            boolean failed = false;
            try {
                result = WholeVaultMigrationCoordinator.recoverPending(this);
            } catch (Exception exception) {
                failed = true;
            }
            WholeVaultMigrationCoordinator.Result completed = result;
            boolean recoveryFailed = failed;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (
                    !recoveryFailed && completed != null &&
                    (completed.status == WholeVaultMigrationCoordinator.Status
                        .NO_JOURNAL ||
                    completed.status == WholeVaultMigrationCoordinator.Status
                        .RECOVERED)
                ) {
                    vaultMigrationRecoveryComplete = true;
                    showVaultMigrationStatus(
                        completed.status ==
                            WholeVaultMigrationCoordinator.Status.RECOVERED
                            ? R.string.vault_migration_restored
                            : R.string.vault_migration_ready,
                        false
                    );
                    setSensitiveControlsEnabled(unlocked);
                    if (
                        resumed && promptAfterResume && authorization != null &&
                        !authorization.hasPendingRequest()
                    ) {
                        promptAfterResume = false;
                        requestOpenAuthorization();
                    }
                    return;
                }
                vaultMigrationRecoveryComplete = false;
                closeSensitiveSurface();
                showVaultMigrationStatus(
                    completed != null && completed.status ==
                        WholeVaultMigrationCoordinator.Status.RECOVERY_CONFLICT
                        ? R.string.vault_migration_recovery_conflict
                        : R.string.vault_migration_recovery_required,
                    false
                );
            });
        });
    }

    private void requestOpenAuthorization() {
        beginAuthorization(
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
            "private_vault_v1",
            REQUEST_OPEN_VAULT,
            R.string.vault_unlock_message
        );
    }

    private boolean beginAuthorization(
        DeviceCredentialAuthorization.Action action,
        String target,
        int requestCode,
        int description
    ) {
        if (busy || authorization == null) {
            showStatus(R.string.vault_unlock_failed);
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

    private void consumeOpenAuthorization(int resultCode) {
        if (authorization == null) return;
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_OPEN_VAULT,
            resultCode,
            DeviceCredentialAuthorization.Action.OPEN_PRIVATE_VAULT,
            "private_vault_v1"
        );
        if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
            unlocked = true;
            unlockButton.setVisibility(View.GONE);
            setSensitiveControlsEnabled(true);
            refreshNotesAndInventory();
        } else {
            closeSensitiveSurface();
            showAuthorizationResult(result);
        }
    }

    private void refreshNotesAndInventory() {
        if (
            !vaultMigrationRecoveryComplete || !unlocked || busy ||
            refreshPending
        ) return;
        refreshPending = true;
        vaultStatus.setText(R.string.vault_status_loading);
        ioExecutor.execute(() -> {
            List<IncidentNote> notes = null;
            LocalVaultInventory.Snapshot inventory = null;
            int error = 0;
            try {
                IncidentPackageRestoreCoordinator.recoverPending(this);
                notes = store.load();
                inventory = LocalVaultInventory.inspect(this);
            } catch (IncidentPackageRestoreCoordinator.RestoreException exception) {
                error = R.string.encrypted_package_recovery_blocked;
            } catch (EncryptedNotebookStore.StoreException exception) {
                error = R.string.private_notebook_unavailable;
            } catch (RuntimeException exception) {
                error = R.string.vault_status_unavailable;
            }
            List<IncidentNote> completedNotes = notes;
            LocalVaultInventory.Snapshot completedInventory = inventory;
            int completedError = error;
            runOnUiThread(() -> {
                refreshPending = false;
                if (isFinishing() || isDestroyed() || !unlocked) return;
                if (completedError != 0 || completedNotes == null) {
                    notesContainer.removeAllViews();
                    emptyState.setVisibility(View.GONE);
                    vaultStatus.setText(R.string.vault_status_unavailable);
                    showStatus(
                        completedError == 0
                            ? R.string.private_notebook_unavailable
                            : completedError
                    );
                    setSensitiveControlsEnabled(false);
                    deleteEverythingButton.setEnabled(
                        !busy && vaultMigrationRecoveryComplete
                    );
                    return;
                }
                renderNotes(completedNotes);
                renderInventory(completedInventory);
                setSensitiveControlsEnabled(true);
            });
        });
    }

    private void renderNotes(List<IncidentNote> notes) {
        notesContainer.removeAllViews();
        emptyState.setVisibility(notes.isEmpty() ? View.VISIBLE : View.GONE);
        for (IncidentNote note : notes) {
            Button button = (Button) LayoutInflater.from(this).inflate(
                R.layout.item_incident_note,
                notesContainer,
                false
            );
            button.setText(getString(
                note.isActive()
                    ? R.string.notebook_item_active_format
                    : R.string.notebook_item_completed_format,
                NotebookLabels.scenario(this, note.scenario),
                NotebookLabels.city(this, note.city),
                NotebookLabels.time(note.createdAtEpochMs)
            ));
            button.setOnClickListener(ignored -> openNote(note.id));
            notesContainer.addView(button);
            if (!note.isActive()) {
                Button followUp = new Button(this, null, 0, R.style.SecondaryButton);
                followUp.setText(R.string.visit_title);
                followUp.setContentDescription(getString(R.string.visit_title) + " · " + button.getText());
                followUp.setOnClickListener(ignored -> {
                    if (!unlocked || busy) return;
                    startActivity(new Intent(this, NextVisitActivity.class)
                        .putExtra(NextVisitActivity.EXTRA_NOTE_ID, note.id));
                });
                notesContainer.addView(followUp, new LinearLayout.LayoutParams(-1, -2));
            }
        }
    }

    private void renderInventory(LocalVaultInventory.Snapshot snapshot) {
        if (snapshot == null || !snapshot.hasExactCategoryCounts()) {
            vaultStatus.setText(R.string.vault_status_unavailable);
            return;
        }
        LocalVaultInventory.CategoryStatus incidents = snapshot.category(
            LocalVaultInventory.Category.INCIDENTS
        );
        LocalVaultInventory.CategoryStatus attachments = snapshot.category(
            LocalVaultInventory.Category.INCIDENT_ATTACHMENTS
        );
        LocalVaultInventory.CategoryStatus contacts = snapshot.category(
            LocalVaultInventory.Category.TRUSTED_CONTACTS
        );
        LocalVaultInventory.CategoryStatus alerts = snapshot.category(
            LocalVaultInventory.Category.MANUAL_ALERT_HISTORY
        );
        LocalVaultInventory.CategoryStatus practice = snapshot.category(
            LocalVaultInventory.Category.PRACTICE_AUDIO
        );
        vaultStatus.setText(getString(
            R.string.vault_status_format,
            incidents.itemCount,
            attachments.itemCount,
            formatBytes(attachments.storedBytes),
            contacts.itemCount,
            alerts.itemCount,
            practice.itemCount,
            formatBytes(practice.storedBytes),
            formatBytes(attachments.capacity.maximumBytesPerIncident),
            formatBytes(attachments.capacity.maximumContentBytes),
            recoverySummary(snapshot)
        ));
    }

    private String recoverySummary(LocalVaultInventory.Snapshot snapshot) {
        if (!snapshot.hasRecoveryBlockers()) {
            return getString(R.string.vault_recovery_none);
        }
        boolean audio = false;
        boolean video = false;
        boolean restore = false;
        boolean other = false;
        for (LocalVaultInventory.RecoveryBlocker blocker :
            snapshot.recoveryBlockers) {
            switch (blocker) {
                case ACTIVE_AUDIO_CAPTURE:
                case AUDIO_CAPTURE_RECOVERY_PENDING:
                case PRACTICE_AUDIO_RECOVERY_PENDING:
                    audio = true;
                    break;
                case ACTIVE_MEDIA_CAPTURE_OR_REVIEW:
                case VIDEO_CAPTURE_RECOVERY_PENDING:
                case MEDIA_CLEANUP_UNCONFIRMED:
                    video = true;
                    break;
                case INCIDENT_RESTORE_PENDING:
                    restore = true;
                    break;
                default:
                    other = true;
                    break;
            }
        }
        int groups = (audio ? 1 : 0) + (video ? 1 : 0) +
            (restore ? 1 : 0) + (other ? 1 : 0);
        if (groups > 1) return getString(R.string.vault_recovery_multiple);
        if (audio) return getString(R.string.vault_recovery_audio);
        if (video) return getString(R.string.vault_recovery_video);
        if (restore) return getString(R.string.vault_recovery_restore);
        return getString(R.string.vault_recovery_other);
    }

    private void prepareWholeVaultExport() {
        if (!canStartVaultMigration()) return;
        clearVaultMigrationContinuation(true);
        setBusy(true);
        showVaultMigrationStatus(R.string.vault_migration_checking_source, true);
        ioExecutor.execute(() -> {
            String fingerprint = null;
            try {
                LocalVaultInventory.Snapshot inventory =
                    LocalVaultInventory.inspect(this);
                if (!inventory.isStableForWholeVaultOperation()) {
                    throw new IllegalStateException("Vault inventory is not stable");
                }
                WholeVaultArchive.PreparedArchive prepared =
                    WholeVaultArchive.prepare(this);
                fingerprint = prepared.snapshot.vaultFingerprint;
            } catch (Exception exception) {
                // Public copy remains content-free and does not distinguish a
                // category, recovery artifact, capacity probe or key failure.
            }
            String completedFingerprint = fingerprint;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (completedFingerprint == null) {
                    showVaultMigrationStatus(
                        R.string.vault_migration_source_unavailable,
                        false
                    );
                    return;
                }
                pendingExportFingerprint = completedFingerprint;
                pendingVaultMigrationTarget =
                    WHOLE_VAULT_EXPORT_TARGET_PREFIX + completedFingerprint;
                vaultMigrationFlow = VaultMigrationFlow.EXPORT_AUTHORIZATION;
                showVaultMigrationStatus(
                    R.string.vault_migration_awaiting_device_confirmation,
                    false
                );
                if (!beginAuthorization(
                    DeviceCredentialAuthorization.Action.EXPORT_WHOLE_VAULT,
                    pendingVaultMigrationTarget,
                    REQUEST_AUTHORIZE_WHOLE_VAULT_EXPORT,
                    R.string.vault_migration_export_credential
                )) {
                    clearVaultMigrationContinuation(false);
                    showVaultMigrationStatus(
                        R.string.vault_migration_authorization_not_completed,
                        false
                    );
                }
            });
        });
    }

    private void consumeWholeVaultExportAuthorization(int resultCode) {
        if (
            authorization == null ||
            vaultMigrationFlow != VaultMigrationFlow.EXPORT_AUTHORIZATION ||
            pendingVaultMigrationTarget == null ||
            pendingExportFingerprint == null
        ) {
            clearVaultMigrationContinuation(true);
            showVaultMigrationStatus(R.string.vault_migration_cancelled, false);
            return;
        }
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_AUTHORIZE_WHOLE_VAULT_EXPORT,
            resultCode,
            DeviceCredentialAuthorization.Action.EXPORT_WHOLE_VAULT,
            pendingVaultMigrationTarget
        );
        pendingVaultMigrationTarget = null;
        if (result != DeviceCredentialAuthorization.Result.AUTHORIZED) {
            clearVaultMigrationContinuation(false);
            showAuthorizationResult(result);
            showVaultMigrationStatus(
                R.string.vault_migration_authorization_not_completed,
                false
            );
            return;
        }
        vaultMigrationFlow = VaultMigrationFlow.EXPORT_PICKER;
        showVaultMigrationStatus(
            R.string.vault_migration_awaiting_destination,
            false
        );
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType(EncryptedVaultTransport.MIME_TYPE);
        picker.putExtra(
            Intent.EXTRA_TITLE,
            getString(R.string.vault_migration_export_name)
        );
        try {
            startActivityForResult(picker, REQUEST_CREATE_WHOLE_VAULT);
        } catch (ActivityNotFoundException exception) {
            clearVaultMigrationContinuation(false);
            showStatus(R.string.incident_pack_no_file_picker);
        }
    }

    private void consumeWholeVaultExportDestination(
        int resultCode,
        Intent data
    ) {
        Uri destination = data == null ? null : data.getData();
        String fingerprint = pendingExportFingerprint;
        boolean valid = resultCode == RESULT_OK && destination != null &&
            unlocked && vaultMigrationRecoveryComplete &&
            vaultMigrationFlow == VaultMigrationFlow.EXPORT_PICKER &&
            fingerprint != null;
        clearVaultMigrationContinuation(false);
        if (!valid) {
            showVaultMigrationStatus(R.string.vault_migration_cancelled, false);
            return;
        }
        showVaultMigrationStatus(
            R.string.vault_migration_awaiting_passphrase,
            false
        );
        promptForWholeVaultPassphrase(destination, fingerprint, true);
    }

    private void chooseWholeVaultForRestore() {
        if (!canStartVaultMigration()) return;
        clearVaultMigrationContinuation(true);
        new AlertDialog.Builder(this)
            .setTitle(R.string.vault_migration_restore_action)
            .setMessage(getString(R.string.vault_migration_clean_target) +
                "\n\n" + getString(R.string.vault_migration_external_warning))
            .setPositiveButton(
                R.string.vault_migration_restore_picker,
                (dialog, which) -> launchWholeVaultRestorePicker()
            )
            .setNegativeButton(
                android.R.string.cancel,
                (dialog, which) -> showVaultMigrationStatus(
                    R.string.vault_migration_cancelled,
                    false
                )
            )
            .show();
    }

    private void launchWholeVaultRestorePicker() {
        vaultMigrationFlow = VaultMigrationFlow.RESTORE_PICKER;
        showVaultMigrationStatus(
            R.string.vault_migration_awaiting_source,
            false
        );
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType(EncryptedVaultTransport.MIME_TYPE);
        try {
            startActivityForResult(picker, REQUEST_OPEN_WHOLE_VAULT);
        } catch (ActivityNotFoundException exception) {
            clearVaultMigrationContinuation(false);
            showStatus(R.string.incident_pack_no_file_picker);
        }
    }

    private void consumeWholeVaultRestoreSource(int resultCode, Intent data) {
        Uri source = data == null ? null : data.getData();
        if (
            resultCode != RESULT_OK || source == null || !unlocked ||
            !vaultMigrationRecoveryComplete ||
            vaultMigrationFlow != VaultMigrationFlow.RESTORE_PICKER
        ) {
            clearVaultMigrationContinuation(false);
            showVaultMigrationStatus(R.string.vault_migration_cancelled, false);
            return;
        }
        pendingVaultMigrationUri = source;
        pendingVaultMigrationTarget =
            WHOLE_VAULT_RESTORE_TARGET_PREFIX + sha256(source.toString());
        vaultMigrationFlow = VaultMigrationFlow.RESTORE_AUTHORIZATION;
        showVaultMigrationStatus(
            R.string.vault_migration_awaiting_device_confirmation,
            false
        );
        if (!beginAuthorization(
            DeviceCredentialAuthorization.Action.RESTORE_WHOLE_VAULT,
            pendingVaultMigrationTarget,
            REQUEST_AUTHORIZE_WHOLE_VAULT_RESTORE,
            R.string.vault_migration_restore_credential
        )) {
            clearVaultMigrationContinuation(false);
            showVaultMigrationStatus(
                R.string.vault_migration_authorization_not_completed,
                false
            );
        }
    }

    private void consumeWholeVaultRestoreAuthorization(int resultCode) {
        if (
            authorization == null ||
            vaultMigrationFlow != VaultMigrationFlow.RESTORE_AUTHORIZATION ||
            pendingVaultMigrationUri == null ||
            pendingVaultMigrationTarget == null
        ) {
            clearVaultMigrationContinuation(true);
            showVaultMigrationStatus(R.string.vault_migration_cancelled, false);
            return;
        }
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_AUTHORIZE_WHOLE_VAULT_RESTORE,
            resultCode,
            DeviceCredentialAuthorization.Action.RESTORE_WHOLE_VAULT,
            pendingVaultMigrationTarget
        );
        Uri source = pendingVaultMigrationUri;
        clearVaultMigrationContinuation(false);
        if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
            showVaultMigrationStatus(
                R.string.vault_migration_awaiting_passphrase,
                false
            );
            promptForWholeVaultPassphrase(source, null, false);
        } else {
            showAuthorizationResult(result);
            showVaultMigrationStatus(
                R.string.vault_migration_authorization_not_completed,
                false
            );
        }
    }

    private void promptForWholeVaultPassphrase(
        Uri uri,
        String expectedFingerprint,
        boolean export
    ) {
        dismissVaultMigrationPassphraseDialog();
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(
            getResources().getDimensionPixelSize(R.dimen.screen_padding),
            getResources().getDimensionPixelSize(R.dimen.screen_padding),
            getResources().getDimensionPixelSize(R.dimen.screen_padding),
            0
        );
        content.setSaveEnabled(false);
        content.setImportantForAutofill(
            View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        );
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setSaveEnabled(false);
        scroll.addView(content);

        TextView caution = new TextView(this);
        caution.setText(
            export
                ? R.string.vault_migration_passphrase_caution
                : R.string.vault_migration_clean_target
        );
        content.addView(caution, matchWidthWrapHeight());
        if (export) {
            TextView externalWarning = new TextView(this);
            externalWarning.setText(R.string.vault_migration_external_warning);
            content.addView(externalWarning, matchWidthWrapHeight());
        }

        EditText passphrase = migrationPassphraseInput(
            export
                ? R.string.vault_migration_new_passphrase_hint
                : R.string.vault_migration_restore_passphrase_hint
        );
        content.addView(passphrase, matchWidthWrapHeight());
        EditText confirmation = null;
        if (export) {
            confirmation = migrationPassphraseInput(
                R.string.vault_migration_confirm_passphrase_hint
            );
            content.addView(confirmation, matchWidthWrapHeight());
        }
        EditText finalConfirmation = confirmation;
        CheckBox show = new CheckBox(this);
        show.setText(R.string.vault_migration_show_passphrase);
        show.setContentDescription(getString(
            R.string.vault_migration_show_passphrase
        ));
        show.setMinHeight(getResources().getDimensionPixelSize(
            R.dimen.touch_target_minimum
        ));
        show.setOnCheckedChangeListener((button, checked) -> {
            passphrase.setTransformationMethod(
                checked
                    ? HideReturnsTransformationMethod.getInstance()
                    : PasswordTransformationMethod.getInstance()
            );
            passphrase.setSelection(passphrase.length());
            if (finalConfirmation != null) {
                finalConfirmation.setTransformationMethod(
                    checked
                        ? HideReturnsTransformationMethod.getInstance()
                        : PasswordTransformationMethod.getInstance()
                );
                finalConfirmation.setSelection(finalConfirmation.length());
            }
        });
        content.addView(show, matchWidthWrapHeight());

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle(
                export
                    ? R.string.vault_migration_new_passphrase_title
                    : R.string.vault_migration_restore_passphrase_title
            )
            .setView(scroll)
            .setPositiveButton(
                export
                    ? R.string.vault_migration_export_confirm
                    : R.string.vault_migration_restore_confirm,
                null
            )
            .setNegativeButton(android.R.string.cancel, null)
            .create();
        dialog.setCanceledOnTouchOutside(false);
        vaultMigrationPassphraseDialog = dialog;
        vaultMigrationPassphraseInput = passphrase;
        vaultMigrationPassphraseConfirmation = confirmation;
        dialog.setOnDismissListener(ignored -> {
            passphrase.setText("");
            if (finalConfirmation != null) finalConfirmation.setText("");
            if (vaultMigrationPassphraseDialog == dialog) {
                vaultMigrationPassphraseDialog = null;
                vaultMigrationPassphraseInput = null;
                vaultMigrationPassphraseConfirmation = null;
            }
        });
        dialog.setOnShowListener(ignored -> {
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setOnClickListener(
                button -> {
                    dialog.dismiss();
                    showVaultMigrationStatus(
                        R.string.vault_migration_cancelled,
                        false
                    );
                }
            );
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(
                button -> {
                    char[] first = copyChars(passphrase.getText());
                    char[] second = finalConfirmation == null
                        ? null
                        : copyChars(finalConfirmation.getText());
                    if (
                        first.length < MIN_VAULT_PASSPHRASE_CHARS ||
                        first.length > MAX_VAULT_PASSPHRASE_CHARS
                    ) {
                        Arrays.fill(first, '\0');
                        if (second != null) Arrays.fill(second, '\0');
                        passphrase.setError(getString(
                            R.string.vault_migration_passphrase_length_error
                        ));
                        return;
                    }
                    if (second != null && !Arrays.equals(first, second)) {
                        Arrays.fill(first, '\0');
                        Arrays.fill(second, '\0');
                        finalConfirmation.setError(getString(
                            R.string.vault_migration_passphrase_match_error
                        ));
                        return;
                    }
                    if (second != null) Arrays.fill(second, '\0');
                    passphrase.setText("");
                    if (finalConfirmation != null) {
                        finalConfirmation.setText("");
                    }
                    dialog.dismiss();
                    if (export) {
                        exportWholeVault(uri, expectedFingerprint, first);
                    } else {
                        restoreWholeVault(uri, first);
                    }
                }
            );
            passphrase.requestFocus();
            if (dialog.getWindow() != null) {
                dialog.getWindow().setSoftInputMode(
                    WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
                );
            }
        });
        dialog.show();
    }

    private EditText migrationPassphraseInput(int hint) {
        EditText input = new EditText(this);
        input.setHint(hint);
        input.setContentDescription(getString(hint));
        input.setSingleLine(true);
        input.setSaveEnabled(false);
        input.setMinHeight(getResources().getDimensionPixelSize(
            R.dimen.touch_target_minimum
        ));
        input.setInputType(
            InputType.TYPE_CLASS_TEXT |
            InputType.TYPE_TEXT_VARIATION_PASSWORD |
            InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        );
        input.setTransformationMethod(PasswordTransformationMethod.getInstance());
        input.setFilters(new InputFilter[] {
            new InputFilter.LengthFilter(MAX_VAULT_PASSPHRASE_CHARS)
        });
        return input;
    }

    private LinearLayout.LayoutParams matchWidthWrapHeight() {
        return new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
    }

    private void exportWholeVault(
        Uri destination,
        String expectedFingerprint,
        char[] passphrase
    ) {
        setBusy(true);
        showVaultMigrationStatus(R.string.vault_migration_export_working, true);
        ioExecutor.execute(() -> {
            WholeVaultMigrationCoordinator.Result result = null;
            boolean changed = false;
            boolean failed = false;
            try {
                WholeVaultArchive.PreparedArchive current =
                    WholeVaultArchive.prepare(this);
                if (
                    expectedFingerprint == null ||
                    !expectedFingerprint.equals(
                        current.snapshot.vaultFingerprint
                    )
                ) {
                    changed = true;
                } else {
                    result = WholeVaultMigrationCoordinator.export(
                        this,
                        destination,
                        passphrase,
                        expectedFingerprint
                    );
                }
            } catch (Exception exception) {
                failed = true;
            } finally {
                Arrays.fill(passphrase, '\0');
            }
            WholeVaultMigrationCoordinator.Result completed = result;
            boolean sourceChanged = changed;
            boolean exportFailed = failed;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (sourceChanged) {
                    showVaultMigrationStatus(
                        R.string.vault_migration_source_changed,
                        false
                    );
                } else if (exportFailed || completed == null) {
                    showVaultMigrationStatus(
                        R.string.vault_migration_export_incomplete,
                        false
                    );
                } else {
                    showWholeVaultResult(completed, true);
                }
                refreshNotesAndInventory();
            });
        });
    }

    private void restoreWholeVault(Uri source, char[] passphrase) {
        setBusy(true);
        showVaultMigrationStatus(R.string.vault_migration_restore_working, true);
        ioExecutor.execute(() -> {
            WholeVaultMigrationCoordinator.Result result = null;
            boolean failed = false;
            try {
                result = WholeVaultMigrationCoordinator.restore(
                    this,
                    source,
                    passphrase
                );
            } catch (Exception exception) {
                failed = true;
            } finally {
                Arrays.fill(passphrase, '\0');
            }
            WholeVaultMigrationCoordinator.Result completed = result;
            boolean restoreFailed = failed;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (restoreFailed || completed == null) {
                    showVaultMigrationStatus(
                        R.string.vault_migration_invalid,
                        false
                    );
                } else {
                    showWholeVaultResult(completed, false);
                }
                refreshNotesAndInventory();
            });
        });
    }

    private void showWholeVaultResult(
        WholeVaultMigrationCoordinator.Result result,
        boolean export
    ) {
        int message;
        switch (result.status) {
            case EXPORTED:
                message = R.string.vault_migration_exported;
                break;
            case RESTORED:
            case RECOVERED:
                message = R.string.vault_migration_restored;
                break;
            case ALREADY_PRESENT:
                message = R.string.vault_migration_already_present;
                break;
            case TARGET_CONFLICT:
                message = R.string.vault_migration_conflict;
                break;
            case CAPACITY_UNAVAILABLE:
                message = R.string.vault_migration_capacity;
                break;
            case RECOVERY_REQUIRED:
                message = R.string.vault_migration_recovery_required;
                lockForWholeVaultRecovery();
                break;
            case RECOVERY_CONFLICT:
                message = R.string.vault_migration_recovery_conflict;
                lockForWholeVaultRecovery();
                break;
            case INVALID_OR_UNAVAILABLE:
                message = export
                    ? R.string.vault_migration_export_incomplete
                    : R.string.vault_migration_invalid;
                break;
            case NO_JOURNAL:
            default:
                message = export
                    ? R.string.vault_migration_export_incomplete
                    : R.string.vault_migration_invalid;
                break;
        }
        showVaultMigrationStatus(message, false);
    }

    private void lockForWholeVaultRecovery() {
        vaultMigrationRecoveryComplete = false;
        closeSensitiveSurface();
    }

    private boolean canStartVaultMigration() {
        return unlocked && vaultMigrationRecoveryComplete && !busy &&
            vaultMigrationFlow == VaultMigrationFlow.NONE &&
            vaultMigrationPassphraseDialog == null;
    }

    private void chooseEncryptedPackageForRestore() {
        if (busy || !unlocked) return;
        new AlertDialog.Builder(this)
            .setTitle(R.string.encrypted_package_restore_title)
            .setMessage(R.string.encrypted_package_restore_warning)
            .setPositiveButton(
                R.string.encrypted_package_choose_file,
                (dialog, which) -> {
                    Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    picker.addCategory(Intent.CATEGORY_OPENABLE);
                    picker.setType(EncryptedIncidentPackage.MIME_TYPE);
                    try {
                        startActivityForResult(
                            picker,
                            REQUEST_RESTORE_ENCRYPTED_PACKAGE
                        );
                    } catch (ActivityNotFoundException exception) {
                        showStatus(R.string.incident_pack_no_file_picker);
                    }
                }
            )
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void authorizeRestore(Uri source) {
        pendingRestoreUri = source;
        pendingRestoreTarget = "restore_incident:" + sha256(source.toString());
        if (!beginAuthorization(
            DeviceCredentialAuthorization.Action.RESTORE_INCIDENT,
            pendingRestoreTarget,
            REQUEST_AUTHORIZE_RESTORE,
            R.string.vault_unlock_restore_message
        )) {
            clearPendingRestore();
        }
    }

    private void consumeRestoreAuthorization(int resultCode) {
        if (
            authorization == null || pendingRestoreUri == null ||
            pendingRestoreTarget == null
        ) {
            clearPendingRestore();
            showStatus(R.string.vault_unlock_failed);
            return;
        }
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_AUTHORIZE_RESTORE,
            resultCode,
            DeviceCredentialAuthorization.Action.RESTORE_INCIDENT,
            pendingRestoreTarget
        );
        Uri source = pendingRestoreUri;
        clearPendingRestore();
        if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
            promptForRestorePassphrase(source);
        } else {
            showAuthorizationResult(result);
        }
    }

    private void promptForRestorePassphrase(Uri source) {
        View view = LayoutInflater.from(this).inflate(
            R.layout.dialog_encrypted_package_passphrase,
            null,
            false
        );
        EditText passphraseInput = view.findViewById(
            R.id.encrypted_package_passphrase
        );
        view.findViewById(
            R.id.encrypted_package_passphrase_confirm
        ).setVisibility(View.GONE);
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle(R.string.encrypted_package_restore_passphrase_title)
            .setView(view)
            .setPositiveButton(R.string.encrypted_package_restore_action, null)
            .setNegativeButton(android.R.string.cancel, null)
            .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(
            AlertDialog.BUTTON_POSITIVE
        ).setOnClickListener(button -> {
            char[] passphrase = copyChars(passphraseInput.getText());
            if (
                passphrase.length < MIN_PACKAGE_PASSPHRASE_CHARS ||
                passphrase.length > MAX_PACKAGE_PASSPHRASE_CHARS
            ) {
                Arrays.fill(passphrase, '\0');
                passphraseInput.setError(getString(
                    R.string.encrypted_package_passphrase_length_error
                ));
                return;
            }
            passphraseInput.setText("");
            dialog.dismiss();
            restoreEncryptedPackage(source, passphrase);
        }));
        dialog.show();
    }

    private void restoreEncryptedPackage(Uri source, char[] passphrase) {
        setBusy(true);
        showStatus(R.string.encrypted_package_restore_working);
        ioExecutor.execute(() -> {
            IncidentPackageRestoreCoordinator.Result result = null;
            boolean failed = false;
            try {
                result = IncidentPackageRestoreCoordinator.restore(
                    this,
                    source,
                    passphrase
                );
            } catch (Exception exception) {
                failed = true;
            } finally {
                Arrays.fill(passphrase, '\0');
            }
            IncidentPackageRestoreCoordinator.Result completed = result;
            boolean restoreFailed = failed;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (restoreFailed || completed == null) {
                    showStatus(R.string.encrypted_package_restore_failed);
                } else if (
                    completed ==
                        IncidentPackageRestoreCoordinator.Result.ALREADY_PRESENT
                ) {
                    showStatus(R.string.encrypted_package_restore_duplicate);
                } else if (
                    completed ==
                        IncidentPackageRestoreCoordinator.Result.ID_CONFLICT
                ) {
                    showStatus(R.string.encrypted_package_restore_conflict);
                } else {
                    showStatus(R.string.encrypted_package_restore_success);
                }
                refreshNotesAndInventory();
            });
        });
    }

    private void confirmDeleteEverything() {
        if (!unlocked || busy) return;
        new AlertDialog.Builder(this)
            .setTitle(R.string.delete_everything_title)
            .setMessage(R.string.delete_everything_warning)
            .setPositiveButton(
                R.string.delete_everything,
                (dialog, which) -> beginAuthorization(
                    DeviceCredentialAuthorization.Action.DELETE_EVERYTHING,
                    PrivateDataDeletionCoordinator.AUTHORIZATION_TARGET,
                    REQUEST_AUTHORIZE_DELETE,
                    R.string.vault_unlock_delete_message
                )
            )
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void consumeDeleteAuthorization(int resultCode) {
        if (authorization == null) return;
        DeviceCredentialAuthorization.Result result = authorization.consumeResult(
            REQUEST_AUTHORIZE_DELETE,
            resultCode,
            DeviceCredentialAuthorization.Action.DELETE_EVERYTHING,
            PrivateDataDeletionCoordinator.AUTHORIZATION_TARGET
        );
        if (result == DeviceCredentialAuthorization.Result.AUTHORIZED) {
            deleteAllPrivateData();
        } else {
            showAuthorizationResult(result);
        }
    }

    private void deleteAllPrivateData() {
        setBusy(true);
        showStatus(R.string.private_notebook_delete_working);
        ioExecutor.execute(() -> {
            PrivateDataDeletionCoordinator.Result result =
                new PrivateDataDeletionCoordinator(this).deleteAll();
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                setBusy(false);
                if (result.isComplete()) {
                    showStatus(R.string.everything_deleted_confirmation);
                } else if (
                    result.status == PrivateDataDeletionCoordinator.Status
                        .BLOCKED_LIVE_OR_WAITING_EVIDENCE
                ) {
                    showStatus(R.string.private_notebook_delete_recovery_blocked);
                } else {
                    showStatus(getString(
                        R.string.private_notebook_delete_partial_format,
                        deletionCategoryLabels(result.unresolvedCategories)
                    ));
                }
                refreshNotesAndInventory();
            });
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_AUTHORIZE_WHOLE_VAULT_EXPORT) {
            consumeWholeVaultExportAuthorization(resultCode);
            return;
        }
        if (requestCode == REQUEST_CREATE_WHOLE_VAULT) {
            consumeWholeVaultExportDestination(resultCode, data);
            return;
        }
        if (requestCode == REQUEST_OPEN_WHOLE_VAULT) {
            consumeWholeVaultRestoreSource(resultCode, data);
            return;
        }
        if (requestCode == REQUEST_AUTHORIZE_WHOLE_VAULT_RESTORE) {
            consumeWholeVaultRestoreAuthorization(resultCode);
            return;
        }
        if (requestCode == REQUEST_OPEN_VAULT) {
            consumeOpenAuthorization(resultCode);
            return;
        }
        if (requestCode == REQUEST_AUTHORIZE_RESTORE) {
            consumeRestoreAuthorization(resultCode);
            return;
        }
        if (requestCode == REQUEST_AUTHORIZE_DELETE) {
            consumeDeleteAuthorization(resultCode);
            return;
        }
        if (requestCode != REQUEST_RESTORE_ENCRYPTED_PACKAGE) return;
        Uri source = data == null ? null : data.getData();
        if (resultCode == RESULT_OK && source != null && unlocked) {
            authorizeRestore(source);
        } else {
            showStatus(R.string.encrypted_package_restore_cancelled);
        }
    }

    private void openNote(String noteId) {
        if (!unlocked || busy) return;
        Intent encounter = new Intent(this, IncidentPackActivity.class);
        encounter.putExtra(IncidentPackActivity.EXTRA_NOTE_ID, noteId);
        startActivity(encounter);
    }

    private void closeSensitiveSurface() {
        unlocked = false;
        notesContainer.removeAllViews();
        emptyState.setVisibility(View.GONE);
        vaultStatus.setText(R.string.vault_status_loading);
        unlockButton.setVisibility(View.VISIBLE);
        setSensitiveControlsEnabled(false);
    }

    private void setSensitiveControlsEnabled(boolean enabled) {
        boolean value = enabled && !busy && vaultMigrationRecoveryComplete;
        restoreButton.setEnabled(value);
        deleteEverythingButton.setEnabled(value);
        vaultMigrationExportButton.setEnabled(value);
        vaultMigrationRestoreButton.setEnabled(value);
        unlockButton.setEnabled(!busy && vaultMigrationRecoveryComplete);
        unlockButton.setVisibility(unlocked ? View.GONE : View.VISIBLE);
    }

    private void setBusy(boolean value) {
        busy = value;
        setSensitiveControlsEnabled(unlocked);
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

    private String deletionCategoryLabels(
        List<PrivateDataDeletionCoordinator.CategoryCode> categories
    ) {
        StringBuilder output = new StringBuilder();
        for (PrivateDataDeletionCoordinator.CategoryCode category : categories) {
            if (output.length() > 0) output.append(", ");
            switch (category) {
                case INCIDENTS_AND_STRUCTURED_NOTES:
                    output.append(getString(R.string.delete_category_incidents));
                    break;
                case ATTACHMENTS:
                    output.append(getString(R.string.delete_category_attachments));
                    break;
                case CONTACTS:
                    output.append(getString(R.string.delete_category_contacts));
                    break;
                case ALERT_LEDGER:
                    output.append(getString(R.string.delete_category_alerts));
                    break;
                case PRACTICE_AUDIO:
                    output.append(getString(R.string.delete_category_practice_audio));
                    break;
                case RECOVERY_RESIDUE:
                    output.append(getString(R.string.delete_category_recovery));
                    break;
                default:
                    output.append(category.code);
                    break;
            }
        }
        return output.toString();
    }

    private void clearPendingRestore() {
        pendingRestoreUri = null;
        pendingRestoreTarget = null;
    }

    private void clearVaultMigrationContinuation(
        boolean cancelPendingAuthorization
    ) {
        if (
            cancelPendingAuthorization && authorization != null &&
            (vaultMigrationFlow == VaultMigrationFlow.EXPORT_AUTHORIZATION ||
            vaultMigrationFlow == VaultMigrationFlow.RESTORE_AUTHORIZATION)
        ) {
            authorization.cancelPending();
        }
        pendingVaultMigrationUri = null;
        pendingVaultMigrationTarget = null;
        pendingExportFingerprint = null;
        vaultMigrationFlow = VaultMigrationFlow.NONE;
    }

    private void dismissVaultMigrationPassphraseDialog() {
        AlertDialog dialog = vaultMigrationPassphraseDialog;
        EditText passphrase = vaultMigrationPassphraseInput;
        EditText confirmation = vaultMigrationPassphraseConfirmation;
        vaultMigrationPassphraseDialog = null;
        vaultMigrationPassphraseInput = null;
        vaultMigrationPassphraseConfirmation = null;
        if (passphrase != null) passphrase.setText("");
        if (confirmation != null) confirmation.setText("");
        if (dialog != null && dialog.isShowing()) dialog.dismiss();
    }

    private void showVaultMigrationStatus(int message, boolean inProgress) {
        vaultMigrationStatus.setVisibility(View.VISIBLE);
        vaultMigrationStatus.setText(message);
        vaultMigrationProgress.setVisibility(
            inProgress ? View.VISIBLE : View.GONE
        );
        vaultMigrationStatus.requestFocus();
    }

    private void showStatus(int message) {
        status.setVisibility(View.VISIBLE);
        status.setText(message);
    }

    private void showStatus(String message) {
        status.setVisibility(View.VISIBLE);
        status.setText(message);
    }

    private static char[] copyChars(Editable value) {
        int length = value == null ? 0 : value.length();
        char[] result = new char[length];
        if (value != null) value.getChars(0, length, result, 0);
        return result;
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

    @Override
    protected void onDestroy() {
        clearVaultMigrationContinuation(true);
        dismissVaultMigrationPassphraseDialog();
        ioExecutor.shutdownNow();
        super.onDestroy();
    }
}
