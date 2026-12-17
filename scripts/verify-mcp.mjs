import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";

const serverPath = path.resolve(process.cwd(), "mcp", "dist", "index.js");

const child = spawn(process.execPath, [serverPath], {
  stdio: ["pipe", "pipe", "pipe"],
});

const requests = [
  {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "pluto-verify", version: "1.0.0" },
    },
  },
  {
    jsonrpc: "2.0",
    method: "notifications/initialized",
  },
  {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {},
  },
  {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "search_skills",
      arguments: { query: "fastapi" },
    },
  },
  {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "get_skill",
      arguments: { slug: "nextjs" },
    },
  },
  {
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: {
      name: "generate_agents_md",
      arguments: { skills: ["nextjs", "fastapi", "flutter"] },
    },
  },
  {
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: {
      name: "search_skills",
      arguments: { query: "remotion", includeExternal: true },
    },
  },
];

let buffer = "";
const responses = new Map();

const timer = setTimeout(() => {
  console.error("Timed out waiting for MCP server responses.");
  child.kill();
  process.exit(1);
}, 5000);

child.stderr.on("data", (chunk) => {
  process.stderr.write(chunk);
});

child.stdout.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";

  for (const line of lines) {
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined) {
      responses.set(msg.id, msg);
    }
  }

  if (responses.size >= 6) {
    clearTimeout(timer);
    const listTools = responses.get(2)?.result?.tools?.map((t) => t.name) ?? [];
    const searchOut = JSON.parse(
      responses.get(3)?.result?.content?.[0]?.text ?? "[]"
    );
    const skillText = responses.get(4)?.result?.content?.[0]?.text ?? "";
    const agentsText = responses.get(5)?.result?.content?.[0]?.text ?? "";
    const extOut = JSON.parse(
      responses.get(6)?.result?.content?.[0]?.text ?? "[]"
    );

    console.log("MCP tools:", listTools.join(", "));
    console.log(
      "search_skills('fastapi') count:",
      searchOut.length,
      "->",
      searchOut.map((s) => s.slug).join(", ")
    );
    console.log("get_skill('nextjs') length:", skillText.length, "chars");
    console.log(
      "generate_agents_md includes Active Skills (3):",
      agentsText.includes("## Active Skills (3)")
    );
    console.log(
      "search_skills('remotion', includeExternal=true) count:",
      extOut.length,
      "->",
      extOut.map((s) => s.id ?? s.slug).join(", ")
    );

    if (
      listTools.length !== 3 ||
      searchOut.length !== 1 ||
      !skillText.includes("name: nextjs") ||
      !agentsText.includes("## Active Skills (3)") ||
      extOut.length < 1
    ) {
      console.error("MCP verification assertions failed!");
      child.kill();
      process.exit(1);
    }

    child.kill();
    console.log("MCP stdio server verification passed.");
    process.exit(0);
  }
});

for (const req of requests) {
  child.stdin.write(`${JSON.stringify(req)}\n`);
}
