import { describe, expect, it } from '@jest/globals';
import { chatPreview } from './chat-preview';

describe('chatPreview', () => {
  it('adds You: only for my own last message', () => {
    expect(chatPreview('Hello', true)).toBe('You: Hello');
    expect(chatPreview('Hello', false)).toBe('Hello');
    expect(chatPreview('Hello')).toBe('Hello');
    expect(chatPreview(null, true)).toBeNull();
  });

  it('shows my deleted message as deleted by me', () => {
    expect(chatPreview('This message was deleted', true)).toBe('You deleted this message');
    expect(chatPreview('This message was deleted', false)).toBe('This message was deleted');
  });
});
