import type { Context, ESTree, Plugin } from "@oxlint/plugins";

const reservedComment =
  /^\s*(?:[*!]\s*)*(?:@ts-(?:check|nocheck|ignore|expect-error)\b|(?:eslint|oxlint)-(?:disable(?:-line|-next-line)?|enable)\b|eslint(?:-env)?\s|globals?\s|(?:oxfmt|prettier)-ignore\b|(?:c8|istanbul|v8) ignore\b|[#@]\s*source(?:Mapping)?URL=|[#@]__(?:PURE|NO_SIDE_EFFECTS)__\b|@(?:license|preserve|vite-ignore)\b|webpack(?:ChunkName|Mode|Ignore|Include|Exclude|Prefetch|Preload|FetchPriority|Exports)\s*:|SPDX-(?:License-Identifier|FileCopyrightText):|copyright\b[ \t]*:?[ \t]*(?:[0-9]{4}\b|©|\(c\))|©)/iu;

export default {
  meta: { name: "comments" },
  rules: {
    "no-body-comments": {
      create(context: Context) {
        const { sourceCode } = context;
        const candidates = new Map<
          number,
          ReturnType<typeof sourceCode.getCommentsInside>[number]
        >();
        const documentation = new Set<number>();
        const checkModuleScope = context.options[0] === true;
        return {
          "FunctionDeclaration, FunctionExpression, ArrowFunctionExpression"(
            node: ESTree.Node
          ) {
            if (
              (node.type === "FunctionDeclaration" ||
                node.type === "FunctionExpression" ||
                node.type === "ArrowFunctionExpression") &&
              node.body?.type === "BlockStatement"
            ) {
              for (const comment of sourceCode.getCommentsInside(node.body)) {
                candidates.set(comment.start, comment);
              }
            }
          },
          "VariableDeclaration, FunctionDeclaration, ClassDeclaration, MethodDefinition, Property, PropertyDefinition, AccessorProperty, TSInterfaceDeclaration, TSTypeAliasDeclaration, TSEnumDeclaration, TSEnumMember, TSModuleDeclaration, TSDeclareFunction, TSMethodSignature, TSPropertySignature, ExportDefaultDeclaration, ExportNamedDeclaration"(
            node: ESTree.Node
          ) {
            if (
              checkModuleScope ||
              (node.type !== "ExportDefaultDeclaration" &&
                node.type !== "ExportNamedDeclaration")
            ) {
              const comment = sourceCode.getCommentsBefore(node).at(-1);
              if (comment?.type === "Block" && comment.value.startsWith("*")) {
                documentation.add(comment.start);
              }
            }
          },
          "Program:exit"() {
            if (checkModuleScope) {
              for (const comment of sourceCode.getAllComments()) {
                if (
                  !candidates.has(comment.start) &&
                  comment.type !== "Shebang" &&
                  !/^\/\s*<(?:reference|amd-module|amd-dependency)\b/u.test(
                    comment.value
                  )
                ) {
                  candidates.set(comment.start, comment);
                }
              }
            }
            for (const [start, comment] of candidates) {
              if (
                !documentation.has(start) &&
                !(
                  comment.type === "Block" &&
                  comment.value.startsWith("*") &&
                  /^[ \t]*\*?[ \t]*@(?:typedef|callback|import)\b/mu.test(
                    comment.value
                  )
                ) &&
                !reservedComment.test(comment.value)
              ) {
                context.report({
                  loc: comment.loc,
                  messageId: "removeComment"
                });
              }
            }
          }
        };
      },
      meta: {
        messages: {
          removeComment:
            "Delete comments that restate code. Remove dead code and fix workarounds."
        },
        schema: [{ type: "boolean" }],
        type: "suggestion"
      }
    }
  }
} satisfies Plugin;
