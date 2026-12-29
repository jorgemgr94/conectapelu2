import { describe, expect, it } from 'vitest';
import { detectImageType } from './images';

const bytes = (value: string) => Uint8Array.from(value, (char) => char.charCodeAt(0));

describe('detectImageType', () => {
  it.each([
    ['\xff\xd8\xff\xe0', 'image/jpeg'],
    ['\x89PNG\r\n\x1a\n', 'image/png'],
    ['RIFF\0\0\0\0WEBP', 'image/webp'],
    ['GIF89a', 'image/gif'],
    ['<svg onload="alert(1)">', null],
    ['<html>', null],
    ['', null],
  ])('reads %j', (content, type) => {
    expect(detectImageType(bytes(content))).toBe(type);
  });
});
