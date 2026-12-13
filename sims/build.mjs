import { build } from 'esbuild';
await build({ entryPoints: ['src/main.jsx'], bundle: true, outfile: 'dist/app.js', jsx: 'automatic', nodePaths: [process.cwd() + '/node_modules'], alias: { react: process.cwd() + '/node_modules/react', 'react-dom': process.cwd() + '/node_modules/react-dom' }, define: { 'process.env.NODE_ENV': '"production"' } });
