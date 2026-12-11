import { state } from "./state.ts";
import { commandRegistry, push_log } from "./commands.ts";
import type { QueuedCommand } from "./types.ts";

// Parses raw user input (action-first: e.g. "door toggle d1 d2") and queues it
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

    // Action-first: check if the first token after the command is a valid action
    if (def.validActions && rest.length > 0) {
        const firstLower = rest[0].toLowerCase();
        if (def.validActions.includes(firstLower)) {
            action = firstLower;
            targetTokens = rest.slice(1);
        }
    }

    // Expand ranges (e.g. "d1-5" -> ["D1", "D2", "D3", "D4", "D5"]) and uppercase all targets
    const targets = getListFromRanges(targetTokens.map(t => t.toUpperCase()));

    // Enforce single-target commands in one place (DRY)
    if (def.allowChaining === false && targets.length > 1) {
        push_log(`Command "${commandName}" only accepts a single target.`, "warn");
        return false;
    }

    const queued: QueuedCommand = {
        command: commandName,
        targets,
        action,
        raw: trimmed
    };

    state.commandQueue.push(queued);
    return true;
}
export function getListFromRanges(tokens: string[]) {
    const expanded: string[] = [];

    for (const item of tokens) {
        if (item.includes("-")) {
            const [start, end] = item.split("-");
            const prefix = start[0];              // "D", "B", "R", etc.
            const startNum = parseInt(start.slice(1));
            const endNum = parseInt(end);

            if (!isNaN(startNum) && !isNaN(endNum)) {
                for (let i = startNum; i <= endNum; i++) {
                    expanded.push(`${prefix}${i}`);
                }
                continue;
            }
        }
        expanded.push(item);
    }
    return expanded;
}