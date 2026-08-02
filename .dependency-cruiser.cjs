module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'no-orphans',
      severity: 'error',
      from: { orphan: true, pathNot: ['(^|/)main\\.tsx$', '\\.(test|config)\\.', 'vite-env\\.d\\.ts$'] },
      to: {},
    },
    {
      name: 'no-ui-from-storage',
      severity: 'error',
      from: { path: '^src/(todos|ui-store)\\.ts$' },
      to: { path: '^src/storage\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.app.json' },
    reporterOptions: { dot: { collapsePattern: 'node_modules/[^/]+' } },
  },
};
