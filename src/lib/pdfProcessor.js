import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Use Vite's asset handling for the worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/**
 * Clean and count words in a string
 */
const countWords = (text) => {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
};

/**
 * Process PDF and return word counts broken down by section
 */
export const processPdf = async (file, options) => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;

    let foundReferences = false;
    let foundAppendix = false;

    const results = {
        total: 0,
        main: 0,
        references: 0,
        tablesAndFigures: 0,
        appendix: 0,
        titlePage: 0,
        pages: []
    };

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();

        // Group items by Y coordinate to reconstruct lines
        // PDF.js coordinates: transform[4] is X, transform[5] is Y
        const itemsByY = {};
        content.items.forEach(item => {
            if (item.str === undefined) return;
            // Round Y coordinate to group items that are roughly on the same line
            const y = Math.round(item.transform[5] * 2) / 2;
            if (!itemsByY[y]) itemsByY[y] = [];
            itemsByY[y].push(item);
        });

        // Sort lines from top to bottom (Y decreases as we go down)
        const sortedYs = Object.keys(itemsByY).sort((a, b) => b - a);

        const lines = sortedYs.map(y => {
            // Sort items on the same line by X coordinate
            return itemsByY[y]
                .sort((a, b) => a.transform[4] - b.transform[4])
                .map(item => item.str)
                .join(' ')
                .trim();
        });

        let pageWordsCount = 0;
        let pageExcludedCount = 0;
        let carryOver = "";

        // Title page exclusion logic
        if (i === 1 && options.excludeTitlePage) {
            const pageText = lines.join(' ');
            const wordCount = countWords(pageText);
            results.titlePage += wordCount;
            results.pages.push({ page: i, count: 0, excluded: wordCount, type: 'title' });
            continue;
        }

        // Process lines
        for (let j = 0; j < lines.length; j++) {
            let line = lines[j];
            if (!line) continue;

            // Heal words split by hyphens from the PREVIOUS line
            if (carryOver) {
                // Prepend the carry-over to the first word of the current line
                const parts = line.split(/(\s+)/); // Split while keeping spaces
                parts[0] = carryOver + parts[0];
                line = parts.join('');
                carryOver = "";
            }

            // Check if THIS line ends with a hyphen and needs careful handling
            // We only carry over if it's a word-like string followed by a hyphen
            if (line.endsWith('-') && !line.endsWith(' -')) {
                const words = line.split(/\s+/);
                const lastWord = words[words.length - 1];
                if (lastWord.length > 1) { // It's a fragment, not just a dash
                    carryOver = lastWord.slice(0, -1); // Save fragment without the '-'
                    // Remove that fragment from the current line count
                    line = line.substring(0, line.lastIndexOf(lastWord)).trim();
                }
            }

            const cleanLine = line.replace(/^\d+[.\s]+/, '').trim().toLowerCase();

            // Detection of section headers
            if (!foundReferences && (
                cleanLine === 'references' ||
                cleanLine === 'bibliography' ||
                cleanLine === 'literature cited' ||
                (cleanLine.startsWith('references') && cleanLine.length < 20)
            )) {
                foundReferences = true;
            }

            if (!foundAppendix && (
                cleanLine === 'appendix' ||
                cleanLine.startsWith('appendix ') ||
                cleanLine.startsWith('appendices') ||
                (cleanLine.startsWith('appendix') && cleanLine.length < 20)
            )) {
                foundAppendix = true;
            }

            // Detect Tables and Figures
            const isTableOrFigure = /^(Table|Tab\.|Figure|Fig\.)\s+\d+/i.test(line);

            const wordCount = countWords(line);

            if (foundAppendix) {
                if (options.excludeAppendix) {
                    results.appendix += wordCount;
                    pageExcludedCount += wordCount;
                } else {
                    results.main += wordCount;
                    pageWordsCount += wordCount;
                }
            } else if (foundReferences) {
                if (options.excludeReferences) {
                    results.references += wordCount;
                    pageExcludedCount += wordCount;
                } else {
                    results.main += wordCount;
                    pageWordsCount += wordCount;
                }
            } else if (isTableOrFigure && options.excludeTablesAndFigures) {
                results.tablesAndFigures += wordCount;
                pageExcludedCount += wordCount;
            } else {
                results.main += wordCount;
                pageWordsCount += wordCount;
            }
        }

        results.pages.push({ page: i, count: pageWordsCount, excluded: pageExcludedCount });
        results.total += (pageWordsCount + pageExcludedCount);
    }

    return results;
};
