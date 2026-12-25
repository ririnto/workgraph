export const configEntries = (config: unknown, key: string): unknown[] => {
  if (typeof config !== "object" || config === null) {
    throw new TypeError(`Expected a configuration object for ${key}.`);
  }
  const configured: unknown =
    (Object.hasOwn(config, key) ? Reflect.get(config, key) : null) ?? [];
  if (!Array.isArray(configured)) {
    throw new TypeError(`${key} must be an array.`);
  }
  return configured;
};

export const oxlintPlugins = (
  config: unknown,
  seen = new Set<unknown>()
): unknown[] => {
  if (seen.has(config)) {
    return [];
  }
  seen.add(config);
  return [
    ...configEntries(config, "jsPlugins"),
    ...configEntries(config, "overrides").flatMap((override) =>
      configEntries(override, "jsPlugins")
    ),
    ...configEntries(config, "extends").flatMap((extended) =>
      oxlintPlugins(extended, seen)
    )
  ];
};
