import { state } from "./state.ts";
import type { CommandDefinition, LogEntry, QueuedCommand } from "./types.ts";

// Pushes a message to the backend event log queue (frontend reads & displays this)
export function push_log(message: string, level: LogEntry["level"] = "info") {
    state.eventLog.push({
        tick: state.tick,
        level,
        message
    });
}

// Low-level door toggle helper (returns true if toggled, false if invalid/jammed)
export function ToogleDoor(doorId: string): boolean {
    const door = state.doors[doorId];
    if (!door) return false;
    if (door.status === "J") return false;
    if (door.status === "O") door.status = "C";
    else if (door.status === "C") door.status = "O";
    return true;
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
    description: "Toggle one or more doors (e.g. door d-1 d-2 toggle)",
    validActions: ["toggle"],
    defaultAction: "toggle",
    execute(cmd) {
        if (cmd.targets.length === 0) {
            push_log("Usage: door <id...> [toggle]", "warn");
            return;
        }

        const action = cmd.action ?? "toggle";

        for (const doorId of cmd.targets) {
            const door = state.doors[doorId];
            if (!door) {
                push_log(`Door "${doorId}" not found.`, "error");
                continue;
            }
            if (door.status === "J") {
                push_log(`Door ${doorId} is JAMMED and cannot be operated.`, "warn");
                continue;
            }

            if (action === "toggle") {
                ToogleDoor(doorId);
                const label = door.status === "O" ? "OPEN" : "CLOSED";
                push_log(`Door ${doorId} -> ${label}`, "info");
            }
        }
    }
});
