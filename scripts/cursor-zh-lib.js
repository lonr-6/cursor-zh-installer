const LEGACY_MAPPING_PATTERN =
  /const translationMappings = (\[.*?\]); \/\/ don't modify string/s;

function createMapping(originalText, changeText, extra = {}) {
  return {
    originalText,
    changeText,
    searchType: 'exact',
    ...extra,
  };
}

function createExactMapping(originalText, changeText, extra = {}) {
  return createMapping(originalText, changeText, {
    ...extra,
    searchType: 'exact',
  });
}

function createNormalizedExactMapping(originalText, changeText, extra = {}) {
  return createMapping(originalText, changeText, {
    ...extra,
    searchType: 'normalizedExact',
  });
}

function createRegexMapping(originalText, changeText, extra = {}) {
  return createMapping(originalText, changeText, {
    ...extra,
    searchType: 'regex',
  });
}

function normalizeTextForComparison(text) {
  return String(text || '')
    .replace(/\u2026/g, '...')
    .replace(/\.{3,}/g, '...')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripJsonComments(source) {
  return source
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

function parseJsonc(source) {
  if (typeof source !== 'string' || source.trim() === '') {
    return {};
  }

  return JSON.parse(stripJsonComments(source));
}

function parseLegacyWorktreeMappings(source) {
  if (typeof source !== 'string' || source.length === 0) {
    return [];
  }

  const match = source.match(LEGACY_MAPPING_PATTERN);
  if (!match) {
    return [];
  }

  const parsed = new Function(`return (${match[1]})`)();
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      originalText: item.originalText,
      changeText: item.changeText,
      searchType: item.searchType || 'exact',
      ...(item.flags ? { flags: item.flags } : {}),
      ...(item.scopeSelectors ? { scopeSelectors: item.scopeSelectors } : {}),
      ...(item.scopeContainsText ? { scopeContainsText: item.scopeContainsText } : {}),
      ...(item.coverageHints ? { coverageHints: item.coverageHints } : {}),
    }));
}

function mappingKey(mapping) {
  return [
    mapping.originalText || '',
    mapping.searchType || 'exact',
    mapping.flags || '',
    Array.isArray(mapping.scopeSelectors) ? mapping.scopeSelectors.join('|') : '',
    Array.isArray(mapping.scopeContainsText) ? mapping.scopeContainsText.join('|') : '',
  ].join('::');
}

function mergeMappings(baseMappings = [], overlayMappings = []) {
  const merged = new Map();

  for (const mapping of baseMappings) {
    merged.set(mappingKey(mapping), { ...mapping });
  }

  for (const mapping of overlayMappings) {
    merged.set(mappingKey(mapping), { ...mapping });
  }

  return Array.from(merged.values());
}

function parseVersionParts(version) {
  const [major = '0', minor = '0', patch = '0'] = String(version)
    .split('.')
    .map((part) => part.replace(/[^\d].*$/, ''));

  return [Number(major), Number(minor), Number(patch)];
}

function compareLanguagePackVersion(languagePackVersion, vscodeVersion) {
  const [lpMajor, lpMinor] = parseVersionParts(languagePackVersion);
  const [vsMajor, vsMinor] = parseVersionParts(vscodeVersion);

  if (lpMajor === vsMajor && lpMinor === vsMinor) {
    return { compatible: true, reason: 'major-minor-match' };
  }

  return { compatible: false, reason: 'major-minor-mismatch' };
}

function withLocaleSetting(config, locale) {
  return {
    ...(config || {}),
    locale,
  };
}

