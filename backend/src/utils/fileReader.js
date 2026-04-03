import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { getDb } from '../db/index.js';

const require = createRequire(import.meta.url);
const AdmZip = require('adm-zip');
const iconv = require('iconv-lite');
const XLSX = require('xlsx');
const mammoth = require('mammoth');

const UNRAR_PATH = 'C:\\Program Files\\WinRAR\\UnRAR.exe';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadRoot = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || './uploads');

const TEXT_EXTS = new Set([
  '.txt', '.md', '.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rb',
  '.php', '.html', '.htm', '.css', '.scss', '.json', '.xml', '.yaml', '.yml',
  '.sh', '.bat', '.sql', '.csv', '.ini', '.cfg', '.conf', '.log', '.vue',
  '.rs', '.c', '.cpp', '.h', '.cs', '.swift', '.kt', '.scala'
]);

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif']);

const MAX_TOTAL = 20000;
const MAX_PER_FILE = 4000;
const MAX_OCR_PER_IMAGE = 2000;

function decodeBuf(buf) {
  try {
    const str = buf.toString('utf8');
    if (!str.includes('\uFFFD')) return str;
  } catch { }
  try { return iconv.decode(buf, 'gbk'); } catch { }
  return buf.toString('utf8');
}

function extractDocxFromBuf(buf) {
  try {
    const str = buf.toString('latin1');
    const matches = str.match(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g) || [];
    return matches.map(m => m.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, '')).join('').trim().slice(0, MAX_PER_FILE);
  } catch { return ''; }
}

function extractDocxText(filePath) {
  try { return extractDocxFromBuf(fs.readFileSync(filePath)); } catch { return ''; }
}

async function extractWordText(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return (result.value || '').trim().slice(0, MAX_PER_FILE);
  } catch {
    return extractDocxText(filePath);
  }
}

async function extractWordBuf(buf) {
  try {
    const result = await mammoth.extractRawText({ buffer: buf });
    return (result.value || '').trim().slice(0, MAX_PER_FILE);
  } catch {
    return extractDocxFromBuf(buf);
  }
}

function sheetbookToText(wb) {
  var parts = [];
  for (var sn = 0; sn < wb.SheetNames.length; sn++) {
    var sheetName = wb.SheetNames[sn];
    var sheet = wb.Sheets[sheetName];
    var csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
    if (csv.trim()) parts.push('[Sheet: ' + sheetName + ']\n' + csv.trim());
  }
  return parts.join('\n\n').slice(0, MAX_PER_FILE);
}

function extractExcelText(filePath) {
  try {
    const wb = XLSX.readFile(filePath, { cellText: true, cellDates: true });
    return sheetbookToText(wb);
  } catch (err) {
    console.warn('[fileReader] Excel解析失败:', err.message);
    return '';
  }
}

function extractExcelBuf(buf) {
  try {
    const wb = XLSX.read(buf, { type: 'buffer', cellText: true, cellDates: true });
    return sheetbookToText(wb);
  } catch (err) {
    console.warn('[fileReader] Excel buffer解析失败:', err.message);
    return '';
  }
}

async function ocrImageFile(imagePath) {
  try {
    const { createWorker } = require('tesseract.js');
    const worker = await createWorker(['chi_sim', 'eng'], 1, { logger: () => {}, cacheMethod: 'none' });
    const { data } = await worker.recognize(imagePath);
    await worker.terminate();
    const text = (data.text || '').trim().slice(0, MAX_OCR_PER_IMAGE);
    if (text) console.log(`[OCR] 图片提取文字成功，长度=${text.length}: ${path.basename(imagePath)}`);
    return text;
  } catch (err) {
    console.warn(`[OCR] 图片解析失败: ${path.basename(imagePath)}: ${err.message}`);
    return '';
  }
}

async function ocrImageBuf(buf, ext) {
  let tmpFile = null;
  try {
    tmpFile = path.join(os.tmpdir(), `ocr_${Date.now()}${ext}`);
    fs.writeFileSync(tmpFile, buf);
    return await ocrImageFile(tmpFile);
  } finally {
    if (tmpFile) try { fs.unlinkSync(tmpFile); } catch { }
  }
}

async function extractZipText(filePath) {
  try {
    const zip = new AdmZip(filePath);
    const entries = zip.getEntries();
    const parts = [];
    let totalChars = 0;
    for (const entry of entries) {
      if (entry.isDirectory) continue;
      const entryName = entry.entryName;
      if (path.basename(entryName).startsWith('.')) continue;
      const ext = path.extname(entryName).toLowerCase();
      let text = '';
      if (ext === '.docx' || ext === '.doc') {
        text = await extractWordBuf(entry.getData());
      } else if (ext === '.xlsx' || ext === '.xls') {
        text = extractExcelBuf(entry.getData());
      } else if (TEXT_EXTS.has(ext)) {
        text = decodeBuf(entry.getData()).slice(0, MAX_PER_FILE);
      } else if (IMAGE_EXTS.has(ext)) {
        text = await ocrImageBuf(entry.getData(), ext);
      }
      if (text.trim()) {
        parts.push(`--- ${entryName} ---\n${text.trim()}`);
        totalChars += text.length;
      }
      if (totalChars >= MAX_TOTAL) break;
    }
    const result = parts.join('\n\n').slice(0, MAX_TOTAL);
    console.log(`[fileReader] ZIP解析完成: ${parts.length}个文件, ${result.length}字符`);
    return result;
  } catch (err) {
    console.warn('[fileReader] ZIP解析失败:', err.message);
    return '';
  }
}

