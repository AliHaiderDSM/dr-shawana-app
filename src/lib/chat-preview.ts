export const DELETED_PREVIEW = 'This message was deleted';

export function chatPreview(lastMessage: string | null, mine?: boolean): string | null {
  if (lastMessage === null || !mine) return lastMessage;
  if (lastMessage === DELETED_PREVIEW) return 'You deleted this message';
  return `You: ${lastMessage}`;
}
