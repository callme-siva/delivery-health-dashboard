import type { Config } from "tailwindcss";
import preset from "./shared/design-tokens/tailwind-preset.cjs";

const config: Config = {
  presets: [preset as Config],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
};

export default config;
