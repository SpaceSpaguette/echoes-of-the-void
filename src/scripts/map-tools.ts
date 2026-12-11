import { readFileSync } from "node:fs";
import type { Rooms, Doors, SimState } from "./types.ts";

// Loads raw map JSON from src/maps/<filePath>
export function grab_map(filePath: string) {
    const rawText = readFileSync("./src/maps/" + filePath, "utf-8");
    const map = JSON.parse(rawText);
    return {
        rooms: map["rooms"] as Rooms,
        doors: map["doors"] as Doors
    };
}

// Builds the neighbor lookup on each room: { doorId: neighborRoomId }
export function build_lookup_matrix(rooms: Rooms, doors: Doors) {
    for (const room of Object.values(rooms)) {
        room.neighbors = {};
    }

    for (const [doorId, door] of Object.entries(doors)) {
        const [roomA, roomB] = door.connects;

        if (!rooms[roomA] || !rooms[roomB]) {
            throw new Error(`Door ${doorId} connects to an unknown room: ${roomA}, ${roomB}`);
        }

        rooms[roomA].neighbors![doorId] = roomB;
        rooms[roomB].neighbors![doorId] = roomA;
    }
}

// Adds default runtime variables to rooms and doors
export function add_default_values(rooms: Rooms, doors: Doors) {
    for (const room of Object.values(rooms)) {
        room.occupancy = 0;
    }

    for (const door of Object.values(doors)) {
        if (door.type === "bulkhead") {
            door.minLevel = 3;
            door.health = 500;
            door.cycleTime = 6;
            door.healthRegen = 0;
        } else {
            door.minLevel = 1;
            door.health = 100;
            door.cycleTime = 1;
            door.healthRegen = 0;
        }
    }
}

// Wrapper that prepares the loaded map for the simulation
export function finish_map(rooms: Rooms, doors: Doors) {
    build_lookup_matrix(rooms, doors);
    add_default_values(rooms, doors);
}

// Convenience wrapper: loads + finishes a map into a fresh SimState
export function create_sim_state(filePath: string): SimState {
    const { rooms, doors } = grab_map(filePath);
    finish_map(rooms, doors);
    return {
        tick: 0,
        rooms,
        doors,
        commandQueue: [],
        eventLog: [],
        cliLockTicks: 0,
        lockTokens: 2,
        maxLockTokens: 2,
        lockDurationTicks: 150,
        lockRenewTicks: 200,
        lockQueue: [],
        tokenRenewQueue: []
    };
}
