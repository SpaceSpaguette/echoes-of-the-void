export interface Room {
    name: string,
    type: string,
    pos?: [number, number],
    occupancy?: number,
    neighbors?: Record<string, string>
}

export interface Door {
    connects: [string, string],
    status: string,
    type: string,
    minLevel?: number,
    health?: number,
    cycleTime?: number,
    healthRegen?: number,
    lockUntilTick?: number
}

export type Rooms = Record<string, Room>;
export type Doors = Record<string, Door>;

export interface LogEntry {
    tick: number,
    level: "info" | "warn" | "error",
    message: string
}

export interface QueuedCommand {
    command: string,
    targets: string[],
    action?: string,
    raw: string
}

export interface CommandDefinition {
    name: string,
    description: string,
    validActions?: string[],
    defaultAction?: string,
    allowChaining?: boolean,
    execute: (cmd: QueuedCommand) => void
}

export interface LockQueueEntry {
    doorId: string,
    unlockAtTick: number
}

export interface SimState {
    tick: number,
    rooms: Rooms,
    doors: Doors,
    commandQueue: QueuedCommand[],
    eventLog: LogEntry[],
    cliLockTicks: number,
    lockTokens: number,
    maxLockTokens: number,
    lockDurationTicks: number,
    lockRenewTicks: number,
    lockQueue: LockQueueEntry[],
    tokenRenewQueue: number[]
}
export interface Returns {
    ok: boolean,
    msg: string
    level: "info" | "warn" | "error"
}