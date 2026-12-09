import { state } from "./state.ts";
import { commandRegistry, push_log } from "./commands.ts";
import type { QueuedCommand } from "./types.ts";

// Parses raw user input (from CLI or future GUI) and pushes it onto state.commandQueue
export function parse_command(rawInput: string): boolean {
    const trimmed = rawInput.trim();
    if (!trimmed) return false;

    // Reject input if a heavy terminal command (e.g. scan) is locking the CLI
    if (state.cliLockTicks > 0) {
        const secsLeft = (state.cliLockTicks / 10).toFixed(1);
        push_log(`TERMINAL BUSY (${secsLeft}s remaining)`, "warn");
        return false;
    }

    const tokens = trimmed.split(/\s+/);
    const commandName = tokens[0].toLowerCase();
    const def = commandRegistry[commandName];

    if (!def) {
        push_log(`Unknown command: "${commandName}"`, "error");
        return false;
    }

    const rest = tokens.slice(1);
    let action: string | undefined = def.defaultAction;
    let targetTokens = rest;

    // If the command supports trailing actions (e.g. "door d-1 d-2 toggle"), check the last token
    if (def.validActions && rest.length > 0) {
        const lastLower = rest[rest.length - 1].toLowerCase();
        if (def.validActions.includes(lastLower)) {
            action = lastLower;
            targetTokens = rest.slice(0, -1);
        }
    }

    // Normalize all chained target IDs to uppercase (e.g. "d-1" -> "D-1")
    const targets = targetTokens.map(t => t.toUpperCase());

    const queued: QueuedCommand = {
        command: commandName,
        targets,
        action,
        raw: trimmed
    };

    state.commandQueue.push(queued);
    return true;
}

