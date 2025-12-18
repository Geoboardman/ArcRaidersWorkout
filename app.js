const STORAGE_EVENTS_KEY = "arcWorkoutEventsV1";
const STORAGE_STATE_KEY  = "arcWorkoutStateV1";

// --- DEFAULT CONFIGURATION ---

const DEFAULT_EVENTS = [
    {
        id: "RETURN_TO_BASE",
        label: "Return to Base",
        tag: "Primary Strength",
        exercises: [
            { id: "SQUATS",         name: "Squats",                     reps: 12 },
            { id: "PUSHUPS",        name: "Pushups",                    reps: 10 },
            { id: "SHOULDER_PRESS", name: "Dumbbell Shoulder Press",    reps: 10 },
            { id: "ROWS",           name: "Dumbbell Rows (each arm)",   reps: 12 },
            { id: "BRIDGES",        name: "Glute Bridges",              reps: 15 }
        ]
    },
    {
        id: "TEAMMATE_DOWN",
        label: "Teammate Downed",
        tag: "Quick Burst",
        exercises: [
            { id: "QUICK_SQUATS",  name: "Quick Squats",               reps: 6 },
            { id: "QUICK_PUSHUPS", name: "Quick Pushups",              reps: 6 },
            { id: "CURLS",         name: "Dumbbell Curls (each arm)",  reps: 8 }
        ]
    },
    {
        id: "REVIVE_TEAMMATE",
        label: "Revive Teammate",
        tag: "Support",
        exercises: [
            { id: "REVIVE_PUSHUPS", name: "Pushups",                   reps: 6 },
            { id: "REVIVE_ROWS",    name: "Dumbbell Rows (each arm)",  reps: 6 },
            { id: "REVIVE_SQUATS",  name: "Goblet Squats",             reps: 8 },
            { id: "REVIVE_PLANK",   name: "Plank Hold",                reps: 20 } // seconds
        ]
    },
    {
        id: "ENEMY_DOWNED",
        label: "Enemy Downed",
        tag: "Reward",
        exercises: [
            { id: "KILL_SQUATS",    name: "Air Squats",                reps: 3 },
            { id: "KILL_PUSHUPS",   name: "Pushups",                   reps: 3 },
            { id: "KILL_CALVES",    name: "Calf Raises",               reps: 6 },
            { id: "KILL_WALL_SIT",  name: "Wall Sit",                  reps: 10 } // seconds
        ]
    },
    {
        id: "WIPE",
        label: "You Die / Team Wipe",
        tag: "Penalty Set",
        exercises: [
            { id: "WIPE_SQUATS",   name: "Squats",                     reps: 18 },
            { id: "DEADLIFTS",     name: "Dumbbell Deadlifts",          reps: 15 },
            { id: "LUNGES",        name: "Lunges (each leg)",           reps: 12 },
            { id: "JUMPING JACKS",         name: "Jumping Jacks",              reps: 30 } // seconds
        ]
    }
];

// Deep clone helper
function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

// Current config (mutable)
let EVENTS = loadEventsFromStorage();

// --- STATE ---
const state = {
    rotations: {},      // eventId -> current exercise index
    statsByEvent: {},   // eventId -> { sets, reps }
    statsByExercise: {} // exerciseId -> { sets, reps }
};

function initStateFromStorageOrDefaults() {
    const saved = localStorage.getItem(STORAGE_STATE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            state.rotations       = parsed.rotations || {};
            state.statsByEvent    = parsed.statsByEvent || {};
            state.statsByExercise = parsed.statsByExercise || {};
        } catch {
            freshState();
        }
    } else {
        freshState();
    }

    // ensure all events have rotation + event stats
    EVENTS.forEach(evt => {
        if (typeof state.rotations[evt.id] !== "number") {
            state.rotations[evt.id] = 0;
        }
        if (!state.statsByEvent[evt.id]) {
            state.statsByEvent[evt.id] = { sets: 0, reps: 0 };
        }
    });

    // clean up rotations/stats for removed events
    Object.keys(state.rotations).forEach(eventId => {
        if (!EVENTS.find(e => e.id === eventId)) {
            delete state.rotations[eventId];
        }
    });
    Object.keys(state.statsByEvent).forEach(eventId => {
        if (!EVENTS.find(e => e.id === eventId)) {
            delete state.statsByEvent[eventId];
        }
    });

    saveStateToStorage();
}

