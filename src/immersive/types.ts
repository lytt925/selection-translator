import type {ProtectedToken} from "../markdown/markdown-ast";
export type ImmersiveMode = "bilingual" | "translation-only" | "hover" | "write";
export type ImmersiveStyle = "blockquote" | "weakened" | "border" | "background" | "custom";

export interface TranslationBlock {
	id: string;
	sourceText: string;
	/** Inline code swapped out of `sourceText`, restored after translation. */
	protectedTokens?: ProtectedToken[];
	filePath?: string;
	headingPath?: string[];
	startLine?: number;
	endLine?: number;
}

export type ImmersivePlacement = "after" | "inside";

export interface RenderedTranslationTarget {
	block: TranslationBlock;
	element: HTMLElement;
	placement: ImmersivePlacement;
	compact: boolean;
}
