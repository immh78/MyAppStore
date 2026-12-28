export interface EncodedImage {
  base64: string;
  ext: string;
  /** 미리보기용 data URL */
  url: string;
}

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png' };

/** 가운데를 정사각형으로 잘라 512x512로 만든다. */
export const encodeIcon = (file: File) =>
  encode(file, ({ width, height }) => {
    const side = Math.min(width, height);
    return { sx: (width - side) / 2, sy: (height - side) / 2, sw: side, sh: side, w: 512, h: 512 };
  });

/** 긴 변을 1600px 이하로 줄인다. 작은 이미지는 키우지 않는다. */
export const encodeScreenshot = (file: File) =>
  encode(file, ({ width, height }) => {
    const scale = Math.min(1, 1600 / Math.max(width, height));
    return { sx: 0, sy: 0, sw: width, sh: height, w: Math.round(width * scale), h: Math.round(height * scale) };
  });

interface Frame { sx: number; sy: number; sw: number; sh: number; w: number; h: number }

/** 캔버스로 다시 그리므로 촬영 위치 같은 메타데이터도 함께 제거된다. */
async function encode(file: File, frame: (size: { width: number; height: number }) => Frame): Promise<EncodedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`이미지를 열 수 없습니다: ${file.name}`);
  }
  const { sx, sy, sw, sh, w, h } = frame(bitmap);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);
  bitmap.close();
  // WebP를 지원하지 않는 브라우저는 PNG를 돌려준다.
  const url = canvas.toDataURL('image/webp', 0.85);
  const [, type, base64] = /^data:([^;]+);base64,(.+)$/.exec(url)!;
  return { url, base64, ext: EXT[type] ?? 'png' };
}