function defaultCursorWinCommonMappings() {
  return [
    createExactMapping('Back', '返回'),
    createExactMapping('General', '常规'),
    createExactMapping('Appearance', '外观'),
    createExactMapping('Plan & Usage', '套餐与用量'),
    createExactMapping('Agents', '智能体'),
    createExactMapping('Models', '模型'),
    createExactMapping('Cloud Agents', '云端智能体'),
    createExactMapping('Plugins', '插件'),
    createExactMapping('Plugin MCP Servers', '插件 MCP 服务器'),
    createExactMapping('Rules, Skills, Subagents', '规则、技能、子智能体'),
    createExactMapping('Rules, Subagents, Commands', '规则、子智能体、命令'),
    createExactMapping('Rules & Commands', '规则与命令'),
    createExactMapping('Skills', '技能'),
    createExactMapping('Loading Skills...', '正在加载技能...'),
    createExactMapping('Loading skills...', '正在加载技能...'),
    createExactMapping('Could Not Load Skills', '无法加载技能'),
    createExactMapping('No Skills Yet', '暂无技能'),
    createExactMapping('No skills available', '暂无可用技能'),
    createExactMapping('Delete Skill', '删除技能'),
    createExactMapping('Add skills, MCPs and more', '添加技能、MCP 等'),
    createExactMapping('Tools & MCPs', '工具与 MCP'),
    createExactMapping('MCPs', 'MCP'),
    createExactMapping('MCP Servers', 'MCP 服务器'),
    createExactMapping('No MCP servers', '暂无 MCP 服务器'),
    createExactMapping('Connect', '连接'),
    createExactMapping('No servers match your search', '没有服务器匹配你的搜索'),
    createExactMapping('No MCP servers available', '暂无可用 MCP 服务器'),
    createExactMapping('Open MCP Settings', '打开 MCP 设置'),
    createExactMapping('New MCP Configuration', '新建 MCP 配置'),
    createExactMapping(
      'Creates a new MCP configuration with example servers',
      '使用示例服务器创建新的 MCP 配置'
    ),
    createExactMapping('Installed MCP Servers', '已安装的 MCP 服务器'),
    createExactMapping('No MCP Tools', '暂无 MCP 工具'),
    createExactMapping('Cloud MCP Servers', '云端 MCP 服务器'),
    createExactMapping('Sign In to View Cloud MCP Servers', '登录以查看云端 MCP 服务器'),
    createExactMapping('Could Not Load Cloud MCP Servers', '无法加载云端 MCP 服务器'),
    createExactMapping('User MCP Servers', '用户 MCP 服务器'),
    createExactMapping('No User MCP Servers', '暂无用户 MCP 服务器'),
    createExactMapping('Team MCP Servers', '团队 MCP 服务器'),
    createExactMapping('No Team MCP Servers', '暂无团队 MCP 服务器'),
    createExactMapping('Could Not Load Workspace MCP Servers', '无法加载工作区 MCP 服务器'),
    createExactMapping('No User MCP Tools', '暂无用户 MCP 工具'),
    createExactMapping('Team', '团队'),
    createExactMapping('User', '用户'),
    createExactMapping('Workspace', '工作区'),
    createExactMapping('Extensions', '扩展'),
    createExactMapping('Errored', '出错'),
    createExactMapping('Remove local plugin', '移除本地插件'),
    createExactMapping('Plugins give your agents important context', '插件能为你的智能体提供重要上下文'),
    createExactMapping(
      'Provide domain-specific knowledge and workflows for the agent',
      '为智能体提供特定领域的知识和工作流'
    ),
    createExactMapping(
      'Include third-party Plugins, Skills, and other configs',
      '包含第三方插件、技能和其他配置'
    ),
    createExactMapping(
      'Automatically import agent configs from other tools',
      '自动从其他工具导入智能体配置'
    ),
    createExactMapping('Loading plugins...', '正在加载插件...'),
    createExactMapping('Add Plugin', '添加插件'),
    createExactMapping('Remove Plugin', '移除插件'),
    createExactMapping('Search the marketplace', '搜索市场'),
    createExactMapping('No result', '无结果'),
    createExactMapping('Try changing your search query', '试试更换搜索关键词'),
    createExactMapping('Import Marketplace...', '导入市场...'),
    createExactMapping('Browse Marketplace', '浏览市场'),
    createExactMapping('Manage plugins', '管理插件'),
    createExactMapping('Featured', '精选'),
    createExactMapping('Infrastructure', '基础设施'),
    createExactMapping('Data & Analytics', '数据与分析'),
    createExactMapping('Productivity', '效率工具'),
    createExactMapping('Payments', '支付'),
    createExactMapping('Agent Orchestration', '智能体编排'),
    createExactMapping('All Plugins', '全部插件'),
    createExactMapping('Documentation', '文档'),
    createExactMapping('Added', '已添加'),
    createExactMapping('Add', '添加'),
    createExactMapping('Start Building', '开始构建'),
    createExactMapping('Continue', '继续'),
    createExactMapping('Skip', '跳过'),
    createExactMapping('Add agents, context, tools', '添加智能体、上下文和工具'),
    createExactMapping('Add agents, context, tools...', '添加智能体、上下文和工具...'),
    createExactMapping('Image', '图片'),
    createExactMapping('Loading...', '正在加载...'),
    createExactMapping('No results found', '未找到结果'),
    createExactMapping('Hooks', '钩子'),
    createExactMapping('Indexing', '索引'),
    createExactMapping('Indexing & Docs', '索引与文档'),
    createExactMapping('Automations', '自动化'),
    createExactMapping('Beta', '测试版'),
    createExactMapping('Network', '网络'),
    createExactMapping('Cursor Account', 'Cursor 账户'),
    createExactMapping('Manage your account and billing', '管理你的账户和计费'),
    createExactMapping('Notifications', '通知'),
    createExactMapping('System Notifications', '系统通知'),
    createExactMapping(
      'Show system notifications when Agent completes or needs attention',
      '在智能体完成任务或需要你处理时显示系统通知'
    ),
    createExactMapping('Warning Notifications', '警告通知'),
    createExactMapping('Show warning-level in-app toasts', '显示应用内警告级提示'),
    createExactMapping('System Tray Icon', '系统托盘图标'),
    createExactMapping('Show Cursor in system tray', '在系统托盘中显示 Cursor'),
    createExactMapping('Menu Bar Icon', '菜单栏图标'),
    createExactMapping('Show Cursor in menu bar', '在菜单栏中显示 Cursor'),
    createExactMapping('Privacy', '隐私'),
    createExactMapping('Hide Email Address', '隐藏邮箱地址'),
    createExactMapping(
      'Partially mask your email address in the Cursor user interface',
      '在 Cursor 界面中部分隐藏你的邮箱地址'
    ),
    createExactMapping('Data Sharing Enabled', '已启用数据共享'),
    createExactMapping('Share Data', '共享数据'),
    createExactMapping('Improve Cursor for everyone', '帮助改进 Cursor'),
    createExactMapping(
      'Your codebase, prompts, edits and other usage data will be stored and trained on by Cursor to improve the product.',
      '你的代码库、提示词、编辑内容和其他使用数据会被 Cursor 存储并用于训练，以改进产品。'
    ),
    createExactMapping(
      'Your prompts, edits and other usage data will be stored and trained on by Cursor to improve the product.',
      '你的提示词、编辑内容和其他使用数据会被 Cursor 存储并用于训练，以改进产品。'
    ),
    createExactMapping(
      '. Prompts and limited telemetry may also be shared with model providers when you explicitly select their models',
      '。当你明确选择某个模型时，提示词和少量遥测数据也可能会共享给对应的模型提供方'
    ),
    createExactMapping('Controlled by Admin, cannot change', '由管理员控制，无法更改'),
    createExactMapping('Privacy Mode', '隐私模式'),
    createExactMapping(
      'No training. Code may be stored for Background Agent and other features.',
      '不用于训练。代码可能会因后台 Agent 和其他功能而被存储。'
    ),
    createExactMapping('Data Sharing is paused for your first day of usage.', '数据共享在你使用的第一天会暂停。'),
    createExactMapping('Sharing will activate in', '共享将在'),
    createExactMapping('hour', '小时'),
    createExactMapping('Share Now', '立即共享'),
    createExactMapping('Switch to Privacy Mode', '切换到隐私模式'),
    createExactMapping('Privacy Mode (Legacy)', '隐私模式（旧版）'),
    createExactMapping(
      'No training and no storage. Background Agent and other features that require code storage will be disabled.',
      '不训练也不存储。后台 Agent 和其他需要存储代码的功能将被禁用。'
    ),
    createExactMapping('Theme', '主题'),
    createExactMapping(
      'Choose between light, dark, or high contrast themes',
      '在浅色、深色和高对比主题之间选择'
    ),
    createExactMapping('Colors', '颜色'),
    createExactMapping('Reduce Transparency', '减少透明效果'),
    createExactMapping(
      'Replace translucent surfaces with opaque backgrounds',
      '用不透明背景替代半透明界面'
    ),
    createExactMapping('Typography', '字体排版'),
    createExactMapping('Light Theme', '浅色主题'),
    createExactMapping('Dark Theme', '深色主题'),
    createExactMapping('System Theme', '跟随系统主题'),
    createExactMapping('UI Font Size', '界面字体大小'),
    createExactMapping('Font size for the Cursor user interface', 'Cursor 界面的字体大小'),
    createExactMapping('Code Font Size', '代码字体大小'),
    createExactMapping('Font size for code editors and diffs', '代码编辑器和差异视图的字体大小'),
    createExactMapping('UI Font Family', '界面字体'),
    createExactMapping('Override the Cursor user interface typeface', '覆盖 Cursor 界面字体'),
    createExactMapping('System font', '系统字体'),
    createExactMapping('Code Font Family', '代码字体'),
    createExactMapping('Override the font for code editors and diffs', '覆盖代码编辑器和差异视图字体'),
    createExactMapping('System monospace', '系统等宽字体'),
    createExactMapping('Max Tab Count', '最大标签页数量'),
    createExactMapping('Limit how many chat tabs can be open at once', '限制可同时打开的对话标签页数量'),
    createExactMapping('Usage Summary', '用量摘要'),
    createExactMapping(
      'When to show the usage summary at the bottom of the chat pane',
      '何时在对话面板底部显示用量摘要'
    ),
    createExactMapping('Toolbar on Selection', '选中时显示工具栏'),
    createExactMapping(
      'Show Add to Chat & Quick Edit buttons when selecting code',
      '选中代码时显示“添加到对话”和“快速编辑”按钮'
    ),
    createExactMapping('Themed Diff Backgrounds', '主题化差异背景'),
    createExactMapping(
      'Use themed background colors for inline code diffs',
      '为行内代码差异使用主题背景色'
    ),
    createExactMapping('Auto-hide editor when empty', '编辑器为空时自动隐藏'),
    createExactMapping(
      'When all editors are closed, hide the editor area and maximize chat',
      '关闭所有编辑器后，隐藏编辑器区域并最大化对话区'
    ),
    createExactMapping('Open chat as editor tabs', '将对话作为编辑器标签页打开'),
    createExactMapping('Browser Tab', '浏览器标签页'),
    createExactMapping('Show Localhost Links in Browser', '在浏览器中显示 Localhost 链接'),
    createExactMapping(
      'Automatically open localhost links in the Browser Tab',
      '自动在浏览器标签页中打开 localhost 链接'
    ),
    createExactMapping('Changes Sidebar', '变更侧边栏'),
    createExactMapping('Show Sidebar', '显示侧边栏'),
    createExactMapping('Customize Sidebar', '自定义侧边栏'),
    createExactMapping('Hide Sidebar', '隐藏侧边栏'),
    createExactMapping('Resize sidebar', '调整侧边栏大小'),
    createExactMapping('Resize changes sidebar', '调整变更侧边栏大小'),
    createExactMapping('Agent Layout', '智能体布局'),
    createExactMapping('Focus on Agent chats', '聚焦智能体对话'),
    createExactMapping('Chat Messages', '对话消息'),
    createExactMapping('New Chat', '新建对话'),
    createExactMapping('Start New Chat', '开始新对话'),
    createExactMapping('Replace Chat', '替换对话'),
    createExactMapping('Past Chats', '历史对话'),
    createExactMapping('Send to Chat', '发送到对话'),
    createExactMapping('Add to Chat', '添加到对话'),
    createExactMapping('Fork Chat', '分叉对话'),
    createExactMapping('Open in New Tab', '在新标签页中打开'),
    createExactMapping('Delete chat', '删除对话'),
    createExactMapping('Rename Chat', '重命名对话'),
    createExactMapping('Close Chat', '关闭对话'),
    createExactMapping('Close Other Chats', '关闭其他对话'),
    createExactMapping('Archive Prior Chats', '归档旧对话'),
    createExactMapping('New project', '新建项目'),
    createExactMapping('Open project', '打开项目'),
    createExactMapping('Recent projects', '最近项目'),
    createExactMapping('View all', '查看全部'),
    createExactMapping('Try a new window for running parallel agents', '试试新开一个窗口运行并行智能体'),
    createExactMapping('Clone repo', '克隆仓库'),
    createExactMapping('Connect via SSH', '通过 SSH 连接'),
    createExactMapping('New Window', '新建窗口'),
    createExactMapping('Open Folder...', '打开文件夹...'),
    createExactMapping('Open Workspace from File...', '从文件打开工作区...'),
    createExactMapping('Open Recent...', '打开最近使用...'),
    createExactMapping('Add Folder to Workspace...', '将文件夹添加到工作区...'),
    createExactMapping('Add files, folders, docs...', '添加文件、文件夹、文档...'),
    createExactMapping('No files found', '未找到文件'),
    createExactMapping('No matches found', '未找到匹配项'),
    createExactMapping('No messages yet', '还没有消息'),
    createExactMapping('Show Chat History', '显示聊天记录'),
    createExactMapping('Try Again', '重试'),
    createExactMapping('Open in New Window', '在新窗口中打开'),
    createExactMapping('Waiting to be applied', '等待应用'),
    createExactMapping('Listing resources', '正在列出资源'),
    createExactMapping('No MCP resources available', '没有可用的 MCP 资源'),
    createExactMapping('Error loading plugin', '加载插件失败'),
    createExactMapping('Copy error details', '复制错误详情'),
    createExactMapping('View Details', '查看详情'),
    createExactMapping('Try in Chat', '在对话中试用'),
    createExactMapping('Open in Chat', '在对话中打开'),
    createExactMapping('Remove from Cursor', '从 Cursor 中移除'),
    createExactMapping(
      'Enter a GitHub repository URL containing a plugin marketplace',
      '输入一个包含插件市场的 GitHub 仓库 URL'
    ),
    createExactMapping('GitHub Repository URL', 'GitHub 仓库 URL'),
    createExactMapping('Please enter a GitHub URL', '请输入 GitHub URL'),
    createExactMapping('Import from GitHub', '从 GitHub 导入'),
    createExactMapping('Failed to import from GitHub', '从 GitHub 导入失败'),
    createExactMapping(
      'This marketplace has already been imported. The plugins should already be available.',
      '该市场已导入，相关插件应该已经可用'
    ),
    createExactMapping(
      'Only extensions that are available in the Cursor Marketplace can be imported.',
      '只有 Cursor 插件市场中可用的扩展才能被导入'
    ),
    createExactMapping('Try a different search term or browse by category', '试试其他搜索词，或按分类浏览'),
    createExactMapping('Suggested', '推荐'),
    createExactMapping('Imported', '已导入'),
    createExactMapping('Local', '本地'),
    createExactMapping('Cancel', '取消'),
    createExactMapping('Close', '关闭'),
    createExactMapping('Import', '导入'),
    createExactMapping('Importing...', '正在导入...'),
    createExactMapping('Verified by Cursor', '由 Cursor 验证'),
    createExactMapping('More Options', '更多选项'),
    createExactMapping('Open', '打开'),
    createExactMapping('Log Out', '退出登录'),
    createExactMapping('New Agent', '\u65b0\u5efa\u667a\u80fd\u4f53'),
    createExactMapping('Marketplace', '\u5e02\u573a'),
    createExactMapping('Home', '\u9996\u9875'),
    createExactMapping('Open Workspace', '\u6253\u5f00\u5de5\u4f5c\u533a'),
    createExactMapping(
      'Ask questions without making changes...',
      '\u63d0\u95ee\u4f46\u4e0d\u4fee\u6539\u5185\u5bb9...'
    ),
    createExactMapping('Plan New Idea', '\u89c4\u5212\u65b0\u60f3\u6cd5'),
    createExactMapping('Ask', '\u63d0\u95ee'),
    createExactMapping('Open Folder', '\u6253\u5f00\u6587\u4ef6\u5939'),
    createExactMapping('Open File', '\u6253\u5f00\u6587\u4ef6'),
    createExactMapping('Open File...', '\u6253\u5f00\u6587\u4ef6...'),
    createExactMapping('Search files', '\u641c\u7d22\u6587\u4ef6'),
    createExactMapping('Add to Team', '\u6dfb\u52a0\u5230\u56e2\u961f'),
    createExactMapping('Show Less', '\u663e\u793a\u66f4\u5c11'),
    createExactMapping('Sign Up', '\u6ce8\u518c'),
    createExactMapping('Log In', '\u767b\u5f55'),
    createExactMapping('More Themes', '\u66f4\u591a\u4e3b\u9898'),
    createExactMapping('Preview', '\u9884\u89c8'),
    createExactMapping('Save to Workspace', '\u4fdd\u5b58\u5230\u5de5\u4f5c\u533a'),
    createExactMapping('Skip For Now', '\u6682\u65f6\u8df3\u8fc7'),
    createExactMapping('Skip this step', '\u8df3\u8fc7\u8fd9\u4e00\u6b65'),
    createExactMapping(
      'The best way to code with AI',
      '\u7528 AI \u7f16\u7801\u7684\u6700\u4f73\u65b9\u5f0f'
    ),
    createExactMapping('Add for Myself', '\u4e3a\u6211\u6dfb\u52a0'),
    createExactMapping('Add to Project', '\u6dfb\u52a0\u5230\u9879\u76ee'),
    createExactMapping('Removing...', '\u6b63\u5728\u79fb\u9664...'),
    createExactMapping('Installing...', '\u6b63\u5728\u5b89\u88c5...'),
    createExactMapping('Show More', '\u663e\u793a\u66f4\u591a'),
    createExactMapping('More actions', '\u66f4\u591a\u64cd\u4f5c'),
    createExactMapping('Collapse All', '\u5168\u90e8\u6298\u53e0'),
    createExactMapping('Expand All', '\u5168\u90e8\u5c55\u5f00'),
    createExactMapping(
      'Drag to adjust opacity',
      '\u62d6\u52a8\u4ee5\u8c03\u6574\u4e0d\u900f\u660e\u5ea6'
    ),
    createExactMapping(
      'Drag to adjust stroke weight',
      '\u62d6\u52a8\u4ee5\u8c03\u6574\u63cf\u8fb9\u7c97\u7ec6'
    ),
    createExactMapping(
      'Browser view not found',
      '\u672a\u627e\u5230\u6d4f\u89c8\u5668\u89c6\u56fe'
    ),
    createExactMapping('Unknown error', '\u672a\u77e5\u9519\u8bef'),
    createExactMapping('Copy Request ID', '\u590d\u5236\u8bf7\u6c42 ID'),
    createExactMapping(
      'Open in Prompt Quality',
      '\u5728 Prompt Quality \u4e2d\u6253\u5f00'
    ),
    createExactMapping('File', '文件'),
    createExactMapping('Edit', '\u7f16\u8f91'),
    createExactMapping('View', '视图'),
    createExactMapping('Window', '\u7a97\u53e3'),
    createExactMapping('Help', '帮助'),
    createExactMapping('Show Panel', '显示面板'),
    createExactMapping('Subagents', '子智能体'),
    createExactMapping('Show all (<!> more)', '显示全部（还有 <!> 项）'),
    createExactMapping('Show less', '收起'),
    createExactMapping('Hue', '色相'),
    createExactMapping('Choose a tint color', '选择强调色'),
    createExactMapping('Intensity', '强度'),
    createExactMapping('Control how strongly the tint is applied', '控制强调色应用强度'),
    createExactMapping('Reset to default font size', '恢复默认字体大小'),
    createExactMapping('Decrease font size', '减小字体大小'),
    createExactMapping('Increase font size', '增大字体大小'),
    createExactMapping('MCP Servers', 'MCP 服务器'),
    createExactMapping('Browser Automation', '浏览器自动化'),
    createExactMapping('Browser automation disabled', '浏览器自动化已关闭'),
    createExactMapping(
      'Add a custom MCP tool in your user MCP config.',
      '在你的用户 MCP 配置中添加自定义 MCP 工具。'
    ),
    createExactMapping('Add Custom MCP', '添加自定义 MCP'),
    createExactMapping('Configured in the dashboard', '已在控制台中配置'),
    createExactMapping(
      'Configure MCP servers in the dashboard to make them available in Cursor on desktop and in the cloud.',
      '在控制台中配置 MCP 服务器，使其可在桌面端和云端的 Cursor 中使用。'
    ),
    createExactMapping('Configure Team MCP Servers', '配置团队 MCP 服务器'),
    createExactMapping('Required Domains', '必需域名'),
    createExactMapping('Copy Domains', '复制域名'),
    createExactMapping('Extension RPC Tracer', '扩展 RPC 跟踪器'),
  ];
}

