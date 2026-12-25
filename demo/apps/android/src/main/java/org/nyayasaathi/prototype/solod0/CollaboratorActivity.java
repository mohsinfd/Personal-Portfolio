package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.ImageView;

/** Non-sensitive entry, about and fixed fictional narrative. Never accesses a vault. */
public final class CollaboratorActivity extends Activity {
    static final String EXTRA_PAGE = "collaborator_page";
    private String page;
    private int exampleStep;

    @Override protected void onCreate(Bundle state) {
        LanguageController.apply(this);
        super.onCreate(state);
        page = state == null ? getIntent().getStringExtra(EXTRA_PAGE) : state.getString("page");
        if (page == null) page = "welcome";
        exampleStep = state == null ? 0 : state.getInt("step", 0);
        render();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("page", page);
        state.putInt("step", exampleStep);
    }

    private void render() {
        JourneyUi ui = new JourneyUi(this);
        ui.language(v -> LanguageController.toggle(this));
        if ("example".equals(page)) {
            ui.text(R.string.collab_fiction, R.style.EyebrowText);
            ui.text(R.string.collab_example_title, R.style.ScreenTitle);
            ui.text(R.string.collab_example_intro, R.style.ContextText);
            ui.text(R.string.collab_step_one, R.style.SectionTitle);
            ui.text(R.string.collab_example_one, R.style.BodyText);
            if (exampleStep == 0) {
                ui.button(R.string.collab_step_two, true, v -> { exampleStep = 1; render(); });
            } else {
                ui.text(R.string.collab_step_two, R.style.SectionTitle);
                ui.text(R.string.collab_example_two, R.style.BodyText);
                ui.text(R.string.collab_step_three, R.style.SectionTitle);
                ui.text(R.string.collab_example_request, R.style.ScriptText);
                ui.button(R.string.collab_try_brief, true, v -> startActivity(
                    new Intent(this, HelperBriefActivity.class).putExtra(HelperBriefActivity.EXTRA_EXAMPLE, true)));
                ui.button(R.string.collab_reset, false, v -> { exampleStep = 0; render(); });
                ui.button(R.string.visit_title, false, v -> startActivity(
                    new Intent(this, NextVisitActivity.class).putExtra(NextVisitActivity.EXTRA_EXAMPLE, true)));
            }
        } else if ("about".equals(page)) {
            ui.text(R.string.collab_about_title, R.style.ScreenTitle);
            ui.text(R.string.collab_about_body, R.style.BodyText);
            ui.button(R.string.station_demo_title, true, v -> startActivity(new Intent(this, StationSupportDemoActivity.class)));
            ui.button(R.string.collab_example, true, v -> { page = "example"; render(); });
            ui.button(R.string.open_guidance_review, false, v -> startActivity(new Intent(this, CoverageExplorerActivity.class)
                .putExtra(CoverageExplorerActivity.EXTRA_OWNER_REVIEW, true)));
            ui.button(R.string.open_audio_lab, false, v -> startActivity(new Intent(this, AudioLabActivity.class)));
        } else {
            ImageView mark = new ImageView(this);
            mark.setImageResource(R.drawable.ic_brand);
            mark.setContentDescription(getString(R.string.app_name));
            mark.setAdjustViewBounds(true);
            mark.setMaxHeight(ui.dp(110));
            ui.add(mark);
            ui.text(R.string.collab_offline, R.style.EyebrowText);
            ui.text(R.string.collab_welcome, R.style.HeroTitle);
            ui.text(R.string.collab_intro, R.style.BodyText);
            ui.button(R.string.collab_start, true, v -> finishWelcome());
            ui.button(R.string.collab_example, false, v -> { page = "example"; render(); });
            ui.text(R.string.private_demo_warning, R.style.ContextText);
            ui.button(R.string.collab_about, false, v -> { page = "about"; render(); });
        }
        ui.button(R.string.collab_back, false, v -> finishWelcome());
        if ("welcome".equals(page)) {
            // Seeing the skippable introduction is enough. Android predictive
            // Back need not call the deprecated onBackPressed override.
            getSharedPreferences("presentation", MODE_PRIVATE).edit().putBoolean("introduced", true).apply();
        }
    }

    private void finishWelcome() {
        getSharedPreferences("presentation", MODE_PRIVATE).edit().putBoolean("introduced", true).apply();
        finish();
    }

    @Override public void onBackPressed() { finishWelcome(); }
}
