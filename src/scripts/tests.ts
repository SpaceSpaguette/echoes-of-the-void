import { state } from "./state.ts"
import { ToogleDoor } from "../scripts/commands.ts";
// Add your tests here
export function run_tests() {
    console.log("Tick:", state.tick);
    console.log("Rooms:", state.rooms);
    console.log("Doors:", state.doors);
}

export function DoorToogleTest(id: string) {
    ShowDoorState(id)
    ToogleDoor(id)
    ShowDoorState(id)
}
export function ShowDoorState(id: string) {
    console.log(state.doors[id]?.status)
}