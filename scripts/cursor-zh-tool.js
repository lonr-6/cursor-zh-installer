#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const childProcess = require('child_process');

const {
  buildShortcutCommand,
  resolveWorkspaceRoot,
} = require('./cursor-zh-config.js');

const {
  applyStaticSourceTranslations,
  analyzeCursorWinCoverage,
  analyzeDynamicRuleCoverage,
  buildTranslatedWorkbenchBundle,
  compareLanguagePackVersion,
  cursorWinCoverageTargets,
  defaultCursorWinCommonMappings,
  defaultCursorWinDynamicMappings,
  defaultOverlayMappings,
  mergeMappings,
  normalizeTextForComparison,
  parseJsonc,
  parseLegacyWorktreeMappings,
  translateTextWithMappings,
  withLocaleSetting,
} = require('./cursor-zh-lib.js');

const WORKSPACE_ROOT = resolveWorkspaceRoot({
  scriptDir: __dirname,
  env: process.env,
});
const DEFAULT_INSTALL_DIR = path.join(WORKSPACE_ROOT, 'cursor');
const STATE_DIR = path.join(WORKSPACE_ROOT, 'state');
const BACKUP_ROOT = path.join(STATE_DIR, 'backups');
const GENERATED_DIR = path.join(STATE_DIR, 'generated');
const TRANSLATION_BASE_DIR = path.join(WORKSPACE_ROOT, 'translations', 'base');
const TRANSLATION_OVERLAY_DIR = path.join(WORKSPACE_ROOT, 'translations', 'overlay');
const BUILD_MANIFEST_PATH = path.join(STATE_DIR, 'build-manifest.json');
const BASE_MAPPING_PATH = path.join(TRANSLATION_BASE_DIR, 'workbench.mappings.json');
const OVERLAY_MAPPING_PATH = path.join(TRANSLATION_OVERLAY_DIR, 'workbench.overlay.json');
const CURSOR_WIN_COMMON_PATH = path.join(
  TRANSLATION_OVERLAY_DIR,
  'cursor-win.common.json'
);
const EXTENSION_OVERLAY_PATH = path.join(
  TRANSLATION_OVERLAY_DIR,
  'extensions.package.nls.zh-cn.json'
);
const GENERATED_WORKBENCH_PATH = path.join(
  GENERATED_DIR,
  'workbench.desktop.main_translated.generated.js'
);
const GENERATED_MAIN_PATH = path.join(
  GENERATED_DIR,
  'main_translated.generated.js'
);
const GENERATED_NLS_MESSAGES_PATH = path.join(
  GENERATED_DIR,
  'nls.messages.generated.json'
);
const DESKTOP_SHORTCUT_NAME = 'Cursor 中文版.lnk';

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function writeText(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
}

function readJson(filePath) {
  return JSON.parse(readText(filePath));
}

function readJsonIfExists(filePath, fallbackValue) {
  if (!fs.existsSync(filePath)) {
    return fallbackValue;
  }

  return readJson(filePath);
}

