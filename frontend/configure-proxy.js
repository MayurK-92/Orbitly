import { writeFileSync } from "node:fs";
const backend = new URL(process.argv[2]);
if (
  backend.protocol !== "https:" ||
  backend.pathname !== "/" ||
  backend.username ||
  backend.password ||
  backend.search ||
  backend.hash
)
  throw Error("Supply the HTTPS Render origin only");
const config = {
  framework: "vite",
  rewrites: [
    { source: "/api/:path*", destination: backend.origin + "/api/:path*" },
    { source: "/(.*)", destination: "/index.html" },
  ],
};
writeFileSync(
  new URL("./vercel.json", import.meta.url),
  JSON.stringify(config, null, 2) + "\n",
);
