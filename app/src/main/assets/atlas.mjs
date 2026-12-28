import { model } from "./investigate.mjs";

async function loadLayer(key) {
  const res = await fetch("geo/" + key + ".json");
  if (!res.ok) throw Error("Missing atlas layer");
  return res.json();
}

// Both map exclusions and place suggestions use the same locally bundled names.
export async function localModel(question, state) {
  try {
    return await model(question, state, loadLayer);
  } catch {
    // Outside coverage, a manual answer is still useful to the other teams.
    return null;
  }
}
