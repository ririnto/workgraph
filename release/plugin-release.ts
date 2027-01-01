export const portableManifestPath = "plugin.json";

export const nativeManifestPaths = {
  claude: ".claude-plugin/plugin.json",
  codex: ".codex-plugin/plugin.json",
  copilot: ".plugin/plugin.json",
  cursor: ".cursor-plugin/plugin.json"
};

export const marketplacePaths = {
  claude: ".claude-plugin/marketplace.json",
  cursor: ".cursor-plugin/marketplace.json",
  openai: ".agents/plugins/marketplace.json"
};

const versionPattern =
  /^(?<year>[1-9]\d{3})\.(?<month>[1-9]\d?)\.(?<day>[1-9]\d?)-(?<sequence>[1-9]\d*)$/u;

/**
 * @param version - Proposed release version.
 * @param host - Label for the diagnostic.
 */
export const checkReleaseVersion = (version: unknown, host: string) => {
  const match =
    typeof version === "string" ? versionPattern.exec(version) : null;
  if (!match?.groups) {
    throw new Error(
      `${host} plugin version must use yyyy.M.d-seq with a positive daily sequence and no leading zeros.`
    );
  }
  const year = Number(match.groups.year);
  const month = Number(match.groups.month);
  const day = Number(match.groups.day);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`${host} plugin version must contain a valid date.`);
  }
  return { day: date.getTime(), sequence: BigInt(match.groups.sequence) };
};
