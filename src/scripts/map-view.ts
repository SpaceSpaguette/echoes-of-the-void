import { state } from "./state.ts";

const CELL_W = 24;
const CELL_H = 6;
const PAD_X = 8;
const PAD_Y = 2;

// Writes a string centered horizontally at (cx, y) onto the 2D character canvas
function draw_centered(canvas: string[][], cx: number, y: number, text: string) {
    if (y < 0 || y >= canvas.length) return;
    const startX = Math.floor(cx - text.length / 2);
    for (let i = 0; i < text.length; i++) {
        const x = startX + i;
        if (x >= 0 && x < canvas[y].length) {
            canvas[y][x] = text[i];
        }
    }
}

// Builds a top-down ASCII view of the current rooms and doors in state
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
    const canvas: string[][] = Array.from({ length: height }, () => Array(width).fill(" "));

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

        if (y1 === y2) {
            // Horizontal corridor
            const minX = Math.min(x1, x2);
            const maxXLine = Math.max(x1, x2);
            for (let x = minX; x <= maxXLine; x++) canvas[y1][x] = "─";
            draw_centered(canvas, Math.floor((x1 + x2) / 2), y1, ` ${label} `);
        } else if (x1 === x2) {
            // Vertical corridor
            const minY = Math.min(y1, y2);
            const maxYLine = Math.max(y1, y2);
            for (let y = minY; y <= maxYLine; y++) canvas[y][x1] = "│";
            draw_centered(canvas, x1, Math.floor((y1 + y2) / 2), label);
        } else {
            // Fallback L-shaped corridor for non-aligned rooms
            const minX = Math.min(x1, x2);
            const maxXLine = Math.max(x1, x2);
            for (let x = minX; x <= maxXLine; x++) canvas[y1][x] = "─";
            const minY = Math.min(y1, y2);
            const maxYLine = Math.max(y1, y2);
            for (let y = minY; y <= maxYLine; y++) canvas[y][x2] = "│";
            draw_centered(canvas, x2, y1, ` ${label} `);
        }
    }

    // 2. Draw rooms on top so they cleanly cap corridor ends
    for (const [roomId, room] of Object.entries(rooms)) {
        const center = room_center(roomId);
        if (!center) continue;

        const [cx, cy] = center;
        const occ = (room.occupancy ?? 0) > 0 ? "X" : "E";

        if (room.type === "room-control") {
            const inner = ` ${roomId}: ${occ} `.padStart(9, " ").padEnd(11, " ");
            draw_centered(canvas, cx, cy - 1, "╔═══════════╗");
            draw_centered(canvas, cx, cy,     `║${inner}║`);
            draw_centered(canvas, cx, cy + 1, "╚═══════════╝");
        } else {
            draw_centered(canvas, cx, cy, `[${roomId}: ${occ}]`);
        }
    }

    const header = `=== SITE-19 DEV MAP | TICK: ${state.tick} ===`;
    const legend = `Rooms: [X]=Occupied [E]=Empty | Doors: [O]=Open [C]=Closed`;
    return [header, ...canvas.map(row => row.join("").trimEnd()), legend].join("\n");
}

let lastLineCount = 0;

// Prints the map to the terminal (redraws existing lines in place by default)
export function render_map(inPlace = true) {
    const lines = build_map_string().split("\n");

    if (inPlace && lastLineCount > 0) {
        // Move cursor up to the start of the previous map frame
        process.stdout.write(`\x1b[${lastLineCount}A\r`);
    }

    // Overwrite each line cleanly (\x1b[2K clears leftover characters on the line)
    const frame = lines.map(line => `\x1b[2K${line}`).join("\n") + "\n";
    process.stdout.write(frame);

    lastLineCount = lines.length;
}
