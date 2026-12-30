export const reportDetailLevels = ['concise', 'balanced', 'detailed'] as const;
export type ReportDetail = typeof reportDetailLevels[number];
export const defaultReportDetail: ReportDetail = 'concise';

const guidance: Record<ReportDetail, string> = {
  concise: 'Aim for a summary of at most 50 words, node titles of 8 words, subheaders of 25 words, findings of 30 words, behavior explanations and recommendations of 40 words, and relationship descriptions of 15 words. Prefer source references to code excerpts unless the excerpt is decisive evidence. Include only distinct, decision-relevant findings.',
  balanced: 'Aim for a summary of 80 words, subheaders of 40 words, and individual findings of 60 words. Include relevant supporting explanations and short evidence excerpts.',
  detailed: 'Include comprehensive relevant reasoning, supporting evidence, alternative explanations and edge cases. Keep individual findings independently assessable and avoid filler.',
};

export function reportDetailInstructions(level: ReportDetail): string {
  return '# Report Detail: ' + level + '\n\n' +
    'Investigate thoroughly at every level. This selection controls presentation, not research scope, and takes precedence over conflicting verbosity preferences in the selected strategy. Do not repeat findings across sections except for essential orientation. Preserve decisive evidence, uncertainty, relevant conditions and source references. Word targets are guidance, not hard limits; exceed them when necessary for accuracy. Never omit distinct material findings merely to shorten the report.\n\n' + guidance[level];
}
