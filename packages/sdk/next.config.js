/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** @type {import('next').NextConfig} */

const path = require("path");
const {
  applyUiKitSourceMode,
  refuseBuildFromSource,
} = require("../../scripts/ui-kit-dev.cjs");
const fs = require("fs");
const os = require("os");

// Use fs.readFileSync instead of require to avoid module system issues
const packagePath = path.resolve(__dirname, "package.json");
const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));

const CssMinimizerPlugin = require("css-minimizer-webpack-plugin");
const TerserPlugin = require("terser-webpack-plugin");

// Use createRequire to properly import ES module
const { createRequire } = require("module");
const requireESM = createRequire(__filename);

const buildModule = requireESM("@docspace/shared/utils/build");
const { getBanner, getAllLocalIps } = buildModule.default;

const productionMode = "production";

const version = pkg.version;
const banner = getBanner(version);
const isDev = process.env.NODE_ENV !== productionMode;

// `next build` must come from the installed package; see scripts/ui-kit-dev.cjs.
if (!isDev) refuseBuildFromSource(__dirname);

const monorepoRoot = path.resolve(__dirname, "../..");
// @onlyoffice/docspace-api-sdk is a dependency of @onlyoffice/apps-ui-kit
// (installed from npm), not of this app directly --
// resolve it starting from wherever ui-kit itself actually landed rather than
// a hardcoded path.
const uiKitDir = path.dirname(
  require.resolve("@onlyoffice/apps-ui-kit/package.json"),
);
const docspaceApiSdkDir = path.dirname(
  require.resolve("@onlyoffice/docspace-api-sdk/package.json", {
    paths: [uiKitDir],
  }),
);
const docspaceApiSdkTraceGlob = `${path
  .relative(__dirname, docspaceApiSdkDir)
  .split(path.sep)
  .join("/")}/**`;

