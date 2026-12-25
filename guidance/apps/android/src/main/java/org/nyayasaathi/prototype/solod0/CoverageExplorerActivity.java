package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;

public final class CoverageExplorerActivity extends Activity {
    static final String EXTRA_CITY = "coverage_city";
    static final String EXTRA_ENTRY_MODE = "coverage_entry_mode";
    static final String EXTRA_STARTED_AT = "coverage_started_at";

    private LinearLayout list;
    private TextView heading;
    private TextView unavailable;
    private EditText searchInput;
    private Button backToCategories;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        LanguageController.apply(this);
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_coverage_explorer);
        SystemBarInsets.apply(findViewById(R.id.screen_root));

        findViewById(R.id.coverage_back_button).setOnClickListener(ignored -> finish());
        findViewById(R.id.coverage_language_button).setOnClickListener(
            ignored -> LanguageController.toggle(this)
        );

        list = findViewById(R.id.coverage_card_list);
        heading = findViewById(R.id.coverage_list_heading);
        unavailable = findViewById(R.id.coverage_unavailable);
        searchInput = findViewById(R.id.coverage_search_input);
        backToCategories = findViewById(R.id.coverage_back_to_categories);
        searchInput.setSaveEnabled(false);
        findViewById(R.id.coverage_search_button).setOnClickListener(
            ignored -> showSearchResults()
        );
        findViewById(R.id.coverage_clear_search_button).setOnClickListener(
            ignored -> {
                searchInput.setText("");
                showFamilies();
            }
        );
        backToCategories.setOnClickListener(ignored -> showFamilies());

        if (CoverageMatcher.cards(this).isEmpty()) {
            unavailable.setVisibility(View.VISIBLE);
        } else {
            showFamilies();
        }
    }

    @Override
    protected void onStop() {
        searchInput.setText("");
        super.onStop();
    }

    private void showFamilies() {
        dismissKeyboard();
        list.removeAllViews();
        unavailable.setVisibility(View.GONE);
        backToCategories.setVisibility(View.GONE);
        heading.setText(R.string.coverage_categories_title);
        for (String family : CoverageMatcher.familyIds(this)) {
            List<CoverageMatcher.Card> cards = CoverageMatcher.cardsForFamily(
                this,
                family
            );
            Button button = cardButton(
                getString(
                    R.string.coverage_family_count_format,
                    getString(familyLabel(family)),
                    cards.size()
                )
            );
            button.setOnClickListener(ignored -> showFamily(family));
            list.addView(button, matchWidth());
        }
    }

    private void showFamily(String family) {
        heading.setText(familyLabel(family));
        backToCategories.setVisibility(View.VISIBLE);
        showCards(CoverageMatcher.cardsForFamily(this, family));
    }

    private void showSearchResults() {
        String query = searchInput.getText().toString().trim();
        if (query.isEmpty()) {
            searchInput.setError(getString(R.string.coverage_search_required));
            return;
        }
        dismissKeyboard();
        heading.setText(R.string.coverage_search_results_title);
        backToCategories.setVisibility(View.VISIBLE);
        showCards(CoverageMatcher.searchCards(this, query));
    }

    private void showCards(List<CoverageMatcher.Card> cards) {
        list.removeAllViews();
        unavailable.setVisibility(cards.isEmpty() ? View.VISIBLE : View.GONE);
        String language = LanguageController.currentCode();
        for (CoverageMatcher.Card card : cards) {
            Button button = cardButton(card.title.text(language));
            button.setOnClickListener(ignored -> openCard(card.scenario));
            list.addView(button, matchWidth());
        }
    }

    private void dismissKeyboard() {
        searchInput.clearFocus();
        InputMethodManager keyboard = (InputMethodManager) getSystemService(
            INPUT_METHOD_SERVICE
        );
        if (keyboard != null) {
            keyboard.hideSoftInputFromWindow(searchInput.getWindowToken(), 0);
        }
    }

    private Button cardButton(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setContentDescription(label);
        button.setAllCaps(false);
        button.setMinHeight(getResources().getDimensionPixelSize(
            R.dimen.touch_target_minimum
        ));
        return button;
    }

    private LinearLayout.LayoutParams matchWidth() {
        return new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
    }

    private int familyLabel(String family) {
        switch (family) {
            case "questioning_station": return R.string.coverage_family_station;
            case "arrest_detention": return R.string.coverage_family_arrest;
            case "fir_complaint": return R.string.coverage_family_fir;
            case "search_seizure": return R.string.coverage_family_seizure;
            case "traffic": return R.string.coverage_family_traffic;
            case "women_vulnerable": return R.string.coverage_family_women_vulnerable;
            case "children": return R.string.coverage_family_minor;
            case "protest_crowd": return R.string.coverage_family_protest;
            case "emergency_support": return R.string.coverage_family_human_help;
            case "accessibility": return R.string.coverage_family_accessibility;
            case "preparation": return R.string.coverage_family_preparation;
            default: return R.string.coverage_family_other;
        }
    }

    private void openCard(String scenario) {
        Intent destination = new Intent(this, DestinationActivity.class);
        destination.putExtra(DestinationActivity.EXTRA_SCENARIO, scenario);
        destination.putExtra(
            DestinationActivity.EXTRA_CITY,
            getIntent().getStringExtra(EXTRA_CITY)
        );
        destination.putExtra(
            DestinationActivity.EXTRA_ENTRY_MODE,
            getIntent().getStringExtra(EXTRA_ENTRY_MODE)
        );
        destination.putExtra(
            DestinationActivity.EXTRA_STARTED_AT,
            getIntent().getLongExtra(EXTRA_STARTED_AT, System.currentTimeMillis())
        );
        destination.putExtra(
            DestinationActivity.EXTRA_ACTION,
            ScenarioMatcher.ACTION_TYPED
        );
        startActivity(destination);
    }
}
