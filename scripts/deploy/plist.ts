export const SYSTEM_PATH_DIRS = ["/usr/bin", "/bin", "/usr/sbin", "/sbin"] as const;

/** Escapes XML text values for macOS launchd plist files. */
export function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Builds a deduplicated PATH string from resolved binary directories plus system dirs. */
export function buildPath(dirs: string[]): string {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const dir of [...dirs, ...SYSTEM_PATH_DIRS]) {
    if (!dir || seen.has(dir)) continue;
    seen.add(dir);
    ordered.push(dir);
  }
  return ordered.join(":");
}

type PlistOptions = {
  label: string;
  programArguments: string[];
  workingDirectory?: string;
  logPath: string;
  env?: Record<string, string>;
};

export function buildPlist(options: PlistOptions): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    "<dict>",
    "  <key>Label</key>",
    `  <string>${xmlEscape(options.label)}</string>`,
    "  <key>ProgramArguments</key>",
    "  <array>",
    ...options.programArguments.map((arg) => `    <string>${xmlEscape(arg)}</string>`),
    "  </array>",
  ];
  if (options.workingDirectory) {
    lines.push("  <key>WorkingDirectory</key>", `  <string>${xmlEscape(options.workingDirectory)}</string>`);
  }
  lines.push(
    "  <key>RunAtLoad</key>",
    "  <true/>",
    "  <key>KeepAlive</key>",
    "  <true/>",
    "  <key>ThrottleInterval</key>",
    "  <integer>10</integer>",
    "  <key>StandardOutPath</key>",
    `  <string>${xmlEscape(options.logPath)}</string>`,
    "  <key>StandardErrorPath</key>",
    `  <string>${xmlEscape(options.logPath)}</string>`,
  );
  if (options.env) {
    lines.push("  <key>EnvironmentVariables</key>", "  <dict>");
    for (const [key, value] of Object.entries(options.env)) {
      lines.push(`    <key>${xmlEscape(key)}</key>`, `    <string>${xmlEscape(value)}</string>`);
    }
    lines.push("  </dict>");
  }
  lines.push("</dict>", "</plist>", "");
  return lines.join("\n");
}
