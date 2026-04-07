const test = require('node:test');
const assert = require('node:assert/strict');

const {
  applyStaticSourceTranslations,
  analyzeCursorWinCoverage,
  analyzeDynamicRuleCoverage,
  parseLegacyWorktreeMappings,
  mergeMappings,
  compareLanguagePackVersion,
  buildTranslatedWorkbenchBundle,
  cursorWinCoverageTargets,
  defaultCursorWinCommonMappings,
  defaultCursorWinDynamicMappings,
  defaultOverlayMappings,
  normalizeTextForComparison,
  translateTextWithMappings,
  parseJsonc,
  withLocaleSetting,
} = require('../cursor-zh-lib.js');

test('parseLegacyWorktreeMappings extracts mappings from legacy translated bundle', () => {
  const source = `
    (() => {
      const translationMappings = [
        {"originalText":"General","changeText":"\\u5e38\\u89c4","searchType":"exact"},
        {"originalText":"Browser Tab: (.+)","changeText":"\\u6d4f\\u89c8\\u5668\\u6807\\u7b7e\\u9875\\uff1a$1","searchType":"regex","flags":"i"}
      ]; // don't modify string
      console.log('bootstrap');
    })();
  `;

  const mappings = parseLegacyWorktreeMappings(source);

  assert.equal(mappings.length, 2);
  assert.deepEqual(mappings[0], {
    originalText: 'General',
    changeText: '\u5e38\u89c4',
    searchType: 'exact',
  });
  assert.deepEqual(mappings[1], {
    originalText: 'Browser Tab: (.+)',
    changeText: '\u6d4f\u89c8\u5668\u6807\u7b7e\u9875\uff1a$1',
    searchType: 'regex',
    flags: 'i',
  });
});

test('mergeMappings keeps overlay entries and removes duplicates', () => {
  const merged = mergeMappings(
    [
      { originalText: 'General', changeText: '\u5e38\u89c4', searchType: 'exact' },
      { originalText: 'Chat', changeText: '\u804a\u5929', searchType: 'exact' },
    ],
    [
      { originalText: 'General', changeText: '\u901a\u7528', searchType: 'exact' },
      {
        originalText: 'Agents Window',
        changeText: '\u667a\u80fd\u4f53\u7a97\u53e3',
        searchType: 'exact',
      },
    ]
  );

  assert.equal(merged.length, 3);
  assert.deepEqual(merged[0], {
    originalText: 'General',
    changeText: '\u901a\u7528',
    searchType: 'exact',
  });
  assert.deepEqual(merged[2], {
    originalText: 'Agents Window',
    changeText: '\u667a\u80fd\u4f53\u7a97\u53e3',
    searchType: 'exact',
  });
});

test('compareLanguagePackVersion treats matching major minor as compatible', () => {
  assert.deepEqual(compareLanguagePackVersion('1.105.0', '1.105.1'), {
    compatible: true,
    reason: 'major-minor-match',
  });
});

test('normalizeTextForComparison normalizes casing spaces and ellipsis', () => {
  assert.equal(
    normalizeTextForComparison('  Learn   More\u2026  '),
    'learn more...'
  );
  assert.equal(normalizeTextForComparison('Sign In'), 'sign in');
});

