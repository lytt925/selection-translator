import {Notice} from "obsidian";
import {t} from "../i18n";
import type TranslationPlugin from "../main";
import {capturePdfRect} from "../pdf/pdf-rect-capture";
import {selectPdfRect} from "../pdf/pdf-rect-selection";
import {IMAGE_INPUT_PLACEHOLDER} from "../translation/providers/shared";
import {startCommandNotice} from "../ui/command-notice";
import {showTranslationPanel} from "../ui/translation-panel";

/**
 * Translate a rectangle dragged on the PDF. Identical to selection
 * translation (same prompt profile, cache, queue, result panel) except the
 * source is the cropped image, which a multimodal model reads directly.
 */
export async function translatePdfRect(plugin: TranslationPlugin): Promise<void> {
	const selection = await selectPdfRect(plugin);
	if (!selection) {
		return;
	}

	const commandName = t(plugin, "command.translatePdfRect");
	const image = await capturePdfRect(plugin, selection);
	if (!image) {
		new Notice(t(plugin, "notice.pdfRectCaptureFailed"));
		return;
	}

	const notice = startCommandNotice({plugin, title: commandName, message: t(plugin, "quick.translating")});
	try {
		const result = await plugin.translateService.translateImageWithCache({
			text: IMAGE_INPUT_PLACEHOLDER,
			image: {base64: image.base64, mimeType: image.mimeType},
			sourceLanguage: plugin.settings.sourceLanguage,
			targetLanguage: plugin.settings.targetLanguage,
			settings: plugin.settings,
		});

		showTranslationPanel(plugin, {
			sourceText: "",
			sourceImageUrl: image.dataUrl,
			translatedText: result.text,
			showSourceText: plugin.settings.showSourceText,
			anchorPoint: {x: selection.right, y: selection.bottom},
		});
		notice.success(t(plugin, "notice.translationCompleted"));
	} catch (error) {
		console.error("Failed to translate PDF rectangle", error);
		notice.fail(error, {commandName});
	}
}