const nextConfig = {
  basePath: "/sdk",
  outputFileTracingRoot: monorepoRoot,
  outputFileTracingIncludes: {
    "/forms/**": ["./src/app/(forms)/_styles/*.scss", "./data.zip"],
    "/*": [
      docspaceApiSdkTraceGlob,
      "public/locales/*/*.json",
      "../../public/locales/*/Common.json",
    ],
  },
  serverExternalPackages: [
    "nconf",
    "date-and-time",
    "winston",
    "winston-cloudwatch",
    "winston-daily-rotate-file",
    "@aws-sdk/client-cloudwatch-logs",
    "@onlyoffice/docspace-api-sdk",
  ],
  generateBuildId: async () => {
    // This could be anything, using the latest git hash
    return `${pkg.name} - ${pkg.version} `;
  },
  images: {
    unoptimized: true,
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  env: {
    NEXT_PUBLIC_E2E_TEST: process.env.E2E_TEST,
  },
  webpack: (config, { webpack }) => {
    const isProduction = config.mode === "production";

    // Add resolve configuration for shared package
    config.resolve = {
      ...config.resolve,
      alias: {
        ...config.resolve?.alias,
        "@docspace/shared": path.resolve(__dirname, "../shared"),
        // The Mistral SDK, a peer of @onlyoffice/ai-chat, imports its voice
        // agents' Node transport from its root entry, and that transport
        // imports this optional peer. Nothing in the browser runs it, and it
        // is not installed.
        "@livekit/rtc-node": false,
      },
      fallback: {
        ...config.resolve?.fallback,
        // hash-wasm dynamically tries to fall back to node:fs / node:crypto on
        // server bundles. We're encryption-client-only — stub them out so the
        // bundle doesn't pull in Node polyfills.
        fs: false,
        "fs/promises": false,
        crypto: false,
      },
    };

    // The same SDK reads a service account's token with a lazy
    // `import("node:fs/promises")`, which only a Node host reaches. Webpack
    // has no handler for the `node:` scheme, so the import is turned into
    // the bare name, and the fallback below leaves it empty.
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^node:fs\/promises$/,
        (resource) => {
          resource.request = "fs/promises";
        },
      ),
    );

    const uiKitSrc = applyUiKitSourceMode(config, __dirname);

    if (uiKitSrc) console.log(`ui-kit: serving source from ${uiKitSrc}`);
    else {
      // pnpm installs ui-kit once per peer set: this app declares ai-chat's
      // optional peers and @docspace/shared does not, so the two get different
      // copies, and a selector imported through shared would read another
      // ApiContext than the ApiProvider this app mounts ("useApi must be used
      // within an ApiProvider"). Resolving every ui-kit import from this app's
      // directory keeps a single copy -- the webpack side of Vite's dedupe.
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(
          /^@onlyoffice\/apps-ui-kit(\/|$)/,
          (resource) => {
            resource.context = __dirname;
          },
        ),
      );
    }

    const isE2E = !!process.env.E2E_TEST;

    config.devtool = isProduction && !isE2E ? "source-map" : false; // TODO: replace to "eval-cheap-module-source-map" if you want to debug in a browser;

    if (isProduction) {
      config.optimization = {
        splitChunks: {
          chunks: "all",
          cacheGroups: {
            defaultVendors: {
              test: /[\\/]node_modules[\\/]/,
              priority: -10,
              reuseExistingChunk: true,
            },
            default: {
              minChunks: 2,
              priority: -20,
              reuseExistingChunk: true,
            },
            aiChat: {
              test: /[\\/](?:ai-agent[\\/]chat|react-markdown|react-syntax-highlighter|refractor|katex|rehype-[^\\/]+|remark-[^\\/]+|hast-util-[^\\/]+|mdast-util-[^\\/]+|unified|parse5|linkify-react|linkifyjs|property-information)[\\/]/,
              name: "ai-chat-vendor",
              chunks: "async",
              priority: 30,
              reuseExistingChunk: true,
              enforce: true,
            },
            firebase: {
              test: /[\\/](?:@firebase|firebase[\\/]compat)[\\/]/,
              name: "firebase-vendor",
              chunks: "async",
              priority: 30,
              reuseExistingChunk: true,
              enforce: true,
            },
            // Argon2 (hash-wasm) + HPKE only loaded inside (private). Async-only
            // so the rooms-list view does not pay the ~200 KB cost on first paint.
            encryption: {
              test: /[\\/](?:hash-wasm|@hpke[\\/])[\\/]/,
              name: "encryption-vendor",
              chunks: "async",
              priority: 30,
              reuseExistingChunk: true,
              enforce: true,
            },
          },
        },
        minimize: !isE2E,
        minimizer: [
          new CssMinimizerPlugin({
            minimizerOptions: {
              preset: [
                "default",
                {
                  discardComments: {
                    removeAll: false,
                    remove: (comment) => {
                      // Keep copyright comments that contain the copyright text
                      const isCopyright =
                        comment.includes("Copyright Ascensio System SIA") &&
                        comment.includes("https://www.onlyoffice.com/");
                      return !isCopyright;
                    },
                  },
                },
              ],
            },
          }),
          new TerserPlugin({
            terserOptions: {
              format: {
                comments: /\*\s*\(c\)\s+Copyright\s+Ascensio\s+System\s+SIA/i,
              },
            },
            extractComments: false,
            parallel: false,
          }),
        ],
      };

      config.plugins.push(
        new webpack.BannerPlugin({
          raw: true,
          banner,
        }),
      );
    }

    // Fix CSS Modules: change mode from "pure" to "local" so that
    // ui-kit .module.scss files with :global blocks compile correctly.
    for (const rule of config.module.rules) {
      if (rule?.oneOf) {
        for (const oneOfRule of rule.oneOf) {
          if (Array.isArray(oneOfRule?.use)) {
            for (const loader of oneOfRule.use) {
              if (
                typeof loader === "object" &&
                loader.loader?.includes("css-loader") &&
                loader.options?.modules?.mode === "pure"
              ) {
                loader.options.modules.mode = "local";
              }
            }
          }
        }
      }
    }

    // Grab the existing rule that handles SVG imports
    const fileLoaderRule = config.module.rules.find((rule) =>
      rule.test?.test?.(".svg"),
    );

    const imageRule = config.module.rules.find(
      (rule) => rule.loader === "next-image-loader",
    );
    imageRule.resourceQuery = {
      not: [...fileLoaderRule.resourceQuery.not, /url/],
    };

    // Configure CSS handling
    config.module.rules.push(
      // Existing asset rules
      {
        type: "asset/resource",
        generator: {
          emit: false,
          filename: "static/chunks/[path][name][ext]?[hash]",
        },
        test: /\.(svg|png|jpe?g|gif|ico|woff2|mp4)$/i,
        resourceQuery: /url/,
      },
      // SVG handling
      {
        test: /\.svg$/i,
        issuer: fileLoaderRule.issuer,
        resourceQuery: { not: [...fileLoaderRule.resourceQuery.not, /url/] },
        loader: "@svgr/webpack",
        options: {
          prettier: false,
          svgo: true,
          svgoConfig: {
            plugins: [
              {
                name: "preset-default",
                params: {
                  overrides: { removeViewBox: false, cleanupIds: false },
                },
              },
            ],
          },
          titleProp: true,
        },
      },
    );

    // Modify the file loader rule to ignore *.svg, since we have it handled now.
    fileLoaderRule.exclude = /\.svg$/i;

    if (config?.output?.filename)
      config.output.filename = config.output.filename?.replace(
        "[chunkhash]",
        `[contenthash]`,
      );

    return config;
  },
  devIndicators: false,
};

if (process.env.DEPLOY) {
  nextConfig.output = "standalone";
}

if (isDev) {
  const localIps = getAllLocalIps(os);
  nextConfig.allowedDevOrigins = localIps;
}

const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});

module.exports = withBundleAnalyzer(nextConfig);

