import fs from 'fs';
import path from 'path';
import mime from 'mime-types';

const textLikeMimePrefixes = ['text/'];
const textLikeMimeSet = new Set([
  'application/json',
  'application/javascript',
  'application/xml',
  'application/x-sh',
  'application/x-httpd-php'
]);

export function detectPreviewType(filePath, originalName, mimeType) {
  const guessedMime = mimeType || mime.lookup(originalName) || '';

  if (guessedMime.startsWith('image/')) return 'image';
  if (textLikeMimePrefixes.some((prefix) => guessedMime.startsWith(prefix)) || textLikeMimeSet.has(guessedMime)) {
    return 'text';
  }

  const ext = path.extname(originalName).toLowerCase();
  if (['.md', '.txt', '.js', '.ts', '.vue', '.html', '.css', '.sql', '.py', '.java', '.c', '.cpp'].includes(ext)) {
    return 'text';
  }

  return 'download';
}

export function readTextPreview(filePath, maxLength = 5000) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return raw.slice(0, maxLength);
  } catch (error) {
    return '';
  }
}
