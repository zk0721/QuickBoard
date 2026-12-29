import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { COLOR_SWATCHES } from '../../../shared/constants';
import type { Translator } from '../../i18n';
import { Icon } from '../../components/Icons';
import styles from './ColorPicker.module.css';

interface ColorPickerProps {
  t: Translator;
  color: string;
  /** Opacity in percent (0-100). */
  opacity: number;
  onColorChange: (hex: string) => void;
  onOpacityChange: (value: number) => void;
  onClose: () => void;
  dropUp: boolean;
}

interface Hsv {
  h: number;
  s: number;
  v: number;
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
  let value = hex.trim().replace(/^#/, '');
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const part = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): Hsv {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToRgb({ h, s, v }: Hsv): { r: number; g: number; b: number } {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const segment = Math.floor(h / 60) % 6;
  const table: [number, number, number][] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  const [r, g, b] = table[segment];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function ColorPicker(props: ColorPickerProps) {
  const { t, color, opacity, onColorChange, onOpacityChange, onClose, dropUp } = props;
  const initial = parseHex(color) ?? { r: 17, g: 24, b: 39 };
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(initial.r, initial.g, initial.b));
  const [hexInput, setHexInput] = useState(color.toUpperCase());
  const svRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const lastEmitted = useRef(color.toUpperCase());

  // Sync only when the color was changed outside this picker.
  useEffect(() => {
    const upper = color.toUpperCase();
    if (upper === lastEmitted.current) return;
    const rgb = parseHex(color);
    if (rgb) setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b));
    setHexInput(upper);
    lastEmitted.current = upper;
  }, [color]);

  const emit = (next: Hsv) => {
    setHsv(next);
    const rgb = hsvToRgb(next);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setHexInput(hex);
    lastEmitted.current = hex;
    onColorChange(hex);
  };

  const updateSv = (e: ReactPointerEvent<HTMLDivElement> | PointerEvent) => {
    const rect = svRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    emit({ ...hsv, s, v });
  };

  const onSvDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    svRef.current?.setPointerCapture(e.pointerId);
    updateSv(e);
  };
  const onSvMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) updateSv(e);
  };
  const onSvUp = () => {
    draggingRef.current = false;
  };

  const commitHex = () => {
    const parsed = parseHex(hexInput);
    if (!parsed) {
      setHexInput(rgbToHex(...Object.values(hsvToRgb(hsv)) as [number, number, number]));
      return;
    }
    emit(rgbToHsv(parsed.r, parsed.g, parsed.b));
  };

  const hueColor = rgbToHex(...Object.values(hsvToRgb({ h: hsv.h, s: 1, v: 1 })) as [number, number, number]);
  const currentHex = rgbToHex(...Object.values(hsvToRgb(hsv)) as [number, number, number]);

  return (
    <div className={`${styles.picker} ${dropUp ? styles.dropUp : styles.dropDown}`}>
      <div className={styles.main}>
        <div className={styles.header}>
          <span>{t('picker.title')}</span>
          <button type="button" className={styles.close} onClick={onClose} title={t('picker.close')}>
            <Icon name="close" size={13} />
          </button>
        </div>

        <div
          ref={svRef}
          className={styles.svField}
          style={{ backgroundColor: hueColor }}
          onPointerDown={onSvDown}
          onPointerMove={onSvMove}
          onPointerUp={onSvUp}
          onLostPointerCapture={onSvUp}
        >
          <div className={styles.svWhite} />
          <div className={styles.svBlack} />
          <div
            className={styles.svCursor}
            style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: currentHex }}
          />
        </div>

        <div className={styles.hueRow}>
          <div className={styles.preview} style={{ background: currentHex, opacity: opacity / 100 }} />
          <input
            className={styles.hueSlider}
            type="range"
            min={0}
            max={360}
            value={Math.round(hsv.h)}
            aria-label={t('picker.hue')}
            onChange={(e) => emit({ ...hsv, h: Number(e.target.value) })}
          />
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel}>{t('picker.hex')}</label>
          <input
            className={styles.hexInput}
            value={hexInput}
            spellCheck={false}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={commitHex}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') commitHex();
            }}
          />
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel}>{t('picker.alpha')}</label>
          <input
            className={styles.alphaSlider}
            type="range"
            min={0}
            max={100}
            value={opacity}
            onChange={(e) => onOpacityChange(Number(e.target.value))}
          />
          <input
            className={styles.numberInput}
            type="number"
            min={0}
            max={100}
            value={opacity}
            onChange={(e) => onOpacityChange(clampPercent(Number(e.target.value)))}
          />
          <span className={styles.percent}>%</span>
        </div>
        <div className={styles.hint}>{t('picker.hint')}</div>
      </div>

      {/* Former toolbar swatches now live in the picker sidebar. */}
      <div className={styles.sidebar} title={t('picker.swatches')}>
        {COLOR_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            className={`${styles.swatch} ${currentHex === swatch.toUpperCase() ? styles.swatchActive : ''}`}
            style={{ background: swatch }}
            title={swatch}
            onClick={() => {
              const parsed = parseHex(swatch);
              if (parsed) emit(rgbToHsv(parsed.r, parsed.g, parsed.b));
            }}
          />
        ))}
      </div>
    </div>
  );
}

function clampPercent(v: number): number {
  if (Number.isNaN(v)) return 100;
  return Math.min(100, Math.max(0, Math.round(v)));
}
