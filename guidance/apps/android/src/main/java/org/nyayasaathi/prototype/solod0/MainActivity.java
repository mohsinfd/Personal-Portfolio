package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

public final class MainActivity extends Activity {
    public static final String ACTION_QUICK_HELP =
        "org.nyayasaathi.prototype.solod0.action.QUICK_HELP";
    public static final String ACTION_RAPID_ROUTE = "rapid_route";

    private static final String MODE_HELP_NOW = "help_now";
    private static final String MODE_PREPARE = "prepare";
    private static final String CITY_DELHI = "delhi";
    private static final String CITY_MUMBAI = "mumbai";
    private static final String RAPID_GROUP_STOPPED = "stopped_or_questioned";
    private static final String RAPID_GROUP_SEARCH_STATION = "search_or_station";
    private static final String RAPID_GROUP_REPORT_CROWD = "report_or_crowd";

    private static final RapidRoute[] RAPID_STOPPED_ROUTES = {
        new RapidRoute(R.string.quick_questioning, ScenarioMatcher.SCENARIO_QUESTIONING),
        new RapidRoute(R.string.quick_arrest, ScenarioMatcher.SCENARIO_ARREST),
        new RapidRoute(R.string.quick_traffic, ScenarioMatcher.SCENARIO_TRAFFIC),
        new RapidRoute(0, "arrest_contact"),
        new RapidRoute(0, "arrest_24h"),
        new RapidRoute(0, "arrest_lawyer"),
        new RapidRoute(0, "arrest_health_medical_exam"),
        new RapidRoute(0, "language_disability_access"),
        new RapidRoute(0, "child_apprehended"),
    };

    private static final RapidRoute[] RAPID_SEARCH_STATION_ROUTES = {
        new RapidRoute(R.string.rapid_search_person, ScenarioMatcher.SCENARIO_SEARCH_PERSON),
        new RapidRoute(R.string.quick_phone_search, ScenarioMatcher.SCENARIO_SEARCH_PHONE),
        new RapidRoute(R.string.action_search_vehicle, ScenarioMatcher.SCENARIO_SEARCH_VEHICLE),
        new RapidRoute(R.string.action_search_home, ScenarioMatcher.SCENARIO_SEARCH_HOME),
        new RapidRoute(R.string.quick_station, ScenarioMatcher.SCENARIO_STATION),
        new RapidRoute(0, "home_search_witnesses_inventory"),
        new RapidRoute(0, "search_audio_video_record"),
        new RapidRoute(0, "seized_property_or_device"),
        new RapidRoute(0, "summons_to_produce_document"),
        new RapidRoute(0, "traffic_towing_or_vehicle_detention"),
        new RapidRoute(0, "police_notice_to_appear"),
        new RapidRoute(0, "station_witness_at_home"),
    };

    private static final RapidRoute[] RAPID_REPORT_CROWD_ROUTES = {
        new RapidRoute(R.string.quick_fir, ScenarioMatcher.SCENARIO_FIR),
        new RapidRoute(R.string.quick_protest, ScenarioMatcher.SCENARIO_PROTEST),
        new RapidRoute(0, "fir_refused"),
        new RapidRoute(0, "fir_any_station"),
        new RapidRoute(0, "fir_electronic"),
        new RapidRoute(0, "non_cognizable_ncr_entry"),
        new RapidRoute(0, "missing_child_or_person"),
        new RapidRoute(0, "domestic_violence_immediate_support"),
        new RapidRoute(0, "child_sexual_harm_report"),
        new RapidRoute(0, "cyber_financial_fraud"),
        new RapidRoute(0, "legal_aid_15100"),
        new RapidRoute(0, "crowd_dispersal_public_order"),
    };

    private static final int STAGE_ENTRY = 0;
    private static final int STAGE_CITY = 1;
    private static final int STAGE_SITUATION = 2;
    private static final int STAGE_ACTION = 3;
    private static final int STAGE_QUICK_HELP = 4;
    private static final int STAGE_RAPID_DETAIL = 5;

    private static int stage = STAGE_ENTRY;
    private static String selectedMode;
    private static String selectedCity;
    private static String selectedSituation;
    private static String selectedRapidGroup;
    private static long helpStartedAtEpochMs;

