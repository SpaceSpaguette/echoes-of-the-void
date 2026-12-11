import { state } from "./state.ts";
import { execute_command, push_log } from "./commands.ts";
import type { LogEntry } from "./types.ts";

export const TICK_MS = 100;
export const SLOW_TICK_EVERY = 15;

let loopHandle: ReturnType<typeof setInterval> | null = null;

// Pluggable frontend callbacks (dev CLI hooks these up now; GUI hooks them up later)
let logHandler: ((entries: LogEntry[]) => void) | null = null;
let slowTickHandler: (() => void) | null = null;

export function set_log_handler(fn: ((entries: LogEntry[]) => void) | null) {
    logHandler = fn;
}

export function set_slow_tick_handler(fn: (() => void) | null) {
    slowTickHandler = fn;
}

// Drains any queued log entries and hands them to the active frontend
function flush_logs() {
    if (state.eventLog.length === 0) return;
    if (!logHandler) return;

    const batch = state.eventLog.splice(0, state.eventLog.length);
    logHandler(batch);
}

// O(1) FIFO check for expired door locks and renewing lock tokens
function update_lock_queues() {
    while (state.lockQueue.length > 0 && state.tick >= state.lockQueue[0].unlockAtTick) {
        const entry = state.lockQueue.shift()!;
        const door = state.doors[entry.doorId];
        if (door && door.status === "L") {
            door.status = "C";
            door.lockUntilTick = undefined;
            push_log(`Door ${entry.doorId} lock expired -> CLOSED`, "info");
        }
    }

    while (state.tokenRenewQueue.length > 0 && state.tick >= state.tokenRenewQueue[0]) {
        state.tokenRenewQueue.shift();
        state.lockTokens = Math.min(state.maxLockTokens, state.lockTokens + 1);
        push_log(`Lock token renewed (${state.lockTokens}/${state.maxLockTokens})`, "info");
    }
}

// Runs a single 100ms tick of the simulation
export function sim_step() {
    state.tick += 1;

    // 1. Tick down CLI lock (if active)
    if (state.cliLockTicks > 0) {
        state.cliLockTicks -= 1;
    }

    // 2. Check FIFO door lock & token renewal queues
    update_lock_queues();

    // 3. Drain command queue (instant command response, independent of 1.5s slowTick)
    while (state.commandQueue.length > 0) {
        const cmd = state.commandQueue.shift()!;
        execute_command(cmd);
    }

    // 4. Flush any new logs to the active frontend
    flush_logs();

    // 5. Slow path every 15 ticks (1500ms) for AI & map updates
    if (state.tick % SLOW_TICK_EVERY === 0) {
        slowTick();
    }
}

function slowTick() {
    // Runs every 1.5 seconds (15 ticks): AI & map/GUI updates
    if (slowTickHandler) {
        slowTickHandler();
    }
}

export function start_sim() {
    if (loopHandle !== null) return; // already running
    loopHandle = setInterval(sim_step, TICK_MS);
}

export function stop_sim() {
    if (loopHandle === null) return; // not running
    clearInterval(loopHandle);
    loopHandle = null;
}
