import { state } from "./state.ts";

const CELL_W = 20;
const CELL_H = 6;
const PAD_X = 6;
const PAD_Y = 2;

// ANSI terminal colors
export const C = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[90m",
    red: "\x1b[31m",
    brightRed: "\x1b[1;31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    cyan: "\x1b[36m",
    brightCyan: "\x1b[1;36m",
    magenta: "\x1b[35m",
    white: "\x1b[37m"
};

function door_color(status: string): string {
    if (status === "O") return C.green;
    if (status === "C") return C.yellow;
    if (status === "L") return C.brightRed;
    if (status === "J") return C.magenta;
    return C.white;
}

function room_border_color(type: string): string {
    if (type === "room-control") return C.brightCyan;
    if (type === "checkpoint") return C.cyan;
    if (type === "bunker") return C.green;
    if (type.startsWith("containment")) return C.magenta;
    if (type === "armory") return C.yellow;
    return C.white;
}

// Writes text centered horizontally at (cx, y) into separate char + color grids
function draw_centered(
    chars: string[][],
    colors: string[][],
    cx: number,
    y: number,
    text: string,
    color = ""
) {
    if (y < 0 || y >= chars.length) return;
    const startX = Math.floor(cx - text.length / 2);
    for (let i = 0; i < text.length; i++) {
        const x = startX + i;
        if (x >= 0 && x < chars[y].length) {
            chars[y][x] = text[i];
            colors[y][x] = color;
        }
    }
}

// Renders a single row with minimal ANSI transitions so alignment stays exact
function render_row(charRow: string[], colorRow: string[]): string {
    let lastNonSpace = charRow.length - 1;
    while (lastNonSpace >= 0 && charRow[lastNonSpace] === " ") {
        lastNonSpace -= 1;
    }

    let out = "";
    let activeColor = "";
    for (let x = 0; x <= lastNonSpace; x++) {
        const col = colorRow[x];
        if (col !== activeColor) {
            out += col === "" ? C.reset : `${C.reset}${col}`;
            activeColor = col;
        }
        out += charRow[x];
    }
    if (activeColor !== "") out += C.reset;
    return out;
}

// Builds the lock token meter bar shown below the map
export function build_token_bar(): string {
    const bars: string[] = [];
    for (let i = 0; i < state.maxLockTokens; i++) {
        if (i < state.lockTokens) {
            bars.push(`${C.brightCyan}[█████]${C.reset}`);
        } else {
            bars.push(`${C.dim}[░░░░░]${C.reset}`);
        }
    }

    const countColor = state.lockTokens > 0 ? C.brightCyan : C.brightRed;
    let statusText = `${C.bold}LOCK TOKENS:${C.reset} ${bars.join(" ")} ${countColor}(${state.lockTokens}/${state.maxLockTokens})${C.reset}`;

    if (state.tokenRenewQueue.length > 0) {
        const secs = Math.max(0, (state.tokenRenewQueue[0] - state.tick) / 10).toFixed(1);
        statusText += ` ${C.dim}|${C.reset} ${C.yellow}Next token: ${secs}s${C.reset}`;
    } else {
        statusText += ` ${C.dim}|${C.reset} ${C.green}READY${C.reset}`;
    }

    return statusText;
}

// Builds a colorized top-down ASCII view of the current rooms, doors, and lock token bar
export function build_map_string(): string {
    const rooms = state.rooms;
    const doors = state.doors;

    let maxX = 0;
    let maxY = 0;
    for (const room of Object.values(rooms)) {
        if (!room.pos) continue;
        if (room.pos[0] > maxX) maxX = room.pos[0];
        if (room.pos[1] > maxY) maxY = room.pos[1];
    }

    const width = PAD_X * 2 + maxX * CELL_W + 1;
    const height = PAD_Y * 2 + maxY * CELL_H + 1;
    const chars: string[][] = Array.from({ length: height }, () => Array(width).fill(" "));
    const colors: string[][] = Array.from({ length: height }, () => Array(width).fill(""));

    const room_center = (roomId: string): [number, number] | null => {
        const pos = rooms[roomId]?.pos;
        if (!pos) return null;
        return [PAD_X + pos[0] * CELL_W, PAD_Y + pos[1] * CELL_H];
    };

    // 1. Draw all doors & corridors first
    for (const [doorId, door] of Object.entries(doors)) {
        const a = room_center(door.connects[0]);
        const b = room_center(door.connects[1]);
        if (!a || !b) continue;

        const [x1, y1] = a;
        const [x2, y2] = b;
        const label = `${doorId}[${door.status}]`;
        const col = door_color(door.status);

        if (y1 === y2) {
            const minX = Math.min(x1, x2);
            const maxXLine = Math.max(x1, x2);
            for (let x = minX; x <= maxXLine; x++) {
                chars[y1][x] = "─";
                colors[y1][x] = C.dim;
            }
            draw_centered(chars, colors, Math.floor((x1 + x2) / 2), y1, ` ${label} `, col);
        } else if (x1 === x2) {
            const minY = Math.min(y1, y2);
            const maxYLine = Math.max(y1, y2);
            for (let y = minY; y <= maxYLine; y++) {
                chars[y][x1] = "│";
                colors[y][x1] = C.dim;
            }
            draw_centered(chars, colors, x1, Math.floor((y1 + y2) / 2), label, col);
        } else {
            const minX = Math.min(x1, x2);
            const maxXLine = Math.max(x1, x2);
            for (let x = minX; x <= maxXLine; x++) {
                chars[y1][x] = "─";
                colors[y1][x] = C.dim;
            }
            const minY = Math.min(y1, y2);
            const maxYLine = Math.max(y1, y2);
            for (let y = minY; y <= maxYLine; y++) {
                chars[y][x2] = "│";
                colors[y][x2] = C.dim;
            }
            draw_centered(chars, colors, x2, y1, ` ${label} `, col);
        }
    }

    // 2. Draw bordered rooms on top so they cleanly cap corridor ends
    for (const [roomId, room] of Object.entries(rooms)) {
        const center = room_center(roomId);
        if (!center) continue;

        const [cx, cy] = center;
        const occupied = (room.occupancy ?? 0) > 0;
        const occ = occupied ? "X" : "E";
        const borderCol = room_border_color(room.type);
        const occCol = occupied ? C.brightRed : C.dim;

        if (room.type === "room-control") {
            const inner = ` ${roomId}: ${occ} `.padStart(9, " ").padEnd(11, " ");
            draw_centered(chars, colors, cx, cy - 1, "╔═══════════╗", borderCol);
            draw_centered(chars, colors, cx, cy,     `║${inner}║`, borderCol);
            draw_centered(chars, colors, cx, cy + 1, "╚═══════════╝", borderCol);
            // Highlight the occupancy letter inside the box
            const occX = Math.floor(cx - 13 / 2) + 1 + inner.indexOf(occ);
            if (occX >= 0 && occX < width) colors[cy][occX] = occCol;
        } else {
            const inner = ` ${roomId}:${occ} `.padEnd(7, " ");
            draw_centered(chars, colors, cx, cy - 1, "┌───────┐", borderCol);
            draw_centered(chars, colors, cx, cy,     `│${inner}│`, borderCol);
            draw_centered(chars, colors, cx, cy + 1, "└───────┘", borderCol);
            // Highlight the occupancy letter inside the box
            const occX = Math.floor(cx - 9 / 2) + 1 + inner.lastIndexOf(occ);
            if (occX >= 0 && occX < width) colors[cy][occX] = occCol;
        }
    }

    const header = `${C.brightCyan}=== SITE-19 TACTICAL MAP${C.reset} ${C.dim}|${C.reset} ${C.bold}TICK: ${state.tick}${C.reset} ${C.brightCyan}===${C.reset}`;
    const legend = `${C.dim}Rooms:${C.reset} ${C.brightRed}[X]${C.reset}${C.dim}=Occupied${C.reset} ${C.dim}[E]=Empty | Doors:${C.reset} ${C.green}[O]${C.reset}${C.dim}=Open${C.reset} ${C.yellow}[C]${C.reset}${C.dim}=Closed${C.reset} ${C.brightRed}[L]${C.reset}${C.dim}=Locked${C.reset}`;
    const tokenBar = build_token_bar();

    const mapRows = chars.map((row, y) => render_row(row, colors[y]));
    return [header, ...mapRows, legend, tokenBar].join("\n");
}

let lastLineCount = 0;

// Prints the map to the terminal (redraws existing lines in place by default)
export function render_map(inPlace = true) {
    const lines = build_map_string().split("\n");

    if (inPlace && lastLineCount > 0) {
        process.stdout.write(`\x1b[${lastLineCount}A\r`);
    }

    const frame = lines.map(line => `\x1b[2K${line}`).join("\n") + "\n";
    process.stdout.write(frame);

    lastLineCount = lines.length;
}
