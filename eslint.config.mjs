import tseslint from '@typescript-eslint/eslint-plugin'
import tsparser from '@typescript-eslint/parser'
import reactHooks from 'eslint-plugin-react-hooks'
import js from '@eslint/js'
import globals from 'globals'

export default [
  js.configs.recommended,

  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 2020,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2020,
        defineAppConfig: 'readonly',
        definePageConfig: 'readonly',
        Taro: 'readonly',
        process: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'react-hooks': reactHooks,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,

      // ── 错误级别 ──
      'no-debugger': 'error',
      'react-hooks/rules-of-hooks': 'error',

      // ── 警告级别（应关注但非阻塞）──
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      'react-hooks/exhaustive-deps': 'warn',
      'no-empty': 'warn',

      // ── 关闭（有充分理由）──
      // Taro Class 组件: Component<{}, State> 的 {} 是 React 标准模式
      '@typescript-eslint/no-empty-object-type': 'off',
      // 生产构建通过 Terser drop_console 移除，开发环境保留
      'no-console': 'off',
    },
  },

  {
    ignores: ['dist/', 'node_modules/', 'cloudfunctions/', 'config/', '*.config.*'],
  },
]
