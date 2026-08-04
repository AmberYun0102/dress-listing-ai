import { mkdir, copyFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'dist');
const files = ['index.html', 'styles.css', 'app.js', 'attribute-options.js', 'supabase-config.js', 'used-names.js'];
const template = await access(path.join(root, 'listing-template.xlsx'))
  .then(() => path.join(root, 'listing-template.xlsx'))
  .catch(() => path.join(root, 'templates', 'listing-template.xlsx'));

await mkdir(output, { recursive: true });
await Promise.all(files.map((file) => copyFile(path.join(root, file), path.join(output, file))));
await copyFile(template, path.join(output, 'listing-template.xlsx'));
console.log('Cloudflare static assets prepared.');