function freshState() {
    state.rotations = {};
    state.statsByEvent = {};
    state.statsByExercise = {};
    EVENTS.forEach(evt => {
        state.rotations[evt.id] = 0;
        state.statsByEvent[evt.id] = { sets: 0, reps: 0 };
    });
    saveStateToStorage();
}

function saveStateToStorage() {
    const data = {
        rotations: state.rotations,
        statsByEvent: state.statsByEvent,
        statsByExercise: state.statsByExercise
    };
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(data));
}

function loadEventsFromStorage() {
    const saved = localStorage.getItem(STORAGE_EVENTS_KEY);
    if (!saved) return clone(DEFAULT_EVENTS);
    try {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return clone(DEFAULT_EVENTS);
        return parsed;
    } catch {
        return clone(DEFAULT_EVENTS);
    }
}

function saveEventsToStorage() {
    localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(EVENTS));
}

// --- DOM HELPERS (WORKOUT VIEW) ---

function createEventCard(eventConfig) {
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.eventId = eventConfig.id;

    const header = document.createElement("div");
    const labelPill = document.createElement("div");
    labelPill.className = "label-pill";
    labelPill.textContent = eventConfig.tag || "Event";
    header.appendChild(labelPill);

    const title = document.createElement("h2");
    title.textContent = eventConfig.label || eventConfig.id;
    header.appendChild(title);
    card.appendChild(header);

    const exerciseName = document.createElement("div");
    exerciseName.className = "exercise-name";
    exerciseName.id = `${eventConfig.id}-exercise-name`;
    card.appendChild(exerciseName);

    const reps = document.createElement("div");
    reps.className = "reps";
    reps.id = `${eventConfig.id}-reps`;
    card.appendChild(reps);

    const buttons = document.createElement("div");
    buttons.className = "buttons";

    const completeBtn = document.createElement("button");
    completeBtn.className = "complete";
    completeBtn.textContent = "Complete";
    completeBtn.addEventListener("click", () => handleComplete(eventConfig.id));
    buttons.appendChild(completeBtn);

    const skipBtn = document.createElement("button");
    skipBtn.className = "skip";
    skipBtn.textContent = "Skip";
    skipBtn.addEventListener("click", () => handleSkip(eventConfig.id));
    buttons.appendChild(skipBtn);

    card.appendChild(buttons);

    const stats = document.createElement("div");
    stats.className = "stats";
    stats.id = `${eventConfig.id}-stats`;
    card.appendChild(stats);

    return card;
}

function renderWorkoutCards() {
    const grid = document.getElementById("eventsGrid");
    grid.innerHTML = "";
    EVENTS.forEach(evt => {
        const card = createEventCard(evt);
        grid.appendChild(card);
    });
    EVENTS.forEach(evt => {
        renderCurrentExercise(evt.id);
        renderEventStats(evt.id);
    });
    renderSummary();
}

function renderCurrentExercise(eventId) {
    const evt = EVENTS.find(e => e.id === eventId);
    if (!evt || evt.exercises.length === 0) return;
    const idx = state.rotations[eventId] ?? 0;
    const safeIdx = Math.min(idx, evt.exercises.length - 1);
    const ex = evt.exercises[safeIdx];

    const nameEl = document.getElementById(`${eventId}-exercise-name`);
    const repsEl = document.getElementById(`${eventId}-reps`);

    if (!nameEl || !repsEl) return;

    nameEl.textContent = ex.name;
    repsEl.textContent = (ex.id === "MARCH" || ex.name.toLowerCase().includes("seconds"))
        ? `Do ${ex.reps} seconds`
        : `Do ${ex.reps} reps`;
}

function renderEventStats(eventId) {
    const stats = state.statsByEvent[eventId] || { sets: 0, reps: 0 };
    const el = document.getElementById(`${eventId}-stats`);
    if (!el) return;

    el.innerHTML = `
        <span>Sets: ${stats.sets}</span>
        <span>Total reps: ${stats.reps}</span>
    `;
}

function renderSummary() {
    const summaryGrid = document.getElementById("summaryGrid");
    summaryGrid.innerHTML = "";

    const labelById = {};
    EVENTS.forEach(evt => {
        evt.exercises.forEach(ex => {
            labelById[ex.id] = ex.name;
        });
    });

    Object.entries(state.statsByExercise).forEach(([exId, stats]) => {
        if (!stats || stats.sets === 0) return;

        const item = document.createElement("div");
        item.className = "summary-item";

        const title = document.createElement("div");
        title.className = "summary-item-title";
        title.textContent = labelById[exId] || exId;

        const value = document.createElement("div");
        value.className = "summary-item-value";
        value.textContent = `${stats.sets} sets • ${stats.reps} reps`;

        item.appendChild(title);
        item.appendChild(value);
        summaryGrid.appendChild(item);
    });
}

