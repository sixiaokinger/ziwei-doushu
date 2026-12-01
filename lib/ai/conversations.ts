import { usingDB } from '../archive/db';
import type { Conversation } from './types';
export const listConversations = (id: string) =>
  usingDB(async (db) =>
    (await db.getAllFromIndex('conversations', 'by-person', id)).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    ),
  );
export const saveConversation = (c: Conversation) =>
  usingDB(async (db) => {
    const tx = db.transaction(['persons', 'conversations'], 'readwrite');
    if (!(await tx.objectStore('persons').get(c.personId))) {
      await tx.done;
      throw new Error('人物档案已删除，无法保存对话。');
    }
    await tx.objectStore('conversations').put(c);
    await tx.done;
  });
export const deleteConversation = (id: string) => usingDB((db) => db.delete('conversations', id));
export const newConversation = (personId: string): Conversation => ({
  id: crypto.randomUUID(),
  personId,
  title: '新对话',
  updatedAt: new Date().toISOString(),
  turns: [],
});
