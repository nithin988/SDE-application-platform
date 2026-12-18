import { createGeminiClient } from "./gemini/client";
import { createTailorService } from "./gemini/tailorService";
import { apiKeys, settingsStore } from "@/state/stores";

/** Composition root: the only place concrete services are wired to the app's state. */
export const gemini = createGeminiClient({ getKeys: apiKeys, getModel: () => settingsStore.get().model, setModel: (model) => settingsStore.set((s) => ({ ...s, model })) });
export const tailorService = createTailorService(gemini);
