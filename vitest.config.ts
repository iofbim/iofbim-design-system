import { defineConfig } from "vitest/config";

// The design system is React components and hooks, so every test needs a DOM. Tests live beside
// what they test, as they do in the apps.
export default defineConfig({
    esbuild: { jsx: "automatic" },
    test: {
        environment: "jsdom",
        include: ["src/**/*.test.{ts,tsx}"],
    },
});
