import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
        },
    },
    server: {
        host: "localhost",
        port: 3000,
        proxy: {
            "/api/v1": {
                target: "http://localhost:8080",
                changeOrigin: true,
            },
            "/api": {
                target: "http://localhost:8081",
                changeOrigin: true,
            },
            "/ws": {
                target: "ws://localhost:8081",
                ws: true,
            },
        },
    },
    preview: {
        host: "localhost",
        port: 3000,
    },
});