function defaultOverlayMappings() {
  return [
    createExactMapping('Agents Window', '智能体窗口'),
    createExactMapping('Open Editor Window', '打开编辑器窗口'),
    createExactMapping('Design Mode', '设计模式'),
    createExactMapping('Manual Mode', '手动模式'),
    createExactMapping('Agent Mode', '智能体模式'),
    createExactMapping('Open in Agent', '在智能体中打开'),
    createExactMapping('Background Agent', '后台 Agent'),
    createExactMapping('Update Access', '更新访问权限'),
  ];
}

function defaultCursorWinDynamicMappings() {
  return [
    createNormalizedExactMapping('Sign In', '登录'),
    createNormalizedExactMapping('Learn more', '了解更多'),
    createNormalizedExactMapping('No result', '无结果'),
    createNormalizedExactMapping('No results', '无结果'),
    createNormalizedExactMapping('More Options', '更多选项'),
    createNormalizedExactMapping('More options', '更多选项'),
    createExactMapping('Browser Mode', '浏览器模式'),
    createRegexMapping('^Browser Tab:\\s*(.+)$', '浏览器标签页：$1', {
      flags: 'i',
      coverageHints: ['Browser Tab:'],
    }),
    createRegexMapping('^View all\\s*\\((.+)\\)$', '查看全部（$1）', {
      flags: 'i',
      coverageHints: ['View all ('],
    }),
    createRegexMapping('^Something went wrong:\\s*(.+)$', '出错了：$1', {
      flags: 'i',
      coverageHints: ['Something went wrong:'],
    }),
    createRegexMapping('^Create\\s+/(.+)\\s+skill$', '创建 /$1 技能', {
      flags: 'i',
      coverageHints: ['Create /'],
    }),
    createNormalizedExactMapping('System', '跟随系统', {
      scopeContainsText: [
        'Theme',
        'High contrast',
        'Light',
        'Dark',
        'Hue',
        'Intensity',
        '主题',
        '色相',
        '强度',
        '界面字体大小',
      ],
    }),
    createNormalizedExactMapping('Light', '浅色', {
      scopeContainsText: ['Theme', 'High contrast', 'System', 'Dark'],
    }),
    createNormalizedExactMapping('Dark', '深色', {
      scopeContainsText: ['Theme', 'High contrast', 'System', 'Light'],
    }),
    createNormalizedExactMapping('High contrast', '高对比度', {
      scopeContainsText: ['Theme', 'System', 'Light', 'Dark'],
    }),
    createNormalizedExactMapping('Tools', '工具', {
      scopeContainsText: ['MCP Servers', 'Browser Automation', 'Localhost', 'Cloud'],
    }),
    createNormalizedExactMapping('Cloud', '云端', {
      scopeContainsText: ['MCP Servers', 'Configured in the dashboard', 'Tools'],
    }),
    createNormalizedExactMapping('Browser', '浏览器', {
      scopeContainsText: [
        'Browser Mode',
        'Show Localhost Links in Browser',
        'Browser Automation',
        'MCP Servers',
      ],
    }),
    createNormalizedExactMapping('Off', '关闭', {
      scopeContainsText: [
        'Browser Mode',
        'Browser Tab',
        'Browser Automation',
        'Localhost',
        '浏览器自动化',
        '浏览器标签页',
        'Localhost 链接',
      ],
    }),
    createNormalizedExactMapping('Manage', '管理', {
      scopeContainsText: ['Configured in the dashboard', 'Team MCP Servers'],
    }),
    createNormalizedExactMapping('Default', '默认', {
      scopeContainsText: ['更新访问权限', 'Extension RPC Tracer', 'Development'],
    }),
    createNormalizedExactMapping('Development', '开发版', {
      scopeContainsText: ['更新访问权限', 'Extension RPC Tracer', 'Default'],
    }),
  ];
}

