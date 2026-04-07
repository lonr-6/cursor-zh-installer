const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const childProcess = require('child_process');

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function writeText(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, value, 'utf8');
}

function createFixture(tempRoot) {
  const workspaceRoot = path.join(tempRoot, 'workspace');
  const installDir = path.join(tempRoot, 'cursor-install');
  const homeRoot = path.join(tempRoot, 'home');
  const appDataRoot = path.join(tempRoot, 'appdata');
  const resourcesAppDir = path.join(installDir, 'resources', 'app');
  const outDir = path.join(resourcesAppDir, 'out');
  const workbenchDir = path.join(resourcesAppDir, 'out', 'vs', 'workbench');

  fs.mkdirSync(workspaceRoot, { recursive: true });

  writeJson(path.join(resourcesAppDir, 'package.json'), {
    name: 'cursor',
    version: '3.0.12',
    main: './out/main.js',
    distro: 'fixture-distro',
  });
  writeJson(path.join(resourcesAppDir, 'product.json'), {
    nameShort: 'Cursor',
    vscodeVersion: '1.105.0',
  });
  writeJson(path.join(outDir, 'nls.keys.json'), [
    ['vs/platform/menubar/electron-main/menubar', ['mFile', 'mEdit', 'mView', 'mWindow', 'mHelp']],
  ]);
  writeJson(path.join(outDir, 'nls.messages.json'), [
    '&&File',
    '&&Edit',
    '&&View',
    'Window',
    '&&Help',
  ]);
  writeText(
    path.join(resourcesAppDir, 'out', 'main.js'),
    [
      'const menuLabels = ["File", "Edit", "View", "Window", "Help"];',
      'const appSettingsHome = ["User"];',
      'console.log(menuLabels);',
      '',
    ].join('\n')
  );
  writeText(
    path.join(workbenchDir, 'workbench.desktop.main.js'),
    [
      'const settingsLabels = [',
      "  'General',",
      "  'Appearance',",
      "  'Plan & Usage',",
      "  'Agents',",
      "  'Cloud Agents',",
      "  'Skills',",
      "  'Loading skills...',",
      "  'No skills available',",
      "  'Connect',",
      "  'Theme',",
      "  'Colors',",
      "  'Typography',",
      "  'UI Font Size',",
      "  'Hide Email Address',",
      "  'Open MCP Settings',",
      "  'Search the marketplace',",
      "  'Manage plugins',",
      "  'Show Panel',",
      "  'Subagents',",
      "  'Show all (<!> more)',",
      "  'Show less',",
      "  'Hue',",
      "  'Choose a tint color',",
      "  'Intensity',",
      "  'Control how strongly the tint is applied',",
      "  'Reset to default font size',",
      "  'Decrease font size',",
      "  'Increase font size',",
      "  'MCP Servers',",
      "  'Browser Automation',",
      "  'Browser automation disabled',",
      "  'Add a custom MCP tool in your user MCP config.',",
      "  'Add Custom MCP',",
      "  'Configured in the dashboard',",
      "  'Configure MCP servers in the dashboard to make them available in Cursor on desktop and in the cloud.',",
      "  'Configure Team MCP Servers',",
      "  'Required Domains',",
      "  'Copy Domains',",
      "  'Extension RPC Tracer',",
      "  'Cursor Account',",
      "  'Manage your account and billing',",
      "  'System Notifications',",
      "  'Show system notifications when Agent completes or needs attention',",
      "  'Warning Notifications',",
      "  'Show warning-level in-app toasts',",
      "  'System Tray Icon',",
      "  'Show Cursor in system tray',",
      "  'Data Sharing Enabled',",
      "  'Share Data',",
      "  'New project',",
      "  'Error loading plugin',",
      "  'Sign in',",
      "  'Learn More',",
      "  'Browser Tab: Example',",
      "  'Something went wrong: Boom',",
      "  'View all (12)',",
      "  'Theme',",
      "  'System',",
      "  'Browser Mode',",
      "  'Off',",
      "  'Log Out'",
      '];',
      'async function FXy(n){const t=[...(await n.listMarketplacePlugins({})).plugins].map(l2);try{const i=await n.listMarketplaces({}),r=await Promise.all(i.marketplaces.map(async o=>[...(await n.listMarketplacePlugins({marketplaceId:o.id})).plugins].map(l2))),s=new Map;return t}catch{return[]}}',
      'async function refreshMarketplace(t){const r=[...(await t.listMarketplacePlugins(new I_n({}),{headers:Vb(Yr())})).plugins].map(l2),s=await t.listMarketplaces(new N9a({}),{headers:Vb(Yr())});return {r,s}}',
      'function JNt(n){return{async listMarketplacePlugins(e){return await(await n.dashboardClient()).listMarketplacePlugins(new I_n(e),{headers:Vb(Yr())})},async getPlugin(e){return await(await n.dashboardClient()).getPlugin(new OFu(e),{headers:Vb(Yr())})}}}',
      'console.log(settingsLabels);',
      '',
    ].join('\n')
  );
  writeText(
    path.join(workbenchDir, 'workbench.desktop.main_translated.js'),
    [
      'const translationMappings = [',
      "  { originalText: 'General', changeText: '\\u5e38\\u89c4', searchType: 'exact' },",
      "  { originalText: 'Agents Window', changeText: '\\u667a\\u80fd\\u4f53\\u7a97\\u53e3', searchType: 'exact' }",
      "]; // don't modify string",
      "console.log('legacy translated workbench');",
      '',
    ].join('\n')
  );

  writeJson(
    path.join(
      homeRoot,
      '.cursor',
      'extensions',
      'ms-ceintl.vscode-language-pack-zh-hans-1.105.0-universal',
      'package.json'
    ),
    {
      name: 'ms-ceintl.vscode-language-pack-zh-hans',
      version: '1.105.0',
    }
  );
  writeJson(
    path.join(
      homeRoot,
      '.cursor',
      'extensions',
      'ms-ceintl.vscode-language-pack-zh-hans-1.105.0-universal',
      'translations',
      'main.i18n.json'
    ),
    {
      version: '1.0.0',
      contents: {
        'vs/platform/menubar/electron-main/menubar': {
          mFile: '\u6587\u4ef6(&&F)',
          mEdit: '\u7f16\u8f91(&&E)',
          mView: '\u67e5\u770b(&&V)',
          mWindow: '\u7a97\u53e3',
          mHelp: '\u5e2e\u52a9(&&H)',
        },
      },
    }
  );

  writeText(
    path.join(resourcesAppDir, 'extensions', 'cursor-always-local', 'package.nls.json'),
    JSON.stringify({
      displayName: 'Cursor Always Local',
      description: 'Experimentation @ cursor.sh',
    })
  );

  return {
    appDataRoot,
    homeRoot,
    installDir,
    workspaceRoot,
  };
}

