module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      files: ['*.ts', '*.tsx'],
      rules: {
        '@typescript-eslint/no-use-before-define': [
          'error',
          // Components read their styles after the module has initialized.
          { functions: true, variables: false },
        ],
      },
    },
  ],
};