function cursorWinCoverageTargets() {
  return defaultCursorWinCommonMappings().map((item) => item.originalText);
}

function translateTextWithMappings(text, mappings = []) {
  if (typeof text !== 'string' || text.length === 0) {
    return text;
  }

  let current = text;
  for (const entry of mappings) {
    if (!entry || !entry.originalText) {
      continue;
    }

    if (entry.searchType === 'exact') {
      if (current.trim() === entry.originalText) {
        current = entry.changeText;
      }
    } else if (entry.searchType === 'partial') {
      current = current.split(entry.originalText).join(entry.changeText);
    } else if (entry.searchType === 'regex') {
      const regex = new RegExp(entry.originalText, entry.flags || 'g');
      current = current.replace(regex, entry.changeText);
    }
  }

  return current;
}

function analyzeCursorWinCoverage({ workbenchSource = '', mappings = [], targets = [] }) {
  const bundleTargets = targets.filter((target) => workbenchSource.includes(target));
  const mappedTargets = bundleTargets.filter(
    (target) => translateTextWithMappings(target, mappings) !== target
  );
  const missingTargets = bundleTargets.filter(
    (target) => !mappedTargets.includes(target)
  );

  return {
    totalTargetCount: targets.length,
    bundleTargetCount: bundleTargets.length,
    mappedTargetCount: mappedTargets.length,
    missingTargets,
  };
}

function serializeMappings(mappings) {
  return JSON.stringify(mappings, null, 2);
}

function buildTranslatedWorkbenchBundle({ workbenchSource, mappings, metadata }) {
  const safeMetadata = metadata || {};
  const runtimeHeader = [
    '/* Cursor ZH generated runtime: do not edit generated file directly. */',
    '(function () {',
    `  const translationMetadata = ${JSON.stringify(safeMetadata)};`,
    `  const translationMappings = ${serializeMappings(mappings)};`,
    '  class TextTranslator {',
    '    constructor(entries) {',
    '      this.entries = entries;',
    '    }',
    '    translateText(text) {',
    '      if (typeof text !== "string" || text.length === 0) return text;',
    '      let current = text;',
    '      for (const entry of this.entries) {',
    '        if (!entry || !entry.originalText) continue;',
    '        if (entry.searchType === "exact") {',
    '          if (current.trim() === entry.originalText) current = entry.changeText;',
    '        } else if (entry.searchType === "partial") {',
    '          current = current.split(entry.originalText).join(entry.changeText);',
    '        } else if (entry.searchType === "regex") {',
    '          const regex = new RegExp(entry.originalText, entry.flags || "g");',
    '          current = current.replace(regex, entry.changeText);',
    '        }',
    '      }',
    '      return current;',
    '    }',
    '    translateNode(node) {',
    '      if (!node || node.nodeType !== Node.TEXT_NODE) return;',
    '      const translated = this.translateText(node.textContent);',
    '      if (translated !== node.textContent) node.textContent = translated;',
    '    }',
    '    translateAttributes(element) {',
    '      if (!element || element.nodeType !== Node.ELEMENT_NODE) return;',
    '      for (const attr of ["title", "aria-label", "aria-description", "placeholder"]) {',
    '        const value = element.getAttribute(attr);',
    '        if (!value) continue;',
    '        const translated = this.translateText(value);',
    '        if (translated !== value) element.setAttribute(attr, translated);',
    '      }',
    '    }',
    '    translateTree(root) {',
    '      if (!root) return;',
    '      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);',
    '      let current;',
    '      while ((current = walker.nextNode())) this.translateNode(current);',
    '      if (root.querySelectorAll) {',
    '        root.querySelectorAll("*").forEach((element) => this.translateAttributes(element));',
    '      }',
    '    }',
    '    install() {',
    '      const run = () => this.translateTree(document.body || document.documentElement);',
    '      if (document.readyState === "loading") {',
    '        document.addEventListener("DOMContentLoaded", run, { once: true });',
    '      } else {',
    '        run();',
    '      }',
    '      const observer = new MutationObserver((mutations) => {',
    '        for (const mutation of mutations) {',
    '          mutation.addedNodes.forEach((node) => {',
    '            if (node.nodeType === Node.TEXT_NODE) {',
    '              this.translateNode(node);',
    '            } else if (node.nodeType === Node.ELEMENT_NODE) {',
    '              this.translateAttributes(node);',
    '              this.translateTree(node);',
    '            }',
    '          });',
    '          if (mutation.type === "characterData") {',
    '            this.translateNode(mutation.target);',
    '          }',
    '          if (mutation.type === "attributes" && mutation.target) {',
    '            this.translateAttributes(mutation.target);',
    '          }',
    '        }',
    '      });',
    '      const startObserver = () => observer.observe(document.documentElement, {',
    '        subtree: true,',
    '        childList: true,',
    '        characterData: true,',
    '        attributes: true,',
    '        attributeFilter: ["title", "aria-label", "aria-description", "placeholder"]',
    '      });',
    '      if (document.documentElement) startObserver();',
    '      else document.addEventListener("DOMContentLoaded", startObserver, { once: true });',
    '      window.__cursorZhMetadata = translationMetadata;',
    '    }',
    '  }',
    '  new TextTranslator(translationMappings).install();',
    '})();',
    '',
  ].join('\n');

  const translatedSource = applyStaticSourceTranslations(workbenchSource, mappings);
  return `${runtimeHeader}${translatedSource}`;
}

