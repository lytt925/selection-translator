import {TranslationError} from "../errors";
import type {TranslateRequest, TranslationProviderConfig} from "../types";

export interface ChatCompletionResponse {
	choices?: Array<{
		message?: {
			content?: string;
		};
		finish_reason?: string;
	}>;
}

export function assertNotTruncated(label: string, reason: string | undefined): void {
	if (reason === "length" || reason === "max_tokens" || reason === "MAX_TOKENS") {
		throw new TranslationError(`${label} output was truncated by max output tokens. Increase Max output tokens and try again.`);
	}
}

export function getMaxOutputTokens(config: TranslationProviderConfig): number | undefined {
	const value = Number(config.maxOutputTokens);
	return Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined;
}

export function getProviderConfig(request: TranslateRequest): TranslationProviderConfig {
	if (!request.providerConfig) {
		throw new TranslationError("No provider config was selected.");
	}
	return request.providerConfig;
}

export function getSystemPrompt(request: TranslateRequest): string {
	return getBuiltPrompt(request).systemPrompt;
}

export const IMAGE_INPUT_PLACEHOLDER = "(The text to translate is in the attached image. Translate it; do not just transcribe it.)";

function createImagePromptAddendum(targetLanguage: string): string {
	return `## Image input
The text to translate is not in the message. It is in the attached image, a cropped region of a PDF page. Read the text directly from the image and translate it following the rules above.
- This is a translation task, not transcription. Every sentence in the image must appear in the output in ${targetLanguage}. Never return the original wording as-is and never output a transcription of the image. Only code, URLs, citations, proper nouns, and passages already written in ${targetLanguage} stay unchanged.
- Keep the reading order and structure (headings, paragraphs, lists, tables). For multi-column layouts, read column by column.
- Write formulas as LaTeX ($...$ / $$...$$).
- Translate text inside figures only when it is legible; do not describe the pictures.
- Output only the translation. If there is no readable text, say so in one short line.`;
}

export function getImageSystemPrompt(request: TranslateRequest): string {
	return `${getSystemPrompt(request)}\n\n${createImagePromptAddendum(request.targetLanguage)}`;
}

export function createUserPrompt(request: TranslateRequest): string {
	return getBuiltPrompt(request).userPrompt;
}

function getBuiltPrompt(request: TranslateRequest) {
	if (!request.builtPrompt) {
		throw new TranslationError("No translation prompt was built for the request.");
	}
	return request.builtPrompt;
}
