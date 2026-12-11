// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The web build resolves tslib's ESM wrapper (modules/index.js), whose default import is undefined under Metro,
// so the app crashed on load ("Cannot destructure property '__extends' of 'tslib.default'"). Use tslib's
// plain ES build on web instead.
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === 'tslib') {
    return { type: 'sourceFile', filePath: path.join(path.dirname(require.resolve('tslib')), 'tslib.es6.js') };
  }
  return (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
