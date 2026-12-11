import * as readline from "node:readline";
import { build_map_string, C } from "./map-view.ts";
import { parse_command } from "./parser.ts";
import { set_log_handler, set_slow_tick_handler, start_sim, stop_sim } from "./sim.ts";
import type { LogEntry } from "./types.ts";

const MAX_LOG_LINES = 5;

function format_log(entry: LogEntry): string {
    const tickTag = `${C.dim}[T${entry.tick}]${C.reset}`;
    if (entry.level === "error") {
        return `${tickTag} ${C.brightRed}[ERROR]${C.reset} ${C.red}${entry.message}${C.reset}`;
    }
    if (entry.level === "warn") {
        return `${tickTag} ${C.yellow}[WARN]${C.reset}  ${C.yellow}${entry.message}${C.reset}`;
    }
    return `${tickTag} ${C.green}[INFO]${C.reset}  ${entry.message}`;
}

// Starts the interactive dev terminal frontend (map + token bar + colorized logs + live CLI)
export function start_dev_cli() {
    const recentLogs: string[] = [];
    let lastFrameLines = 0;

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: `${C.brightCyan}> ${C.reset}`
    });

    function redraw_screen() {
        const mapLines = build_map_string().split("\n");
        const logLines = [
            `${C.dim}─────────────────────────── LOG ───────────────────────────${C.reset}`,
            ...Array.from({ length: MAX_LOG_LINES }, (_, i) => recentLogs[i] ?? "")
        ];
        const allLines = [...mapLines, "", ...logLines];

        if (lastFrameLines > 0) {
            process.stdout.write(`\r\x1b[2K\x1b[${lastFrameLines}A\r`);
        }

        const frame = allLines.map(line => `\x1b[2K${line}`).join("\n") + "\n";
        process.stdout.write(frame);
        lastFrameLines = allLines.length;

        rl.prompt(true);
    }

    // Instant log updates (100ms fast path)
    set_log_handler((entries: LogEntry[]) => {
        for (const entry of entries) {
            recentLogs.push(format_log(entry));
            if (recentLogs.length > MAX_LOG_LINES) {
                recentLogs.shift();
            }
        }
        redraw_screen();
    });

    // Slow map & token countdown updates (1500ms slow path)
    set_slow_tick_handler(() => {
        redraw_screen();
    });

    // Live command input (independent of the 1.5s loop)
    rl.on("line", (input: string) => {
        process.stdout.write("\x1b[1A\r\x1b[2K");

        if (input.trim().toLowerCase() === "quit") {
            stop_sim();
            rl.close();
            return;
        }

        parse_command(input);
        rl.prompt(true);
    });

    rl.on("close", () => {
        stop_sim();
        process.exit(0);
    });

    redraw_screen();
    start_sim();
}
