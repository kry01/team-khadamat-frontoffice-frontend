import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";


export default defineConfig(() => {

  return {
    server: { port: 5173, strictPort: true },
    plugins: [react()],

    base: "./",
   
    build: {
      outDir: "dist",
      sourcemap: false, 
      emptyOutDir: true,
    },
  };
});