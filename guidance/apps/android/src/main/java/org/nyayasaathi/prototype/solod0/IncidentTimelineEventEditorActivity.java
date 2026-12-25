package org.nyayasaathi.prototype.solod0;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;

import java.text.DateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

public final class IncidentTimelineEventEditorActivity extends Activity {
    static final String EXTRA_NOTE_ID = "incident_timeline_note_id";
    static final String EXTRA_EVENT_ID = "incident_timeline_event_id";
    private EncryptedNotebookStore store;
    private IncidentNote note;
    private IncidentTimelineEvent existing;
    private Calendar when;
    private EditText text;
    private TextView status;

    @Override public void onCreate(Bundle state) {
        LanguageController.apply(this); super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        setContentView(R.layout.activity_incident_timeline_event_editor);
        SystemBarInsets.apply(findViewById(R.id.incident_event_editor_root));
        store = new EncryptedNotebookStore(this); text = findViewById(R.id.incident_event_editor_text);
        status = findViewById(R.id.incident_event_editor_status); when = Calendar.getInstance();
        if (!load()) { show(R.string.private_note_missing); disable(); return; }
        Object retained = getLastNonConfigurationInstance();
        if (retained instanceof DraftState) {
            DraftState draft = (DraftState) retained;
            when.setTimeInMillis(draft.whenEpochMs);
            text.setText(draft.text);
        }
        render();
        ((Button) findViewById(R.id.incident_event_editor_date)).setOnClickListener(v -> chooseDate());
        ((Button) findViewById(R.id.incident_event_editor_time)).setOnClickListener(v -> chooseTime());
        findViewById(R.id.incident_event_editor_save).setOnClickListener(v -> save());
        findViewById(R.id.incident_event_editor_cancel).setOnClickListener(v -> finish());
    }
    private boolean load() {
        String id = getIntent().getStringExtra(EXTRA_NOTE_ID); if (id == null) return false;
        try { for (IncidentNote candidate : store.load()) if (id.equals(candidate.id)) { note = candidate; break; } }
        catch (EncryptedNotebookStore.StoreException e) { return false; }
        if (note == null) return false;
        String eventId = getIntent().getStringExtra(EXTRA_EVENT_ID);
        if (eventId != null) for (IncidentTimelineEvent value : note.timelineEvents) if (eventId.equals(value.id)) existing = value;
        if (eventId != null && existing == null) return false;
        if (existing != null) { when.setTimeInMillis(existing.occurredAtEpochMs); text.setText(existing.text); }
        ((TextView) findViewById(R.id.incident_event_editor_title)).setText(existing == null ? R.string.incident_timeline_add_event_title : R.string.incident_timeline_edit_event_title);
        return true;
    }
    private void render() {
        ((Button) findViewById(R.id.incident_event_editor_date)).setText(DateFormat.getDateInstance(DateFormat.MEDIUM).format(when.getTime()));
        ((Button) findViewById(R.id.incident_event_editor_time)).setText(DateFormat.getTimeInstance(DateFormat.SHORT).format(when.getTime()));
    }
    private void chooseDate() { new DatePickerDialog(this, (v,y,m,d) -> { when.set(y,m,d); render(); }, when.get(Calendar.YEAR), when.get(Calendar.MONTH), when.get(Calendar.DAY_OF_MONTH)).show(); }
    private void chooseTime() { new TimePickerDialog(this, (v,h,m) -> { when.set(Calendar.HOUR_OF_DAY,h); when.set(Calendar.MINUTE,m); when.set(Calendar.SECOND,0); when.set(Calendar.MILLISECOND,0); render(); }, when.get(Calendar.HOUR_OF_DAY), when.get(Calendar.MINUTE), android.text.format.DateFormat.is24HourFormat(this)).show(); }
    private void save() {
        String value = text.getText().toString().trim();
        if (value.length() < 1 || value.length() > IncidentTimelineEvent.MAX_TEXT_LENGTH) {
            show(R.string.incident_timeline_event_text_required);
            return;
        }
        try {
            List<IncidentNote> notes = store.load();
            for (int noteIndex = 0; noteIndex < notes.size(); noteIndex += 1) {
                IncidentNote current = notes.get(noteIndex);
                if (!note.id.equals(current.id)) continue;
                List<IncidentTimelineEvent> events = new ArrayList<>(current.timelineEvents);
                if (existing == null) {
                    if (events.size() >= IncidentNote.MAX_TIMELINE_EVENTS) {
                        throw new IllegalArgumentException("timeline event limit reached");
                    }
                    events.add(IncidentTimelineEvent.create(when.getTimeInMillis(), value));
                } else {
                    boolean replaced = false;
                    for (int eventIndex = 0; eventIndex < events.size(); eventIndex += 1) {
                        IncidentTimelineEvent currentEvent = events.get(eventIndex);
                        if (existing.id.equals(currentEvent.id)) {
                            events.set(
                                eventIndex,
                                currentEvent.edited(when.getTimeInMillis(), value)
                            );
                            replaced = true;
                            break;
                        }
                    }
                    if (!replaced) throw new EncryptedNotebookStore.StoreException();
                }
                notes.set(noteIndex, current.withTimelineEvents(events));
                store.save(notes);
                setResult(RESULT_OK);
                finish();
                return;
            }
            throw new EncryptedNotebookStore.StoreException();
        } catch (Exception exception) {
            show(R.string.incident_timeline_event_save_failed);
        }
    }
    @Override public Object onRetainNonConfigurationInstance() {
        return new DraftState(when.getTimeInMillis(), text.getText().toString());
    }
    private void show(int id) { status.setText(id); status.setVisibility(android.view.View.VISIBLE); }
    private void disable() { findViewById(R.id.incident_event_editor_save).setEnabled(false); }

    private static final class DraftState {
        final long whenEpochMs;
        final String text;

        DraftState(long whenEpochMs, String text) {
            this.whenEpochMs = whenEpochMs;
            this.text = text;
        }
    }
}
