import { NextRequest, NextResponse } from "next/server";
import { getErrorMessage } from "@/lib/errorUtils";

const EXTENSION_TO_JUDGE0_ID: Record<string, number> = {
  // JavaScript / TypeScript
  js: 102,
  javascript: 102,
  "node-js": 102,
  "node-javascript": 102,
  "deno-js": 102,
  ts: 101,
  typescript: 101,
  "node-ts": 101,
  tsc: 101,
  typescript5: 101,
  ts5: 101,
  "deno-ts": 101,

  // Python
  py: 100,
  py3: 100,
  python: 100,
  python3: 100,
  "python3.10": 100,
  py2: 70,
  python2: 70,

  // C / C++
  c: 103,
  gcc: 103,
  cpp: 105,
  "c++": 105,
  cc: 105,
  cxx: 105,
  "g++": 105,

  // Java & JVM
  java: 91,
  kt: 111,
  kotlin: 111,
  scala: 112,
  sc: 112,
  groovy: 88,
  gvy: 88,
  clj: 86,
  clojure: 86,

  // C# / .NET
  cs: 51,
  csharp: 51,
  "c#": 51,
  "csharp.net": 51,
  fs: 87,
  fsharp: 87,
  "f#": 87,
  vb: 84,
  basic: 47,

  // Systems / Web / Scripting
  go: 107,
  golang: 107,
  rs: 108,
  rust: 108,
  rb: 72,
  ruby: 72,
  ruby3: 72,
  php: 98,
  swift: 83,
  dart: 90,
  lua: 64,
  pl: 85,
  perl: 85,
  r: 99,
  rscript: 99,
  sh: 46,
  bash: 46,
  dash: 46,
  sql: 82,
  sqlite: 82,
  sqlite3: 82,
  hs: 61,
  haskell: 61,
  ex: 57,
  exs: 57,
  elixir: 57,
  erl: 58,
  erlang: 58,
  pas: 67,
  pp: 67,
  pascal: 67,
  freepascal: 67,
  asm: 45,
  asm64: 45,
  nasm: 45,
  nasm64: 45,
  d: 56,
  f90: 59,
  fortran: 59,
  ml: 65,
  ocaml: 65,
  lisp: 55,
  cl: 55,
  prolog: 69,
  plg: 69,
};

interface Judge0Response {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id?: number; description?: string };
}

export async function GET() {
  return NextResponse.json({
    extensions: Object.keys(EXTENSION_TO_JUDGE0_ID).sort(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const { language, code, stdin = "", filename = "main" } = await req.json();

    if (!language || typeof code !== "string") {
      return NextResponse.json(
        { error: "Missing language or code" },
        { status: 400 }
      );
    }

    const normalizedLang = String(language).trim().toLowerCase();

    // Optional self-hosted Piston endpoint if configured
    const customPistonUrl = process.env.PISTON_API_URL?.replace(/\/+$/, "");
    if (customPistonUrl) {
      const pistonRes = await fetch(`${customPistonUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: normalizedLang,
          version: "*",
          files: [{ name: filename, content: code }],
          stdin,
        }),
      });

      if (pistonRes.ok) {
        const pistonData = await pistonRes.json();
        const combined =
          pistonData.compile?.output ||
          pistonData.run?.output ||
          pistonData.run?.stderr ||
          "(Program exited with no output)";
        return NextResponse.json({
          output: combined,
          stdout: pistonData.run?.stdout ?? "",
          stderr: pistonData.run?.stderr ?? "",
        });
      }
    }

    const languageId = EXTENSION_TO_JUDGE0_ID[normalizedLang];
    if (!languageId) {
      return NextResponse.json(
        {
          error: `Unsupported language/extension: .${normalizedLang}`,
          output: `Unsupported language/extension: .${normalizedLang}`,
        },
        { status: 400 }
      );
    }

    const judgeRes = await fetch(
      "https://ce.judge0.com/submissions?base64_encoded=false&wait=true",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_code: code,
          language_id: languageId,
          stdin: typeof stdin === "string" ? stdin : "",
        }),
      }
    );

    const data = (await judgeRes.json()) as Judge0Response & { error?: string };

    if (!judgeRes.ok) {
      return NextResponse.json(
        {
          error: data.error || data.message || "Execution service failed",
          output: data.error || data.message || "Execution service failed",
        },
        { status: judgeRes.status }
      );
    }

    const parts: string[] = [];
    if (data.compile_output) parts.push(data.compile_output.trimEnd());
    if (data.stdout) parts.push(data.stdout.trimEnd());
    if (data.stderr) parts.push(data.stderr.trimEnd());
    if (!parts.length && data.message) parts.push(data.message);
    if (!parts.length && data.status?.id && data.status.id !== 3) {
      parts.push(data.status.description || "Execution failed");
    }

    const output = parts.length > 0 ? parts.join("\n") : "(Program exited with no output)";

    return NextResponse.json({
      output,
      stdout: data.stdout ?? "",
      stderr: data.stderr ?? "",
      compileOutput: data.compile_output ?? "",
      status: data.status?.description ?? "Accepted",
      time: data.time ?? null,
      memory: data.memory ?? null,
    });
  } catch (err: unknown) {
    console.error("Execute route error:", err);
    const msg = getErrorMessage(err, "Error running code");
    return NextResponse.json({ error: msg, output: msg }, { status: 500 });
  }
}