function writeJson(filePath, value) {
  writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function sha256OfFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function timestampLabel() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function isTranslatorBootstrapSource(text) {
  return typeof text === 'string' && text.includes('TARGET_FILENAME');
}

function createBootstrapSource() {
  return [
    "import { app, protocol, session } from 'electron';",
    "import { basename, dirname, join } from 'node:path';",
    "import { createHash } from 'node:crypto';",
    "import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';",
    "import { fileURLToPath } from 'node:url';",
    '',
    "const TARGET_FILENAME = 'workbench.desktop.main.js';",
    "const TRANSLATED_FILENAME = 'workbench.desktop.main_translated.js';",
    "const MAIN_TRANSLATED_FILENAME = 'main_translated.js';",
    "const TRANSLATE_CACHE_DIRNAME = 'cursor-zh-marketplace-cache';",
    "const REMOTE_TRANSLATE_ENDPOINT = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=';",
    "const TARGET_SCHEME = 'vscode-file';",
    "const TRANSLATE_SCHEME = 'cursor-zh';",
    'const BOOTSTRAP_DIR = dirname(fileURLToPath(import.meta.url));',
    'const MAIN_ENTRY = existsSync(join(BOOTSTRAP_DIR, MAIN_TRANSLATED_FILENAME))',
    "  ? './main_translated.js'",
    "  : './main.js';",
    'const translateFileCache = new Map();',
    '',
    'protocol.registerSchemesAsPrivileged([',
    '  {',
    '    scheme: TRANSLATE_SCHEME,',
    '    privileges: {',
    '      standard: true,',
    '      secure: true,',
    '      supportFetchAPI: true,',
    '      corsEnabled: true',
    '    }',
    '  }',
    ']);',
    '',
    'function toVscodePath(url) {',
    '  try {',
    '    if (typeof url !== "string") return null;',
    '    const parsed = new URL(url);',
    '    if (parsed.protocol !== `${TARGET_SCHEME}:`) return null;',
    '    let pathname = decodeURIComponent(parsed.pathname);',
    "    if (process.platform === 'win32' && pathname.startsWith('/') && pathname[2] === ':') {",
    '      pathname = pathname.slice(1);',
    '    }',
    '    return pathname;',
    '  } catch {',
    '    return null;',
    '  }',
    '}',
    '',
    'function translatedUrl(url) {',
    '  try {',
    '    const parsed = new URL(url);',
    '    const nextPath = join(dirname(parsed.pathname), TRANSLATED_FILENAME).replace(/\\\\/g, "/");',
    '    parsed.pathname = nextPath;',
    '    return parsed.toString();',
    '  } catch {',
    '    return url;',
    '  }',
    '}',
    '',
    'function shouldRedirect(filePath) {',
    '  if (!filePath) return false;',
    '  if (basename(filePath) !== TARGET_FILENAME) return false;',
    '  return existsSync(join(dirname(filePath), TRANSLATED_FILENAME));',
    '}',
    '',
    'function fallbackTranslatePayload(text) {',
    '  const value = String(text || "");',
    '  return JSON.stringify([[[value, value, null, null]]]);',
    '}',
    '',
    'function translateCachePath(text) {',
    '  const digest = createHash("sha256").update(String(text || ""), "utf8").digest("hex");',
    '  const cacheDir = join(app.getPath("userData"), TRANSLATE_CACHE_DIRNAME);',
    '  mkdirSync(cacheDir, { recursive: true });',
    '  return join(cacheDir, `${digest}.json`);',
    '}',
    '',
    'async function ensureTranslatePayload(text) {',
    '  const current = String(text || "");',
    '  const cachePath = translateCachePath(current);',
    '  if (existsSync(cachePath)) return readFileSync(cachePath, "utf8");',
    '  if (translateFileCache.has(current)) return translateFileCache.get(current);',
    '  const task = (async () => {',
    '    let payload = fallbackTranslatePayload(current);',
    '    try {',
    '      const response = await fetch(`${REMOTE_TRANSLATE_ENDPOINT}${encodeURIComponent(current)}`);',
    '      if (response.ok) {',
    '        payload = await response.text();',
    '      }',
    '    } catch {}',
    '    writeFileSync(cachePath, payload, "utf8");',
    '    return payload;',
    '  })().finally(() => {',
    '    translateFileCache.delete(current);',
    '  });',
    '  translateFileCache.set(current, task);',
    '  return task;',
    '}',
    '',
    'function buildTranslateResponse(payload) {',
    '  return new Response(payload, {',
    '    status: 200,',
    '    headers: {',
    '      "content-type": "application/json; charset=utf-8",',
    '      "access-control-allow-origin": "*",',
    '      "cache-control": "no-store"',
    '    }',
    '  });',
    '}',
    '',
    'async function installTranslateHandler() {',
    '  if (!session.defaultSession || !session.defaultSession.protocol) return;',
    '  const protocolHost = session.defaultSession.protocol;',
    '  if (typeof protocolHost.isProtocolHandled === "function") {',
    '    try {',
    '      if (await protocolHost.isProtocolHandled(TRANSLATE_SCHEME)) return;',
    '    } catch {}',
    '  }',
    '  if (typeof protocolHost.handle !== "function") return;',
    '  await protocolHost.handle(TRANSLATE_SCHEME, async (request) => {',
    '    try {',
    '      const parsed = new URL(request.url);',
    '      const text = parsed.searchParams.get("q") || "";',
    '      const payload = await ensureTranslatePayload(text);',
    '      return buildTranslateResponse(payload);',
    '    } catch {',
    '      return buildTranslateResponse(fallbackTranslatePayload(""));',
    '    }',
    '  });',
    '}',
    '',
    'function installRedirect() {',
    '  const original = session.defaultSession.protocol.registerFileProtocol;',
    '  session.defaultSession.protocol.registerFileProtocol = function patchedRegister(scheme, handler) {',
    '    if (scheme !== TARGET_SCHEME) {',
    '      return original.call(this, scheme, handler);',
    '    }',
    '',
    '    return original.call(this, scheme, (request, callback) => {',
    '      const filePath = toVscodePath(request.url);',
    '      if (!shouldRedirect(filePath)) {',
    '        return handler(request, callback);',
    '      }',
    '',
    '      return handler({ ...request, url: translatedUrl(request.url) }, callback);',
    '    });',
    '  };',
    '}',
    '',
    'function installRuntimeHandlers() {',
    '  installRedirect();',
    '  installTranslateHandler().catch(() => {});',
    '}',
    '',
    'if (app.isReady()) installRuntimeHandlers();',
    'else app.whenReady().then(installRuntimeHandlers);',
    '',
    'await import(MAIN_ENTRY);',
    '',
  ].join('\n');
}

function createContext(rawArgs) {
  const options = {
    installDir: DEFAULT_INSTALL_DIR,
    force: false,
    noShortcut: false,
  };

  const args = [...rawArgs];
  const command = args.shift() || 'verify';

  while (args.length > 0) {
    const current = args.shift();
    if (current === '--force') {
      options.force = true;
    } else if (current === '--no-shortcut') {
      options.noShortcut = true;
    } else if (current === '--install-dir') {
      options.installDir = path.resolve(args.shift());
    } else {
      throw new Error(`Unknown argument: ${current}`);
    }
  }

  const installDir = options.installDir;
  const resourcesAppDir = path.join(installDir, 'resources', 'app');
  const productJsonPath = path.join(resourcesAppDir, 'product.json');
  const packageJsonPath = path.join(resourcesAppDir, 'package.json');
  const translatorBootstrapPath = path.join(resourcesAppDir, 'out', 'cursorTranslatorMain.js');
  const mainOriginalPath = path.join(resourcesAppDir, 'out', 'main.js');
  const mainTranslatedPath = path.join(resourcesAppDir, 'out', 'main_translated.js');
  const nlsKeysPath = path.join(resourcesAppDir, 'out', 'nls.keys.json');
  const nlsMessagesPath = path.join(resourcesAppDir, 'out', 'nls.messages.json');
  const workbenchOriginalPath = path.join(
    resourcesAppDir,
    'out',
    'vs',
    'workbench',
    'workbench.desktop.main.js'
  );
  const workbenchTranslatedPath = path.join(
    resourcesAppDir,
    'out',
    'vs',
    'workbench',
    'workbench.desktop.main_translated.js'
  );
  const cursorExePath = path.join(installDir, 'Cursor.exe');
  const argvPath = path.join(os.homedir(), '.cursor', 'argv.json');
  const userLocaleMirrorPath = process.env.APPDATA
    ? path.join(process.env.APPDATA, 'Cursor', 'User', 'locale.json')
    : null;
  const userExtensionRoot = path.join(os.homedir(), '.cursor', 'extensions');

  return {
    command,
    options,
    paths: {
      argvPath,
      cursorExePath,
      installDir,
      mainOriginalPath,
      mainTranslatedPath,
      nlsKeysPath,
      nlsMessagesPath,
      packageJsonPath,
      productJsonPath,
      resourcesAppDir,
      translatorBootstrapPath,
      userExtensionRoot,
      userLocaleMirrorPath,
      workbenchOriginalPath,
      workbenchTranslatedPath,
    },
  };
}

function assertPathExists(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} not found: ${filePath}`);
  }
}

function loadInstallMetadata(context) {
  assertPathExists(context.paths.packageJsonPath, 'Cursor package.json');
  assertPathExists(context.paths.mainOriginalPath, 'Cursor main bundle');
  assertPathExists(context.paths.nlsKeysPath, 'Cursor nls keys');
  assertPathExists(context.paths.nlsMessagesPath, 'Cursor nls messages');
  assertPathExists(context.paths.productJsonPath, 'Cursor product.json');
  assertPathExists(context.paths.workbenchOriginalPath, 'Cursor workbench bundle');

  const pkg = readJson(context.paths.packageJsonPath);
  const product = readJson(context.paths.productJsonPath);

  return { pkg, product };
}

function findLanguagePack(extensionRoot) {
  if (!fs.existsSync(extensionRoot)) {
    return null;
  }

  const candidates = fs
    .readdirSync(extensionRoot, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name.startsWith('ms-ceintl.vscode-language-pack-zh-hans-')
    )
    .map((entry) => {
      const fullPath = path.join(extensionRoot, entry.name);
      const packageJsonPath = path.join(fullPath, 'package.json');
      if (!fs.existsSync(packageJsonPath)) {
        return null;
      }
      const packageJson = readJson(packageJsonPath);
      return {
        path: fullPath,
        version: packageJson.version,
      };
    })
    .filter(Boolean)
    .sort((left, right) => right.version.localeCompare(left.version, undefined, { numeric: true }));

  return candidates[0] || null;
}

function readLegacyBaseMappings(context) {
  if (fs.existsSync(BASE_MAPPING_PATH)) {
    return readJson(BASE_MAPPING_PATH);
  }

  if (!fs.existsSync(context.paths.workbenchTranslatedPath)) {
    return [];
  }

  const extracted = parseLegacyWorktreeMappings(readText(context.paths.workbenchTranslatedPath));
  if (extracted.length > 0) {
    writeJson(BASE_MAPPING_PATH, extracted);
  }
  return extracted;
}

function seedOverlayFiles() {
  if (!fs.existsSync(OVERLAY_MAPPING_PATH)) {
    writeJson(OVERLAY_MAPPING_PATH, defaultOverlayMappings());
  }

  if (!fs.existsSync(CURSOR_WIN_COMMON_PATH)) {
    writeJson(CURSOR_WIN_COMMON_PATH, defaultCursorWinCommonMappings());
  }

  if (!fs.existsSync(EXTENSION_OVERLAY_PATH)) {
    writeJson(EXTENSION_OVERLAY_PATH, {
      'cursor-always-local': {
        displayName: 'Cursor 本地优先',
        description: 'Cursor 的实验功能',
      },
      'cursor-retrieval': {
        displayName: 'AI 补全',
        description: '从代码语言模型获取补全。',
      },
      'cursor-shadow-workspace': {
        displayName: 'Cursor 隐藏工作区',
        description:
          '管理一个隐藏的本地窗口，供 AI 智能体在把代码展示给你之前先在本地整理和完善。',
      },
    });
  }
}

function loadMergedMappings(context) {
  seedOverlayFiles();
  const baseMappings = readLegacyBaseMappings(context);
  const overlayMappings = readJson(OVERLAY_MAPPING_PATH);
  const cursorWinCommonMappings = readJson(CURSOR_WIN_COMMON_PATH);
  return {
    baseMappings,
    overlayMappings,
    cursorWinCommonMappings,
    mergedMappings: mergeMappings(
      mergeMappings(baseMappings, overlayMappings),
      cursorWinCommonMappings
    ),
  };
}

function readArgvConfig(argvPath) {
  if (!fs.existsSync(argvPath)) {
    return {};
  }
  return parseJsonc(readText(argvPath));
}

function writeLocaleFiles(context) {
  const argvConfig = readArgvConfig(context.paths.argvPath);
  const nextArgv = withLocaleSetting(argvConfig, 'zh-cn');
  writeJson(context.paths.argvPath, nextArgv);

  if (context.paths.userLocaleMirrorPath) {
    writeJson(context.paths.userLocaleMirrorPath, {
      locale: 'zh-cn',
      source: 'cursor-zh-tool',
    });
  }

  return nextArgv;
}

function ensureBackup(context) {
  const backupDir = path.join(BACKUP_ROOT, timestampLabel());
  ensureDir(backupDir);

  const filesToBackup = [
    context.paths.mainTranslatedPath,
    context.paths.nlsMessagesPath,
    context.paths.packageJsonPath,
    context.paths.translatorBootstrapPath,
    context.paths.workbenchTranslatedPath,
  ].filter((filePath) => fs.existsSync(filePath));

  for (const filePath of filesToBackup) {
    const relativePath = path.relative(context.paths.installDir, filePath);
    const targetPath = path.join(backupDir, relativePath);
    ensureDir(path.dirname(targetPath));
    fs.copyFileSync(filePath, targetPath);
  }

  return backupDir;
}

function writeTranslatorBootstrap(context) {
  writeText(context.paths.translatorBootstrapPath, createBootstrapSource());
}

function patchPackageJsonMain(context, pkg) {
  const nextPackage = { ...pkg };

  if (!nextPackage.main_original) {
    nextPackage.main_original = nextPackage.main || './out/main.js';
  }

  nextPackage.main = './out/cursorTranslatorMain.js';
  writeJson(context.paths.packageJsonPath, nextPackage);

  return nextPackage;
}

function generateTranslatedWorkbench(context, metadata, mergedMappings) {
  const workbenchSource = readText(context.paths.workbenchOriginalPath);
  const generatedBundle = buildTranslatedWorkbenchBundle({
    workbenchSource,
    mappings: mergedMappings,
    metadata,
  });

  writeText(GENERATED_WORKBENCH_PATH, generatedBundle);
  writeText(context.paths.workbenchTranslatedPath, generatedBundle);
}

function generateTranslatedMain(context, mergedMappings) {
  const mainSource = readText(context.paths.mainOriginalPath);
  // Safety: main.js contains logic-critical literals such as the profile
  // storage folder name "User". Broad UI string replacement here can switch
  // Cursor into a different profile directory and make settings/history look
  // "reset", so we keep main.js byte-for-byte identical to the original.
  const generatedMain = mainSource;

  writeText(GENERATED_MAIN_PATH, generatedMain);
  writeText(context.paths.mainTranslatedPath, generatedMain);
}

function generateTranslatedNlsMessages(context, languagePack, mergedMappings) {
  const mainI18nPath = path.join(languagePack.path, 'translations', 'main.i18n.json');
  assertPathExists(mainI18nPath, '官方语言包 main.i18n.json');

  const nlsKeys = readJson(context.paths.nlsKeysPath);
  const nlsMessages = readJson(context.paths.nlsMessagesPath);
  const translationContents = readJson(mainI18nPath).contents || {};
  const translatedMessages = [...nlsMessages];
  let messageIndex = 0;

  for (const entry of nlsKeys) {
    const moduleId = Array.isArray(entry) ? entry[0] : null;
    const messageKeys = Array.isArray(entry) ? entry[1] : null;
    const moduleTranslations =
      moduleId && translationContents[moduleId] && typeof translationContents[moduleId] === 'object'
        ? translationContents[moduleId]
        : {};

    if (!Array.isArray(messageKeys)) {
      continue;
    }

    for (const messageKey of messageKeys) {
      const originalText = translatedMessages[messageIndex];
      const officialTranslation =
        typeof moduleTranslations[messageKey] === 'string'
          ? moduleTranslations[messageKey]
          : originalText;

      translatedMessages[messageIndex] = translateTextWithMappings(
        officialTranslation,
        mergedMappings
      );
      messageIndex += 1;
    }
  }

  writeJson(GENERATED_NLS_MESSAGES_PATH, translatedMessages);
  writeJson(context.paths.nlsMessagesPath, translatedMessages);
}

function writeExtensionTranslationFiles(context) {
  const overlay = readJson(EXTENSION_OVERLAY_PATH);

  for (const [extensionDirName, translations] of Object.entries(overlay)) {
    const extensionDir = path.join(
      context.paths.resourcesAppDir,
      'extensions',
      extensionDirName
    );

    if (!fs.existsSync(extensionDir)) {
      continue;
    }

    const targetFile = path.join(extensionDir, 'package.nls.zh-cn.json');
    writeJson(targetFile, translations);
  }
}

function buildCursorWinCoverage(context, mappings) {
  if (!fs.existsSync(context.paths.workbenchOriginalPath)) {
    return {
      totalTargetCount: cursorWinCoverageTargets().length,
      bundleTargetCount: 0,
      mappedTargetCount: 0,
      missingTargets: [],
      sourceAvailable: false,
    };
  }

  return {
    ...analyzeCursorWinCoverage({
      workbenchSource: readText(context.paths.workbenchOriginalPath),
      mappings,
      targets: cursorWinCoverageTargets(),
    }),
    sourceAvailable: true,
  };
}

function buildManifest(
  context,
  installMetadata,
  languagePack,
  mappingInfo,
  backupDir,
  cursorWinCoverage
) {
  return {
    generatedAt: new Date().toISOString(),
    workspaceRoot: WORKSPACE_ROOT,
    installDir: context.paths.installDir,
    backupDir,
    cursorVersion: installMetadata.pkg.version,
    cursorDistro: installMetadata.pkg.distro,
    vscodeVersion: installMetadata.product.vscodeVersion,
    languagePack: languagePack
      ? {
          path: languagePack.path,
          version: languagePack.version,
          compatibility: compareLanguagePackVersion(
            languagePack.version,
            installMetadata.product.vscodeVersion
          ),
        }
      : null,
    mappingCounts: {
      base: mappingInfo.baseMappings.length,
      overlay: mappingInfo.overlayMappings.length,
      cursorWinCommon: mappingInfo.cursorWinCommonMappings.length,
      merged: mappingInfo.mergedMappings.length,
    },
    cursorWinCoverage,
    files: {
      packageJsonPath: context.paths.packageJsonPath,
      translatorBootstrapPath: context.paths.translatorBootstrapPath,
      mainOriginalPath: context.paths.mainOriginalPath,
      mainTranslatedPath: context.paths.mainTranslatedPath,
      nlsKeysPath: context.paths.nlsKeysPath,
      nlsMessagesPath: context.paths.nlsMessagesPath,
      workbenchOriginalPath: context.paths.workbenchOriginalPath,
      workbenchTranslatedPath: context.paths.workbenchTranslatedPath,
      argvPath: context.paths.argvPath,
      localeMirrorPath: context.paths.userLocaleMirrorPath,
      cursorWinCommonPath: CURSOR_WIN_COMMON_PATH,
    },
    hashes: {
      packageJson: sha256OfFile(context.paths.packageJsonPath),
      translatorBootstrap: sha256OfFile(context.paths.translatorBootstrapPath),
      mainOriginal: sha256OfFile(context.paths.mainOriginalPath),
      mainTranslated: sha256OfFile(context.paths.mainTranslatedPath),
      generatedMain: sha256OfFile(GENERATED_MAIN_PATH),
      nlsMessages: sha256OfFile(context.paths.nlsMessagesPath),
      generatedNlsMessages: sha256OfFile(GENERATED_NLS_MESSAGES_PATH),
      workbenchOriginal: sha256OfFile(context.paths.workbenchOriginalPath),
      workbenchTranslated: sha256OfFile(context.paths.workbenchTranslatedPath),
      generatedWorkbench: sha256OfFile(GENERATED_WORKBENCH_PATH),
    },
  };
}

function writeManifest(manifest) {
  writeJson(BUILD_MANIFEST_PATH, manifest);
}

function createDesktopShortcut(context) {
  if (process.platform !== 'win32') {
    return null;
  }

  const desktopPath = path.join(os.homedir(), 'Desktop', DESKTOP_SHORTCUT_NAME);
  const scriptPath = path.join(WORKSPACE_ROOT, 'scripts', 'invoke-cursor-zh.ps1');
  const command = buildShortcutCommand({
    desktopPath,
    scriptPath,
    workspaceRoot: WORKSPACE_ROOT,
    iconPath: context.paths.cursorExePath,
  });

  childProcess.spawnSync('powershell.exe', ['-NoProfile', '-Command', command], {
    stdio: 'inherit',
  });

  return desktopPath;
}

function verifyState(context, installMetadata, languagePack) {
  const packageJson = installMetadata.pkg;
  const issues = [];
  const info = [];
  const warnings = [];

  if (!languagePack) {
    issues.push('未找到官方简体中文语言包扩展。');
  } else {
    const compatibility = compareLanguagePackVersion(
      languagePack.version,
      installMetadata.product.vscodeVersion
    );
    if (!compatibility.compatible) {
      issues.push(
        `语言包版本 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 不兼容。`
      );
    } else {
      info.push(
        `语言包 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 兼容。`
      );
    }
  }

  const argvConfig = readArgvConfig(context.paths.argvPath);
  if (argvConfig.locale !== 'zh-cn') {
    issues.push('argv.json 中的 locale 不是 zh-cn。');
  } else {
    info.push('argv.json 已设置为 zh-cn。');
  }

  if (packageJson.main !== './out/cursorTranslatorMain.js') {
    issues.push('resources/app/package.json 入口未指向汉化 bootstrap。');
  } else {
    info.push('package.json 已指向 cursorTranslatorMain.js。');
  }

  if (!fs.existsSync(context.paths.translatorBootstrapPath)) {
    issues.push('缺少 cursorTranslatorMain.js。');
  } else if (!isTranslatorBootstrapSource(readText(context.paths.translatorBootstrapPath))) {
    issues.push('cursorTranslatorMain.js 存在，但不是当前生成器写入的 bootstrap。');
  } else {
    info.push('cursorTranslatorMain.js 存在且为当前 bootstrap。');
  }

  if (!fs.existsSync(context.paths.mainTranslatedPath)) {
    issues.push('缺少 main_translated.js。');
  } else {
    info.push('translated main 文件已生成。');
    if (
      fs.existsSync(context.paths.mainOriginalPath) &&
      sha256OfFile(context.paths.mainTranslatedPath) !==
        sha256OfFile(context.paths.mainOriginalPath)
    ) {
      issues.push(
        'main_translated.js 与原始 main.js 不一致。为避免切换到错误的用户数据目录，主进程文件必须保持原样。'
      );
    }
  }

  if (!fs.existsSync(GENERATED_NLS_MESSAGES_PATH)) {
    issues.push('缺少生成的 nls.messages 文件。');
  } else if (sha256OfFile(context.paths.nlsMessagesPath) !== sha256OfFile(GENERATED_NLS_MESSAGES_PATH)) {
    issues.push('nls.messages.json 未同步到当前生成产物。');
  } else {
    info.push('translated nls 消息文件已生成。');
  }

  if (!fs.existsSync(context.paths.workbenchTranslatedPath)) {
    issues.push('缺少 workbench.desktop.main_translated.js。');
  } else {
    const translatedText = readText(context.paths.workbenchTranslatedPath);
    if (!translatedText.includes('Cursor ZH generated runtime')) {
      issues.push('translated workbench 文件存在，但不是当前生成器写入的产物。');
    } else {
      info.push('translated workbench 文件已生成。');
    }
  }

  if (!fs.existsSync(BASE_MAPPING_PATH)) {
    issues.push('基础翻译源不存在。');
  } else {
    info.push('基础翻译源存在。');
  }

  if (!fs.existsSync(OVERLAY_MAPPING_PATH)) {
    issues.push('覆盖翻译源不存在。');
  } else {
    info.push('覆盖翻译源存在。');
  }

  if (!fs.existsSync(CURSOR_WIN_COMMON_PATH)) {
    issues.push('Cursor Win 常用页面覆盖源不存在。');
  } else {
    info.push('Cursor Win 常用页面覆盖源存在。');
  }

  const mergedMappings = mergeMappings(
    mergeMappings(
      readJsonIfExists(BASE_MAPPING_PATH, []),
      readJsonIfExists(OVERLAY_MAPPING_PATH, [])
    ),
    readJsonIfExists(CURSOR_WIN_COMMON_PATH, [])
  );
  const cursorWinCoverage = buildCursorWinCoverage(context, mergedMappings);

  if (!cursorWinCoverage.sourceAvailable) {
    warnings.push('无法读取 workbench 原始 bundle，未执行 Cursor Win 覆盖检查。');
  } else if (cursorWinCoverage.missingTargets.length > 0) {
    warnings.push('Cursor Win 常用页面仍有未覆盖关键词。');
  }

  return { issues, info, warnings, cursorWinCoverage };
}

function printReport(title, result) {
  console.log(`\n[${title}]`);
  for (const line of result.info) {
    console.log(`  - ${line}`);
  }
  if (result.warnings?.length > 0) {
    console.log('  Warnings:');
    for (const warning of result.warnings) {
      console.log(`    * ${warning}`);
    }
  }
  if (result.issues.length > 0) {
    console.log('  Issues:');
    for (const issue of result.issues) {
      console.log(`    * ${issue}`);
    }
  } else {
    console.log('  - 未发现阻塞问题。');
  }
}

function printCursorWinCoverage(coverage) {
  console.log('\n[Cursor Win 覆盖]');
  console.log(`  - 目标关键词: ${coverage.totalTargetCount}`);
  console.log(`  - 命中当前 bundle: ${coverage.bundleTargetCount}`);
  console.log(`  - 已覆盖关键词: ${coverage.mappedTargetCount}`);
  console.log(`  - 缺失关键词: ${coverage.missingTargets.length}`);

  if (coverage.missingTargets.length > 0) {
    console.log('  Missing:');
    for (const target of coverage.missingTargets) {
      console.log(`    * ${target}`);
    }
  }
}

function runApply(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);

  if (!languagePack) {
    throw new Error(
      '未找到官方简体中文语言包。请先在 Cursor 扩展市场安装 Chinese (Simplified) Language Pack。'
    );
  }

  const compatibility = compareLanguagePackVersion(
    languagePack.version,
    installMetadata.product.vscodeVersion
  );
  if (!compatibility.compatible) {
    throw new Error(
      `语言包 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 不兼容，请先升级语言包。`
    );
  }

  const backupDir = ensureBackup(context);
  const mappingInfo = loadMergedMappings(context);

  writeLocaleFiles(context);
  writeTranslatorBootstrap(context);
  const nextPackage = patchPackageJsonMain(context, installMetadata.pkg);
  generateTranslatedMain(context, mappingInfo.mergedMappings);
  generateTranslatedNlsMessages(context, languagePack, mappingInfo.mergedMappings);

  generateTranslatedWorkbench(
    context,
    {
      version: nextPackage.version,
      distro: nextPackage.distro,
      generatedAt: new Date().toISOString(),
      mappingCount: mappingInfo.mergedMappings.length,
    },
    mappingInfo.mergedMappings
  );

  writeExtensionTranslationFiles(context);
  const cursorWinCoverage = buildCursorWinCoverage(context, mappingInfo.mergedMappings);

  const manifest = buildManifest(
    context,
    { pkg: nextPackage, product: installMetadata.product },
    languagePack,
    mappingInfo,
    backupDir,
    cursorWinCoverage
  );
  writeManifest(manifest);

  let shortcutPath = null;
  if (!context.options.noShortcut) {
    shortcutPath = createDesktopShortcut(context);
  }

  console.log(`已完成应用，备份目录：${backupDir}`);
  console.log(`基础翻译条目：${mappingInfo.baseMappings.length}`);
  console.log(`零散覆盖条目：${mappingInfo.overlayMappings.length}`);
  console.log(`Cursor Win 常用页条目：${mappingInfo.cursorWinCommonMappings.length}`);
  console.log(`合并后翻译条目：${mappingInfo.mergedMappings.length}`);
  console.log(`Cursor Win 命中 bundle：${cursorWinCoverage.bundleTargetCount}`);
  console.log(`Cursor Win 缺失关键词：${cursorWinCoverage.missingTargets.length}`);
  if (shortcutPath) {
    console.log(`已创建桌面快捷方式：${shortcutPath}`);
  }

  return manifest;
}

function runVerify(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);
  const result = verifyState(context, installMetadata, languagePack);
  printReport('Cursor 汉化状态', result);
  printCursorWinCoverage(result.cursorWinCoverage);

  if (fs.existsSync(BUILD_MANIFEST_PATH)) {
    const manifest = readJson(BUILD_MANIFEST_PATH);
    console.log('\n[最近一次构建]');
    console.log(`  - 时间: ${manifest.generatedAt}`);
    console.log(`  - Cursor 版本: ${manifest.cursorVersion}`);
    console.log(`  - VS Code 内核: ${manifest.vscodeVersion}`);
    console.log(`  - 合并后翻译条目: ${manifest.mappingCounts?.merged ?? 'unknown'}`);
    console.log(
      `  - Cursor Win 条目: ${manifest.mappingCounts?.cursorWinCommon ?? 'unknown'}`
    );
  }

  if (result.issues.length > 0) {
    process.exitCode = 1;
  }
}

function runEnsure(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);
  const verification = verifyState(context, installMetadata, languagePack);

  if (verification.issues.length === 0 && !context.options.force) {
    printReport('Cursor 汉化状态', verification);
    printCursorWinCoverage(verification.cursorWinCoverage);
    console.log('\n无需重新应用，当前状态已满足要求。');
    return;
  }

  console.log('\n检测到需要修复的项目，开始自动重建汉化层...');
  runApply(context);
}

function runStart(context) {
  runEnsure(context);

  if (!fs.existsSync(context.paths.cursorExePath)) {
    throw new Error(`找不到 Cursor.exe: ${context.paths.cursorExePath}`);
  }

  const child = childProcess.spawn(context.paths.cursorExePath, [], {
    cwd: context.paths.installDir,
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  console.log(`已启动 Cursor: ${context.paths.cursorExePath}`);
}

function main() {
  ensureDir(TRANSLATION_BASE_DIR);
  ensureDir(TRANSLATION_OVERLAY_DIR);
  ensureDir(STATE_DIR);
  ensureDir(BACKUP_ROOT);
  ensureDir(GENERATED_DIR);

  const context = createContext(process.argv.slice(2));

  switch (context.command) {
    case 'apply':
      runApply(context);
      break;
    case 'ensure':
      runEnsure(context);
      break;
    case 'verify':
      runVerify(context);
      break;
    case 'start':
      runStart(context);
      break;
    default:
      throw new Error(`Unknown command: ${context.command}`);
  }
}

const DYNAMIC_MAPPING_PATH = path.join(
  TRANSLATION_OVERLAY_DIR,
  'cursor-win.dynamic.json'
);
const TRANSLATION_CACHE_DIR = path.join(WORKSPACE_ROOT, 'translations', 'cache');
const MARKETPLACE_REMOTE_CACHE_PATH = path.join(
  TRANSLATION_CACHE_DIR,
  'marketplace.descriptions.json'
);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function syncJsonArrayFileWithDefaults(filePath, defaults) {
  const existing = asArray(readJsonIfExists(filePath, []));
  const merged = mergeMappings(defaults, existing);
  writeJson(filePath, merged);
  return merged;
}

function seedOverlayFiles() {
  ensureDir(TRANSLATION_OVERLAY_DIR);
  ensureDir(TRANSLATION_CACHE_DIR);

  syncJsonArrayFileWithDefaults(OVERLAY_MAPPING_PATH, defaultOverlayMappings());
  syncJsonArrayFileWithDefaults(
    CURSOR_WIN_COMMON_PATH,
    defaultCursorWinCommonMappings()
  );
  syncJsonArrayFileWithDefaults(
    DYNAMIC_MAPPING_PATH,
    defaultCursorWinDynamicMappings()
  );

  if (!fs.existsSync(EXTENSION_OVERLAY_PATH)) {
    writeJson(EXTENSION_OVERLAY_PATH, {
      'cursor-always-local': {
        displayName: 'Cursor 本地优先',
        description: 'Cursor 的实验功能',
      },
      'cursor-retrieval': {
        displayName: 'AI 补全',
        description: '从代码语言模型获取补全。',
      },
      'cursor-shadow-workspace': {
        displayName: 'Cursor 隐藏工作区',
        description:
          '管理一个隐藏的本地窗口，供 AI 智能体在把代码展示给你之前先在本地整理和完善。',
      },
    });
  }

  if (!fs.existsSync(MARKETPLACE_REMOTE_CACHE_PATH)) {
    writeJson(MARKETPLACE_REMOTE_CACHE_PATH, {});
  }
}

function loadMergedMappings(context, options = {}) {
  if (options.seed !== false) {
    seedOverlayFiles();
  }
  const baseMappings = readLegacyBaseMappings(context);
  const overlayMappings = asArray(readJsonIfExists(OVERLAY_MAPPING_PATH, []));
  const cursorWinCommonMappings = asArray(readJsonIfExists(CURSOR_WIN_COMMON_PATH, []));
  const dynamicMappings = asArray(readJsonIfExists(DYNAMIC_MAPPING_PATH, []));
  const marketplaceRemoteCacheSeed = readJsonIfExists(
    MARKETPLACE_REMOTE_CACHE_PATH,
    {}
  );
  return {
    baseMappings,
    overlayMappings,
    cursorWinCommonMappings,
    dynamicMappings,
    marketplaceRemoteCacheSeed,
    mergedMappings: mergeMappings(
      mergeMappings(
        mergeMappings(baseMappings, overlayMappings),
        cursorWinCommonMappings
      ),
      dynamicMappings
    ),
  };
}

function buildRuntimeConfig(mappingInfo) {
  return {
    mode: 'balanced',
    rescanDelaysMs: [600, 1800],
    marketplaceRemoteTranslation: {
      enabled: false,
      endpoint: 'cursor-zh://translate?q=',
      storageKey: 'cursor-zh-marketplace-cache-v1',
      debugDiagnostics: false,
      descriptionSelectors: [
        '.ui-plugin-item__subtitle',
        '.ui-add-plugin-modal__content-header-description',
        '.onboarding-v2-marketplace-card-desc',
        '[class*="marketplace"][class*="desc"]',
        '[class*="marketplace"][class*="description"]',
        '[class*="plugin"][class*="subtitle"]',
        '[class*="plugin"][class*="desc"]',
        '[class*="plugin"][class*="description"]',
        '[class*="skill"][class*="desc"]',
        '[class*="skill"][class*="description"]',
        '[class*="rule"][class*="desc"]',
        '[class*="rule"][class*="description"]',
        '[class*="subagent"][class*="desc"]',
        '[class*="subagent"][class*="description"]',
        '[class*="command"][class*="desc"]',
        '[class*="command"][class*="description"]',
        '[class*="settings"][class*="subtitle"]',
        '[class*="settings"][class*="description"]',
        '[class*="onboarding"][class*="desc"]',
        '[class*="onboarding"][class*="description"]',
      ],
      nameSelectors: [
        '.ui-plugin-item__name',
        '.onboarding-v2-marketplace-card-name',
        '.ui-add-plugin-modal__content-header-title',
        '.ui-add-plugin-modal__publisher-name',
        '[class*="plugin"][class*="name"]',
        '[class*="marketplace"][class*="title"]',
        '[class*="publisher"][class*="name"]',
      ],
      specialTerms: ['Cursor', 'MCP', 'SSH', 'GitHub'],
      cacheSeed:
        mappingInfo && mappingInfo.marketplaceRemoteCacheSeed
          ? mappingInfo.marketplaceRemoteCacheSeed
          : {},
    },
  };
}

function generateTranslatedWorkbench(context, metadata, mergedMappings) {
  const workbenchSource = readText(context.paths.workbenchOriginalPath);
  const generatedBundle = buildTranslatedWorkbenchBundle({
    workbenchSource,
    mappings: mergedMappings,
    metadata,
  });

  writeText(GENERATED_WORKBENCH_PATH, generatedBundle);
  writeText(context.paths.workbenchTranslatedPath, generatedBundle);
}

function buildDynamicCoverage(context, mappings, targets) {
  if (!fs.existsSync(context.paths.workbenchOriginalPath)) {
    return {
      totalRuleCount: targets.length,
      bundleRuleCount: 0,
      mappedRuleCount: 0,
      missingRules: [],
      sourceAvailable: false,
    };
  }

  return {
    ...analyzeDynamicRuleCoverage({
      workbenchSource: readText(context.paths.workbenchOriginalPath),
      mappings,
      targets,
    }),
    sourceAvailable: true,
  };
}

function buildMarketplaceRemoteTranslationReport(mappingInfo) {
  const fullRuntimeConfig = buildRuntimeConfig(mappingInfo);
  const runtimeConfig = fullRuntimeConfig.marketplaceRemoteTranslation;
  return {
    mode: fullRuntimeConfig.mode,
    rescanDelaysMs: fullRuntimeConfig.rescanDelaysMs,
    enabled: Boolean(runtimeConfig.enabled),
    endpoint: runtimeConfig.endpoint,
    storageKey: runtimeConfig.storageKey,
    descriptionSelectorCount: runtimeConfig.descriptionSelectors.length,
    nameSelectorCount: runtimeConfig.nameSelectors.length,
    specialTermCount: runtimeConfig.specialTerms.length,
    seedEntryCount: Object.keys(mappingInfo.marketplaceRemoteCacheSeed || {}).length,
    cacheFilePath: MARKETPLACE_REMOTE_CACHE_PATH,
  };
}

function buildManifest(
  context,
  installMetadata,
  languagePack,
  mappingInfo,
  backupDir,
  cursorWinCoverage,
  dynamicCoverage,
  marketplaceRemoteTranslation
) {
  return {
    generatedAt: new Date().toISOString(),
    workspaceRoot: WORKSPACE_ROOT,
    installDir: context.paths.installDir,
    backupDir,
    cursorVersion: installMetadata.pkg.version,
    cursorDistro: installMetadata.pkg.distro,
    vscodeVersion: installMetadata.product.vscodeVersion,
    languagePack: languagePack
      ? {
          path: languagePack.path,
          version: languagePack.version,
          compatibility: compareLanguagePackVersion(
            languagePack.version,
            installMetadata.product.vscodeVersion
          ),
        }
      : null,
    mappingCounts: {
      base: mappingInfo.baseMappings.length,
      overlay: mappingInfo.overlayMappings.length,
      cursorWinCommon: mappingInfo.cursorWinCommonMappings.length,
      dynamic: mappingInfo.dynamicMappings.length,
      merged: mappingInfo.mergedMappings.length,
      remoteCacheSeed: Object.keys(mappingInfo.marketplaceRemoteCacheSeed || {}).length,
    },
    cursorWinCoverage,
    dynamicCoverage,
    marketplaceRemoteTranslation,
    files: {
      packageJsonPath: context.paths.packageJsonPath,
      translatorBootstrapPath: context.paths.translatorBootstrapPath,
      mainOriginalPath: context.paths.mainOriginalPath,
      mainTranslatedPath: context.paths.mainTranslatedPath,
      nlsKeysPath: context.paths.nlsKeysPath,
      nlsMessagesPath: context.paths.nlsMessagesPath,
      workbenchOriginalPath: context.paths.workbenchOriginalPath,
      workbenchTranslatedPath: context.paths.workbenchTranslatedPath,
      argvPath: context.paths.argvPath,
      localeMirrorPath: context.paths.userLocaleMirrorPath,
      cursorWinCommonPath: CURSOR_WIN_COMMON_PATH,
      dynamicMappingPath: DYNAMIC_MAPPING_PATH,
      marketplaceRemoteCachePath: MARKETPLACE_REMOTE_CACHE_PATH,
    },
    hashes: {
      packageJson: sha256OfFile(context.paths.packageJsonPath),
      translatorBootstrap: sha256OfFile(context.paths.translatorBootstrapPath),
      mainOriginal: sha256OfFile(context.paths.mainOriginalPath),
      mainTranslated: sha256OfFile(context.paths.mainTranslatedPath),
      generatedMain: sha256OfFile(GENERATED_MAIN_PATH),
      nlsMessages: sha256OfFile(context.paths.nlsMessagesPath),
      generatedNlsMessages: sha256OfFile(GENERATED_NLS_MESSAGES_PATH),
      workbenchOriginal: sha256OfFile(context.paths.workbenchOriginalPath),
      workbenchTranslated: sha256OfFile(context.paths.workbenchTranslatedPath),
      generatedWorkbench: sha256OfFile(GENERATED_WORKBENCH_PATH),
      marketplaceRemoteCacheSeed: sha256OfFile(MARKETPLACE_REMOTE_CACHE_PATH),
    },
  };
}

function verifyState(context, installMetadata, languagePack) {
  const packageJson = installMetadata.pkg;
  const issues = [];
  const info = [];
  const warnings = [];

  if (!languagePack) {
    issues.push('未找到官方简体中文语言包扩展。');
  } else {
    const compatibility = compareLanguagePackVersion(
      languagePack.version,
      installMetadata.product.vscodeVersion
    );
    if (!compatibility.compatible) {
      issues.push(
        `语言包版本 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 不兼容。`
      );
    } else {
      info.push(
        `语言包 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 兼容。`
      );
    }
  }

  const argvConfig = readArgvConfig(context.paths.argvPath);
  if (argvConfig.locale !== 'zh-cn') {
    issues.push('argv.json 中的 locale 不是 zh-cn。');
  } else {
    info.push('argv.json 已设置为 zh-cn。');
  }

  if (packageJson.main !== './out/cursorTranslatorMain.js') {
    issues.push('resources/app/package.json 入口未指向汉化 bootstrap。');
  } else {
    info.push('package.json 已指向 cursorTranslatorMain.js。');
  }

  if (!fs.existsSync(context.paths.translatorBootstrapPath)) {
    issues.push('缺少 cursorTranslatorMain.js。');
  } else if (!isTranslatorBootstrapSource(readText(context.paths.translatorBootstrapPath))) {
    issues.push('cursorTranslatorMain.js 存在，但不是当前生成器写入的 bootstrap。');
  } else {
    info.push('cursorTranslatorMain.js 存在且为当前 bootstrap。');
  }

  if (!fs.existsSync(context.paths.mainTranslatedPath)) {
    issues.push('缺少 main_translated.js。');
  } else {
    info.push('translated main 文件已生成。');
  }

  if (!fs.existsSync(GENERATED_NLS_MESSAGES_PATH)) {
    issues.push('缺少生成的 nls.messages 文件。');
  } else if (sha256OfFile(context.paths.nlsMessagesPath) !== sha256OfFile(GENERATED_NLS_MESSAGES_PATH)) {
    issues.push('nls.messages.json 未同步到当前生成产物。');
  } else {
    info.push('translated nls 消息文件已生成。');
  }

  if (!fs.existsSync(context.paths.workbenchTranslatedPath)) {
    issues.push('缺少 workbench.desktop.main_translated.js。');
  } else {
    const translatedText = readText(context.paths.workbenchTranslatedPath);
    if (!translatedText.includes('Cursor ZH generated runtime')) {
      issues.push('translated workbench 文件存在，但不是当前生成器写入的产物。');
    } else {
      info.push('translated workbench 文件已生成。');
    }
  }

  if (!fs.existsSync(BASE_MAPPING_PATH)) {
    issues.push('基础翻译源不存在。');
  } else {
    info.push('基础翻译源存在。');
  }

  const mappingInfo = loadMergedMappings(context, { seed: false });
  if (!fs.existsSync(OVERLAY_MAPPING_PATH)) {
    issues.push('覆盖翻译源不存在。');
  } else {
    info.push('覆盖翻译源存在。');
  }
  if (!fs.existsSync(CURSOR_WIN_COMMON_PATH)) {
    issues.push('Cursor Win 常用页面覆盖源不存在。');
  } else {
    info.push('Cursor Win 常用页面覆盖源存在。');
  }
  if (!fs.existsSync(DYNAMIC_MAPPING_PATH)) {
    issues.push('Cursor Win 动态规则覆盖源不存在。');
  } else {
    info.push('Cursor Win 动态规则覆盖源存在。');
  }

  if (!fs.existsSync(MARKETPLACE_REMOTE_CACHE_PATH)) {
    issues.push('Marketplace 远端描述缓存种子文件不存在。');
  } else {
    info.push('Marketplace 远端描述缓存种子文件存在。');
  }

  const cursorWinCoverage = buildCursorWinCoverage(context, mappingInfo.mergedMappings);
  const dynamicCoverage = buildDynamicCoverage(
    context,
    mappingInfo.dynamicMappings,
    defaultCursorWinDynamicMappings()
  );
  const marketplaceRemoteTranslation =
    buildMarketplaceRemoteTranslationReport(mappingInfo);

  if (!cursorWinCoverage.sourceAvailable) {
    warnings.push('无法读取 workbench 原始 bundle，未执行 Cursor Win 覆盖检查。');
  } else if (cursorWinCoverage.missingTargets.length > 0) {
    warnings.push('Cursor Win 常用页面仍有未覆盖关键词。');
  }

  if (!dynamicCoverage.sourceAvailable) {
    warnings.push('无法读取 workbench 原始 bundle，未执行动态规则覆盖检查。');
  } else if (dynamicCoverage.missingRules.length > 0) {
    warnings.push('仍有动态规则未命中当前 bundle。');
  }

  return {
    issues,
    info,
    warnings,
    cursorWinCoverage,
    dynamicCoverage,
    marketplaceRemoteTranslation,
    mappingInfo,
  };
}

function printDynamicCoverage(coverage) {
  console.log('\n[动态规则覆盖]');
  console.log(`  - 目标规则: ${coverage.totalRuleCount}`);
  console.log(`  - 命中当前 bundle: ${coverage.bundleRuleCount}`);
  console.log(`  - 已覆盖规则: ${coverage.mappedRuleCount}`);
  console.log(`  - 缺失规则: ${coverage.missingRules.length}`);

  if (coverage.missingRules.length > 0) {
    for (const rule of coverage.missingRules) {
      console.log(`    * ${rule}`);
    }
  }
}

function printMarketplaceRemoteTranslation(report) {
  console.log('\n[Marketplace 远端翻译]');
  console.log(`  - 运行模式: ${report.mode}`);
  console.log(`  - 补扫延迟: ${Array.isArray(report.rescanDelaysMs) ? report.rescanDelaysMs.join(', ') : 'none'}`);
  console.log(`  - 已启用: ${report.enabled ? '是' : '否'}`);
  console.log(`  - 描述选择器: ${report.descriptionSelectorCount}`);
  console.log(`  - 名称保护选择器: ${report.nameSelectorCount}`);
  console.log(`  - 特殊词白名单: ${report.specialTermCount}`);
  console.log(`  - 种子缓存条目: ${report.seedEntryCount}`);
  console.log(`  - 存储键: ${report.storageKey}`);
}

function runApply(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);

  if (!languagePack) {
    throw new Error(
      '未找到官方简体中文语言包。请先在 Cursor 扩展市场安装 Chinese (Simplified) Language Pack。'
    );
  }

  const compatibility = compareLanguagePackVersion(
    languagePack.version,
    installMetadata.product.vscodeVersion
  );
  if (!compatibility.compatible) {
    throw new Error(
      `语言包 ${languagePack.version} 与 Cursor 内置 VS Code ${installMetadata.product.vscodeVersion} 不兼容，请先升级语言包。`
    );
  }

  const backupDir = ensureBackup(context);
  const mappingInfo = loadMergedMappings(context);
  const runtimeConfig = buildRuntimeConfig(mappingInfo);

  writeLocaleFiles(context);
  writeTranslatorBootstrap(context);
  const nextPackage = patchPackageJsonMain(context, installMetadata.pkg);
  generateTranslatedMain(context, mappingInfo.mergedMappings);
  generateTranslatedNlsMessages(context, languagePack, mappingInfo.mergedMappings);

  generateTranslatedWorkbench(
    context,
    {
      version: nextPackage.version,
      distro: nextPackage.distro,
      generatedAt: new Date().toISOString(),
      mappingCount: mappingInfo.mergedMappings.length,
      runtimeConfig,
    },
    mappingInfo.mergedMappings
  );

  writeExtensionTranslationFiles(context);
  const cursorWinCoverage = buildCursorWinCoverage(context, mappingInfo.mergedMappings);
  const dynamicCoverage = buildDynamicCoverage(
    context,
    mappingInfo.dynamicMappings,
    defaultCursorWinDynamicMappings()
  );
  const marketplaceRemoteTranslation =
    buildMarketplaceRemoteTranslationReport(mappingInfo);

  const manifest = buildManifest(
    context,
    { pkg: nextPackage, product: installMetadata.product },
    languagePack,
    mappingInfo,
    backupDir,
    cursorWinCoverage,
    dynamicCoverage,
    marketplaceRemoteTranslation
  );
  writeManifest(manifest);

  let shortcutPath = null;
  if (!context.options.noShortcut) {
    shortcutPath = createDesktopShortcut(context);
  }

  console.log(`已完成应用，备份目录：${backupDir}`);
  console.log(`基础翻译条目：${mappingInfo.baseMappings.length}`);
  console.log(`零散覆盖条目：${mappingInfo.overlayMappings.length}`);
  console.log(`Cursor Win 常用页条目：${mappingInfo.cursorWinCommonMappings.length}`);
  console.log(`Cursor Win 动态规则条目：${mappingInfo.dynamicMappings.length}`);
  console.log(`合并后翻译条目：${mappingInfo.mergedMappings.length}`);
  console.log(`Cursor Win 命中 bundle：${cursorWinCoverage.bundleTargetCount}`);
  console.log(`Cursor Win 缺失关键词：${cursorWinCoverage.missingTargets.length}`);
  console.log(`动态规则命中 bundle：${dynamicCoverage.bundleRuleCount}`);
  console.log(`动态规则缺失：${dynamicCoverage.missingRules.length}`);
  console.log(`Marketplace 远端缓存种子：${marketplaceRemoteTranslation.seedEntryCount}`);
  if (shortcutPath) {
    console.log(`已创建桌面快捷方式：${shortcutPath}`);
  }

  return manifest;
}

function runVerify(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);
  const result = verifyState(context, installMetadata, languagePack);
  printReport('Cursor 汉化状态', result);
  printCursorWinCoverage(result.cursorWinCoverage);
  printDynamicCoverage(result.dynamicCoverage);
  printMarketplaceRemoteTranslation(result.marketplaceRemoteTranslation);

  if (fs.existsSync(BUILD_MANIFEST_PATH)) {
    const manifest = readJson(BUILD_MANIFEST_PATH);
    console.log('\n[最近一次构建]');
    console.log(`  - 时间: ${manifest.generatedAt}`);
    console.log(`  - Cursor 版本: ${manifest.cursorVersion}`);
    console.log(`  - VS Code 内核: ${manifest.vscodeVersion}`);
    console.log(`  - 合并后翻译条目: ${manifest.mappingCounts?.merged ?? 'unknown'}`);
    console.log(
      `  - Cursor Win 条目: ${manifest.mappingCounts?.cursorWinCommon ?? 'unknown'}`
    );
    console.log(`  - 动态规则条目: ${manifest.mappingCounts?.dynamic ?? 'unknown'}`);
    console.log(
      `  - Marketplace 种子缓存: ${manifest.mappingCounts?.remoteCacheSeed ?? 'unknown'}`
    );
  }

  if (result.issues.length > 0) {
    process.exitCode = 1;
  }
}

function runEnsure(context) {
  const installMetadata = loadInstallMetadata(context);
  const languagePack = findLanguagePack(context.paths.userExtensionRoot);
  const verification = verifyState(context, installMetadata, languagePack);

  if (verification.issues.length === 0 && !context.options.force) {
    printReport('Cursor 汉化状态', verification);
    printCursorWinCoverage(verification.cursorWinCoverage);
    printDynamicCoverage(verification.dynamicCoverage);
    printMarketplaceRemoteTranslation(
      verification.marketplaceRemoteTranslation
    );
    console.log('\n无需重新应用，当前状态已满足要求。');
    return;
  }

  console.log('\n检测到需要修复的项目，开始自动重建汉化层...');
  runApply(context);
}

try {
  main();
} catch (error) {
  console.error(`Cursor ZH tool failed: ${error.message}`);
  process.exitCode = 1;
}
