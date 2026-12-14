// Metro configuration for the npm-workspaces monorepo.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const sharedEntry = path.resolve(workspaceRoot, 'packages/shared/src/index.ts');

const config = getDefaultConfig(projectRoot);

// Watch the whole repository so changes in packages/* are picked up.
config.watchFolders = [workspaceRoot];

// Resolve dependencies from the app first, then from the hoisted root node_modules.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Bundle @snapprint/shared from its TypeScript sources, so it does not have to be built first.
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@snapprint/shared') {
    return { type: 'sourceFile', filePath: sharedEntry };
  }
  // Offline demo build (EXPO_PUBLIC_DEMO=1) gets the in-browser API; normal builds an empty module.
  if (moduleName === 'snapprint-demo') {
    const file = process.env.EXPO_PUBLIC_DEMO === '1' ? 'demo/adapter.ts' : 'demo/index.ts';
    return { type: 'sourceFile', filePath: path.resolve(projectRoot, file) };
  }
  const resolve = defaultResolveRequest || context.resolveRequest;
  return resolve(context, moduleName, platform);
};

module.exports = config;
