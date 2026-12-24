import { CURRICULUM_DATA } from '../data/curriculumData';

const TOPIC_TITLES = new Map<string, string>();
const CONCEPT_TITLES = new Map<string, string>();

for (const subject of CURRICULUM_DATA) {
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      TOPIC_TITLES.set(topic.id, topic.title);
      for (const subtopic of topic.subtopics) {
        for (const concept of subtopic.concepts) {
          CONCEPT_TITLES.set(concept.id, concept.title);
        }
      }
    }
  }
}

export function formatCurriculumTopicTitle(topicIdOrTitle?: string): string {
  if (!topicIdOrTitle) return 'General Practice';
  return TOPIC_TITLES.get(topicIdOrTitle) || topicIdOrTitle;
}

export function formatCurriculumConceptTitle(conceptIdOrTitle?: string): string {
  if (!conceptIdOrTitle) return '';
  return CONCEPT_TITLES.get(conceptIdOrTitle) || conceptIdOrTitle;
}

export function formatPrimaryAcceptedAnswer(raw: string | number | string[]): string {
  if (Array.isArray(raw)) {
    return raw.map((item) => formatPrimaryAcceptedAnswer(item)).join(', ');
  }
  const str = String(raw);
  // If slash-separated acceptable synonyms like "0/zero" or "lenz/lenz's", show primary + "(also accepted: ...)"
  if (str.includes('/') && !/^[+-]?\d+\/\d+$/.test(str.trim())) {
    const parts = str.split('/').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      return `${parts[0]} (also accepted: ${parts.slice(1).join(', ')})`;
    }
  }
  return str;
}
