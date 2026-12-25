package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import java.util.List;

public final class DestinationActivity extends Activity {
    static final String ENTRY_MODE_FROM_SAVED_NOTE = "from_saved_note";
    public static final String EXTRA_SCENARIO = "encounter_scenario";
    public static final String EXTRA_CITY = "encounter_city";
    public static final String EXTRA_ACTION = "encounter_police_action";
    public static final String EXTRA_ENTRY_MODE = "encounter_entry_mode";
    public static final String EXTRA_STARTED_AT = "encounter_started_at";

    private ContentRepository.EncounterResult result;
    private String sayThis;
    private String currentScenario;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        LanguageController.apply(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_destination);
        SystemBarInsets.apply(findViewById(R.id.screen_root));

        findViewById(R.id.back_button).setOnClickListener(ignored -> finish());
        findViewById(R.id.destination_language_button).setOnClickListener(
            ignored -> LanguageController.toggle(this)
        );
        findViewById(R.id.copy_script_button).setOnClickListener(
            ignored -> confirmCopy()
        );
        findViewById(R.id.open_dialer_112).setOnClickListener(
            ignored -> confirmDial("112", R.string.emergency_112_title)
        );
        findViewById(R.id.open_dialer_15100).setOnClickListener(
            ignored -> confirmDial("15100", R.string.legal_aid_15100_title)
        );
        findViewById(R.id.start_private_note_button).setOnClickListener(
            ignored -> startLiveEncounter()
        );
        findViewById(R.id.start_private_note_button).setVisibility(
            ENTRY_MODE_FROM_SAVED_NOTE.equals(
                getIntent().getStringExtra(EXTRA_ENTRY_MODE)
            ) ? View.GONE : View.VISIBLE
        );
        findViewById(R.id.open_trusted_alert_result).setOnClickListener(
            ignored -> openTrustedAlert()
        );
        findViewById(R.id.open_trusted_alert_result).setVisibility(
            "help_now".equals(getIntent().getStringExtra(EXTRA_ENTRY_MODE))
                ? View.VISIBLE
                : View.GONE
        );

        if (!PrototypeGuard.isActive()) {
            showUnavailable(R.string.prototype_expired);
            return;
        }

        currentScenario = getIntent().getStringExtra(EXTRA_SCENARIO);
        if (
            !ScenarioMatcher.isEncounterScenario(currentScenario) &&
            !CoverageMatcher.isCoverageScenario(this, currentScenario)
        ) {
            currentScenario = ScenarioMatcher.SCENARIO_UNKNOWN;
        }