function runTool(command, fixture) {
  return childProcess.spawnSync(
    process.execPath,
    [
      path.join(__dirname, '..', 'cursor-zh-tool.js'),
      command,
      '--install-dir',
      fixture.installDir,
      '--no-shortcut',
    ],
    {
      cwd: fixture.workspaceRoot,
      env: {
        ...process.env,
        APPDATA: fixture.appDataRoot,
        CURSOR_ZH_WORKSPACE_ROOT: fixture.workspaceRoot,
        HOME: fixture.homeRoot,
        USERPROFILE: fixture.homeRoot,
      },
      encoding: 'utf8',
    }
  );
}

test('apply then verify succeeds against an isolated fixture install', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-zh-tool-'));
  const fixture = createFixture(tempRoot);

  const applyResult = runTool('apply', fixture);
  assert.equal(applyResult.status, 0, applyResult.stderr || applyResult.stdout);

  const verifyResult = runTool('verify', fixture);
  assert.equal(verifyResult.status, 0, verifyResult.stderr || verifyResult.stdout);

  const translatedWorkbenchPath = path.join(
    fixture.installDir,
    'resources',
    'app',
    'out',
    'vs',
    'workbench',
    'workbench.desktop.main_translated.js'
  );
  const generatedWorkbenchPath = path.join(
    fixture.workspaceRoot,
    'state',
    'generated',
    'workbench.desktop.main_translated.generated.js'
  );
  const translatedMainPath = path.join(
    fixture.installDir,
    'resources',
    'app',
    'out',
    'main_translated.js'
  );
  const generatedMainPath = path.join(
    fixture.workspaceRoot,
    'state',
    'generated',
    'main_translated.generated.js'
  );
  const translatorBootstrapPath = path.join(
    fixture.installDir,
    'resources',
    'app',
    'out',
    'cursorTranslatorMain.js'
  );
  const nlsMessagesPath = path.join(
    fixture.installDir,
    'resources',
    'app',
    'out',
    'nls.messages.json'
  );
  const generatedNlsMessagesPath = path.join(
    fixture.workspaceRoot,
    'state',
    'generated',
    'nls.messages.generated.json'
  );
  const argvPath = path.join(fixture.homeRoot, '.cursor', 'argv.json');
  const localeMirrorPath = path.join(fixture.appDataRoot, 'Cursor', 'User', 'locale.json');
  const extensionTranslationPath = path.join(
    fixture.installDir,
    'resources',
    'app',
    'extensions',
    'cursor-always-local',
    'package.nls.zh-cn.json'
  );
  const cursorWinOverlayPath = path.join(
    fixture.workspaceRoot,
    'translations',
    'overlay',
    'cursor-win.common.json'
  );
  const cursorWinDynamicPath = path.join(
    fixture.workspaceRoot,
    'translations',
    'overlay',
    'cursor-win.dynamic.json'
  );
  const marketplaceCachePath = path.join(
    fixture.workspaceRoot,
    'translations',
    'cache',
    'marketplace.descriptions.json'
  );
  const translatedMainText = fs.readFileSync(translatedMainPath, 'utf8');
  const translatorBootstrapText = fs.readFileSync(translatorBootstrapPath, 'utf8');
  const translatedNlsMessages = JSON.parse(fs.readFileSync(nlsMessagesPath, 'utf8'));
  const translatedWorkbenchText = fs.readFileSync(translatedWorkbenchPath, 'utf8');

  assert.match(translatedMainText, /const menuLabels = \["File", "Edit", "View", "Window", "Help"\];/);
  assert.match(translatedMainText, /const appSettingsHome = \["User"\];/);
  assert.doesNotMatch(translatedMainText, /const appSettingsHome = \["用户"\];/);
  assert.deepEqual(translatedNlsMessages.slice(0, 5), [
    '\u6587\u4ef6(&&F)',
    '\u7f16\u8f91(&&E)',
    '\u67e5\u770b(&&V)',
    '\u7a97\u53e3',
    '\u5e2e\u52a9(&&H)',
  ]);
  assert.match(translatedWorkbenchText, /Cursor ZH generated runtime/);
  assert.match(translatedWorkbenchText, /normalizedExact/);
  assert.match(translatedWorkbenchText, /marketplaceRemoteTranslation/);
  assert.match(translatedWorkbenchText, /cursor-zh-marketplace-cache-v1/);
  assert.match(translatedWorkbenchText, /cursor-zh:\/\/translate\?q=/);
  assert.match(translatedWorkbenchText, /"enabled":false/);
  assert.match(translatedWorkbenchText, /"mode":"balanced"/);
  assert.match(translatedWorkbenchText, /rescanDelaysMs/);
  assert.match(translatedWorkbenchText, /setTimeout\(\(\) => periodicScan\(\), delay\)/);
  assert.doesNotMatch(translatedWorkbenchText, /setInterval\(periodicScan, 2000\)/);
  assert.match(translatedWorkbenchText, /attachShadow/);
  assert.match(translatedWorkbenchText, /observeExistingShadowRoots/);
  assert.match(translatedWorkbenchText, /bindFrame/);
  assert.match(translatedWorkbenchText, /observeExistingFrames/);
  assert.match(translatedWorkbenchText, /__cursorZhTranslateMarketplacePlugins/);
  assert.match(translatedWorkbenchText, /__cursorZhTranslateMarketplaceResponse/);
  assert.match(translatedWorkbenchText, /精选/);
  assert.match(translatedWorkbenchText, /基础设施/);
  assert.match(translatedWorkbenchText, /数据与分析/);
  assert.ok(
    translatedWorkbenchText.includes('[class*=\\"plugin\\"][class*=\\"description\\"]')
  );
  assert.match(translatedWorkbenchText, /"New project"/);
  assert.match(translatedWorkbenchText, /新建项目/);
  assert.match(translatedWorkbenchText, /"Error loading plugin"/);
  assert.match(translatedWorkbenchText, /加载插件失败/);
  assert.match(translatedWorkbenchText, /"Sign In"/);
  assert.match(translatedWorkbenchText, /Browser Tab:/);
  assert.match(translatedWorkbenchText, /显示面板/);
  assert.match(translatedWorkbenchText, /子智能体/);
  assert.match(translatedWorkbenchText, /显示全部（还有 <!> 项）/);
  assert.match(translatedWorkbenchText, /收起/);
  assert.match(translatedWorkbenchText, /色相/);
  assert.match(translatedWorkbenchText, /选择强调色/);
  assert.match(translatedWorkbenchText, /强度/);
  assert.match(translatedWorkbenchText, /控制强调色应用强度/);
  assert.match(translatedWorkbenchText, /恢复默认字体大小/);
  assert.match(translatedWorkbenchText, /减小字体大小/);
  assert.match(translatedWorkbenchText, /增大字体大小/);
  assert.match(translatedWorkbenchText, /MCP 服务器/);
  assert.match(translatedWorkbenchText, /浏览器自动化/);
  assert.match(translatedWorkbenchText, /浏览器自动化已关闭/);
  assert.match(translatedWorkbenchText, /添加自定义 MCP/);
  assert.match(translatedWorkbenchText, /已在控制台中配置/);
  assert.match(translatedWorkbenchText, /配置团队 MCP 服务器/);
  assert.match(translatedWorkbenchText, /必需域名/);
  assert.match(translatedWorkbenchText, /复制域名/);
  assert.match(translatedWorkbenchText, /扩展 RPC 跟踪器/);
  assert.doesNotMatch(
    translatedWorkbenchText,
    /const t=\[\.\.\.\(await n\.listMarketplacePlugins\(\{\}\)\)\.plugins\]\.map\(l2\);/
  );
  assert.ok(fs.existsSync(translatedMainPath));
  assert.ok(fs.existsSync(generatedMainPath));
  assert.ok(fs.existsSync(generatedNlsMessagesPath));
  assert.ok(fs.existsSync(generatedWorkbenchPath));
  assert.match(translatorBootstrapText, /MAIN_TRANSLATED_FILENAME/);
  assert.match(translatorBootstrapText, /TRANSLATE_SCHEME/);
  assert.match(translatorBootstrapText, /registerSchemesAsPrivileged/);
  assert.match(translatorBootstrapText, /REMOTE_TRANSLATE_ENDPOINT/);
  assert.match(translatorBootstrapText, /ensureTranslatePayload/);
  assert.match(translatorBootstrapText, /await import\(MAIN_ENTRY\);/);
  assert.ok(fs.existsSync(cursorWinOverlayPath));
  assert.ok(fs.existsSync(cursorWinDynamicPath));
  assert.ok(fs.existsSync(marketplaceCachePath));
  assert.deepEqual(JSON.parse(fs.readFileSync(marketplaceCachePath, 'utf8')), {});
  assert.equal(JSON.parse(fs.readFileSync(argvPath, 'utf8')).locale, 'zh-cn');
  assert.equal(JSON.parse(fs.readFileSync(localeMirrorPath, 'utf8')).locale, 'zh-cn');
  assert.equal(
    JSON.parse(fs.readFileSync(extensionTranslationPath, 'utf8')).displayName,
    'Cursor 本地优先'
  );
  assert.match(applyResult.stdout, /Cursor Win 动态规则条目/);
  assert.match(applyResult.stdout, /Marketplace 远端缓存种子/);
  assert.match(verifyResult.stdout, /\[Cursor Win 覆盖\]/);
  assert.match(verifyResult.stdout, /\[动态规则覆盖\]/);
  assert.match(verifyResult.stdout, /\[Marketplace 远端翻译\]/);
  assert.match(verifyResult.stdout, /translated nls 消息文件已生成。/);
  assert.match(verifyResult.stdout, /种子缓存条目: 0/);
});