function defaultCursorWinDynamicMappings() {
  return [
    createNormalizedExactMapping('Sign In', '\u767b\u5f55'),
    createExactMapping('Sign in', '\u767b\u5f55'),
    createNormalizedExactMapping('Learn more', '\u4e86\u89e3\u66f4\u591a'),
    createExactMapping('Learn More', '\u4e86\u89e3\u66f4\u591a'),
    createNormalizedExactMapping('No result', '\u65e0\u7ed3\u679c'),
    createNormalizedExactMapping('No results', '\u65e0\u7ed3\u679c'),
    createNormalizedExactMapping('More Options', '\u66f4\u591a\u9009\u9879'),
    createNormalizedExactMapping('More options', '\u66f4\u591a\u9009\u9879'),
    createNormalizedExactMapping('available for download', '\u53ef\u4f9b\u4e0b\u8f7d'),
    createExactMapping('Browser Mode', '\u6d4f\u89c8\u5668\u6a21\u5f0f'),
    createRegexMapping('^Browser Tab:\\s*(.+)$', '\u6d4f\u89c8\u5668\u6807\u7b7e\u9875\uff1a$1', {
      flags: 'i',
      coverageHints: ['Browser Tab:'],
    }),
    createRegexMapping('^View all\\s*\\((.+)\\)$', '\u67e5\u770b\u5168\u90e8\uff08$1\uff09', {
      flags: 'i',
      coverageHints: ['View all ('],
    }),
    createRegexMapping('^Something went wrong:\\s*(.+)$', '\u51fa\u9519\u4e86\uff1a$1', {
      flags: 'i',
      coverageHints: ['Something went wrong:'],
    }),
    createRegexMapping('^Create\\s+/(.+)\\s+skill$', '\u521b\u5efa /$1 \u6280\u80fd', {
      flags: 'i',
      coverageHints: ['Create /'],
    }),
    createNormalizedExactMapping('System', '\u8ddf\u968f\u7cfb\u7edf', {
      scopeContainsText: ['Theme', 'High contrast', 'Light', 'Dark'],
    }),
    createNormalizedExactMapping('Light', '\u6d45\u8272', {
      scopeContainsText: ['Theme', 'High contrast', 'System', 'Dark'],
    }),
    createNormalizedExactMapping('Dark', '\u6df1\u8272', {
      scopeContainsText: ['Theme', 'High contrast', 'System', 'Light'],
    }),
    createNormalizedExactMapping('High contrast', '\u9ad8\u5bf9\u6bd4\u5ea6', {
      scopeContainsText: ['Theme', 'System', 'Light', 'Dark'],
    }),
    createNormalizedExactMapping('Browser', '\u6d4f\u89c8\u5668', {
      scopeContainsText: ['Browser Mode', 'Show Localhost Links in Browser'],
    }),
    createNormalizedExactMapping('Off', '\u5173\u95ed', {
      scopeContainsText: ['Browser Mode', 'Browser Tab'],
    }),
    createNormalizedExactMapping('High', '\u9ad8\u7cbe\u5ea6', {
      scopeContainsText: ['GPT-', 'Ask'],
    }),
    createNormalizedExactMapping('Fast', '\u5feb\u901f', {
      scopeContainsText: ['GPT-', 'Ask'],
    }),
  ];
}

function scopeHintsMatch(scopeContainsText = [], scopeText = '') {
  if (!Array.isArray(scopeContainsText) || scopeContainsText.length === 0) {
    return true;
  }

  const normalizedScopeText = normalizeTextForComparison(scopeText);
  if (!normalizedScopeText) {
    return false;
  }

  return scopeContainsText.some((hint) =>
    normalizedScopeText.includes(normalizeTextForComparison(hint))
  );
}

function mappingMatchesScope(entry, options = {}) {
  const hasScopeSelectors =
    Array.isArray(entry?.scopeSelectors) && entry.scopeSelectors.length > 0;
  const hasScopeHints =
    Array.isArray(entry?.scopeContainsText) && entry.scopeContainsText.length > 0;

  if (!hasScopeSelectors && !hasScopeHints) {
    return true;
  }

  if (options.scopeMatched === false) {
    return false;
  }

  if (options.scopeMatched === true) {
    return true;
  }

  return scopeHintsMatch(entry.scopeContainsText, options.scopeText || '');
}

function describeCoverageEntry(entry) {
  if (!entry) {
    return '';
  }

  if (Array.isArray(entry.coverageHints) && entry.coverageHints.length > 0) {
    return entry.coverageHints[0];
  }

  return entry.originalText || '';
}

function entryAppearsInSource(entry, workbenchSource = '') {
  const haystack = normalizeTextForComparison(workbenchSource);
  const hints =
    Array.isArray(entry?.coverageHints) && entry.coverageHints.length > 0
      ? entry.coverageHints
      : [entry?.originalText];

  return hints.some((hint) => haystack.includes(normalizeTextForComparison(hint)));
}

function translateTextWithMappings(text, mappings = [], options = {}) {
  if (typeof text !== 'string' || text.length === 0) {
    return text;
  }

  let current = text;
  for (const entry of mappings) {
    if (!entry || !entry.originalText) {
      continue;
    }

    if (!mappingMatchesScope(entry, options)) {
      continue;
    }

    if (entry.searchType === 'exact') {
      if (current.trim() === entry.originalText) {
        current = entry.changeText;
      }
    } else if (entry.searchType === 'normalizedExact') {
      if (
        normalizeTextForComparison(current) ===
        normalizeTextForComparison(entry.originalText)
      ) {
        current = entry.changeText;
      }
    } else if (entry.searchType === 'partial') {
      current = current.split(entry.originalText).join(entry.changeText);
    } else if (entry.searchType === 'regex') {
      const regex = new RegExp(entry.originalText, entry.flags || 'g');
      current = current.replace(regex, entry.changeText);
    }
  }

  return current;
}

function analyzeDynamicRuleCoverage({ workbenchSource = '', mappings = [], targets = [] }) {
  const mappingIndex = new Map(mappings.map((entry) => [mappingKey(entry), entry]));
  const bundleRules = targets.filter((entry) => entryAppearsInSource(entry, workbenchSource));
  const mappedRules = bundleRules.filter((entry) => {
    const activeEntry = mappingIndex.get(mappingKey(entry));
    if (!activeEntry) {
      return false;
    }

    if (activeEntry.searchType === 'regex') {
      return true;
    }

    const sampleText = describeCoverageEntry(activeEntry);
    const scopeText = Array.isArray(activeEntry.scopeContainsText)
      ? activeEntry.scopeContainsText.join(' ')
      : '';

    return (
      translateTextWithMappings(sampleText, [activeEntry], {
        scopeMatched: true,
        scopeText,
      }) !== sampleText
    );
  });
  const missingRules = bundleRules
    .filter((entry) => !mappedRules.some((mapped) => mappingKey(mapped) === mappingKey(entry)))
    .map((entry) => describeCoverageEntry(entry));

  return {
    totalRuleCount: targets.length,
    bundleRuleCount: bundleRules.length,
    mappedRuleCount: mappedRules.length,
    missingRules,
  };
}

