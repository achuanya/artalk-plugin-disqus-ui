import { describe, expect, it, vi } from 'vitest'
import { sha256Hex, sha256HexSync } from '../src/utils/sha256'

const VECTORS: ReadonlyArray<{ input: string; expected: string }> = [
  {
    input: '',
    expected: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  },
  {
    input: 'abc',
    expected: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  },
  {
    input: '名字（必填）',
    expected: '4c49d27eb83275d3abe3f61c9aa8426c81610ead7065a7b4c5e55118c41aea7c',
  },
  {
    input: '😀 emoji',
    expected: 'c5db20e64d86b693d8e312b379cfdd211311f63f3743831e6f4139344b39d762',
  },
  {
    // Multi-block message (1000 bytes) to exercise padding and block iteration.
    input: 'a'.repeat(1000),
    expected: '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3',
  },
]

describe('sha256HexSync', () => {
  it.each(VECTORS)('hashes $input', ({ input, expected }) => {
    expect(sha256HexSync(input)).toBe(expected)
  })
})

describe('sha256Hex', () => {
  it.each(VECTORS)('hashes $input', async ({ input, expected }) => {
    await expect(sha256Hex(input)).resolves.toBe(expected)
  })

  it('falls back to the pure JS implementation when SubtleCrypto is unavailable', async () => {
    vi.stubGlobal('crypto', {})
    try {
      await expect(sha256Hex('abc')).resolves.toBe(VECTORS[1].expected)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
