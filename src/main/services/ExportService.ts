import { jsPDF } from 'jspdf';
import { writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import type { ExportOptions } from '../../shared/types';

function ensureExtension(filePath: string, format: 'png' | 'pdf'): string {
  const target = `.${format}`;
  const ext = extname(filePath).toLowerCase();
  if (ext === target) return filePath;
  return ext ? `${filePath.slice(0, -ext.length)}${target}` : `${filePath}${target}`;
}

function decodePngDataUrl(dataUrl: string): Buffer {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('Invalid PNG data URL');
  return Buffer.from(match[1], 'base64');
}

/**
 * Dedicated export service. New formats (SVG, clipboard, etc.) can be added here
 * without touching window or IPC code.
 */
export class ExportService {
  async export(options: ExportOptions): Promise<string> {
    const { format, pngDataUrl, width, height } = options;
    const filePath = ensureExtension(options.filePath, format);
    if (format === 'png') {
      await writeFile(filePath, decodePngDataUrl(pngDataUrl));
      return filePath;
    }
    if (format === 'pdf') {
      const doc = new jsPDF({
        orientation: width >= height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [Math.max(1, width), Math.max(1, height)],
        compress: true,
      });
      doc.addImage(pngDataUrl, 'PNG', 0, 0, width, height, undefined, 'FAST');
      const arrayBuffer = doc.output('arraybuffer');
      await writeFile(filePath, Buffer.from(arrayBuffer));
      return filePath;
    }
    const exhaustive: never = format;
    throw new Error(`Unsupported export format: ${String(exhaustive)}`);
  }

  static suggestFileName(format: ExportOptions['format']): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `QuickBoard-${stamp}.${format === 'pdf' ? 'pdf' : 'png'}`;
  }
}

export const exportService = new ExportService();

export function exportFilterFor(format: 'png' | 'pdf') {
  return format === 'pdf'
    ? [{ name: 'PDF', extensions: ['pdf'] }]
    : [{ name: 'PNG', extensions: ['png'] }];
}

export function formatFromPath(filePath: string): 'png' | 'pdf' {
  return extname(filePath).toLowerCase() === '.pdf' ? 'pdf' : 'png';
}
