import { describe, expect, it } from 'vitest';
import { NotImplemented, generateIdentity } from '../src/index.js';

describe('crypto P0 stubs', () => {
  it('throws NotImplemented for unimplemented functions', () => {
    expect(() => generateIdentity()).toThrow(NotImplemented);
  });
});
