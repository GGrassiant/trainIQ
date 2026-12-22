const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * Extended for the pnpm workspace: dependencies are hoisted to the monorepo
 * root (see .npmrc), so Metro must watch and resolve from there too.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [workspaceRoot],
  server: {
    enhanceMiddleware: middleware => (req, res, next) => {
      if (req.url === '/__trainiq_dev' && process.env.TRAINIQ_DEV_IDENTITY) {
        res.writeHead(204, {
          'X-TrainIQ-Dev-Identity': process.env.TRAINIQ_DEV_IDENTITY,
        });
        res.end();
        return;
      }
      return middleware(req, res, next);
    },
  },
  resolver: {
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(workspaceRoot, 'node_modules'),
    ],
  },
};

module.exports = mergeConfig(getDefaultConfig(projectRoot), config);
