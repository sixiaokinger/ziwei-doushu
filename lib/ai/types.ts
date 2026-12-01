export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}
export interface Reference {
  id: string;
  source: string;
  text: string;
  tags: string[];
}
export interface ChatTurn {
  question: string;
  answer: string;
  reasoning?: string;
  status: 'complete' | 'stopped' | 'error';
  references: Reference[];
  messages: Message[];
}
export interface Conversation {
  id: string;
  personId: string;
  title: string;
  updatedAt: string;
  turns: ChatTurn[];
}
