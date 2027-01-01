import {Notice} from "obsidian";
import {t} from "../i18n";
import type TranslationPlugin from "../main";
import {findPdfLeaf} from "./pdf-selection";

const MODE_CLASS = "selection-translator-rect-mode";
const BOX_CLASS = "selection-translator-select-box";
/** Drags smaller than this (px) are treated as a click, not a selection. */
const MIN_SIZE_PX = 8;

export interface PdfRectSelection {
	pageEl: HTMLElement;
	pageNumber: number;
	/** Selection in viewport coordinates. */
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/**
 * Lets the user drag a rectangle on a page of the active PDF, like PDF++'s
 * rectangular selection. Resolves with the rectangle, or null when cancelled
 * (Esc, a click without dragging, or starting a new selection command).
 */
let cancelCurrent: (() => void) | null = null;

export function selectPdfRect(plugin: TranslationPlugin): Promise<PdfRectSelection | null> {
	cancelCurrent?.();

	const leaf = findPdfLeaf(plugin);
	if (!leaf) {
		new Notice(t(plugin, "notice.noPdfView"));
		return Promise.resolve(null);
	}

	const root = leaf.view.containerEl;
	const doc = root.ownerDocument;
	root.addClass(MODE_CLASS);
	new Notice(t(plugin, "notice.pdfRectHint"), 4000);

	return new Promise(resolve => {
		let boxEl: HTMLElement | null = null;
		let dragCleanup: (() => void) | null = null;

		const finish = (result: PdfRectSelection | null): void => {
			dragCleanup?.();
			boxEl?.remove();
			root.removeClass(MODE_CLASS);
			root.removeEventListener("pointerdown", onPointerDown, true);
			doc.removeEventListener("keydown", onKeyDown, true);
			cancelCurrent = null;
			resolve(result);
		};
		cancelCurrent = () => finish(null);

		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				finish(null);
			}
		};

		const onPointerDown = (event: PointerEvent): void => {
			if (event.button !== 0 || !(event.target instanceof HTMLElement)) {
				return;
			}
			const pageEl = event.target.closest<HTMLElement>("div.page[data-page-number]");
			const pageNumber = Number(pageEl?.dataset.pageNumber);
			if (!pageEl || !Number.isFinite(pageNumber)) {
				return;
			}

			event.preventDefault();
			event.stopPropagation();

			// Tracked relative to the page so the box stays put if the viewer scrolls mid-drag.
			const startRect = pageEl.getBoundingClientRect();
			const startX = event.clientX - startRect.left;
			const startY = event.clientY - startRect.top;
			let current = {left: 0, top: 0, right: 0, bottom: 0};
			boxEl = pageEl.createDiv({cls: BOX_CLASS});

			const onMove = (moveEvent: PointerEvent): void => {
				const pageRect = pageEl.getBoundingClientRect();
				const x = moveEvent.clientX - pageRect.left;
				const y = moveEvent.clientY - pageRect.top;
				const left = Math.min(startX, x);
				const top = Math.min(startY, y);
				const right = Math.max(startX, x);
				const bottom = Math.max(startY, y);
				current = {left: pageRect.left + left, top: pageRect.top + top, right: pageRect.left + right, bottom: pageRect.top + bottom};
				// Absolutely positioned children are relative to the padding box.
				boxEl?.setCssStyles({
					left: `${left - pageEl.clientLeft}px`,
					top: `${top - pageEl.clientTop}px`,
					width: `${right - left}px`,
					height: `${bottom - top}px`,
				});
				moveEvent.preventDefault();
			};

			const onUp = (): void => {
				const big = current.right - current.left >= MIN_SIZE_PX && current.bottom - current.top >= MIN_SIZE_PX;
				finish(big ? {pageEl, pageNumber, ...current} : null);
			};

			doc.addEventListener("pointermove", onMove);
			doc.addEventListener("pointerup", onUp, {once: true});
			dragCleanup = () => {
				doc.removeEventListener("pointermove", onMove);
				doc.removeEventListener("pointerup", onUp);
			};
		};

		root.addEventListener("pointerdown", onPointerDown, true);
		doc.addEventListener("keydown", onKeyDown, true);
	});
}

export function cancelPdfRectSelection(): void {
	cancelCurrent?.();
}