async function extractRarText(filePath) {
  let tmpDir = null;
  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rar_'));
    const res = spawnSync(UNRAR_PATH, ['e', '-y', '-inul', filePath, tmpDir + path.sep], { timeout: 60000, maxBuffer: 100 * 1024 * 1024 });
    if (res.error) throw res.error;
    if (res.status !== null && res.status > 3) throw new Error(`UnRAR exited with code ${res.status}`);
    const extractedFiles = fs.readdirSync(tmpDir);
    console.log(`[fileReader] RAR解压到临时目录: ${tmpDir}, 文件数: ${extractedFiles.length}`);
    const parts = [];
    let totalChars = 0;
    for (const fname of extractedFiles) {
      const fpath = path.join(tmpDir, fname);
      const ext = path.extname(fname).toLowerCase();
      let text = '';
      if (ext === '.docx' || ext === '.doc') {
        text = await extractWordText(fpath);
      } else if (ext === '.xlsx' || ext === '.xls') {
        text = extractExcelText(fpath);
      } else if (TEXT_EXTS.has(ext)) {
        try { text = decodeBuf(fs.readFileSync(fpath)).slice(0, MAX_PER_FILE); } catch { }
      } else if (IMAGE_EXTS.has(ext)) {
        text = await ocrImageFile(fpath);
      }
      if (text.trim()) {
        parts.push(`--- ${fname} ---\n${text.trim()}`);
        totalChars += text.length;
      }
      if (totalChars >= MAX_TOTAL) break;
    }
    const content = parts.join('\n\n').slice(0, MAX_TOTAL);
    console.log(`[fileReader] RAR解析完成: ${parts.length}个文件(含OCR), ${content.length}字符`);
    return content;
  } catch (err) {
    console.warn('[fileReader] RAR解析失败:', err.message);
    return '';
  } finally {
    if (tmpDir) try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { }
  }
}

export async function readAttachmentContent(fileId) {
  if (!fileId) return null;
  try {
    const db = await getDb();
    const file = await db.get('SELECT * FROM project_products WHERE id = ?', [fileId]);
    if (!file) return null;
    const absolutePath = path.join(uploadRoot, file.relative_path);
    if (!fs.existsSync(absolutePath)) return null;
    const ext = path.extname(file.original_name).toLowerCase();
    const imageExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'];
    let content = '';
    let isImage = false;
    if (imageExts.includes(ext)) {
      const buf = fs.readFileSync(absolutePath);
      const mime = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      content = `data:${mime};base64,${buf.toString('base64')}`;
      isImage = true;
    } else if (ext === '.docx' || ext === '.doc') {
      content = await extractWordText(absolutePath);
    } else if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') {
      content = extractExcelText(absolutePath);
    } else if (ext === '.rar') {
      content = await extractRarText(absolutePath);
    } else if (['.zip', '.jar'].includes(ext)) {
      content = await extractZipText(absolutePath);
    } else if (['.7z', '.tar', '.gz', '.bz2', '.tgz'].includes(ext)) {
      content = await extractZipText(absolutePath);
      if (!content) content = '[该压缩格式暂不支持自动解析，请将内容转为zip或rar格式上传]';
    } else {
      try { content = decodeBuf(fs.readFileSync(absolutePath)).slice(0, 8000); } catch { content = ''; }
    }
    if (!isImage && !content.trim()) return null;
    if (isImage && !content) return null;
    console.log(`[fileReader] 读取附件成功: ${file.original_name} (${isImage ? 'image' : content.length + ' chars'})`);
    return { fileName: file.original_name || '', content: isImage ? content : content.trim(), isImage: isImage || false };
  } catch (err) {
    console.warn(`[fileReader] 读取附件失败 fileId=${fileId}:`, err.message);
    return null;
  }
}

export async function extractZipContentById(fileId) {
  if (!fileId) return null;
  try {
    const db = await getDb();
    const file = await db.get('SELECT * FROM project_products WHERE id = ?', [fileId]);
    if (!file) return null;
    const absolutePath = path.join(uploadRoot, file.relative_path);
    if (!fs.existsSync(absolutePath)) return null;
    const ext = path.extname(file.original_name).toLowerCase();
    let content = '';
    if (ext === '.rar') {
      content = await extractRarText(absolutePath);
    } else {
      content = await extractZipText(absolutePath);
    }
    console.log(`[extract] 总内容长度=${content.length}`);
    return { fileName: file.original_name, content };
  } catch (err) {
    console.warn(`[fileReader] extractZipContentById失败 fileId=${fileId}:`, err.message);
    return null;
  }
}
