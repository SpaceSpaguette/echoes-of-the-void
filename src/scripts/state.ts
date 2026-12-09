import { create_sim_state } from "./map-tools.ts";

export let state = create_sim_state("testing/test-small.json");

export function reset_state(filePath: string) {
    state = create_sim_state(filePath);
}