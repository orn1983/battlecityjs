// GENERIC UPDATE LOGIC

// Game velocities and animation counters use nominal 60 Hz simulation ticks.
// Rendering can happen at any refresh rate.
var NOMINAL_UPDATE_INTERVAL = 1000 / 60;
var g_pendingUpdateTicks = 0;

// Diagnostics: last frame delta in milliseconds and last simulation step.
var g_prevUpdateDt = null;
var g_prevUpdateDu = null;
var g_isUpdateOdd = false;

var KEY_PAUSE = 'P'.charCodeAt(0);
var KEY_STEP  = 'O'.charCodeAt(0);
var g_isUpdatePaused = false;

function stepSimulation() {
    updateSimulation(1);
    g_prevUpdateDu = 1;
    g_isUpdateOdd = !g_isUpdateOdd;
}

function update(dt) {
    g_prevUpdateDt = dt;

    var wasPaused = g_isUpdatePaused;
    if (eatKey(KEY_PAUSE)) {
        g_isUpdatePaused = !g_isUpdatePaused;
    }
    if (g_isUpdatePaused) {
        g_pendingUpdateTicks = 0;
        if (eatKey(KEY_STEP)) stepSimulation();
        return;
    }
    // This frame's elapsed time was spent paused; don't catch up on resume.
    if (wasPaused) return;

    // Retain the old long-gap safeguard (e.g. after returning to a hidden tab).
    if (dt > 200) {
        console.log("Big dt =", dt, ": CLAMPING TO NOMINAL");
        dt = NOMINAL_UPDATE_INTERVAL;
    }

    g_pendingUpdateTicks += dt / NOMINAL_UPDATE_INTERVAL;
    // Frame timestamps are floating point; tolerate rounding at a tick boundary.
    var ticks = Math.floor(g_pendingUpdateTicks + 1e-9);
    g_pendingUpdateTicks = Math.max(0, g_pendingUpdateTicks - ticks);
    for (var i = 0; i < ticks; i++) stepSimulation();
}
