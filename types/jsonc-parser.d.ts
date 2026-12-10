declare module "markdownlint-cli2/parsers/jsonc" {
  const parse: (text: string) => unknown;
  /**
   * Parse JSONC text into an unvalidated value.
   */
  export default parse;
}