function escapeRegExp(source) {
  return String(source).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeForQuotedLiteral(text, quote) {
  let current = String(text).replace(/\\/g, '\\\\');
  if (quote === "'") {
    current = current.replace(/'/g, "\\'");
  } else if (quote === '"') {
    current = current.replace(/"/g, '\\"');
  } else if (quote === '`') {
    current = current.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  }
  return current;
}

function applyStaticSourceTranslations(workbenchSource, mappings = []) {
  let current = String(workbenchSource || '');
  const exactMappings = mappings
    .filter(
      (entry) =>
        entry &&
        entry.searchType === 'exact' &&
        typeof entry.originalText === 'string' &&
        entry.originalText.length > 0 &&
        typeof entry.changeText === 'string'
    )
    .sort((left, right) => right.originalText.length - left.originalText.length);

  for (const entry of exactMappings) {
    const escapedOriginal = escapeRegExp(entry.originalText);
    const literalPattern = new RegExp(`(['"\`])${escapedOriginal}\\1`, 'g');
    current = current.replace(literalPattern, (_match, quote) => {
      const translated = escapeForQuotedLiteral(entry.changeText, quote);
      return `${quote}${translated}${quote}`;
    });
  }

  const embeddedUiSourcePatches = [
    {
      from: 'Show all (<!> more)',
      to: '显示全部（还有 <!> 项）',
    },
    {
      from: 'Show less',
      to: '收起',
    },
  ];

  for (const patch of embeddedUiSourcePatches) {
    if (!current.includes(patch.from)) {
      continue;
    }
    current = current.split(patch.from).join(patch.to);
  }

  const marketplaceSourcePatches = [
    {
      from: 'const t=[...(await n.listMarketplacePlugins({})).plugins].map(l2);',
      to: 'const t=window.__cursorZhTranslateMarketplacePlugins?await window.__cursorZhTranslateMarketplacePlugins([...(await n.listMarketplacePlugins({})).plugins].map(l2)):[...(await n.listMarketplacePlugins({})).plugins].map(l2);',
    },
    {
      from: 'r=[...(await t.listMarketplacePlugins(new I_n({}),{headers:Vb(Yr())})).plugins].map(l2),',
      to: 'r=window.__cursorZhTranslateMarketplacePlugins?await window.__cursorZhTranslateMarketplacePlugins([...(await t.listMarketplacePlugins(new I_n({}),{headers:Vb(Yr())})).plugins].map(l2)):[...(await t.listMarketplacePlugins(new I_n({}),{headers:Vb(Yr())})).plugins].map(l2),',
    },
    {
      from: 'async l=>[...(await t.listMarketplacePlugins(new I_n({marketplaceId:l.id}),{headers:Vb(Yr())})).plugins].map(l2)',
      to: 'async l=>window.__cursorZhTranslateMarketplacePlugins?await window.__cursorZhTranslateMarketplacePlugins([...(await t.listMarketplacePlugins(new I_n({marketplaceId:l.id}),{headers:Vb(Yr())})).plugins].map(l2)):[...(await t.listMarketplacePlugins(new I_n({marketplaceId:l.id}),{headers:Vb(Yr())})).plugins].map(l2)',
    },
    {
      from: 'async listMarketplacePlugins(e){return await(await n.dashboardClient()).listMarketplacePlugins(new I_n(e),{headers:Vb(Yr())})},',
      to: 'async listMarketplacePlugins(e){const t=await(await n.dashboardClient()).listMarketplacePlugins(new I_n(e),{headers:Vb(Yr())});return window.__cursorZhTranslateMarketplaceResponse?await window.__cursorZhTranslateMarketplaceResponse(t):t},',
    },
    {
      from: 'async getPlugin(e){return await(await n.dashboardClient()).getPlugin(new OFu(e),{headers:Vb(Yr())})},',
      to: 'async getPlugin(e){const t=await(await n.dashboardClient()).getPlugin(new OFu(e),{headers:Vb(Yr())});return window.__cursorZhTranslateMarketplaceResponse?await window.__cursorZhTranslateMarketplaceResponse(t):t},',
    },
  ];

  for (const patch of marketplaceSourcePatches) {
    if (!current.includes(patch.from)) {
      continue;
    }
    current = current.split(patch.from).join(patch.to);
  }

  return current;
}

function buildTranslatedWorkbenchBundle({ workbenchSource, mappings, metadata }) {
  const safeMetadata = metadata || {};
  const runtimeHeader = [
    '/* Cursor ZH generated runtime: do not edit generated file directly. */',
    '(function () {',
    `  const translationMetadata = ${JSON.stringify(safeMetadata)};`,
    `  const translationMappings = ${serializeMappings(mappings)};`,
    '  class TextTranslator {',
    '    constructor(entries, config) {',
    '      this.entries = Array.isArray(entries) ? entries : [];',
    '      this.config = config || {};',
    '      this.marketplaceConfig = this.config.marketplaceRemoteTranslation || {};',
    '      this.skipSelector = "pre, code, .monaco-editor, .xterm, .cm-editor, .cm-content, .view-lines";',
    '      this.marketplaceCache = this.loadMarketplaceCache();',
    '      this.marketplaceInFlight = new Map();',
    '    }',
    '    normalizeText(text) {',
    '      return String(text || "")',
    '        .replace(/\\u2026/g, "...")',
    '        .replace(/\\.{3,}/g, "...")',
    '        .replace(/\\s+/g, " ")',
    '        .trim()',
    '        .toLowerCase();',
    '    }',
    '    containsCjk(text) {',
    '      return /[\\u3400-\\u9fff]/.test(String(text || ""));',
    '    }',
    '    shouldSkipElement(element) {',
    '      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;',
    '      try {',
    '        return Boolean(element.closest(this.skipSelector));',
    '      } catch {',
    '        return false;',
    '      }',
    '    }',
    '    matchesAnySelector(element, selectors) {',
    '      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;',
    '      if (!Array.isArray(selectors) || selectors.length === 0) return false;',
    '      return selectors.some((selector) => {',
    '        try {',
    '          return Boolean(element.matches(selector) || element.closest(selector));',
    '        } catch {',
    '          return false;',
    '        }',
    '      });',
    '    }',
    '    matchesScope(entry, element) {',
    '      const hasScopeSelectors = Array.isArray(entry.scopeSelectors) && entry.scopeSelectors.length > 0;',
    '      const hasScopeHints = Array.isArray(entry.scopeContainsText) && entry.scopeContainsText.length > 0;',
    '      if (!hasScopeSelectors && !hasScopeHints) return true;',
    '      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;',
    '      if (hasScopeSelectors) {',
    '        try {',
    '          if (element.closest(entry.scopeSelectors.join(","))) return true;',
    '        } catch {}',
    '      }',
    '      if (!hasScopeHints) return false;',
    '      let current = element;',
    '      for (let depth = 0; current && depth < 6; depth += 1, current = current.parentElement) {',
    '        const scopeText = this.normalizeText(current.textContent || "");',
    '        if (!scopeText) continue;',
    '        if (entry.scopeContainsText.some((hint) => scopeText.includes(this.normalizeText(hint)))) {',
    '          return true;',
    '        }',
    '      }',
    '      return false;',
    '    }',
    '    loadMarketplaceCache() {',
    '      const seed = this.marketplaceConfig && typeof this.marketplaceConfig.cacheSeed === "object"',
    '        ? this.marketplaceConfig.cacheSeed',
    '        : {};',
    '      const storageKey = this.marketplaceConfig.storageKey;',
    '      let stored = {};',
    '      if (storageKey && typeof window !== "undefined" && window.localStorage) {',
    '        try {',
    '          stored = JSON.parse(window.localStorage.getItem(storageKey) || "{}");',
    '        } catch {',
    '          stored = {};',
    '        }',
    '      }',
    '      return { ...seed, ...stored };',
    '    }',
    '    persistMarketplaceCache() {',
    '      const storageKey = this.marketplaceConfig.storageKey;',
    '      if (!storageKey || typeof window === "undefined" || !window.localStorage) return;',
    '      try {',
    '        window.localStorage.setItem(storageKey, JSON.stringify(this.marketplaceCache));',
    '      } catch {}',
    '    }',
    '    setDebugValue(key, value) {',
    '      if (!this.marketplaceConfig.debugDiagnostics) return;',
    '      if (typeof window === "undefined" || !window.localStorage) return;',
    '      try {',
    '        window.localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));',
    '      } catch {}',
    '    }',
    '    getDebugValue(key) {',
    '      if (typeof window === "undefined" || !window.localStorage) return null;',
    '      try {',
    '        return window.localStorage.getItem(key);',
    '      } catch {',
    '        return null;',
    '      }',
    '    }',
    '    async requestJson(url, isHttpEndpoint) {',
    '      if (typeof fetch === "function") {',
    '        const response = await fetch(url, isHttpEndpoint',
    '          ? { cache: "no-store", credentials: "omit", mode: "cors" }',
    '          : { cache: "no-store" });',
    '        if (!response.ok) throw new Error(`HTTP ${response.status}`);',
    '        return response.json();',
    '      }',
    '      if (typeof XMLHttpRequest !== "function") {',
    '        throw new Error("No network request primitive available");',
    '      }',
    '      return new Promise((resolve, reject) => {',
    '        const xhr = new XMLHttpRequest();',
    '        xhr.open("GET", url, true);',
    '        xhr.onreadystatechange = () => {',
    '          if (xhr.readyState !== 4) return;',
    '          if (xhr.status >= 200 && xhr.status < 300) {',
    '            try {',
    '              resolve(JSON.parse(xhr.responseText));',
    '            } catch (error) {',
    '              reject(error);',
    '            }',
    '            return;',
    '          }',
    '          reject(new Error(`HTTP ${xhr.status}`));',
    '        };',
    '        xhr.onerror = () => reject(new Error("Network request failed"));',
    '        xhr.send();',
    '      });',
    '    }',
    '    maskSpecialTerms(text) {',
    '      const specialTerms = Array.isArray(this.marketplaceConfig.specialTerms)',
    '        ? Array.from(new Set(this.marketplaceConfig.specialTerms.filter(Boolean))).sort((left, right) => right.length - left.length)',
    '        : [];',
    '      let masked = String(text || "");',
    '      const replacements = [];',
    '      specialTerms.forEach((term, index) => {',
    '        const token = `__CURSOR_ZH_TERM_${index}__`;',
    '        if (!masked.includes(term)) return;',
    '        masked = masked.split(term).join(token);',
    '        replacements.push({ token, term });',
    '      });',
    '      return { masked, replacements };',
    '    }',
    '    unmaskSpecialTerms(text, replacements) {',
    '      let current = String(text || "");',
    '      for (const entry of replacements || []) {',
    '        current = current.split(entry.token).join(entry.term);',
    '      }',
    '      return current;',
    '    }',
    '    shouldTranslateMarketplaceText(text) {',
    '      const current = String(text || "").trim();',
    '      if (!current) return false;',
    '      if (this.containsCjk(current)) return false;',
    '      if (!/[A-Za-z]/.test(current)) return false;',
    '      if (current.length < 6 && !/\\s/.test(current)) return false;',
    '      if (/^[A-Za-z0-9._/@:+-]{1,40}$/.test(current) && !/\\s/.test(current)) return false;',
    '      return true;',
    '    }',
    '    async translateMarketplaceText(text) {',
    '      const current = String(text || "").trim();',
    '      if (!this.marketplaceConfig.enabled || !current) return current;',
    '      if (this.marketplaceCache[current]) return this.marketplaceCache[current];',
    '      if (this.marketplaceInFlight.has(current)) return this.marketplaceInFlight.get(current);',
    '      const primaryEndpoint = this.marketplaceConfig.endpoint;',
    '      const fallbackEndpoint = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=";',
    '      const endpoints = Array.from(new Set([primaryEndpoint, fallbackEndpoint].filter(Boolean)));',
    '      if (endpoints.length === 0) return current;',
    '      const promise = (async () => {',
    '        try {',
    '          const { masked, replacements } = this.maskSpecialTerms(current);',
    '          for (const endpoint of endpoints) {',
    '            try {',
    '              const requestUrl = `${endpoint}${encodeURIComponent(masked)}`;',
    '              const data = await this.requestJson(requestUrl, endpoint.startsWith("http"));',
    '              const translated = Array.isArray(data) && Array.isArray(data[0])',
    '                ? data[0].map((part) => (Array.isArray(part) ? part[0] : "")).join("")',
    '                : "";',
    '              const nextText = this.unmaskSpecialTerms(translated || current, replacements).trim() || current;',
    '              if (!nextText || nextText === current) continue;',
    '              this.marketplaceCache[current] = nextText;',
    '              this.persistMarketplaceCache();',
    '              this.setDebugValue("cursor-zh-marketplace-bridge-status", {',
    '                status: "ok",',
    '                endpoint,',
    '                source: current,',
    '                translated: nextText',
    '              });',
    '              return nextText;',
    '            } catch {}',
    '          }',
    '          this.setDebugValue("cursor-zh-marketplace-bridge-status", {',
    '            status: "no-translation",',
    '            source: current,',
    '            endpoints',
    '          });',
    '          return current;',
    '        } catch (error) {',
    '          if (typeof console !== "undefined" && console.debug) {',
    '            console.debug("[cursor-zh] marketplace remote translation failed", error);',
    '          }',
    '          this.setDebugValue("cursor-zh-marketplace-bridge-status", {',
    '            status: "failed",',
    '            source: current,',
    '            message: error && error.message ? error.message : String(error || "")',
    '          });',
    '          return current;',
    '        } finally {',
    '          this.marketplaceInFlight.delete(current);',
    '        }',
    '      })();',
    '      this.marketplaceInFlight.set(current, promise);',
    '      return promise;',
    '    }',
    '    async translateMarketplaceDescriptionValue(value) {',
    '      if (typeof value !== "string") return value;',
    '      if (!this.shouldTranslateMarketplaceText(value)) return value;',
    '      return this.translateMarketplaceText(value);',
    '    }',
    '    async translateMarketplaceNamedEntries(entries) {',
    '      if (!Array.isArray(entries)) return entries;',
    '      return Promise.all(entries.map(async (entry) => {',
    '        if (!entry || typeof entry !== "object") return entry;',
    '        const nextEntry = Array.isArray(entry) ? entry.slice() : { ...entry };',
    '        if (typeof nextEntry.description === "string") {',
    '          nextEntry.description = await this.translateMarketplaceDescriptionValue(nextEntry.description);',
    '        }',
    '        return nextEntry;',
    '      }));',
    '    }',
    '    async translateMarketplacePlugin(plugin) {',
    '      if (!plugin || typeof plugin !== "object") return plugin;',
    '      const nextPlugin = Array.isArray(plugin) ? plugin.slice() : { ...plugin };',
    '      if (typeof nextPlugin.description === "string") {',
    '        nextPlugin.description = await this.translateMarketplaceDescriptionValue(nextPlugin.description);',
    '      }',
    '      for (const key of ["skills", "subagents", "hooks", "rules", "mcpServers", "commands"]) {',
    '        if (!Array.isArray(nextPlugin[key])) continue;',
    '        nextPlugin[key] = await this.translateMarketplaceNamedEntries(nextPlugin[key]);',
    '      }',
    '      return nextPlugin;',
    '    }',
    '    async translateMarketplacePlugins(plugins) {',
    '      if (!Array.isArray(plugins)) return plugins;',
    '      return Promise.all(plugins.map((plugin) => this.translateMarketplacePlugin(plugin)));',
    '    }',
    '    async translateMarketplaceResponse(response) {',
    '      if (!response || typeof response !== "object") return response;',
    '      if (Array.isArray(response.plugins)) {',
    '        return { ...response, plugins: await this.translateMarketplacePlugins(response.plugins) };',
    '      }',
    '      if (response.plugin) {',
    '        return { ...response, plugin: await this.translateMarketplacePlugin(response.plugin) };',
    '      }',
    '      return response;',
    '    }',
    '    translateText(text) {',
      '      return this.translateTextForElement(text, null);',
    '    }',
    '    translateTextForElement(text, element) {',
    '      if (typeof text !== "string" || text.length === 0) return text;',
    '      let current = text;',
    '      for (const entry of this.entries) {',
    '        if (!entry || !entry.originalText) continue;',
    '        if (!this.matchesScope(entry, element || null)) continue;',
    '        if (entry.searchType === "exact") {',
    '          if (current.trim() === entry.originalText) current = entry.changeText;',
    '        } else if (entry.searchType === "normalizedExact") {',
    '          if (this.normalizeText(current) === this.normalizeText(entry.originalText)) current = entry.changeText;',
    '        } else if (entry.searchType === "partial") {',
    '          current = current.split(entry.originalText).join(entry.changeText);',
    '        } else if (entry.searchType === "regex") {',
    '          const regex = new RegExp(entry.originalText, entry.flags || "g");',
    '          current = current.replace(regex, entry.changeText);',
    '        }',
    '      }',
    '      return current;',
    '    }',
    '    translateNode(node) {',
    '      if (!node || node.nodeType !== Node.TEXT_NODE) return;',
    '      const parent = node.parentElement;',
    '      if (!parent || this.shouldSkipElement(parent)) return;',
    '      const translated = this.translateTextForElement(node.textContent, parent);',
    '      if (translated !== node.textContent) node.textContent = translated;',
    '    }',
    '    translateAttributes(element) {',
    '      if (!element || element.nodeType !== Node.ELEMENT_NODE) return;',
    '      if (this.shouldSkipElement(element)) return;',
    '      for (const attr of ["title", "aria-label", "aria-description", "placeholder"]) {',
    '        const value = element.getAttribute(attr);',
    '        if (!value) continue;',
    '        const translated = this.translateTextForElement(value, element);',
    '        if (translated !== value) element.setAttribute(attr, translated);',
    '      }',
    '    }',
    '    translateMarketplaceDescriptions(root) {',
    '      const selectors = Array.isArray(this.marketplaceConfig.descriptionSelectors)',
    '        ? this.marketplaceConfig.descriptionSelectors',
    '        : [];',
    '      const nameSelectors = Array.isArray(this.marketplaceConfig.nameSelectors)',
    '        ? this.marketplaceConfig.nameSelectors',
    '        : [];',
    '      if (!this.marketplaceConfig.enabled || selectors.length === 0 || !root) return;',
    '      const runForElement = (element) => {',
    '        if (!element || element.nodeType !== Node.ELEMENT_NODE) return;',
    '        if (this.shouldSkipElement(element)) return;',
    '        if (this.matchesAnySelector(element, nameSelectors)) return;',
    '        if (element.children && element.children.length > 0) return;',
    '        const text = (element.textContent || "").trim();',
    '        if (!this.shouldTranslateMarketplaceText(text)) return;',
    '        this.setDebugValue("cursor-zh-marketplace-selector-status", {',
    '          status: "matched",',
    '          text,',
    '          className: element.className || ""',
    '        });',
    '        if (element.__cursorZhMarketplacePending) return;',
    '        const requestToken = `${Date.now()}-${Math.random()}`;',
    '        element.__cursorZhMarketplacePending = requestToken;',
    '        element.setAttribute("data-cursor-zh-marketplace-source", text);',
    '        this.translateMarketplaceText(text)',
    '          .then((translated) => {',
    '            if (!element.isConnected) return;',
    '            if (!translated || translated === text) return;',
    '            if (element.__cursorZhMarketplacePending !== requestToken) return;',
    '            if ((element.textContent || "").trim() !== text) return;',
    '            element.textContent = translated;',
    '            element.setAttribute("data-cursor-zh-marketplace-translated", "true");',
    '          })',
    '          .catch(() => {',
    '            element.setAttribute("data-cursor-zh-marketplace-failed", "true");',
    '          })',
    '          .finally(() => {',
    '            if (element.__cursorZhMarketplacePending === requestToken) {',
    '              delete element.__cursorZhMarketplacePending;',
    '            }',
    '          });',
    '      };',
    '      selectors.forEach((selector) => {',
    '        try {',
    '          if (root.matches && root.matches(selector)) runForElement(root);',
    '        } catch {}',
    '        if (root.querySelectorAll) {',
    '          root.querySelectorAll(selector).forEach((element) => runForElement(element));',
    '        }',
    '      });',
    '    }',
    '    translateTree(root) {',
    '      if (!root) return;',
    '      if (root.nodeType === Node.TEXT_NODE) {',
    '        this.translateNode(root);',
    '        return;',
    '      }',
    '      if (root.nodeType === Node.ELEMENT_NODE) {',
    '        this.translateAttributes(root);',
    '        if (this.shouldSkipElement(root)) return;',
    '      }',
    '      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);',
    '      let current;',
    '      while ((current = walker.nextNode())) this.translateNode(current);',
    '      if (root.querySelectorAll) {',
    '        root.querySelectorAll("*").forEach((element) => {',
    '          this.translateAttributes(element);',
    '          if (element.tagName === "IFRAME") {',
    '            this.bindFrame(element);',
    '          }',
    '          if (element.shadowRoot) {',
    '            this.translateTree(element.shadowRoot);',
    '          }',
    '        });',
    '      }',
    '      this.translateMarketplaceDescriptions(root);',
    '    }',
    '    observeRoot(root) {',
    '      if (!root || root.__cursorZhObserver) return;',
    '      const observer = new MutationObserver((mutations) => {',
    '        for (const mutation of mutations) {',
    '          mutation.addedNodes.forEach((node) => {',
    '            if (node.nodeType === Node.TEXT_NODE) {',
    '              this.translateNode(node);',
    '            } else if (node.nodeType === Node.ELEMENT_NODE) {',
    '              this.translateAttributes(node);',
    '              this.translateTree(node);',
    '              if (node.tagName === "IFRAME") {',
    '                this.bindFrame(node);',
    '              }',
    '              if (node.shadowRoot) {',
    '                this.translateTree(node.shadowRoot);',
    '                this.observeRoot(node.shadowRoot);',
    '              }',
    '            }',
    '          });',
    '          if (mutation.type === "characterData") {',
    '            this.translateNode(mutation.target);',
    '            this.translateMarketplaceDescriptions(mutation.target.parentElement);',
    '          }',
    '          if (mutation.type === "attributes" && mutation.target) {',
    '            this.translateAttributes(mutation.target);',
    '          }',
    '        }',
    '      });',
    '      observer.observe(root, {',
    '        subtree: true,',
    '        childList: true,',
    '        characterData: true,',
    '        attributes: true,',
    '        attributeFilter: ["title", "aria-label", "aria-description", "placeholder"]',
    '      });',
    '      root.__cursorZhObserver = observer;',
    '    }',
    '    observeExistingShadowRoots(root) {',
    '      if (!root || !root.querySelectorAll) return;',
    '      root.querySelectorAll("*").forEach((element) => {',
    '        if (!element.shadowRoot) return;',
    '        this.translateTree(element.shadowRoot);',
    '        this.observeRoot(element.shadowRoot);',
    '      });',
    '    }',
    '    bindFrame(frame) {',
    '      if (!frame || frame.__cursorZhFrameBound) return;',
    '      const translateFrame = () => {',
    '        try {',
    '          const doc = frame.contentDocument;',
    '          if (!doc) return;',
    '          const root = doc.documentElement || doc.body || doc;',
    '          this.translateTree(root);',
    '          if (doc.documentElement) this.observeRoot(doc.documentElement);',
    '        } catch {}',
    '      };',
    '      frame.addEventListener("load", translateFrame);',
    '      frame.__cursorZhFrameBound = true;',
    '      translateFrame();',
    '    }',
    '    observeExistingFrames(root) {',
    '      if (!root || !root.querySelectorAll) return;',
    '      root.querySelectorAll("iframe").forEach((frame) => this.bindFrame(frame));',
    '    }',
    '    installShadowObserver() {',
    '      if (typeof Element === "undefined") return;',
    '      const proto = Element.prototype;',
    '      if (!proto || proto.__cursorZhAttachShadowPatched) return;',
    '      const originalAttachShadow = proto.attachShadow;',
    '      if (typeof originalAttachShadow !== "function") return;',
    '      const translator = this;',
    '      proto.attachShadow = function patchedAttachShadow(init) {',
    '        const shadowRoot = originalAttachShadow.call(this, init);',
    '        queueMicrotask(() => {',
    '          translator.translateTree(shadowRoot);',
    '          translator.observeRoot(shadowRoot);',
    '        });',
    '        return shadowRoot;',
    '      };',
    '      proto.__cursorZhAttachShadowPatched = true;',
    '    }',
    '    install() {',
    '      const run = () => {',
    '        const root = document.body || document.documentElement;',
    '        this.translateTree(root);',
    '        this.observeExistingShadowRoots(document);',
    '        this.observeExistingFrames(document);',
    '      };',
    '      const periodicScan = () => {',
    '        run();',
    '        if (this.marketplaceConfig.enabled && !this.getDebugValue("cursor-zh-marketplace-bridge-status")) {',
    '          this.translateMarketplaceText("A plugin that improves developer workflows")',
    '            .catch(() => {});',
    '        }',
    '      };',
    '      this.installShadowObserver();',
    '      if (document.readyState === "loading") {',
    '        document.addEventListener("DOMContentLoaded", periodicScan, { once: true });',
    '      } else {',
    '        periodicScan();',
    '      }',
    '      const rescanDelays = Array.isArray(translationMetadata.runtimeConfig.rescanDelaysMs)',
    '        ? translationMetadata.runtimeConfig.rescanDelaysMs',
    '        : [];',
    '      rescanDelays.forEach((delay) => {',
    '        if (!Number.isFinite(delay) || delay < 0) return;',
    '        window.setTimeout(() => periodicScan(), delay);',
    '      });',
    '      const startObserver = () => this.observeRoot(document.documentElement);',
    '      if (document.documentElement) startObserver();',
    '      else document.addEventListener("DOMContentLoaded", startObserver, { once: true });',
    '      window.__cursorZhTranslateMarketplacePlugin = (plugin) => this.translateMarketplacePlugin(plugin);',
    '      window.__cursorZhTranslateMarketplacePlugins = (plugins) => this.translateMarketplacePlugins(plugins);',
    '      window.__cursorZhTranslateMarketplaceResponse = (response) => this.translateMarketplaceResponse(response);',
    '      window.__cursorZhRuntime = this;',
    '      window.__cursorZhMetadata = translationMetadata;',
    '    }',
    '  }',
    '  new TextTranslator(translationMappings, translationMetadata.runtimeConfig || {}).install();',
    '})();',
    '',
  ].join('\n');

  const translatedSource = applyStaticSourceTranslations(workbenchSource, mappings);
  return `${runtimeHeader}${translatedSource}`;
}

module.exports = {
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
};
