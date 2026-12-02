// Official model IDs, checked 2026-12-01:
// https://api-docs.deepseek.com/quick_start/pricing/
// deepseek-flash currently serves DeepSeek-V4.1-Flash-1017.
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-flash';
export const DEEPSEEK_MODELS: readonly string[] = [DEFAULT_DEEPSEEK_MODEL, 'deepseek-v4-pro'];

export function migrateDeepSeekModel(baseUrl: string, model: string): string {
  const legacyModels = [
    'deepseek-chat',
    'deepseek-reasoner',
    'deepseek-v4-flash',
    'deepseek-v4-flash-vision-exp',
  ];
  if (!legacyModels.includes(model.trim())) return model;
  try {
    // Third-party endpoints may still require their own legacy model IDs.
    if (new URL(baseUrl.trim()).origin === 'https://api.deepseek.com')
      return DEFAULT_DEEPSEEK_MODEL;
  } catch {
    // Keep invalid URLs for the existing settings validation to report.
  }
  return model;
}