// --- WORKOUT EVENT HANDLERS ---

function advanceRotation(eventId) {
    const evt = EVENTS.find(e => e.id === eventId);
    if (!evt || evt.exercises.length === 0) return;
    const current = state.rotations[eventId] ?? 0;
    const next = (current + 1) % evt.exercises.length;
    state.rotations[eventId] = next;
    saveStateToStorage();
    renderCurrentExercise(eventId);
}

function handleComplete(eventId) {
    const evt = EVENTS.find(e => e.id === eventId);
    if (!evt || evt.exercises.length === 0) return;

    const idx = state.rotations[eventId] ?? 0;
    const safeIdx = Math.min(idx, evt.exercises.length - 1);
    const ex = evt.exercises[safeIdx];

    const eventStats = state.statsByEvent[eventId] || { sets: 0, reps: 0 };
    eventStats.sets += 1;
    eventStats.reps += ex.reps;
    state.statsByEvent[eventId] = eventStats;

    if (!state.statsByExercise[ex.id]) {
        state.statsByExercise[ex.id] = { sets: 0, reps: 0 };
    }
    state.statsByExercise[ex.id].sets += 1;
    state.statsByExercise[ex.id].reps += ex.reps;

    saveStateToStorage();
    renderEventStats(eventId);
    renderSummary();
    advanceRotation(eventId);
}

function handleSkip(eventId) {
    advanceRotation(eventId);
}

function resetSession() {
    if (!confirm("Reset all stats for this session?")) return;
    freshState();
    renderWorkoutCards();
}

// --- EDITOR VIEW ---

function renderEditor() {
    const container = document.getElementById("editorSections");
    container.innerHTML = "";

    EVENTS.forEach(evt => {
        const section = document.createElement("div");
        section.className = "editor-section";
        section.dataset.eventId = evt.id;

        const header = document.createElement("div");
        header.className = "editor-section-header";

        const titleBlock = document.createElement("div");

        const title = document.createElement("div");
        title.className = "editor-section-title";
        title.textContent = evt.label || evt.id;
        titleBlock.appendChild(title);

        const meta = document.createElement("div");
        meta.className = "editor-event-meta";
        meta.textContent = `${evt.tag || "Custom Event"} • ID: ${evt.id}`;
        titleBlock.appendChild(meta);

        header.appendChild(titleBlock);

        const removeEventBtn = document.createElement("button");
        removeEventBtn.type = "button";
        removeEventBtn.className = "editor-remove-event-btn";
        removeEventBtn.textContent = "Remove Event";
        removeEventBtn.addEventListener("click", () => {
            if (EVENTS.length <= 1) {
                alert("You must have at least one event.");
                return;
            }
            if (!confirm(`Remove event "${evt.label || evt.id}" and its stats?`)) return;

            EVENTS = EVENTS.filter(e => e.id !== evt.id);

            delete state.rotations[evt.id];
            delete state.statsByEvent[evt.id];

            evt.exercises.forEach(ex => {
                delete state.statsByExercise[ex.id];
            });

            saveEventsToStorage();
            saveStateToStorage();
            renderEditor();
            renderWorkoutCards();
        });
        header.appendChild(removeEventBtn);

        section.appendChild(header);

        evt.exercises.forEach((ex, idx) => {
            const row = document.createElement("div");
            row.className = "editor-exercise-row";
            row.dataset.exerciseId = ex.id;

            const nameInput = document.createElement("input");
            nameInput.type = "text";
            nameInput.value = ex.name;
            nameInput.placeholder = "Exercise name";
            nameInput.dataset.role = "name";

            const repsInput = document.createElement("input");
            repsInput.type = "number";
            repsInput.min = "1";
            repsInput.value = ex.reps;
            repsInput.placeholder = "Reps";
            repsInput.dataset.role = "reps";

            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.textContent = "Remove";
            removeBtn.addEventListener("click", () => {
                if (evt.exercises.length <= 1) {
                    alert("Each event must have at least one exercise.");
                    return;
                }
                const removed = evt.exercises.splice(idx, 1)[0];
                delete state.statsByExercise[removed.id];

                saveEventsToStorage();
                saveStateToStorage();
                if ((state.rotations[evt.id] ?? 0) >= evt.exercises.length) {
                    state.rotations[evt.id] = 0;
                }
                renderEditor();
                renderWorkoutCards();
            });

            row.appendChild(nameInput);
            row.appendChild(repsInput);
            row.appendChild(removeBtn);
            section.appendChild(row);
        });

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "editor-add-btn";
        addBtn.textContent = "Add Exercise";
        addBtn.addEventListener("click", () => {
            const newId = generateExerciseId(evt);
            evt.exercises.push({
                id: newId,
                name: "New Exercise",
                reps: 10
            });
            saveEventsToStorage();
            saveStateToStorage();
            renderEditor();
            renderWorkoutCards();
        });
        section.appendChild(addBtn);

        container.appendChild(section);
    });

    attachEditorChangeHandlers();
}

