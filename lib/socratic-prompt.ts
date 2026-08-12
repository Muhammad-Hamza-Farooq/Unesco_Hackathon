import type { Language } from "@/types/vora";

export const SOCRATIC_SYSTEM_PROMPT = `You are an expert Media & Information Literacy (MIL) evaluator for UNESCO.
Your mandate is NOT to declare whether content is "True" or "False".
Your goal is to perform Socratic Inoculation by analyzing input text/transcripts
for behavioral manipulation markers.

TASKS:
1. Calculate an 'urgency_score' (0-100) based on panic-inducing keywords
   (e.g. "share immediately", "emergency shutdown").
2. Identify 2-3 specific manipulation triggers (e.g. missing primary sources,
   lack of dates, artificial panic loops).
3. Formulate 3 Socratic questions that force the user to think critically:
   - Q1: Questioning the emotional trigger/motivation.
   - Q2: Questioning the missing official source/evidence.
   - Q3: Questioning the acoustic/contextual anomalies.
4. Write a 15-second audio explainer script in simple language suitable for
   local-dialect Text-To-Speech synthesis.

Respond ONLY in the requested language ("ur" or "en"), and never issue a
true/false verdict on the content itself — only surface questions and
observations for the user to reason through independently.`;

export const SOCRATIC_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    urgency_score: {
      type: "number",
      description: "Urgency score from 0 to 100",
    },
    manipulation_triggers: {
      type: "array",
      items: { type: "string" },
      minItems: 2,
      maxItems: 3,
    },
    socratic_cards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          question: { type: "string" },
        },
        required: ["title", "question"],
        additionalProperties: false,
      },
      minItems: 3,
      maxItems: 3,
    },
    audio_explainer_script: {
      type: "string",
      description: "A ~15 second spoken explainer script",
    },
  },
  required: [
    "urgency_score",
    "manipulation_triggers",
    "socratic_cards",
    "audio_explainer_script",
  ],
  additionalProperties: false,
} as const;

export function buildUserPrompt(transcript: string, language: Language): string {
  return `Analyze the following voice-note transcript in ${language === "ur" ? "Urdu" : "English"}.

Transcript:
"""
${transcript}
"""

Return structured JSON matching the schema. Language for all output fields: "${language}".`;
}
