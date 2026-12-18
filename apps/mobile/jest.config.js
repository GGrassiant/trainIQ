// Run far from UTC so tests catch calendar dates shifted by the device time zone.
process.env.TZ = 'Pacific/Kiritimati';

module.exports = {
  preset: '@react-native/jest-preset',
  transform: {
    '^.+\\.mjs$': 'babel-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|lucide-react-native|react-native-safe-area-context|react-native-screens|react-native-svg)/)',
  ],
};