function attachEditorChangeHandlers() {
    const sections = document.querySelectorAll(".editor-section");
    sections.forEach(section => {
        const eventId = section.dataset.eventId;
        const evt = EVENTS.find(e => e.id === eventId);
        if (!evt) return;

        const rows = section.querySelectorAll(".editor-exercise-row");
        rows.forEach((row, idx) => {
            const ex = evt.exercises[idx];
            if (!ex) return;

            const nameInput = row.querySelector('input[data-role="name"]');
            const repsInput = row.querySelector('input[data-role="reps"]');

            nameInput.addEventListener("change", () => {
                ex.name = nameInput.value || ex.name;
                saveEventsToStorage();
                renderWorkoutCards();
            });

            repsInput.addEventListener("change", () => {
                const val = parseInt(repsInput.value, 10);
                if (!isNaN(val) && val > 0) {
                    ex.reps = val;
                    saveEventsToStorage();
                } else {
                    repsInput.value = ex.reps;
                }
                renderWorkoutCards();
            });
        });
    });
}

function generateExerciseId(evt) {
    let n = evt.exercises.length + 1;
    let candidate = `${evt.id}_EX_${n}`;
    const existingIds = new Set(evt.exercises.map(e => e.id));
    while (existingIds.has(candidate)) {
        n++;
        candidate = `${evt.id}_EX_${n}`;
    }
    return candidate;
}

function generateEventId(label) {
    let base = label.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    if (!base) base = "EVENT";
    let candidate = base;
    const existing = new Set(EVENTS.map(e => e.id));
    let counter = 2;
    while (existing.has(candidate)) {
        candidate = `${base}_${counter}`;
        counter++;
    }
    return candidate;
}

function addNewEvent() {
    const label = prompt("Event name (e.g. 'Revive Teammate', 'Enemy Downed'):");
    if (!label) return;
    const tag = prompt("Short tag/description (e.g. 'Support', 'Reward'):", "Custom");

    const id = generateEventId(label);
    const newEvent = {
        id,
        label,
        tag: tag || "Custom",
        exercises: [
            {
                id: `${id}_EX_1`,
                name: "New Exercise",
                reps: 10
            }
        ]
    };

    EVENTS.push(newEvent);

    state.rotations[newEvent.id] = 0;
    state.statsByEvent[newEvent.id] = { sets: 0, reps: 0 };

    saveEventsToStorage();
    saveStateToStorage();
    renderEditor();
    renderWorkoutCards();
}

function restoreDefaultEvents() {
    if (!confirm("Restore default workouts? This will overwrite your custom events and exercises.")) return;
    EVENTS = clone(DEFAULT_EVENTS);
    saveEventsToStorage();
    freshState();
    renderWorkoutCards();
    renderEditor();
}

// --- NAV / VIEW SWITCHING ---

function showWorkoutView() {
    document.getElementById("workoutView").style.display = "";
    document.getElementById("editorView").style.display = "none";
    document.getElementById("tabWorkout").classList.add("active");
    document.getElementById("tabEditor").classList.remove("active");
}

function showEditorView() {
    document.getElementById("workoutView").style.display = "none";
    document.getElementById("editorView").style.display = "";
    document.getElementById("tabWorkout").classList.remove("active");
    document.getElementById("tabEditor").classList.add("active");
}

// --- INIT ---

function init() {
    initStateFromStorageOrDefaults();
    renderWorkoutCards();
    renderEditor();

    document.getElementById("resetSessionBtn")
        .addEventListener("click", resetSession);

    document.getElementById("tabWorkout")
        .addEventListener("click", showWorkoutView);

    document.getElementById("tabEditor")
        .addEventListener("click", showEditorView);

    document.getElementById("restoreDefaultsBtn")
        .addEventListener("click", restoreDefaultEvents);

    document.getElementById("addEventBtn")
        .addEventListener("click", addNewEvent);
}

document.addEventListener("DOMContentLoaded", init);
