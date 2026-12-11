import { state } from "./state.ts";
import type { CommandDefinition, LogEntry, QueuedCommand, Returns } from "./types.ts";

// Pushes a message to the backend event log queue (frontend reads & displays this)
export function push_log(message: string, level: LogEntry["level"] = "info") {
    state.eventLog.push({
        tick: state.tick,
        level,
        message
    });
}

// Low-level door toggle helper
export function ToggleDoor(doorId: string): Returns {
    const door = state.doors[doorId];
    if (!door) return { ok: false, msg: `Door "${doorId}" not found.`, level: "error" };
    if (door.status === "J") return { ok: false, msg: `Door ${doorId} is JAMMED and cannot be operated.`, level: "warn" };
    if (door.status === "L") {
        const secs = Math.max(0, ((door.lockUntilTick ?? state.tick) - state.tick) / 10).toFixed(1);
        return { ok: false, msg: `Door ${doorId} is LOCKED (${secs}s left) and cannot be unlocked early.`, level: "warn" };
    }
    if (door.status === "O") door.status = "C";
    else if (door.status === "C") door.status = "O";
    return { ok: true, msg: `Door ${doorId} -> ${door.status === "O" ? "OPEN" : "CLOSED"}`, level: "info" };
}

// Token-based door lock helper (lasts state.lockDurationTicks, token renews in state.lockRenewTicks)
export function LockDoor(doorId: string): Returns {
    const door = state.doors[doorId];
    if (!door) return { ok: false, msg: `Door "${doorId}" not found.`, level: "error" };
    if (door.status === "J") return { ok: false, msg: `Door ${doorId} is JAMMED and cannot be locked.`, level: "warn" };
    if (door.status === "L") {
        const secs = Math.max(0, ((door.lockUntilTick ?? state.tick) - state.tick) / 10).toFixed(1);
        return { ok: false, msg: `Door ${doorId} is already LOCKED (${secs}s left).`, level: "warn" };
    }
    if (state.lockTokens <= 0) {
        const nextRenew = state.tokenRenewQueue[0];
        const secs = nextRenew ? Math.max(0, (nextRenew - state.tick) / 10).toFixed(1) : "?";
        return { ok: false, msg: `No lock tokens left! Next renewal in ${secs}s.`, level: "warn" };
    }

    state.lockTokens -= 1;
    const unlockAtTick = state.tick + state.lockDurationTicks;
    door.status = "L";
    door.lockUntilTick = unlockAtTick;

    state.lockQueue.push({ doorId, unlockAtTick });
    state.tokenRenewQueue.push(state.tick + state.lockRenewTicks);

    const lockSecs = (state.lockDurationTicks / 10).toFixed(0);
    return {
        ok: true,
        msg: `Door ${doorId} -> LOCKED (${lockSecs}s) [Tokens: ${state.lockTokens}/${state.maxLockTokens}]`,
        level: "info"
    };
}

// Registry of all available commands (keyed by lowercase command name)
export const commandRegistry: Record<string, CommandDefinition> = {};

// Helper to add new commands cleanly from anywhere
export function register_command(def: CommandDefinition) {
    commandRegistry[def.name.toLowerCase()] = def;
}

// Executes a parsed command from state.commandQueue
export function execute_command(cmd: QueuedCommand) {
    const def = commandRegistry[cmd.command];
    if (!def) {
        push_log(`Unknown command: "${cmd.command}"`, "error");
        return;
    }
    def.execute(cmd);
}

// --- Built-in Commands ---

register_command({
    name: "door",
    description: "Toggle or lock doors (e.g. door toggle d1-3, door lock b1)",
    validActions: ["toggle", "lock"],
    defaultAction: "toggle",
    allowChaining: true,
    execute(cmd) {
        if (cmd.targets.length === 0) {
            push_log("Usage: door [toggle|lock] <id...>", "warn");
            return;
        }

        const action = cmd.action ?? "toggle";

        for (const doorId of cmd.targets) {
            const res = action === "lock" ? LockDoor(doorId) : ToggleDoor(doorId);
            push_log(res.msg, res.level);
        }
    }
});

register_command({
    name: "test",
    description: "test",
    validActions: ["status"],
    defaultAction: "status",
    allowChaining: true,
    execute(cmd) {
        push_log(cmd.targets.join(", "));
    }
});
