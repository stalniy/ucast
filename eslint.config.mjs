import tseslint from 'typescript-eslint';
import importPlugin from "eslint-plugin-import-x";
import globals from "globals";
import js from "@eslint/js"
import { defineConfig } from 'eslint/config';
import stylisticJs from '@stylistic/eslint-plugin-js'
import stylisticTs from '@stylistic/eslint-plugin-ts'

const { 'import-x/resolver': _typescriptResolver, ...importTypescriptSettings } =
    importPlugin.flatConfigs.typescript.settings;

export default defineConfig(
    {
        ignores: ['**/dist/**'],
    },
    js.configs.recommended,
    tseslint.configs.recommended,
    tseslint.configs.stylistic,
    {
        ...importPlugin.flatConfigs.typescript,
        settings: importTypescriptSettings,
    },
    {
        plugins: {
            '@typescript-eslint': tseslint.plugin,
        },
        rules: {
            "@typescript-eslint/consistent-type-imports": ["error", {
                fixStyle: "inline-type-imports"
            }],
            "@typescript-eslint/consistent-type-definitions": "off",
            "@typescript-eslint/no-empty-object-type": "off",
            "@typescript-eslint/prefer-for-of": "off",
            "@typescript-eslint/no-empty-function": "off",
            "@typescript-eslint/no-unused-vars": [
              "error",
              {
                "args": "all",
                "argsIgnorePattern": "^_",
                "caughtErrors": "all",
                "caughtErrorsIgnorePattern": "^_",
                "destructuredArrayIgnorePattern": "^_"
              }
            ],
            'import-x/extensions': ["error", "always", {
                fix: true,
                ignorePackages: true
            }]
        }
    },
    {
        files: ["**/*.ts", "**/*.js"],
        plugins: {
            '@stylistic/js': stylisticJs,
            '@stylistic/ts': stylisticTs,
        },
        languageOptions: {
            parser: tseslint.parser,
            ecmaVersion: 5,
            sourceType: "script",
            parserOptions: {
                project: "./tsconfig.json",
            },
        },
        settings: {
            "import-x/parsers": {
                "@typescript-eslint/parser": [".ts", ".tsx", ".d.ts"],
            },
            "import-x/resolver": {
                node: {
                    extensions: [".mjs", ".js", ".json", ".ts", ".d.ts"],
                },
            },
            "import-x/extensions": [".js", ".mjs", ".jsx", ".ts", ".tsx", ".d.ts"],
            "import-x/external-module-folders": ["node_modules", "node_modules/@types"],
        },
        rules: {
            "@stylistic/js/max-len": ["error", {
                code: 100,
                ignoreComments: true,
                ignoreStrings: true,
                ignoreTemplateLiterals: true,
            }],
            '@stylistic/ts/indent': ['error', 2],

            "@stylistic/js/lines-between-class-members": ["error", "always", {
                exceptAfterSingleLine: true,
            }],

            "@typescript-eslint/comma-dangle": "off",
            "no-redeclare": "off",
            "@typescript-eslint/no-redeclare": "off",
            "@typescript-eslint/ban-ts-comment": "off",
            "@typescript-eslint/ban-types": "off",
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-use-before-define": "off",
            "no-restricted-imports": ["error", {
                "patterns": [{
                    "group": ["**/dist/*"],
                    "message": "Do not import compiled sources directly"
                }]
            }]
        },
    },
    {
        files: ["**/*.spec.{js,ts}"],
        languageOptions: {
            globals: {
                ...globals.mocha,
                ...globals.browser,
            },
        },
        rules: {
            "@stylistic/ts/semi": ["error", "never"],
            "@typescript-eslint/no-unused-expressions": "off",
            "import-x/no-extraneous-dependencies": "off",
        },
    }
);
