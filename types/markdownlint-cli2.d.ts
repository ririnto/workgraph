declare module "markdownlint-cli2/markdownlint" {
  export { resolveModule } from "markdownlint";
}

declare module "markdownlint-cli2/markdownlint/helpers" {
  const helpers: {
    expandTildePath: (file: string, os: { homedir: () => string }) => string;
  };
  /**
   * Use the path helpers from CLI2's bundled Markdownlint.
   */
  export default helpers;
}