test('buildTranslatedWorkbenchBundle prepends runtime translator code and runtime config', () => {
  const bundle = buildTranslatedWorkbenchBundle({
    workbenchSource: 'console.log("workbench");',
    mappings: [{ originalText: 'General', changeText: '\u5e38\u89c4', searchType: 'exact' }],
    metadata: {
      version: '3.0.12',
      distro: 'abc123',
      runtimeConfig: {
        mode: 'balanced',
        rescanDelaysMs: [600, 1800],
        observeScopeSelectors: ['[class*="settings"]', '[class*="marketplace"]'],
        marketplaceRemoteTranslationEnabled: false,
      },
    },
  });

  assert.match(bundle, /Cursor ZH generated runtime/);
  assert.match(bundle, /const translationMappings =/);
  assert.match(bundle, /mode":"balanced"/);
  assert.match(bundle, /rescanDelaysMs/);
  assert.match(bundle, /observeScopeSelectors/);
  assert.match(bundle, /observeDiscoveryRoot/);
  assert.doesNotMatch(bundle, /__cursorZhTranslateMarketplacePlugins/);
  assert.doesNotMatch(bundle, /__cursorZhTranslateMarketplaceResponse/);
  assert.match(bundle, /console\.log\("workbench"\);/);
});

test('buildTranslatedWorkbenchBundle uses lightweight rescans instead of interval polling', () => {
  const bundle = buildTranslatedWorkbenchBundle({
    workbenchSource: 'console.log("workbench");',
    mappings: [],
    metadata: {
      runtimeConfig: {
        mode: 'balanced',
        rescanDelaysMs: [600, 1800],
        observeScopeSelectors: ['[class*="settings"]', '[class*="marketplace"]'],
        marketplaceRemoteTranslationEnabled: false,
      },
    },
  });

  assert.doesNotMatch(bundle, /setInterval\(periodicScan, 2000\)/);
  assert.match(bundle, /setTimeout\(\(\) => periodicScan\(\), delay\)/);
  assert.match(bundle, /Array\.isArray\(translationMetadata\.runtimeConfig\.rescanDelaysMs\)/);
  assert.doesNotMatch(bundle, /cursor-zh:\/\/translate\?q=/);
});

test('buildTranslatedWorkbenchBundle rewrites safe exact string literals in source', () => {
  const bundle = buildTranslatedWorkbenchBundle({
    workbenchSource: 'const labels = ["File", "Marketplace", "New Agent"];',
    mappings: [
      { originalText: 'File', changeText: '\u6587\u4ef6', searchType: 'exact' },
      { originalText: 'Marketplace', changeText: '\u5e02\u573a', searchType: 'exact' },
      { originalText: 'New Agent', changeText: '\u65b0\u5efa\u667a\u80fd\u4f53', searchType: 'exact' },
    ],
    metadata: {},
  });

  assert.match(
    bundle,
    /const labels = \["文件", "市场", "新建智能体"\];/
  );
});

test('applyStaticSourceTranslations rewrites safe exact literals for non-workbench bundles', () => {
  const translated = applyStaticSourceTranslations(
    'const menu = ["File", "Edit", "View", "Window", "Help"];',
    [
      { originalText: 'File', changeText: '\u6587\u4ef6', searchType: 'exact' },
      { originalText: 'Edit', changeText: '\u7f16\u8f91', searchType: 'exact' },
      { originalText: 'View', changeText: '\u89c6\u56fe', searchType: 'exact' },
      { originalText: 'Window', changeText: '\u7a97\u53e3', searchType: 'exact' },
      { originalText: 'Help', changeText: '\u5e2e\u52a9', searchType: 'exact' },
    ]
  );

  assert.match(
    translated,
    /const menu = \["文件", "编辑", "视图", "窗口", "帮助"\];/
  );
});

test('applyStaticSourceTranslations rewrites placeholder-based show-all templates', () => {
  const translated = applyStaticSourceTranslations(
    'const template = "<button>Show all (<!> more)</button><button>Show less</button>";',
    [
      {
        originalText: 'Show all (<!> more)',
        changeText: '显示全部（还有 <!> 项）',
        searchType: 'exact',
      },
      {
        originalText: 'Show less',
        changeText: '收起',
        searchType: 'exact',
      },
    ]
  );

  assert.match(translated, /显示全部（还有 <!> 项）/);
  assert.match(translated, /收起/);
});

test('parseJsonc supports comments in argv.json', () => {
  const parsed = parseJsonc(`
    {
      // comment
      "enable-crash-reporter": true,
      "locale": "en"
    }
  `);

  assert.deepEqual(parsed, {
    'enable-crash-reporter': true,
    locale: 'en',
  });
});

test('withLocaleSetting merges locale without dropping other argv keys', () => {
  const updated = withLocaleSetting(
    {
      'enable-crash-reporter': true,
      'crash-reporter-id': 'abc',
    },
    'zh-cn'
  );

  assert.deepEqual(updated, {
    'enable-crash-reporter': true,
    'crash-reporter-id': 'abc',
    locale: 'zh-cn',
  });
});

test('defaultOverlayMappings seeds Cursor specific window translations', () => {
  const mappings = defaultOverlayMappings();
  const originals = new Set(mappings.map((item) => item.originalText));

  assert.ok(originals.has('Agents Window'));
  assert.ok(originals.has('Open Editor Window'));
  assert.ok(originals.has('Design Mode'));
});

test('defaultCursorWinCommonMappings includes common settings and marketplace labels', () => {
  const mappings = defaultCursorWinCommonMappings();
  const originals = new Set(mappings.map((item) => item.originalText));

  assert.ok(originals.has('Appearance'));
  assert.ok(originals.has('Manage plugins'));
  assert.ok(originals.has('Error loading plugin'));
  assert.ok(originals.has('Open MCP Settings'));
  assert.ok(originals.has('New project'));
  assert.ok(originals.has('New Agent'));
  assert.ok(originals.has('Marketplace'));
  assert.ok(originals.has('Open Workspace'));
  assert.ok(originals.has('Ask questions without making changes...'));
  assert.ok(originals.has('Add for Myself'));
  assert.ok(originals.has('More actions'));
});

test('defaultCursorWinDynamicMappings seeds normalized, scoped and regex rules', () => {
  const mappings = defaultCursorWinDynamicMappings();
  const byOriginal = new Map(mappings.map((item) => [item.originalText, item]));

  assert.equal(byOriginal.get('Sign In').searchType, 'normalizedExact');
  assert.equal(byOriginal.get('Sign in').changeText, '\u767b\u5f55');
  assert.equal(byOriginal.get('Learn More').changeText, '\u4e86\u89e3\u66f4\u591a');
  assert.equal(byOriginal.get('Browser Mode').searchType, 'exact');
  assert.deepEqual(byOriginal.get('System').scopeContainsText, [
    'Theme',
    'High contrast',
    'Light',
    'Dark',
  ]);
  assert.equal(
    byOriginal.get('^Something went wrong:\\s*(.+)$').changeText,
    '\u51fa\u9519\u4e86\uff1a$1'
  );
});

test('translateTextWithMappings applies exact mappings', () => {
  const mappings = [{ originalText: 'Appearance', changeText: '\u5916\u89c2', searchType: 'exact' }];
  assert.equal(translateTextWithMappings('Appearance', mappings), '\u5916\u89c2');
});

test('translateTextWithMappings applies normalizedExact mappings', () => {
  const mappings = [
    {
      originalText: 'Sign In',
      changeText: '\u767b\u5f55',
      searchType: 'normalizedExact',
    },
  ];
  assert.equal(translateTextWithMappings('sign   in', mappings), '\u767b\u5f55');
});

test('translateTextWithMappings applies regex mappings', () => {
  const mappings = [
    {
      originalText: '^Something went wrong:\\s*(.+)$',
      changeText: '\u51fa\u9519\u4e86\uff1a$1',
      searchType: 'regex',
      flags: 'i',
    },
  ];
  assert.equal(
    translateTextWithMappings('Something went wrong: boom', mappings),
    '\u51fa\u9519\u4e86\uff1aboom'
  );
});

test('translateTextWithMappings respects scoped rules', () => {
  const mappings = [
    {
      originalText: 'System',
      changeText: '\u8ddf\u968f\u7cfb\u7edf',
      searchType: 'normalizedExact',
      scopeContainsText: ['Theme'],
    },
  ];

  assert.equal(
    translateTextWithMappings('System', mappings, { scopeMatched: false }),
    'System'
  );
  assert.equal(
    translateTextWithMappings('System', mappings, { scopeMatched: true }),
    '\u8ddf\u968f\u7cfb\u7edf'
  );
  assert.equal(
    translateTextWithMappings('System', mappings, { scopeText: 'Theme Light Dark' }),
    '\u8ddf\u968f\u7cfb\u7edf'
  );
});

test('analyzeCursorWinCoverage reports missing mappings against workbench source', () => {
  const workbenchSource = [
    'General',
    'Appearance',
    'Plan & Usage',
    'System Notifications',
    'Show system notifications when Agent completes or needs attention',
    'Share Data',
  ].join('\n');
  const mappings = [
    { originalText: 'General', changeText: '\u5e38\u89c4', searchType: 'exact' },
    { originalText: 'Appearance', changeText: '\u5916\u89c2', searchType: 'exact' },
    { originalText: 'Notifications', changeText: '\u901a\u77e5', searchType: 'exact' },
    {
      originalText: 'System Notifications',
      changeText: '\u7cfb\u7edf\u901a\u77e5',
      searchType: 'exact',
    },
  ];

  const coverage = analyzeCursorWinCoverage({
    workbenchSource,
    mappings,
    targets: cursorWinCoverageTargets(),
  });

  assert.equal(coverage.bundleTargetCount, 7);
  assert.equal(coverage.mappedTargetCount, 4);
  assert.deepEqual(coverage.missingTargets, [
    'Plan & Usage',
    'Show system notifications when Agent completes or needs attention',
    'Share Data',
  ]);
});

test('analyzeDynamicRuleCoverage reports missing dynamic rules in bundle', () => {
  const targets = defaultCursorWinDynamicMappings();
  const mappings = targets.filter(
    (item) => item.originalText !== '^Something went wrong:\\s*(.+)$'
  );
  const coverage = analyzeDynamicRuleCoverage({
    workbenchSource: [
      'Sign in',
      'Learn More',
      'Browser Tab: Example',
      'Something went wrong: Boom',
      'Theme',
      'System',
    ].join('\n'),
    mappings,
    targets,
  });

  assert.equal(coverage.bundleRuleCount, 8);
  assert.equal(coverage.mappedRuleCount, 7);
  assert.deepEqual(coverage.missingRules, ['Something went wrong:']);
});

test('applyStaticSourceTranslations leaves marketplace data loading call sites unchanged', () => {
  const translated = applyStaticSourceTranslations(
    [
      'async function FXy(n){const t=[...(await n.listMarketplacePlugins({})).plugins].map(l2);try{const i=await n.listMarketplaces({}),r=await Promise.all(i.marketplaces.map(async o=>[...(await n.listMarketplacePlugins({marketplaceId:o.id})).plugins].map(l2))),s=new Map;return t}}',
      'async function refresh(t){const r=[...(await t.listMarketplacePlugins(new I_n({}),{headers:Vb(Yr())})).plugins].map(l2),s=await t.listMarketplaces(new N9a({}),{headers:Vb(Yr())});return {r,s}}',
      'function JNt(n){return{async listMarketplacePlugins(e){return await(await n.dashboardClient()).listMarketplacePlugins(new I_n(e),{headers:Vb(Yr())})},async getPlugin(e){return await(await n.dashboardClient()).getPlugin(new OFu(e),{headers:Vb(Yr())})}}}',
    ].join('\n'),
    []
  );

  assert.match(
    translated,
    /const t=\[\.\.\.\(await n\.listMarketplacePlugins\(\{\}\)\)\.plugins\]\.map\(l2\);/
  );
  assert.doesNotMatch(translated, /__cursorZhTranslateMarketplacePlugins/);
  assert.doesNotMatch(translated, /__cursorZhTranslateMarketplaceResponse/);
});
