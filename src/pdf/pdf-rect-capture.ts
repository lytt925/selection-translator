import type TranslationPlugin from "../main";
import type {PdfPageViewLike, PdfPlusLibLike, PdfViewLike} from "./pdf-plus-types";
import {findPdfLeaf} from "./pdf-selection";
import type {PdfRectSelection} from "./pdf-rect-selection";

/** Render scale (x PDF points) for PDF++ re-rendering: sharp small print without huge images. */
const RENDER_RESOLUTION = 3;
const JPEG_QUALITY = 0.92;

export interface PdfRectImage {
	base64: string;
	mimeType: string;
	dataUrl: string;
}

/**
 * Produces an image of the selected rectangle. Prefers PDF++'s
 * `pdfPageToImageDataUrl`, which re-renders just that page at high
 * resolution through PDF.js; if PDF++ or the viewer internals are
 * unavailable, crops the page canvas that is already on screen.
 */
export async function capturePdfRect(plugin: TranslationPlugin, selection: PdfRectSelection): Promise<PdfRectImage | null> {
	const canvas = selection.pageEl.querySelector("canvas");
	if (!canvas) {
		return null;
	}
	const canvasRect = canvas.getBoundingClientRect();
	if (canvasRect.width === 0 || canvasRect.height === 0) {
		return null;
	}

	const dataUrl = await renderWithPdfPlus(plugin, selection, canvasRect) ?? cropCanvas(canvas, canvasRect, selection);
	if (!dataUrl) {
		return null;
	}
	const comma = dataUrl.indexOf(",");
	const mimeType = /^data:([^;]+);/.exec(dataUrl)?.[1] ?? "image/jpeg";
	return {base64: dataUrl.slice(comma + 1), mimeType, dataUrl};
}

async function renderWithPdfPlus(plugin: TranslationPlugin, selection: PdfRectSelection, canvasRect: DOMRect): Promise<string | null> {
	try {
		const lib = (plugin.app as unknown as {plugins?: {plugins?: Record<string, {lib?: PdfPlusLibLike} | undefined>}})
			.plugins?.plugins?.["pdf-plus"]?.lib;
		const view = findPdfLeaf(plugin)?.view as unknown as PdfViewLike | undefined;
		const pageView: PdfPageViewLike | undefined = view?.viewer?.child?.getPage?.(selection.pageNumber);
		const normalizeRect = window.pdfjsLib?.Util?.normalizeRect;
		if (!lib || !pageView?.pdfPage || !normalizeRect) {
			return null;
		}

		// Same conversion PDF++ uses for its own rectangular selection.
		const left = selection.left - canvasRect.left;
		const right = selection.right - canvasRect.left;
		const top = selection.top - canvasRect.top;
		const bottom = selection.bottom - canvasRect.top;
		const cropRect = normalizeRect([...pageView.getPagePoint(left, bottom), ...pageView.getPagePoint(right, top)]);
		const dataUrl = await lib.pdfPageToImageDataUrl(pageView.pdfPage, {
			type: "image/jpeg",
			encoderOptions: JPEG_QUALITY,
			resolution: RENDER_RESOLUTION,
			cropRect,
		});
		return dataUrl.startsWith("data:image/") ? dataUrl : null;
	} catch (error) {
		console.warn("PDF++ rendering failed, cropping the on-screen canvas instead", error);
		return null;
	}
}

function cropCanvas(canvas: HTMLCanvasElement, canvasRect: DOMRect, selection: PdfRectSelection): string | null {
	const scaleX = canvas.width / canvasRect.width;
	const scaleY = canvas.height / canvasRect.height;
	const sx = Math.max(0, (selection.left - canvasRect.left) * scaleX);
	const sy = Math.max(0, (selection.top - canvasRect.top) * scaleY);
	const sw = Math.min(canvas.width - sx, (selection.right - selection.left) * scaleX);
	const sh = Math.min(canvas.height - sy, (selection.bottom - selection.top) * scaleY);
	if (sw < 1 || sh < 1) {
		return null;
	}

	const out = activeDocument.createElement("canvas");
	out.width = Math.round(sw);
	out.height = Math.round(sh);
	const ctx = out.getContext("2d");
	if (!ctx) {
		return null;
	}
	// PDF.js canvases can be transparent; JPEG would turn that black.
	ctx.fillStyle = "#fff";
	ctx.fillRect(0, 0, out.width, out.height);
	ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
	return out.toDataURL("image/jpeg", JPEG_QUALITY);
}