        try {
            ContentRepository.ContentPack pack = ContentRepository.load(this);
            result = pack.encounterResultFor(currentScenario);
            if (result == null) {
                result = pack.encounterResultFor(ScenarioMatcher.SCENARIO_UNKNOWN);
            }
            if (result == null) {
                showUnavailable(R.string.content_unavailable);
                return;
            }
            showResult(pack, currentScenario);
        } catch (ContentRepository.ContentException exception) {
            showUnavailable(R.string.content_unavailable);
        }
    }

    private void startLiveEncounter() {
        String city = getIntent().getStringExtra(EXTRA_CITY);
        if (!"delhi".equals(city) && !"mumbai".equals(city)) {
            chooseNoteCity();
            return;
        }
        openLiveEncounter(city);
    }

    private void chooseNoteCity() {
        String[] cityLabels = {
            getString(R.string.city_delhi),
            getString(R.string.city_mumbai)
        };
        new AlertDialog.Builder(this)
            .setTitle(R.string.note_city_required_title)
            .setItems(cityLabels, (dialog, which) -> {
                if (which == 0) {
                    openLiveEncounter("delhi");
                } else if (which == 1) {
                    openLiveEncounter("mumbai");
                }
            })
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void openLiveEncounter(String city) {
        long startedAtEpochMs = getIntent().getLongExtra(
            EXTRA_STARTED_AT,
            System.currentTimeMillis()
        );
        if (startedAtEpochMs <= 0L) {
            startedAtEpochMs = System.currentTimeMillis();
        }
        Button start = findViewById(R.id.start_private_note_button);
        start.setEnabled(false);
        try {
            EncryptedNotebookStore store = new EncryptedNotebookStore(this);
            List<IncidentNote> notes = store.load();
            IncidentNote note = IncidentNote.create(
                startedAtEpochMs,
                city,
                currentScenario,
                "",
                "",
                "",
                "",
                ""
            );
            notes.add(note);
            store.save(notes);
            Intent encounter = new Intent(this, IncidentPackActivity.class);
            encounter.putExtra(IncidentPackActivity.EXTRA_NOTE_ID, note.id);
            startActivity(encounter);
            finish();
        } catch (
            EncryptedNotebookStore.StoreException |
            IllegalArgumentException exception
        ) {
            start.setEnabled(true);
            showDialog(
                R.string.live_encounter_start_failed_title,
                R.string.live_encounter_start_failed
            );
        }
    }

    private void openTrustedAlert() {
        Intent alert = new Intent(this, AlertComposerActivity.class);
        alert.putExtra(
            AlertComposerActivity.EXTRA_CITY,
            getIntent().getStringExtra(EXTRA_CITY)
        );
        alert.putExtra(AlertComposerActivity.EXTRA_SCENARIO, currentScenario);
        alert.putExtra(
            AlertComposerActivity.EXTRA_STARTED_AT,
            getIntent().getLongExtra(EXTRA_STARTED_AT, System.currentTimeMillis())
        );
        startActivity(alert);
    }

    private void showResult(ContentRepository.ContentPack pack, String scenario) {
        String language = LanguageController.currentCode();
        sayThis = result.sayThis.text(language);

        if (result.title == null) {
            setText(R.id.destination_title, titleForScenario(scenario));
        } else {
            setText(R.id.destination_title, result.title.text(language));
        }
        setText(R.id.destination_city, cityLabel(getIntent().getStringExtra(EXTRA_CITY)));
        setText(
            R.id.destination_selection,
            getString(
                R.string.selection_summary_format,
                actionLabel(getIntent().getStringExtra(EXTRA_ACTION))
            )
        );
        setText(R.id.section_say_body, sayThis);
        setText(R.id.section_now_body, result.doNow.text(language));
        setText(R.id.section_avoid_body, result.avoid.text(language));
        setText(R.id.section_limit_body, result.knowLimit.text(language));
        setText(R.id.section_source_body, pack.joinSources(result.sourceClaimIds));
        setText(
            R.id.source_check,
            getString(
                R.string.last_source_check_format,
                pack.latestSourceCheck(result.sourceClaimIds)
            )
        );
    }

    private void confirmCopy() {
        if (sayThis == null || sayThis.trim().isEmpty()) {
            return;
        }
        new AlertDialog.Builder(this)
            .setTitle(R.string.copy_script_title)
            .setMessage(R.string.clipboard_warning)
            .setPositiveButton(R.string.copy_button, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    ClipboardManager clipboard =
                        (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    ClipData clip = ClipData.newPlainText(
                        getString(R.string.calm_script_clip_label),
                        sayThis
                    );
                    if (Build.VERSION.SDK_INT >= 33) {
                        PersistableBundle extras = new PersistableBundle();
                        extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
                        clip.getDescription().setExtras(extras);
                    }
                    clipboard.setPrimaryClip(clip);
                    Toast.makeText(
                        DestinationActivity.this,
                        R.string.copied_confirmation,
                        Toast.LENGTH_SHORT
                    ).show();
                }
            })
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private void confirmDial(String number, int serviceTitle) {
        new AlertDialog.Builder(this)
            .setTitle(serviceTitle)
            .setMessage(getString(R.string.dial_confirmation, number))
            .setPositiveButton(R.string.open_system_dialer, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    Intent dialer = new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + number));
                    try {
                        startActivity(dialer);
                    } catch (ActivityNotFoundException exception) {
                        showDialog(R.string.no_dialer_title, R.string.no_dialer_message);
                    }
                }
            })
            .setNegativeButton(android.R.string.cancel, null)
            .show();
    }

    private int titleForScenario(String scenario) {
        if (ScenarioMatcher.SCENARIO_QUESTIONING.equals(scenario)) {
            return R.string.questioning_title;
        }
        if (ScenarioMatcher.SCENARIO_ARREST.equals(scenario)) {
            return R.string.arrest_title;
        }
        if (ScenarioMatcher.SCENARIO_TRAFFIC.equals(scenario)) {
            return R.string.traffic_title;
        }
        if (ScenarioMatcher.SCENARIO_FIR.equals(scenario)) {
            return R.string.fir_title;
        }
        if (ScenarioMatcher.SCENARIO_STATION.equals(scenario)) {
            return R.string.station_title;
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_PERSON.equals(scenario)) {
            return R.string.search_person_title;
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_PHONE.equals(scenario)) {
            return R.string.search_phone_title;
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_VEHICLE.equals(scenario)) {
            return R.string.search_vehicle_title;
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_HOME.equals(scenario)) {
            return R.string.search_home_title;
        }
        if (ScenarioMatcher.SCENARIO_PROTEST.equals(scenario)) {
            return R.string.protest_title;
        }
        if (ScenarioMatcher.SCENARIO_PREPARE.equals(scenario)) {
            return R.string.prepare_title;
        }
        return R.string.unknown_title;
    }

    private String cityLabel(String city) {
        if ("delhi".equals(city)) {
            return getString(R.string.city_context_format, getString(R.string.city_delhi));
        }
        if ("mumbai".equals(city)) {
            return getString(R.string.city_context_format, getString(R.string.city_mumbai));
        }
        return getString(R.string.city_context_unknown);
    }

    private String actionLabel(String action) {
        String scenario = getIntent().getStringExtra(EXTRA_SCENARIO);
        if (ENTRY_MODE_FROM_SAVED_NOTE.equals(
            getIntent().getStringExtra(EXTRA_ENTRY_MODE)
        )) {
            return getString(R.string.opened_from_saved_note);
        }
        if (ScenarioMatcher.ACTION_TYPED.equals(action)) {
            return getString(R.string.typed_description_match);
        }
        if (ScenarioMatcher.ACTION_VOICE_CONFIRMED.equals(action)) {
            return getString(R.string.voice_description_match);
        }
        if (MainActivity.ACTION_RAPID_ROUTE.equals(action)) {
            return getString(R.string.rapid_direct_selection);
        }
        if (ScenarioMatcher.ACTION_PREPARE.equals(action)) {
            return getString(R.string.prepare_action_summary);
        }
        if (ScenarioMatcher.ACTION_UNSURE.equals(action)) {
            return getString(R.string.action_not_sure);
        }
        if (ScenarioMatcher.SCENARIO_QUESTIONING.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_station_request
                    : R.string.action_questioning_now
            );
        }
        if (ScenarioMatcher.SCENARIO_ARREST.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_preventing_leave
                    : R.string.action_says_arrested
            );
        }
        if (ScenarioMatcher.SCENARIO_TRAFFIC.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_challan
                    : R.string.action_licence_documents
            );
        }
        if (ScenarioMatcher.SCENARIO_FIR.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_fir_refused
                    : R.string.action_report_offence
            );
        }
        if (ScenarioMatcher.SCENARIO_STATION.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_told_to_remain
                    : R.string.action_asked_to_visit
            );
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_PERSON.equals(scenario)) {
            return getString(R.string.action_search_person);
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_PHONE.equals(scenario)) {
            return getString(R.string.action_search_phone);
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_VEHICLE.equals(scenario)) {
            return getString(R.string.action_search_vehicle);
        }
        if (ScenarioMatcher.SCENARIO_SEARCH_HOME.equals(scenario)) {
            return getString(R.string.action_search_home);
        }
        if (ScenarioMatcher.SCENARIO_PROTEST.equals(scenario)) {
            return getString(
                ScenarioMatcher.ACTION_SECONDARY.equals(action)
                    ? R.string.action_disperse
                    : R.string.action_at_assembly
            );
        }
        return getString(R.string.action_not_sure);
    }

    private void showUnavailable(int message) {
        findViewById(R.id.result_content).setVisibility(View.GONE);
        findViewById(R.id.copy_script_button).setEnabled(false);
        findViewById(R.id.open_trusted_alert_result).setEnabled(false);
        findViewById(R.id.start_private_note_button).setEnabled(false);
        TextView status = findViewById(R.id.destination_status);
        status.setVisibility(View.VISIBLE);
        status.setText(message);
    }

    private void showDialog(int title, int message) {
        new AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(message)
            .setPositiveButton(android.R.string.ok, null)
            .show();
    }

    private void setText(int viewId, String value) {
        ((TextView) findViewById(viewId)).setText(value);
    }

    private void setText(int viewId, int value) {
        ((TextView) findViewById(viewId)).setText(value);
    }
}
