import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { pluginTailwindcss } from '@rsbuild/plugin-tailwindcss';

export default defineConfig({
  plugins: [pluginReact(), pluginTailwindcss()],
  html: { title: '进程模拟 · OS Lab', template: './index.html' },
  server: {
    host: '127.0.0.1',
    port: 3000,
    proxy: {
      ...(process.env.INTEGRATED_API ? { '/api/integrated': process.env.INTEGRATED_API } : {}),
      ...(process.env.SCHEDULING_API ? { '/api/scheduling': process.env.SCHEDULING_API } : {}),
      '/api': process.env.BACKEND_API || 'http://127.0.0.1:8080',
    },
  },
});