    private View entryPanel;
    private View quickHelpPanel;
    private View rapidGroupPanel;
    private View rapidDetailPanel;
    private ScrollView mainScroll;
    private View cityPanel;
    private View situationPanel;
    private View actionPanel;
    private TextView actionQuestion;
    private Button actionOne;
    private Button actionTwo;
    private Button actionThree;
    private Button actionFour;
    private Button actionUnsure;
    private TextView rapidDetailQuestion;
    private LinearLayout rapidRouteList;
    private EditText quickFinderInput;
    private TextView quickFinderStatus;
    private LinearLayout quickFinderResults;
    private EditText situationDescription;
    private String resumableNoteId;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        LanguageController.apply(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        SystemBarInsets.apply(findViewById(R.id.screen_root));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                this::handleBack
            );
        }

        entryPanel = findViewById(R.id.entry_panel);
        quickHelpPanel = findViewById(R.id.quick_help_panel);
        rapidGroupPanel = findViewById(R.id.rapid_group_panel);
        rapidDetailPanel = findViewById(R.id.rapid_detail_panel);
        mainScroll = findViewById(R.id.main_scroll);
        cityPanel = findViewById(R.id.city_panel);
        situationPanel = findViewById(R.id.situation_panel);
        actionPanel = findViewById(R.id.action_panel);
        actionQuestion = findViewById(R.id.action_question);
        actionOne = findViewById(R.id.action_option_one);
        actionTwo = findViewById(R.id.action_option_two);
        actionThree = findViewById(R.id.action_option_three);
        actionFour = findViewById(R.id.action_option_four);
        actionUnsure = findViewById(R.id.action_option_unsure);
        rapidDetailQuestion = findViewById(R.id.rapid_detail_question);
        rapidRouteList = findViewById(R.id.rapid_route_list);
        quickFinderInput = findViewById(R.id.quick_finder_input);
        quickFinderStatus = findViewById(R.id.quick_finder_status);
        quickFinderResults = findViewById(R.id.quick_finder_results);
        situationDescription = findViewById(R.id.situation_description);
        quickFinderInput.setSaveEnabled(false);

        if (!PrototypeGuard.isActive()) {
            TextView status = findViewById(R.id.prototype_status);
            status.setVisibility(View.VISIBLE);
            status.setText(R.string.prototype_expired);
            setEnabledRecursively(findViewById(R.id.content_root), false);
            return;
        }

        findViewById(R.id.language_button).setOnClickListener(
            ignored -> LanguageController.toggle(this)
        );
        findViewById(R.id.help_now_button).setOnClickListener(
            ignored -> openQuickHelp()
        );
        findViewById(R.id.prepare_before_button).setOnClickListener(
            ignored -> chooseMode(MODE_PREPARE)
        );
        findViewById(R.id.open_notebook_button).setOnClickListener(
            ignored -> startActivity(new Intent(this, NotebookActivity.class))
        );
        findViewById(R.id.resume_live_encounter_button).setOnClickListener(
            ignored -> resumeLiveEncounter()
        );
        findViewById(R.id.manage_contacts_button).setOnClickListener(
            ignored -> startActivity(new Intent(this, TrustedContactsActivity.class))
        );
        findViewById(R.id.open_audio_lab_button).setOnClickListener(
            ignored -> startActivity(new Intent(this, AudioLabActivity.class))
        );
        findViewById(R.id.open_legal_aid_button).setOnClickListener(
            ignored -> startActivity(new Intent(this, LegalAidActivity.class))
        );
        findViewById(R.id.open_trusted_alert_button).setOnClickListener(
            ignored -> openTrustedAlert()
        );
        findViewById(R.id.choose_delhi).setOnClickListener(
            ignored -> chooseCity(CITY_DELHI)
        );
        findViewById(R.id.choose_mumbai).setOnClickListener(
            ignored -> chooseCity(CITY_MUMBAI)
        );

        findViewById(R.id.rapid_stopped_group).setOnClickListener(
            ignored -> openRapidGroup(RAPID_GROUP_STOPPED)
        );
        findViewById(R.id.rapid_search_station_group).setOnClickListener(
            ignored -> openRapidGroup(RAPID_GROUP_SEARCH_STATION)
        );
        findViewById(R.id.rapid_report_crowd_group).setOnClickListener(
            ignored -> openRapidGroup(RAPID_GROUP_REPORT_CROWD)
        );
        findViewById(R.id.rapid_root_unsure).setOnClickListener(
            ignored -> openRapidDestination(
                ScenarioMatcher.SCENARIO_UNKNOWN,
                ScenarioMatcher.ACTION_UNSURE
            )
        );
        findViewById(R.id.rapid_detail_unsure).setOnClickListener(
            ignored -> openRapidDestination(
                ScenarioMatcher.SCENARIO_UNKNOWN,
                ScenarioMatcher.ACTION_UNSURE
            )
        );
        findViewById(R.id.rapid_back_to_groups).setOnClickListener(
            ignored -> returnToRapidGroups()
        );
        findViewById(R.id.quick_finder_find_button).setOnClickListener(
            ignored -> matchQuickFinder()
        );
        quickFinderInput.setOnEditorActionListener((view, actionId, event) -> {
            if (actionId != EditorInfo.IME_ACTION_SEARCH) {
                return false;
            }
            matchQuickFinder();
            return true;
        });
        Button quickFinderVoiceButton = findViewById(R.id.quick_finder_voice_button);
        quickFinderVoiceButton.setVisibility(
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? View.VISIBLE
                : View.GONE
        );
        quickFinderVoiceButton.setOnClickListener(ignored -> openVoiceQuery());
        findViewById(R.id.quick_finder_unknown).setOnClickListener(
            ignored -> openFinderDestination(
                ScenarioMatcher.SCENARIO_UNKNOWN,
                ScenarioMatcher.ACTION_UNSURE
            )
        );
        findViewById(R.id.quick_dial_112_button).setOnClickListener(
            ignored -> confirmDial112()
        );
        findViewById(R.id.quick_detailed_guide_button).setOnClickListener(
            ignored -> chooseMode(MODE_HELP_NOW)
        );
        findViewById(R.id.start_over_quick_help).setOnClickListener(
            ignored -> startOver()
        );

        bindSituation(R.id.questioning_option, ScenarioMatcher.SCENARIO_QUESTIONING);
        bindSituation(R.id.arrest_option, ScenarioMatcher.SCENARIO_ARREST);
        bindSituation(R.id.traffic_option, ScenarioMatcher.SCENARIO_TRAFFIC);
        bindSituation(R.id.fir_option, ScenarioMatcher.SCENARIO_FIR);
        bindSituation(R.id.station_option, ScenarioMatcher.SCENARIO_STATION);
        bindSituation(R.id.search_option, ScenarioMatcher.SCENARIO_SEARCH);
        bindSituation(R.id.protest_option, ScenarioMatcher.SCENARIO_PROTEST);
        findViewById(R.id.prepare_general_option).setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_PREPARE,
                ScenarioMatcher.ACTION_PREPARE
            )
        );
        findViewById(R.id.match_description_button).setOnClickListener(
            ignored -> matchTypedDescription()
        );
        Button voiceQueryButton = findViewById(R.id.voice_query_button);
        voiceQueryButton.setVisibility(
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? View.VISIBLE
                : View.GONE
        );
        voiceQueryButton.setOnClickListener(ignored -> openVoiceQuery());
        findViewById(R.id.explore_more_situations).setOnClickListener(
            ignored -> openCoverageExplorer()
        );
        findViewById(R.id.unknown_option).setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_UNKNOWN,
                ScenarioMatcher.ACTION_UNSURE
            )
        );
        findViewById(R.id.start_over_city).setOnClickListener(ignored -> startOver());
        findViewById(R.id.start_over_situation).setOnClickListener(ignored -> startOver());
        findViewById(R.id.start_over_action).setOnClickListener(ignored -> startOver());

        if (ACTION_QUICK_HELP.equals(getIntent().getAction())) {
            openQuickHelp();
        } else {
            showCurrentStage();
        }
    }

    private void openQuickHelp() {
        selectedMode = MODE_HELP_NOW;
        selectedCity = null;
        selectedSituation = null;
        selectedRapidGroup = null;
        helpStartedAtEpochMs = System.currentTimeMillis();
        clearQuickFinder();
        stage = STAGE_QUICK_HELP;
        showCurrentStage();
    }

    private void matchQuickFinder() {
        String description = quickFinderInput.getText().toString().trim();
        clearQuickFinderResults();
        if (description.isEmpty()) {
            quickFinderInput.setError(getString(R.string.quick_finder_required));
            quickFinderInput.requestFocus();
            return;
        }
        dismissQuickFinderKeyboard();

        java.util.List<SituationFinder.Result> results = SituationFinder.find(
            this,
            description
        );
        quickFinderStatus.setVisibility(View.VISIBLE);
        if (results.isEmpty()) {
            quickFinderStatus.setText(R.string.quick_finder_no_match);
            quickFinderStatus.announceForAccessibility(
                getString(R.string.quick_finder_no_match)
            );
            revealQuickFinderTarget(findViewById(R.id.quick_finder_unknown));
            return;
        }

        quickFinderStatus.setText(R.string.quick_finder_results_title);
        for (SituationFinder.Result result : results) {
            Button button = new Button(this, null, 0, R.style.StressActionButton);
            LinearLayout.LayoutParams layout = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            layout.topMargin = getResources().getDimensionPixelSize(
                R.dimen.content_spacing
            );
            button.setLayoutParams(layout);
            button.setText(result.title);
            button.setContentDescription(result.title);
            button.setOnClickListener(
                ignored -> openFinderDestination(
                    result.scenario,
                    ScenarioMatcher.ACTION_TYPED
                )
            );
            quickFinderResults.addView(button);
        }
        quickFinderStatus.announceForAccessibility(
            getString(R.string.quick_finder_results_title)
        );
        revealQuickFinderTarget(quickFinderResults.getChildAt(0));
    }

    private void dismissQuickFinderKeyboard() {
        quickFinderInput.clearFocus();
        InputMethodManager keyboard = (InputMethodManager) getSystemService(
            INPUT_METHOD_SERVICE
        );
        if (keyboard != null) {
            keyboard.hideSoftInputFromWindow(quickFinderInput.getWindowToken(), 0);
        }
    }

    private void revealQuickFinderTarget(View target) {
        mainScroll.post(() -> {
            target.requestFocus();
            mainScroll.requestChildFocus(target, target);
        });
    }

    private void openFinderDestination(String scenario, String action) {
        selectedSituation = scenario;
        openDestination(scenario, action);
    }

    private void clearQuickFinderResults() {
        quickFinderStatus.setVisibility(View.GONE);
        quickFinderResults.removeAllViews();
    }

    private void clearQuickFinder() {
        quickFinderInput.setText("");
        clearQuickFinderResults();
    }

    private void openRapidGroup(String group) {
        if (
            !RAPID_GROUP_STOPPED.equals(group) &&
            !RAPID_GROUP_SEARCH_STATION.equals(group) &&
            !RAPID_GROUP_REPORT_CROWD.equals(group)
        ) {
            openRapidDestination(
                ScenarioMatcher.SCENARIO_UNKNOWN,
                ScenarioMatcher.ACTION_UNSURE
            );
            return;
        }
        selectedRapidGroup = group;
        stage = STAGE_RAPID_DETAIL;
        configureRapidGroup();
        showCurrentStage();
        rapidDetailQuestion.announceForAccessibility(
            rapidDetailQuestion.getText()
        );
    }

    @Override
    protected void onResume() {
        super.onResume();
        updateResumableEncounter();
    }

    private void updateResumableEncounter() {
        resumableNoteId = null;
        View resume = findViewById(R.id.resume_live_encounter_button);
        if (resume == null || !PrototypeGuard.isActive()) return;
        try {
            IncidentNote newest = null;
            for (IncidentNote note : new EncryptedNotebookStore(this).load()) {
                if (newest == null || note.updatedAtEpochMs > newest.updatedAtEpochMs) {
                    newest = note;
                }
            }
            if (newest != null) resumableNoteId = newest.id;
        } catch (EncryptedNotebookStore.StoreException ignored) {
            resumableNoteId = null;
        }
        resume.setVisibility(resumableNoteId == null ? View.GONE : View.VISIBLE);
    }

    private void resumeLiveEncounter() {
        if (resumableNoteId == null) {
            updateResumableEncounter();
            return;
        }
        Intent encounter = new Intent(this, IncidentPackActivity.class);
        encounter.putExtra(IncidentPackActivity.EXTRA_NOTE_ID, resumableNoteId);
        startActivity(encounter);
    }

    private void configureRapidGroup() {
        if (RAPID_GROUP_STOPPED.equals(selectedRapidGroup)) {
            setRapidOptions(
                R.string.rapid_detail_stopped_title,
                RAPID_STOPPED_ROUTES
            );
            return;
        }
        if (RAPID_GROUP_SEARCH_STATION.equals(selectedRapidGroup)) {
            setRapidOptions(
                R.string.rapid_detail_search_station_title,
                RAPID_SEARCH_STATION_ROUTES
            );
            return;
        }
        if (RAPID_GROUP_REPORT_CROWD.equals(selectedRapidGroup)) {
            setRapidOptions(
                R.string.rapid_detail_report_crowd_title,
                RAPID_REPORT_CROWD_ROUTES
            );
            return;
        }
        selectedRapidGroup = null;
        stage = STAGE_QUICK_HELP;
    }

    private void setRapidOptions(int question, RapidRoute[] routes) {
        rapidDetailQuestion.setText(question);
        rapidRouteList.removeAllViews();
        for (RapidRoute route : routes) {
            bindRapidOption(route);
        }
    }

    private void bindRapidOption(RapidRoute route) {
        Button button = new Button(this, null, 0, R.style.StressActionButton);
        LinearLayout.LayoutParams layout = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        layout.topMargin = getResources().getDimensionPixelSize(R.dimen.content_spacing);
        button.setLayoutParams(layout);

        String scenario = route.scenario;
        if (route.labelResource == 0) {
            String coverageTitle = CoverageMatcher.title(this, scenario);
            if (coverageTitle == null || coverageTitle.trim().isEmpty()) {
                scenario = ScenarioMatcher.SCENARIO_UNKNOWN;
                button.setText(R.string.quick_unknown);
            } else {
                button.setText(coverageTitle);
            }
        } else {
            button.setText(route.labelResource);
        }

        String destination = scenario;
        button.setOnClickListener(
            ignored -> openRapidDestination(destination, ACTION_RAPID_ROUTE)
        );
        rapidRouteList.addView(button);
    }

    private void openRapidDestination(String scenario, String action) {
        selectedSituation = scenario;
        openDestination(scenario, action);
    }

    private void returnToRapidGroups() {
        selectedRapidGroup = null;
        stage = STAGE_QUICK_HELP;
        showCurrentStage();
    }

    private void chooseMode(String mode) {
        selectedMode = mode;
        selectedCity = null;
        selectedSituation = null;
        selectedRapidGroup = null;
        helpStartedAtEpochMs = MODE_HELP_NOW.equals(mode)
            ? System.currentTimeMillis()
            : 0L;
        stage = STAGE_CITY;
        showCurrentStage();
    }

    private void chooseCity(String city) {
        selectedCity = city;
        stage = STAGE_SITUATION;
        showCurrentStage();
    }

    private void bindSituation(int buttonId, String scenario) {
        findViewById(buttonId).setOnClickListener(ignored -> {
            selectedSituation = scenario;
            configureActionOptions(scenario);
            stage = STAGE_ACTION;
            showCurrentStage();
        });
    }

    private void matchTypedDescription() {
        String description = situationDescription.getText().toString();
        String scenario = CoverageMatcher.match(this, description);
        if (scenario == null) {
            scenario = ScenarioMatcher.matchDescription(description);
        }
        if (ScenarioMatcher.SCENARIO_SEARCH.equals(scenario)) {
            selectedSituation = scenario;
            configureActionOptions(scenario);
            stage = STAGE_ACTION;
            showCurrentStage();
            return;
        }
        openDestination(scenario, ScenarioMatcher.ACTION_TYPED);
    }

    private void openCoverageExplorer() {
        Intent explorer = new Intent(this, CoverageExplorerActivity.class);
        explorer.putExtra(CoverageExplorerActivity.EXTRA_CITY, selectedCity);
        explorer.putExtra(CoverageExplorerActivity.EXTRA_ENTRY_MODE, selectedMode);
        explorer.putExtra(
            CoverageExplorerActivity.EXTRA_STARTED_AT,
            helpStartedAtEpochMs > 0L
                ? helpStartedAtEpochMs
                : System.currentTimeMillis()
        );
        startActivity(explorer);
    }

    private void openVoiceQuery() {
        Intent voiceQuery = new Intent(this, VoiceQueryActivity.class);
        voiceQuery.putExtra(VoiceQueryActivity.EXTRA_CITY, selectedCity);
        voiceQuery.putExtra(VoiceQueryActivity.EXTRA_ENTRY_MODE, selectedMode);
        voiceQuery.putExtra(
            VoiceQueryActivity.EXTRA_STARTED_AT,
            helpStartedAtEpochMs > 0L
                ? helpStartedAtEpochMs
                : System.currentTimeMillis()
        );
        startActivity(voiceQuery);
    }

    private void configureActionOptions(String scenario) {
        actionThree.setVisibility(View.GONE);
        actionFour.setVisibility(View.GONE);

        if (ScenarioMatcher.SCENARIO_QUESTIONING.equals(scenario)) {
            setTwoActions(
                R.string.action_question_questioning,
                R.string.action_questioning_now,
                ScenarioMatcher.SCENARIO_QUESTIONING,
                R.string.action_station_request,
                ScenarioMatcher.SCENARIO_STATION
            );
        } else if (ScenarioMatcher.SCENARIO_ARREST.equals(scenario)) {
            setTwoActions(
                R.string.action_question_arrest,
                R.string.action_says_arrested,
                ScenarioMatcher.SCENARIO_ARREST,
                R.string.action_preventing_leave,
                ScenarioMatcher.SCENARIO_QUESTIONING
            );
        } else if (ScenarioMatcher.SCENARIO_TRAFFIC.equals(scenario)) {
            setTwoActions(
                R.string.action_question_traffic,
                R.string.action_licence_documents,
                ScenarioMatcher.SCENARIO_TRAFFIC,
                R.string.action_challan,
                "traffic_stop_documents_challan"
            );
        } else if (ScenarioMatcher.SCENARIO_FIR.equals(scenario)) {
            setTwoActions(
                R.string.action_question_fir,
                R.string.action_report_offence,
                ScenarioMatcher.SCENARIO_FIR,
                R.string.action_fir_refused,
                "fir_refused"
            );
        } else if (ScenarioMatcher.SCENARIO_STATION.equals(scenario)) {
            setTwoActions(
                R.string.action_question_station,
                R.string.action_asked_to_visit,
                ScenarioMatcher.SCENARIO_STATION,
                R.string.action_told_to_remain,
                ScenarioMatcher.SCENARIO_QUESTIONING
            );
        } else if (ScenarioMatcher.SCENARIO_PROTEST.equals(scenario)) {
            setTwoActions(
                R.string.action_question_protest,
                R.string.action_at_assembly,
                "crowd_dispersal_public_order",
                R.string.action_disperse,
                ScenarioMatcher.SCENARIO_PROTEST
            );
        } else {
            configureSearchActions();
        }
        actionUnsure.setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_SEARCH.equals(selectedSituation)
                    ? ScenarioMatcher.SCENARIO_UNKNOWN
                    : selectedSituation,
                ScenarioMatcher.ACTION_UNSURE
            )
        );
    }

    private void setTwoActions(
        int question,
        int firstLabel,
        String firstScenario,
        int secondLabel,
        String secondScenario
    ) {
        actionQuestion.setText(question);
        actionOne.setText(firstLabel);
        actionTwo.setText(secondLabel);
        actionOne.setOnClickListener(
            ignored -> openDestination(firstScenario, ScenarioMatcher.ACTION_PRIMARY)
        );
        actionTwo.setOnClickListener(
            ignored -> openDestination(secondScenario, ScenarioMatcher.ACTION_SECONDARY)
        );
    }

    private void configureSearchActions() {
        actionQuestion.setText(R.string.action_question_search);
        actionOne.setText(R.string.action_search_person);
        actionTwo.setText(R.string.action_search_phone);
        actionThree.setText(R.string.action_search_vehicle);
        actionFour.setText(R.string.action_search_home);
        actionThree.setVisibility(View.VISIBLE);
        actionFour.setVisibility(View.VISIBLE);
        actionOne.setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_SEARCH_PERSON,
                ScenarioMatcher.ACTION_PRIMARY
            )
        );
        actionTwo.setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_SEARCH_PHONE,
                ScenarioMatcher.ACTION_SECONDARY
            )
        );
        actionThree.setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_SEARCH_VEHICLE,
                ScenarioMatcher.ACTION_TERTIARY
            )
        );
        actionFour.setOnClickListener(
            ignored -> openDestination(
                ScenarioMatcher.SCENARIO_SEARCH_HOME,
                ScenarioMatcher.ACTION_QUATERNARY
            )
        );
    }

    private void openDestination(String scenario, String action) {
        Intent destination = new Intent(this, DestinationActivity.class);
        destination.putExtra(DestinationActivity.EXTRA_SCENARIO, scenario);
        destination.putExtra(DestinationActivity.EXTRA_CITY, selectedCity);
        destination.putExtra(DestinationActivity.EXTRA_ACTION, action);
        destination.putExtra(DestinationActivity.EXTRA_ENTRY_MODE, selectedMode);
        destination.putExtra(
            DestinationActivity.EXTRA_STARTED_AT,
            helpStartedAtEpochMs > 0L
                ? helpStartedAtEpochMs
                : System.currentTimeMillis()
        );
        startActivity(destination);
    }

    private void openTrustedAlert() {
        Intent alert = new Intent(this, AlertComposerActivity.class);
        alert.putExtra(AlertComposerActivity.EXTRA_CITY, selectedCity);
        alert.putExtra(
            AlertComposerActivity.EXTRA_SCENARIO,
            selectedSituation == null
                ? ScenarioMatcher.SCENARIO_UNKNOWN
                : selectedSituation
        );
        alert.putExtra(
            AlertComposerActivity.EXTRA_STARTED_AT,
            helpStartedAtEpochMs > 0L
                ? helpStartedAtEpochMs
                : System.currentTimeMillis()
        );
        startActivity(alert);
    }

    private void confirmDial112() {
        new AlertDialog.Builder(this)
            .setTitle(R.string.emergency_112_title)
            .setMessage(getString(R.string.dial_confirmation, "112"))
            .setNegativeButton(android.R.string.cancel, null)
            .setPositiveButton(R.string.open_system_dialer, (dialog, which) -> {
                try {
                    startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:112")));
                } catch (ActivityNotFoundException error) {
                    new AlertDialog.Builder(this)
                        .setTitle(R.string.no_dialer_title)
                        .setMessage(R.string.no_dialer_message)
                        .setPositiveButton(android.R.string.ok, null)
                        .show();
                }
            })
            .show();
    }

    private void showCurrentStage() {
        if (stage == STAGE_ACTION && selectedSituation != null) {
            configureActionOptions(selectedSituation);
        }
        if (stage == STAGE_RAPID_DETAIL) {
            configureRapidGroup();
        }
        entryPanel.setVisibility(stage == STAGE_ENTRY ? View.VISIBLE : View.GONE);
        quickHelpPanel.setVisibility(
            stage == STAGE_QUICK_HELP || stage == STAGE_RAPID_DETAIL
                ? View.VISIBLE
                : View.GONE
        );
        rapidGroupPanel.setVisibility(
            stage == STAGE_QUICK_HELP ? View.VISIBLE : View.GONE
        );
        rapidDetailPanel.setVisibility(
            stage == STAGE_RAPID_DETAIL ? View.VISIBLE : View.GONE
        );
        cityPanel.setVisibility(stage == STAGE_CITY ? View.VISIBLE : View.GONE);
        situationPanel.setVisibility(stage == STAGE_SITUATION ? View.VISIBLE : View.GONE);
        actionPanel.setVisibility(stage == STAGE_ACTION ? View.VISIBLE : View.GONE);
        findViewById(R.id.main_alert_bar).setVisibility(
            MODE_HELP_NOW.equals(selectedMode) && stage != STAGE_ENTRY
                ? View.VISIBLE
                : View.GONE
        );
        if (stage == STAGE_QUICK_HELP || stage == STAGE_RAPID_DETAIL) {
            mainScroll.post(
                () -> mainScroll.scrollTo(0, quickHelpPanel.getTop())
            );
        }
    }

    private void startOver() {
        stage = STAGE_ENTRY;
        selectedMode = null;
        selectedCity = null;
        selectedSituation = null;
        selectedRapidGroup = null;
        helpStartedAtEpochMs = 0L;
        clearQuickFinder();
        situationDescription.setText("");
        showCurrentStage();
    }

    @Override
    protected void onStop() {
        clearQuickFinder();
        super.onStop();
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (stage == STAGE_RAPID_DETAIL) {
            returnToRapidGroups();
            return;
        }
        finish();
    }

    private static void setEnabledRecursively(View view, boolean enabled) {
        view.setEnabled(enabled);
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int index = 0; index < group.getChildCount(); index += 1) {
                setEnabledRecursively(group.getChildAt(index), enabled);
            }
        }
    }

    private static final class RapidRoute {
        final int labelResource;
        final String scenario;

        RapidRoute(int labelResource, String scenario) {
            this.labelResource = labelResource;
            this.scenario = scenario;
        }
    }
}
