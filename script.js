import glyphs from './spritesheet_index.json' with { type: 'json' };
import keyGlyphNames from './key_glyphs.json' with { type: 'json' };
import keyTranslations from './key_translations.json' with { type: 'json' };
import comboConfig from './combos.json' with { type: 'json' };

(() => {
    const keyboard = document.querySelector(".keyboard");
    const output = document.querySelector("#typed-output");
    const picker = document.querySelector("#glyph-picker");
    const glyphList = document.querySelector("#glyph-list");
    const comboChoices = document.querySelector("#combo-choices");
    const comboBuilder = document.querySelector(".combo-builder");
    const comboInputPreview = document.querySelector("#combo-input-preview");
    const comboBuilderStatus = document.querySelector("#combo-builder-status");
    const comboManagerButton = document.querySelector("#manage-combos");
    const comboManager = document.querySelector("#combo-manager");
    const comboManagerList = document.querySelector("#combo-manager-list");
    const comboManagerStatus = document.querySelector("#combo-manager-status");
    const randomGlyphButton = document.querySelector("#random-glyph");
    const chooseComboTargetButton = document.querySelector("#choose-combo-target");
    const leaveComboModeButton = document.querySelector("#leave-combo-mode");
    const randomGlyphPreview = document.querySelector("#random-glyph-preview");
    const randomGlyphProgress = document.querySelector("#random-glyph-progress");
    const saveComboButton = document.querySelector("#save-combo");
    const downloadCombosButton = document.querySelector("#download-combos");
    const importCombosButton = document.querySelector("#import-combos");
    const comboImportFile = document.querySelector("#combo-import-file");
    const comboImportStatus = document.querySelector("#combo-import-status");
    const exportKeyLayoutButton = document.querySelector("#export-key-layout");
    const glyphSearch = document.querySelector("#glyph-search");
    const glyphCount = document.querySelector("#glyph-count");
    const showSaveTranslations = document.querySelector("#show-save-translations");
    const definitionFile = document.querySelector("#definition-file");
    const definitionSearchScope = document.querySelector("#definition-search-scope");
    const definitionImportStatus = document.querySelector("#definition-import-status");
    const clearImportedDefinitionsButton = document.querySelector("#clear-imported-definitions");
    const pickerKey = document.querySelector("#glyph-picker-key");
    const pickerStatus = document.querySelector("#glyph-picker-status");
    const keys = keyboard ? [...keyboard.querySelectorAll("button")] : [];

    if (!keyboard || !output || !picker || !glyphList || !comboChoices || !comboBuilder ||
        !comboInputPreview || !comboBuilderStatus || !comboManagerButton || !comboManager ||
        !comboManagerList || !comboManagerStatus || !randomGlyphButton ||
        !chooseComboTargetButton || !leaveComboModeButton || !randomGlyphPreview || !randomGlyphProgress ||
        !saveComboButton || !downloadCombosButton || !importCombosButton || !comboImportFile ||
        !comboImportStatus || !exportKeyLayoutButton || !glyphSearch || !glyphCount ||
        !showSaveTranslations || !definitionFile || !definitionSearchScope || !definitionImportStatus ||
        !clearImportedDefinitionsButton ||
        !pickerKey || !pickerStatus) return;

    const symbolPairs = {
        "`": "~", "1": "!", "2": "@", "3": "#", "4": "$", "5": "%",
        "6": "^", "7": "&", "8": "*", "9": "(", "0": ")", "-": "_",
        "=": "+", "[": "{", "]": "}", "\\": "|", ";": ":", "'": '"',
        ",": "<", ".": ">", "/": "?"
    };
    const codeByLabel = {
        "`": "Backquote", "-": "Minus", "=": "Equal", "[": "BracketLeft",
        "]": "BracketRight", "\\": "Backslash", ";": "Semicolon", "'": "Quote",
        ",": "Comma", ".": "Period", "/": "Slash", "⊞": "MetaLeft", Menu: "ContextMenu",
        Backspace: "Backspace", Tab: "Tab", "Caps Lock": "CapsLock", Enter: "Enter",
        Shift: "Shift", Ctrl: "Control", Alt: "Alt", "↑": "ArrowUp",
        "←": "ArrowLeft", "↓": "ArrowDown", "→": "ArrowRight"
    };
    const glyphByIndex = new Map(glyphs.map(glyph => [glyph.index, glyph]));
    const glyphsByName = new Map(glyphs.map(glyph => [glyph.name, glyph]));
    const glyphsByUnicode = new Map(
        glyphs.filter(glyph => glyph.unicode).map(glyph => [glyph.unicode.toUpperCase(), glyph])
    );
    const sheetColumns = Math.max(...glyphs.map(glyph => glyph.col)) + 1;
    const sheetRows = Math.max(...glyphs.map(glyph => glyph.row)) + 1;
    const storageKey = "message-from-aliens-keyboard.assignments";
    let activeKey = null;
    let pickerPurpose = "key";
    let pickerPreviousSearchScope = null;
    let capsLock = false;
    let virtualShift = false;
    let customAssignments = new Map();
    let storageAvailable = true;

    let savedAssignments = null;
    try {
        savedAssignments = localStorage.getItem(storageKey);
    } catch (error) {
        storageAvailable = false;
        pickerStatus.textContent = `Browser storage is unavailable: ${error.message}`;
        console.error("Could not load keyboard mappings from local storage.", error);
    }

    if (savedAssignments) {
        const parsedAssignments = JSON.parse(savedAssignments);
        if (!parsedAssignments || typeof parsedAssignments !== "object" || Array.isArray(parsedAssignments)) {
            throw new Error("Saved key assignments must be a JSON object.");
        }

        for (const [code, index] of Object.entries(parsedAssignments)) {
            const layers = Number.isInteger(index) ? { normal: index } : index;
            if (!layers || typeof layers !== "object" || Array.isArray(layers)) {
                throw new Error(`Saved key assignment for "${code}" has an invalid format.`);
            }
            const normalizedLayers = {};
            for (const [layer, glyphIndex] of Object.entries(layers)) {
                if (!["normal", "shifted"].includes(layer) ||
                    !Number.isInteger(glyphIndex) || !glyphByIndex.has(glyphIndex)) {
                    throw new Error(`Saved key assignment for "${code}" has an invalid ${layer} symbol index.`);
                }
                normalizedLayers[layer] = glyphIndex;
            }
            customAssignments.set(code, normalizedLayers);
        }
    }

    const getEntryForTarget = target => {
        if (typeof target !== "string" || !target) return undefined;

        const codepointMatch = /^U\+([0-9A-F]{4,6})$/i.exec(target);
        if (codepointMatch) {
            const unicode = `U+${codepointMatch[1].toUpperCase()}`;
            return glyphsByUnicode.get(unicode) || { name: unicode, unicode };
        }

        return glyphsByName.get(target);
    };
    const definitionStorageKey = "message-from-aliens-keyboard.imported-definitions";
    const validateDefinitionMap = definitions => {
        if (!definitions || typeof definitions !== "object" || Array.isArray(definitions)) {
            throw new Error("Save JSON must contain a dict object of glyph names and definitions.");
        }
        for (const [name, definition] of Object.entries(definitions)) {
            if (!name || typeof definition !== "string") {
                throw new Error("Every saved definition must have a glyph name and text value.");
            }
        }
        return definitions;
    };
    let importedDefinitions = {};
    let importedDefinitionFileName = "";
    let definitionStorageAvailable = true;
    let savedDefinitions = null;
    try {
        savedDefinitions = localStorage.getItem(definitionStorageKey);
    } catch (error) {
        definitionStorageAvailable = false;
        definitionImportStatus.textContent = `Browser storage is unavailable: ${error.message}`;
        console.error("Could not load imported definitions from local storage.", error);
    }
    if (savedDefinitions) {
        try {
            const saved = JSON.parse(savedDefinitions);
            importedDefinitions = validateDefinitionMap(saved.definitions);
            importedDefinitionFileName = typeof saved.fileName === "string" ? saved.fileName : "imported save";
        } catch (error) {
            definitionImportStatus.textContent = `Could not load saved definitions: ${error.message}`;
            console.error("Saved imported definitions are invalid.", error);
        }
    }
    const updateDefinitionControls = () => {
        const hasDefinitions = Object.keys(importedDefinitions).length > 0;
        definitionSearchScope.disabled = !hasDefinitions;
        clearImportedDefinitionsButton.disabled = !hasDefinitions;
        showSaveTranslations.disabled = !hasDefinitions;
        if (!hasDefinitions) showSaveTranslations.checked = false;
        definitionSearchScope.value = hasDefinitions ? "definitions" : "all";
    };
    updateDefinitionControls();
    if (Object.keys(importedDefinitions).length) {
        definitionImportStatus.textContent = `Loaded ${Object.keys(importedDefinitions).length} definitions from ${importedDefinitionFileName}.`;
    }

    const glyphIdentity = glyph => glyph.index !== undefined
        ? `index:${glyph.index}`
        : glyph.unicode
            ? `unicode:${glyph.unicode.toUpperCase()}`
            : `name:${glyph.name}`;
    const comboKey = sequence => sequence.map(glyphIdentity).sort().join("\u001f");
    const comboStorageKey = "message-from-aliens-keyboard.combos";
    const copyComboConfig = config => {
        if (!config || !Array.isArray(config.rules) ||
            (config.baseGlyphs !== undefined && !Array.isArray(config.baseGlyphs))) {
            throw new Error("Combo data must contain a rules array and an optional baseGlyphs array.");
        }
        return {
            rules: config.rules.map((rule, index) => {
                if (!rule || !Array.isArray(rule.input) || !Array.isArray(rule.outputs)) {
                    throw new Error(`Combo rule ${index + 1} must contain input and outputs arrays.`);
                }
                return {
                    input: [...rule.input],
                    outputs: [...rule.outputs]
                };
            }),
            baseGlyphs: [...(config.baseGlyphs || [])]
        };
    };
    const mergeComboConfigs = (base, additional) => {
        if (!additional || !Array.isArray(additional.rules) ||
            (additional.baseGlyphs !== undefined && !Array.isArray(additional.baseGlyphs))) {
            throw new Error("Saved combo data must contain rules and an optional baseGlyphs array.");
        }
        const merged = copyComboConfig(base);
        for (const glyph of additional.baseGlyphs || []) {
            if (typeof glyph !== "string" || !getEntryForTarget(glyph)) {
                throw new Error("Saved base compositions refer to an unknown symbol.");
            }
            const identity = glyphIdentity(getEntryForTarget(glyph));
            if (!merged.baseGlyphs.some(target =>
                glyphIdentity(getEntryForTarget(target)) === identity
            )) {
                merged.baseGlyphs.push(glyph);
            }
        }
        for (const rule of additional.rules) {
            if (!rule || !Array.isArray(rule.input) || rule.input.length < 2 ||
                !rule.input.every(target => typeof target === "string") ||
                !Array.isArray(rule.outputs) || rule.outputs.length === 0 ||
                !rule.outputs.every(target => typeof target === "string")) {
                throw new Error("Saved combo rules must have at least two input symbols and one output symbol.");
            }
            const ruleInputs = rule.input.map(getEntryForTarget);
            if (ruleInputs.some(glyph => !glyph)) {
                throw new Error("Saved combo rules refer to an unknown input symbol.");
            }
            const ruleOutputs = rule.outputs.map(getEntryForTarget);
            if (ruleOutputs.some(glyph => !glyph)) {
                throw new Error("Saved combo rules refer to an unknown output symbol.");
            }
            const key = comboKey(ruleInputs);
            const existing = merged.rules.find(candidate => {
                const candidateInputs = candidate.input.map(getEntryForTarget);
                return candidateInputs.every(Boolean) && comboKey(candidateInputs) === key;
            });
            if (!existing) {
                const uniqueOutputs = [];
                rule.outputs.forEach((target, index) => {
                    if (!uniqueOutputs.some(existingTarget =>
                        glyphIdentity(getEntryForTarget(existingTarget)) === glyphIdentity(ruleOutputs[index])
                    )) {
                        uniqueOutputs.push(target);
                    }
                });
                merged.rules.push({
                    input: [...rule.input],
                    outputs: uniqueOutputs
                });
            } else {
                rule.outputs.forEach((target, index) => {
                    const identity = glyphIdentity(ruleOutputs[index]);
                    if (!existing.outputs.some(existingTarget =>
                        glyphIdentity(getEntryForTarget(existingTarget)) === identity
                    )) {
                        existing.outputs.push(target);
                    }
                });
            }
        }
        return merged;
    };
    if (!comboConfig || !Array.isArray(comboConfig.rules) ||
        (comboConfig.baseGlyphs !== undefined && !Array.isArray(comboConfig.baseGlyphs))) {
        throw new Error("Combo rules must contain a rules array and an optional baseGlyphs array.");
    }

    let comboState = copyComboConfig(comboConfig);
    let comboStorageAvailable = true;
    let upgradeSavedComboConfig = false;
    let savedComboConfig = null;
    try {
        savedComboConfig = localStorage.getItem(comboStorageKey);
    } catch (error) {
        comboStorageAvailable = false;
        comboBuilderStatus.textContent = `Browser storage is unavailable: ${error.message}`;
        console.error("Could not load combo rules from local storage.", error);
    }
    if (savedComboConfig) {
        const saved = JSON.parse(savedComboConfig);
        if (saved.version === 5) {
            comboState = copyComboConfig(saved);
        } else if (saved.version === 4) {
            comboState = copyComboConfig(saved);
            for (const rule of comboState.rules) {
                if (rule.input.length > 1 &&
                    rule.input.every(target => target === rule.input[0]) &&
                    /^[1-6]$/.test(rule.input[0])) {
                    rule.outputs = rule.outputs.filter(target => !/^[1-6]e-[1-5]$/.test(target));
                }
            }
            const negativeRepetitionRules = comboConfig.rules.filter(rule =>
                rule.input[0] === "negative" &&
                rule.outputs.some(target => /^[1-6]e-[1-5]$/.test(target))
            );
            comboState = mergeComboConfigs(comboState, {
                rules: negativeRepetitionRules,
                baseGlyphs: []
            });
            upgradeSavedComboConfig = true;
        } else if (saved.version === 3) {
            const negativeRepetitionRules = comboConfig.rules.filter(rule =>
                rule.input[0] === "negative" &&
                rule.outputs.some(target => /^[1-6]e-[1-5]$/.test(target))
            );
            comboState = mergeComboConfigs(copyComboConfig(saved), {
                rules: negativeRepetitionRules,
                baseGlyphs: []
            });
            upgradeSavedComboConfig = true;
        } else if (saved.version === 2) {
            const repetitionRules = comboConfig.rules.filter(rule =>
                rule.outputs.some(target => /^[1-6]e-?[1-5]$/.test(target))
            );
            comboState = mergeComboConfigs(copyComboConfig(saved), {
                rules: repetitionRules,
                baseGlyphs: []
            });
            upgradeSavedComboConfig = true;
        } else {
            comboState = mergeComboConfigs(comboState, saved);
            upgradeSavedComboConfig = true;
        }
    }

    const combosByInput = new Map();
    const comboRules = [];
    const rebuildComboIndex = () => {
        combosByInput.clear();
        comboRules.length = 0;
        for (const [ruleIndex, rule] of comboState.rules.entries()) {
            if (!Array.isArray(rule.input) || rule.input.length < 2 ||
                !rule.input.every(target => typeof target === "string") ||
                !Array.isArray(rule.outputs) || rule.outputs.length === 0 ||
                !rule.outputs.every(target => typeof target === "string")) {
                throw new Error(`Combo rule ${ruleIndex + 1} must have at least two input symbols and one output symbol.`);
            }
            const inputs = rule.input.map(getEntryForTarget);
            const outputs = rule.outputs.map(getEntryForTarget);
            if (inputs.some(glyph => !glyph)) {
                throw new Error(`Combo rule ${ruleIndex + 1} refers to an unknown input symbol.`);
            }
            if (outputs.some(glyph => !glyph)) {
                throw new Error(`Combo rule ${ruleIndex + 1} refers to an unknown output symbol.`);
            }
            comboRules.push({ inputs, outputs });
            const key = comboKey(inputs);
            const candidates = combosByInput.get(key) || [];
            for (const glyph of outputs) {
                if (!candidates.some(candidate => glyphIdentity(candidate) === glyphIdentity(glyph))) {
                    candidates.push(glyph);
                }
            }
            combosByInput.set(key, candidates);
        }
        if (!Array.isArray(comboState.baseGlyphs) ||
            comboState.baseGlyphs.some(target => typeof target !== "string" || !getEntryForTarget(target))) {
            throw new Error("Base compositions must refer to known glyph names or Unicode code points.");
        }
    };
    const getCompletedGlyphNames = () => {
        const completedNames = new Set();
        const addCompletedTarget = target => {
            const glyph = getEntryForTarget(target);
            if (glyph && glyphsByName.has(glyph.name)) completedNames.add(glyph.name);
        };
        for (const target of comboState.baseGlyphs) addCompletedTarget(target);
        for (const rule of comboState.rules) {
            for (const target of rule.outputs) addCompletedTarget(target);
        }
        return completedNames;
    };
    const updateRandomGlyphProgress = () => {
        const knownCount = getCompletedGlyphNames().size;
        const remaining = glyphs.length - knownCount;
        randomGlyphProgress.textContent =
            `Completed: ${knownCount} / ${glyphs.length} symbols · ${remaining} remaining`;
        randomGlyphButton.disabled = remaining === 0;
        if (remaining === 0 && randomGlyphPreview.childElementCount === 0) {
            randomGlyphPreview.textContent = "Every symbol has a combo or base composition.";
        } else if (remaining > 0 &&
            randomGlyphPreview.textContent === "Every symbol has a combo or base composition.") {
            randomGlyphPreview.textContent = "Choose a random glyph to begin.";
        }
    };
    rebuildComboIndex();
    updateRandomGlyphProgress();

    const getAssignedGlyphIndex = (key, layer = key.dataset.inputLayer || "normal") =>
        customAssignments.get(key.dataset.code)?.[layer];
    const getKeyEntry = (key, character, layer = key.dataset.inputLayer || "normal") => {
        const assignedIndex = getAssignedGlyphIndex(key, layer);
        return assignedIndex !== undefined
            ? glyphByIndex.get(assignedIndex)
            : getEntryForTarget(keyGlyphNames[character]);
    };
    const getCodeForTranslationKey = key => {
        if (key === "up") return "ArrowUp";
        if (key === "left") return "ArrowLeft";
        if (key === "down") return "ArrowDown";
        if (key === "right") return "ArrowRight";
        if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
        if (/^[0-9]$/.test(key)) return `Digit${key}`;
        return codeByLabel[key];
    };
    const getTranslationsByGlyphIndex = () => {
        const translationsByGlyphIndex = new Map();
        for (const [translationKey, translations] of Object.entries(keyTranslations)) {
            const code = getCodeForTranslationKey(translationKey);
            const key = keys.find(candidate => candidate.dataset.code === code);
            const glyph = key && getKeyEntry(key, key.dataset.inputCharacter, key.dataset.inputLayer);
            if (!glyph || !Number.isInteger(glyph.index)) continue;

            const aliases = translationsByGlyphIndex.get(glyph.index) || new Set();
            for (const translation of translations) aliases.add(translation);
            translationsByGlyphIndex.set(glyph.index, aliases);
        }
        return translationsByGlyphIndex;
    };
    const setSpriteBackground = (element, glyph, size) => {
        element.style.width = `${size}px`;
        element.style.height = `${size}px`;
        element.style.backgroundSize = `${sheetColumns * size}px ${sheetRows * size}px`;
        element.style.backgroundPosition = `${-glyph.col * size}px ${-glyph.row * size}px`;
    };
    let selectedRandomGlyph = null;
    let comboBuilderActive = false;
    let comboInputGlyphs = [];
    const setComboBuilderActive = active => {
        comboBuilderActive = active;
        comboBuilder.classList.toggle("is-active", active);
        leaveComboModeButton.hidden = !active;
    };
    const renderRandomGlyph = glyph => {
        randomGlyphPreview.replaceChildren();
        const preview = document.createElement("span");
        preview.className = "glyph-sprite random-glyph-sprite";
        preview.setAttribute("aria-hidden", "true");
        setSpriteBackground(preview, glyph, 56);
        randomGlyphPreview.append(preview);

        const description = document.createElement("span");
        description.textContent = `${glyph.name} · ${glyph.unicode || "No Unicode mapping"}`;
        randomGlyphPreview.append(description);
    };
    const renderComboInput = () => {
        comboInputPreview.replaceChildren();
        if (!comboInputGlyphs.length) {
            const empty = document.createElement("span");
            empty.className = "combo-input-empty";
            empty.textContent = "No glyphs yet";
            comboInputPreview.append(empty);
            return;
        }

        for (const token of comboInputGlyphs) {
            const preview = document.createElement("span");
            if (token.glyph && Number.isInteger(token.glyph.col) && Number.isInteger(token.glyph.row)) {
                preview.className = "glyph-sprite combo-input-glyph";
                preview.setAttribute("aria-label", token.glyph.name);
                preview.title = token.glyph.name;
                setSpriteBackground(preview, token.glyph, 32);
            } else if (token.glyph?.unicode) {
                preview.className = "output-glyph combo-input-glyph";
                preview.textContent = String.fromCodePoint(Number.parseInt(token.glyph.unicode.slice(2), 16));
                preview.title = token.glyph.name;
            } else {
                preview.className = "combo-input-fallback";
                preview.textContent = token.fallback;
                preview.title = token.fallback;
            }
            comboInputPreview.append(preview);
        }
    };
    const addGlyphToComboInput = (glyph, fallback = "") => {
        if (!comboBuilderActive) return;
        if (!glyph && !fallback) {
            comboBuilderStatus.textContent = "That key has no glyph to add to the combo.";
            return;
        }
        comboInputGlyphs.push({ glyph, fallback });
        renderComboInput();
    };
    const removeLastComboInputGlyph = () => {
        if (!comboBuilderActive || !comboInputGlyphs.length) return;
        comboInputGlyphs.pop();
        renderComboInput();
    };
    const showNextRandomGlyph = () => {
        comboBuilder.open = true;
        if (pendingWord.length) commitWord();
        const knownGlyphNames = getCompletedGlyphNames();
        const untranslatedGlyphs = glyphs.filter(glyph => !knownGlyphNames.has(glyph.name));
        const alternatives = selectedRandomGlyph
            ? untranslatedGlyphs.filter(glyph => glyphIdentity(glyph) !== glyphIdentity(selectedRandomGlyph))
            : untranslatedGlyphs;
        const availableGlyphs = alternatives.length ? alternatives : untranslatedGlyphs;
        if (!availableGlyphs.length) {
            selectedRandomGlyph = null;
            comboInputGlyphs = [];
            setComboBuilderActive(false);
            randomGlyphPreview.textContent = "Every symbol has a combo or base composition.";
            renderComboInput();
            comboBuilderStatus.textContent = "Every symbol already has a combo or base composition.";
            updateRandomGlyphProgress();
            return;
        }
        selectedRandomGlyph = availableGlyphs[Math.floor(Math.random() * availableGlyphs.length)];
        comboInputGlyphs = [];
        setComboBuilderActive(true);
        renderRandomGlyph(selectedRandomGlyph);
        renderComboInput();
        comboBuilderStatus.textContent = `Selected ${selectedRandomGlyph.name}. Use the glyph keyboard to enter its combo; press Enter to save and continue.`;
    };
    const leaveComboMode = () => {
        if (!comboBuilderActive) return;
        setComboBuilderActive(false);
        selectedRandomGlyph = null;
        comboInputGlyphs = [];
        randomGlyphPreview.textContent = "Choose a random glyph to begin.";
        renderComboInput();
        comboBuilderStatus.textContent = "Left combo mode. The unsaved draft was discarded; keyboard typing is active.";
    };
    const persistComboState = () => {
        if (!comboStorageAvailable) {
            comboBuilderStatus.textContent = "Saved for this session only; browser storage is unavailable. Download combos.json to keep it.";
            return false;
        }
        try {
            localStorage.setItem(comboStorageKey, JSON.stringify({
                ...comboState,
                version: 5
            }));
        } catch (error) {
            comboStorageAvailable = false;
            comboBuilderStatus.textContent = `Saved for this session only: ${error.message}. Download combos.json to keep it.`;
            console.error("Could not save combo rules to local storage.", error);
            updateRandomGlyphProgress();
            return false;
        }
        updateRandomGlyphProgress();
        return true;
    };
    if (upgradeSavedComboConfig) persistComboState();
    const saveRandomGlyphComposition = () => {
        if (!selectedRandomGlyph || !comboBuilderActive) {
            comboBuilderStatus.textContent = "Show a random glyph before saving a composition.";
            return false;
        }

        if (!comboInputGlyphs.length) {
            if (comboState.baseGlyphs.includes(selectedRandomGlyph.name)) {
                comboBuilderStatus.textContent = `${selectedRandomGlyph.name} is already marked as a base composition.`;
                return true;
            }
            comboState.baseGlyphs.push(selectedRandomGlyph.name);
            rebuildComboIndex();
            const saved = persistComboState();
            setComboBuilderActive(false);
            renderComboManager();
            if (saved) {
                comboBuilderStatus.textContent = `Marked ${selectedRandomGlyph.name} as a base composition. Download combos.json to update the project file.`;
            }
            return true;
        }

        const inputs = comboInputGlyphs.map(token => token.glyph);
        if (inputs.some(glyph => !glyph)) {
            comboBuilderStatus.textContent = "Every source key must have a mapped glyph before it can be saved.";
            return false;
        }
        if (inputs.length < 2) {
            comboBuilderStatus.textContent = "A combo needs at least two source glyphs. Leave it blank for a base composition.";
            return false;
        }

        const target = selectedRandomGlyph.name;
        const key = comboKey(inputs);
        let rule = comboState.rules.find(candidate => {
            const candidateInputs = candidate.input.map(getEntryForTarget);
            return candidateInputs.every(Boolean) && comboKey(candidateInputs) === key;
        });
        if (rule?.outputs.some(output => {
            const glyph = getEntryForTarget(output);
            return glyph && glyphIdentity(glyph) === glyphIdentity(selectedRandomGlyph);
        })) {
            comboBuilderStatus.textContent = `${target} is already a result for this combo.`;
            return true;
        }
        if (rule) rule.outputs.push(target);
        else comboState.rules.push({ input: inputs.map(glyph => glyph.name), outputs: [target] });

        rebuildComboIndex();
        const saved = persistComboState();
        setComboBuilderActive(false);
        comboInputGlyphs = [];
        renderComboInput();
        renderComboManager();
        if (saved) {
            comboBuilderStatus.textContent = `Added ${inputs.map(glyph => glyph.name).join(" + ")} → ${target}. Download combos.json to update the project file.`;
        }
        return true;
    };
    const downloadComboConfig = () => {
        const file = new Blob([`${JSON.stringify(comboState, null, 4)}\n`], {
            type: "application/json"
        });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = "combos.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
        comboBuilderStatus.textContent = "Downloaded combos.json. Replace the project file with it to keep your saved rules.";
    };
    let committedOutput = [];
    let pendingWord = [];
    let selectedComboIndex = 0;
    const getCurrentComboCandidates = () => {
        if (!pendingWord.length || pendingWord.some(token => !token.glyph)) return [];
        const candidates = new Map();
        const visited = new Set();
        const findCandidates = inputGlyphs => {
            const key = comboKey(inputGlyphs);
            if (visited.has(key)) return;
            visited.add(key);

            for (const glyph of combosByInput.get(key) || []) {
                candidates.set(glyphIdentity(glyph), glyph);
            }

            for (const rule of comboRules) {
                if (rule.inputs.length >= inputGlyphs.length) continue;
                const remaining = [...inputGlyphs];
                for (const input of rule.inputs) {
                    const inputIndex = remaining.findIndex(glyph =>
                        glyphIdentity(glyph) === glyphIdentity(input)
                    );
                    if (inputIndex < 0) break;
                    remaining.splice(inputIndex, 1);
                }
                if (remaining.length !== inputGlyphs.length - rule.inputs.length) continue;

                for (const outputGlyph of rule.outputs) {
                    findCandidates([...remaining, outputGlyph]);
                }
            }
        };
        findCandidates(pendingWord.map(token => token.glyph));
        return [...candidates.values()];
    };
    const appendGlyph = (glyph, fallback = "") => {
        const outputGlyph = document.createElement("span");
        outputGlyph.className = "output-glyph";

        if (glyph?.unicode) {
            outputGlyph.textContent = String.fromCodePoint(Number.parseInt(glyph.unicode.slice(2), 16));
        } else if (glyph && Number.isInteger(glyph.col) && Number.isInteger(glyph.row)) {
            outputGlyph.className = "glyph-sprite output-sprite";
            outputGlyph.setAttribute("aria-label", glyph.name);
            outputGlyph.title = glyph.name;
            setSpriteBackground(outputGlyph, glyph, 36);
        } else {
            outputGlyph.textContent = fallback;
        }

        output.append(outputGlyph);
        output.scrollTop = output.scrollHeight;
    };
    const appendSpace = () => {
        const spacer = document.createElement("span");
        spacer.className = "output-space";
        spacer.setAttribute("aria-hidden", "true");
        output.append(spacer);
    };
    const renderComboChoices = candidates => {
        comboChoices.replaceChildren();
        comboChoices.hidden = candidates.length < 2;
        if (candidates.length < 2) return;

        const hint = document.createElement("p");
        hint.className = "combo-hint";
        hint.textContent = `Combo ${selectedComboIndex + 1} of ${candidates.length} selected — press Tab to switch`;
        comboChoices.append(hint);

        const list = document.createElement("div");
        list.className = "combo-choice-list";
        for (const [index, glyph] of candidates.entries()) {
            const choice = document.createElement("div");
            choice.className = index === selectedComboIndex
                ? "combo-choice is-selected"
                : "combo-choice";
            choice.setAttribute("aria-label", glyph.name);

            const preview = document.createElement("span");
            preview.setAttribute("aria-hidden", "true");
            if (Number.isInteger(glyph.col) && Number.isInteger(glyph.row)) {
                preview.className = "glyph-sprite combo-choice-sprite";
                setSpriteBackground(preview, glyph, 40);
            } else if (glyph.unicode) {
                preview.className = "output-glyph combo-choice-sprite";
                preview.textContent = String.fromCodePoint(Number.parseInt(glyph.unicode.slice(2), 16));
            } else {
                preview.className = "combo-choice-sprite";
                preview.textContent = glyph.name;
            }
            choice.append(preview);

            const name = document.createElement("span");
            name.textContent = glyph.name;
            choice.append(name);
            list.append(choice);
        }
        comboChoices.append(list);
    };
    const renderOutput = () => {
        output.replaceChildren();
        for (const token of committedOutput) {
            if (token.space) appendSpace();
            else appendGlyph(token.glyph, token.fallback);
        }

        const candidates = getCurrentComboCandidates();
        if (candidates.length) {
            selectedComboIndex %= candidates.length;
            appendGlyph(candidates[selectedComboIndex]);
        } else {
            for (const token of pendingWord) appendGlyph(token.glyph, token.fallback);
        }
        renderComboChoices(candidates);
    };
    const makeGlyphSelect = (target, label) => {
        const select = document.createElement("select");
        select.setAttribute("aria-label", label);
        for (const glyph of glyphs) {
            const option = document.createElement("option");
            option.value = glyph.name;
            option.textContent = glyph.unicode ? `${glyph.name} · ${glyph.unicode}` : glyph.name;
            select.append(option);
        }
        const selectedGlyph = getEntryForTarget(target);
        if (selectedGlyph) select.value = selectedGlyph.name;
        return select;
    };
    const makeSymbolListEditor = (title, targets, minimum) => {
        const fieldset = document.createElement("fieldset");
        const legend = document.createElement("legend");
        legend.textContent = title;
        fieldset.append(legend);

        const rows = document.createElement("div");
        rows.className = "combo-manager-list";
        fieldset.append(rows);
        let values = [...targets];
        const renderRows = () => {
            rows.replaceChildren();
            values.forEach((target, index) => {
                const row = document.createElement("div");
                row.className = "combo-manager-symbol-row";
                const select = makeGlyphSelect(target, `${title} symbol ${index + 1}`);
                row.append(select);

                const removeButton = document.createElement("button");
                removeButton.type = "button";
                removeButton.textContent = "Remove";
                removeButton.disabled = values.length <= minimum;
                removeButton.addEventListener("click", () => {
                    values.splice(index, 1);
                    renderRows();
                });
                row.append(removeButton);
                rows.append(row);
            });
        };
        renderRows();

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.textContent = "Add symbol";
        addButton.addEventListener("click", () => {
            values.push(glyphs[0].name);
            renderRows();
        });
        fieldset.append(addButton);

        return {
            element: fieldset,
            getValues: () => [...rows.querySelectorAll("select")].map(select => select.value)
        };
    };
    const makeManagerButton = (text, onClick) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        button.addEventListener("click", onClick);
        return button;
    };
    const setComboManagerStatus = (saved, successMessage) => {
        comboManagerStatus.textContent = saved
            ? successMessage
            : `${successMessage} This change is only available for this session; browser storage could not save it.`;
    };
    const editComboRule = (ruleIndex, item) => {
        const rule = comboState.rules[ruleIndex];
        item.replaceChildren();
        const form = document.createElement("div");
        form.className = "combo-manager-form";
        const inputEditor = makeSymbolListEditor("Source glyphs (order does not matter)", rule.input, 2);
        const outputEditor = makeSymbolListEditor("Possible results", rule.outputs, 1);
        form.append(inputEditor.element, outputEditor.element);

        const actions = document.createElement("div");
        actions.className = "combo-manager-actions";
        actions.append(makeManagerButton("Save changes", () => {
            const inputs = inputEditor.getValues();
            const outputs = [...new Set(outputEditor.getValues())];
            if (inputs.length < 2 || !outputs.length) {
                comboManagerStatus.textContent = "A combo needs at least two source glyphs and one result.";
                return;
            }

            const inputGlyphs = inputs.map(getEntryForTarget);
            if (inputGlyphs.some(glyph => !glyph)) {
                comboManagerStatus.textContent = "Choose valid source glyphs.";
                return;
            }
            const inputKey = comboKey(inputGlyphs);
            const duplicateRule = comboState.rules.find((candidate, index) =>
                index !== ruleIndex &&
                comboKey(candidate.input.map(getEntryForTarget)) === inputKey
            );
            if (duplicateRule) {
                duplicateRule.outputs = [...new Set([...duplicateRule.outputs, ...outputs])];
                comboState.rules.splice(ruleIndex, 1);
            } else {
                comboState.rules[ruleIndex] = { input: inputs, outputs };
            }

            rebuildComboIndex();
            const saved = persistComboState();
            renderOutput();
            renderComboManager();
            setComboManagerStatus(saved, "Combo updated.");
        }));
        actions.append(makeManagerButton("Cancel", renderComboManager));
        form.append(actions);
        item.append(form);
    };
    const editBaseGlyph = (baseIndex, item) => {
        const select = makeGlyphSelect(comboState.baseGlyphs[baseIndex], "Base composition glyph");
        const form = document.createElement("div");
        form.className = "combo-manager-form";
        form.append(select);
        const actions = document.createElement("div");
        actions.className = "combo-manager-actions";
        actions.append(makeManagerButton("Save changes", () => {
            if (comboState.baseGlyphs.some((target, index) =>
                index !== baseIndex && getEntryForTarget(target)?.name === select.value
            )) {
                comboManagerStatus.textContent = `${select.value} is already a base composition.`;
                return;
            }
            comboState.baseGlyphs[baseIndex] = select.value;
            rebuildComboIndex();
            const saved = persistComboState();
            renderOutput();
            renderComboManager();
            setComboManagerStatus(saved, "Base composition updated.");
        }));
        actions.append(makeManagerButton("Cancel", renderComboManager));
        form.append(actions);
        item.replaceChildren(form);
    };
    const renderComboManager = () => {
        comboManagerList.replaceChildren();
        if (!comboState.rules.length && !comboState.baseGlyphs.length) {
            const empty = document.createElement("p");
            empty.textContent = "No combos or base compositions saved.";
            comboManagerList.append(empty);
            return;
        }

        const rulesHeading = document.createElement("h3");
        rulesHeading.textContent = "Combos";
        comboManagerList.append(rulesHeading);
        if (!comboState.rules.length) {
            const empty = document.createElement("p");
            empty.textContent = "No combo rules.";
            comboManagerList.append(empty);
        }
        comboState.rules.forEach((rule, index) => {
            const item = document.createElement("div");
            item.className = "combo-manager-item";
            const summary = document.createElement("div");
            summary.className = "combo-manager-summary";
            const description = document.createElement("span");
            description.textContent = `${rule.input.join(" + ")} → ${rule.outputs.join(" / ")}`;
            summary.append(description);

            const actions = document.createElement("div");
            actions.className = "combo-manager-actions";
            actions.append(makeManagerButton("Edit", () => editComboRule(index, item)));
            actions.append(makeManagerButton("Delete", () => {
                comboState.rules.splice(index, 1);
                rebuildComboIndex();
                const saved = persistComboState();
                renderOutput();
                renderComboManager();
                setComboManagerStatus(saved, "Combo deleted.");
            }));
            summary.append(actions);
            item.append(summary);
            comboManagerList.append(item);
        });

        const baseHeading = document.createElement("h3");
        baseHeading.textContent = "Base compositions";
        comboManagerList.append(baseHeading);
        if (!comboState.baseGlyphs.length) {
            const empty = document.createElement("p");
            empty.textContent = "No base compositions.";
            comboManagerList.append(empty);
        }
        comboState.baseGlyphs.forEach((target, index) => {
            const item = document.createElement("div");
            item.className = "combo-manager-item";
            const summary = document.createElement("div");
            summary.className = "combo-manager-summary";
            const description = document.createElement("span");
            description.textContent = target;
            summary.append(description);

            const actions = document.createElement("div");
            actions.className = "combo-manager-actions";
            actions.append(makeManagerButton("Edit", () => editBaseGlyph(index, item)));
            actions.append(makeManagerButton("Delete", () => {
                comboState.baseGlyphs.splice(index, 1);
                rebuildComboIndex();
                const saved = persistComboState();
                renderOutput();
                renderComboManager();
                setComboManagerStatus(saved, "Base composition deleted.");
            }));
            summary.append(actions);
            item.append(summary);
            comboManagerList.append(item);
        });
    };
    const addGlyphToWord = (glyph, fallback = "") => {
        pendingWord.push({ glyph, fallback });
        selectedComboIndex = 0;
        renderOutput();
    };
    const commitWord = (addSpacing = false) => {
        if (pendingWord.length) {
            const candidates = getCurrentComboCandidates();
            if (candidates.length) {
                committedOutput.push({ glyph: candidates[selectedComboIndex] });
            } else {
                committedOutput.push(...pendingWord);
            }
            pendingWord = [];
        }
        const lastToken = committedOutput[committedOutput.length - 1];
        if (addSpacing && lastToken && !lastToken.space && lastToken.fallback !== "\n") {
            committedOutput.push({ space: true });
        }
        selectedComboIndex = 0;
        renderOutput();
    };
    const handleBackspace = () => {
        if (pendingWord.length) pendingWord.pop();
        else committedOutput.pop();
        selectedComboIndex = 0;
        renderOutput();
    };
    const cycleCombo = direction => {
        const candidates = getCurrentComboCandidates();
        if (candidates.length < 2) return false;
        selectedComboIndex = (selectedComboIndex + direction + candidates.length) % candidates.length;
        renderOutput();
        return true;
    };
    const appendKeyOutput = key => {
        const character = key.dataset.inputCharacter;
        const glyph = getKeyEntry(key, character, key.dataset.inputLayer);
        if (comboBuilderActive) {
            addGlyphToComboInput(glyph, character);
        } else if (character) {
            addGlyphToWord(glyph, character);
        }
    };
    const renderKey = (key, character, layer) => {
        key.dataset.inputCharacter = Array.from(character).length === 1 ? character : "";
        key.dataset.inputLayer = layer;
        key.replaceChildren();

        const glyph = getKeyEntry(key, character, layer);
        const translation = glyph ? importedDefinitions[glyph.name] : "";
        const visibleTranslation = showSaveTranslations.checked ? translation : "";
        key.classList.toggle("has-save-translation", Boolean(visibleTranslation));
        if (glyph?.unicode) {
            const preview = document.createElement("span");
            preview.className = "key-glyph-text";
            preview.textContent = String.fromCodePoint(Number.parseInt(glyph.unicode.slice(2), 16));
            key.append(preview);
            key.setAttribute("aria-label", `${key.dataset.base}: ${glyph.name}${visibleTranslation ? `, ${visibleTranslation}` : ""}`);
        } else if (glyph && Number.isInteger(glyph.col) && Number.isInteger(glyph.row)) {
            const preview = document.createElement("span");
            preview.className = "glyph-sprite key-glyph-sprite";
            preview.setAttribute("aria-hidden", "true");
            const compact = window.matchMedia("(max-width: 600px)").matches;
            const size = visibleTranslation ? (compact ? 20 : 30) : (compact ? 24 : 42);
            setSpriteBackground(preview, glyph, size);
            key.append(preview);
            key.setAttribute("aria-label", `${key.dataset.base}: ${glyph.name}${visibleTranslation ? `, ${visibleTranslation}` : ""}`);
        } else {
            key.textContent = character;
            key.setAttribute("aria-label", key.dataset.originalAriaLabel);
        }
        if (visibleTranslation) {
            const label = document.createElement("span");
            label.className = "key-save-translation";
            label.textContent = visibleTranslation;
            label.title = visibleTranslation;
            key.append(label);
        }
    };
    const showKeyLabels = (shiftDown = false) => {
        const useUppercase = (shiftDown || virtualShift) !== capsLock;
        const layer = useUppercase ? "shifted" : "normal";
        for (const key of keys) {
            const base = key.dataset.base;
            const character = /^[A-Z]$/.test(base)
                ? (useUppercase ? base : base.toLowerCase())
                : (useUppercase ? (symbolPairs[base] || base) : base);
            renderKey(key, character, layer);
        }
    };
    const filterGlyphs = () => {
        const query = glyphSearch.value.trim().toLowerCase();
        const definitionOnly = definitionSearchScope.value === "definitions";
        const translationsByGlyphIndex = getTranslationsByGlyphIndex();
        let visibleCount = 0;
        for (const option of glyphList.children) {
            const aliases = [...(translationsByGlyphIndex.get(Number(option.dataset.index)) || [])];
            const definition = importedDefinitions[option.dataset.name] || "";
            const definitionNode = option.querySelector(".glyph-option-definition");
            option.querySelector(".glyph-option-name").textContent =
                definitionOnly && definition ? definition : option.dataset.name;
            option.querySelector(".glyph-option-alias").textContent =
                definitionOnly ? "" : aliases.join(", ");
            definitionNode.textContent = definition
                ? (definitionOnly ? `Glyph: ${option.dataset.name}` : `Your definition: ${definition}`)
                : "";
            option.dataset.search = `${option.dataset.name} ${option.dataset.unicode} ${option.dataset.index} ${aliases.join(" ")} ${definition}`.toLowerCase();
            const matches = definitionOnly
                ? Boolean(definition) && definition.toLowerCase().includes(query)
                : option.dataset.search.includes(query);
            option.hidden = !matches;
            option.setAttribute("aria-label", `${definitionOnly && definition ? definition : option.dataset.name}${definition ? `, ${definition}` : ""}, ${option.dataset.unicode || "no Unicode mapping"}`);
            if (matches) visibleCount++;
        }
        glyphCount.textContent = `Showing ${visibleCount} of ${glyphs.length} symbols`;
    };
    const decryptSaveFile = async file => {
        if (!globalThis.crypto?.subtle) {
            throw new Error("This browser does not support local AES decryption.");
        }

        const { SAVE_KEY: key, SAVE_IV: iv } = await import("./save-crypto-config.js");
        if (![16, 24, 32].includes(key.length) || iv.length !== 16) {
            throw new Error("The local AES key or IV has an invalid length.");
        }

        const base64 = (await file.text()).replace(/\s/g, "");
        if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
            throw new Error("The .sav file is not valid base64 data.");
        }
        const encrypted = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
        if (!encrypted.length || encrypted.length % 16 !== 0) {
            throw new Error("The .sav file does not contain valid AES-CBC data.");
        }
        const cryptoKey = await globalThis.crypto.subtle.importKey(
            "raw",
            key,
            { name: "AES-CBC" },
            false,
            ["decrypt"]
        );
        const plaintext = await globalThis.crypto.subtle.decrypt(
            { name: "AES-CBC", iv },
            cryptoKey,
            encrypted
        );
        const json = new TextDecoder("utf-8", { fatal: true }).decode(plaintext).replace(/^\uFEFF/, "");
        return JSON.parse(json);
    };
    const importDefinitionFile = async () => {
        const file = definitionFile.files?.[0];
        if (!file) return;

        try {
            const encryptedSave = /\.sav$/i.test(file.name);
            const save = encryptedSave
                ? await decryptSaveFile(file)
                : JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
            const definitions = validateDefinitionMap(save?.dict);
            if (!Object.keys(definitions).length) {
                throw new Error("The save dictionary contains no definitions.");
            }

            importedDefinitions = definitions;
            importedDefinitionFileName = file.name;
            updateDefinitionControls();
            showKeyLabels();
            definitionSearchScope.value = "definitions";
            filterGlyphs();

            const matchedGlyphs = Object.keys(definitions).filter(name => glyphsByName.has(name)).length;
            try {
                if (!definitionStorageAvailable) {
                    throw new Error("Browser storage is unavailable.");
                }
                localStorage.setItem(definitionStorageKey, JSON.stringify({
                    fileName: file.name,
                    definitions
                }));
                const action = encryptedSave ? "Decrypted and imported" : "Imported";
                definitionImportStatus.textContent = `${action} ${Object.keys(definitions).length} definitions; ${matchedGlyphs} match glyphs. Searching your definitions.`;
            } catch (error) {
                definitionStorageAvailable = false;
                definitionImportStatus.textContent = `Imported ${Object.keys(definitions).length} definitions for this session; could not save them in this browser: ${error.message}`;
                console.error("Could not save imported definitions to local storage.", error);
            }
            definitionFile.value = "";
        } catch (error) {
            definitionImportStatus.textContent = `Could not import ${file.name}. ${error.message}`;
            console.error("Could not import save definitions.", error);
        }
    };
    const persistAssignments = assignments => {
        customAssignments = assignments;
        if (!storageAvailable) {
            pickerStatus.textContent = "Assignments are active for this session, but browser storage is unavailable.";
            return false;
        }

        try {
            localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(assignments)));
        } catch (error) {
            storageAvailable = false;
            pickerStatus.textContent = `Could not save this assignment: ${error.message}`;
            console.error("Could not save keyboard mappings to local storage.", error);
            return false;
        }

        return true;
    };
    const downloadKeyLayout = () => {
        const layout = {};
        for (const key of keys) {
            for (const shifted of [false, true]) {
                const base = key.dataset.base;
                const character = /^[A-Z]$/.test(base)
                    ? (shifted ? base : base.toLowerCase())
                    : (shifted ? (symbolPairs[base] || base) : base);
                if (Array.from(character).length !== 1 || character === " ") continue;

                const layer = shifted ? "shifted" : "normal";
                const glyph = getKeyEntry(key, character, layer);
                if (glyph?.name) layout[character] = glyph.name;
            }
        }

        const file = new Blob([`${JSON.stringify(layout, null, 4)}\n`], {
            type: "application/json"
        });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = "key_glyphs.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
        pickerStatus.textContent = "Downloaded key_glyphs.json. Replace the project file to use this layout as the default.";
    };
    const restorePickerMode = () => {
        if (pickerPurpose === "combo-target" && pickerPreviousSearchScope !== null) {
            definitionSearchScope.value = pickerPreviousSearchScope;
            filterGlyphs();
        }
        pickerPurpose = "key";
        pickerPreviousSearchScope = null;
    };
    const assignGlyph = glyph => {
        if (pickerPurpose === "combo-target") {
            if (!comboBuilderActive) comboInputGlyphs = [];
            selectedRandomGlyph = glyph;
            setComboBuilderActive(true);
            comboBuilder.open = true;
            renderRandomGlyph(glyph);
            renderComboInput();
            comboBuilderStatus.textContent = `Selected ${glyph.name}. Use the glyph keyboard to enter its combo; press Enter to save and continue.`;
            restorePickerMode();
            picker.close();
            return;
        }
        if (!activeKey) return;

        const nextAssignments = new Map(customAssignments);
        const currentLayers = nextAssignments.get(activeKey.dataset.code) || {};
        nextAssignments.set(activeKey.dataset.code, {
            ...currentLayers,
            [activeLayer]: glyph.index
        });
        const saved = persistAssignments(nextAssignments);
        showKeyLabels();
        if (!saved) return;

        const layerName = activeLayer === "shifted" ? "Shift/Caps Lock" : "normal";
        pickerStatus.textContent = `Assigned "${glyph.name}" to ${activeKey.dataset.base} (${layerName}). Saved in this browser.`;
        picker.close();
        activeKey.focus();
    };
    const openComboTargetPicker = () => {
        pickerPurpose = "combo-target";
        pickerPreviousSearchScope = definitionSearchScope.value;
        definitionSearchScope.value = "all";
        pickerKey.textContent = "Choose the result glyph for this combo";
        pickerStatus.textContent = "";
        glyphSearch.value = "";
        filterGlyphs();
        picker.showModal();
        glyphSearch.focus();
    };
    const makeGlyphOption = glyph => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "glyph-option";
        option.dataset.index = glyph.index;
        option.dataset.name = glyph.name;
        option.dataset.unicode = glyph.unicode || "";
        option.setAttribute("aria-label", `${glyph.name}, ${glyph.unicode || "no Unicode mapping"}`);

        const preview = document.createElement("span");
        preview.className = "glyph-sprite";
        preview.setAttribute("aria-hidden", "true");
        setSpriteBackground(preview, glyph, 56);
        option.append(preview);

        const name = document.createElement("span");
        name.className = "glyph-option-name";
        name.textContent = glyph.name;
        option.append(name);

        const definition = document.createElement("span");
        definition.className = "glyph-option-definition";
        option.append(definition);

        const alias = document.createElement("span");
        alias.className = "glyph-option-alias";
        option.append(alias);

        const codepoint = document.createElement("span");
        codepoint.className = "glyph-option-code";
        codepoint.textContent = glyph.unicode || "No Unicode";
        option.append(codepoint);

        option.addEventListener("click", () => assignGlyph(glyph));
        return option;
    };

    let activeLayer = "normal";
    for (const key of keys) {
        const originalAriaLabel = key.getAttribute("aria-label");
        const label = originalAriaLabel === "Space" ? " " : key.textContent.trim();
        key.dataset.base = label;
        key.dataset.originalAriaLabel = originalAriaLabel || label;

        if (label === " ") key.dataset.code = "Space";
        else if (/^[A-Z]$/.test(label)) key.dataset.code = `Key${label}`;
        else if (/^[0-9]$/.test(label)) key.dataset.code = `Digit${label}`;
        else if (codeByLabel[label]) key.dataset.code = codeByLabel[label];

        key.addEventListener("click", () => {
            if (key.dataset.code === "Space") {
                if (!comboBuilderActive) commitWord(true);
            } else if (key.dataset.code === "Tab") {
                cycleCombo(1);
            } else if (key.dataset.code === "Backspace") {
                if (comboBuilderActive) removeLastComboInputGlyph();
                else handleBackspace();
            } else if (key.dataset.code === "Enter") {
                if (comboBuilderActive) {
                    if (saveRandomGlyphComposition()) showNextRandomGlyph();
                } else {
                    commitWord();
                    if (committedOutput[committedOutput.length - 1]?.space) committedOutput.pop();
                    committedOutput.push({ fallback: "\n" });
                    renderOutput();
                }
            } else if (key.dataset.code === "Shift") {
                virtualShift = !virtualShift;
                showKeyLabels();
            } else if (key.dataset.code === "CapsLock") {
                capsLock = !capsLock;
                showKeyLabels();
            } else if (getAssignedGlyphIndex(key) !== undefined) {
                appendKeyOutput(key);
            } else {
                appendKeyOutput(key);
                if (virtualShift) {
                    virtualShift = false;
                    showKeyLabels();
                }
            }
        });

        key.addEventListener("contextmenu", event => {
            event.preventDefault();
            pickerPurpose = "key";
            pickerPreviousSearchScope = null;
            activeKey = key;
            activeLayer = key.dataset.inputLayer || "normal";
            const layerName = activeLayer === "shifted" ? "Shift/Caps Lock" : "normal";
            pickerKey.textContent = `Choose a symbol for ${key.dataset.base || "Space"} (${layerName})`;
            pickerStatus.textContent = "";
            glyphSearch.value = "";
            filterGlyphs();
            picker.showModal();
            glyphSearch.focus();
        });
    }

    showKeyLabels();
    for (const glyph of glyphs) glyphList.append(makeGlyphOption(glyph));
    filterGlyphs();

    document.querySelector("#close-glyph-picker").addEventListener("click", () => picker.close());
    picker.addEventListener("close", restorePickerMode);
    document.querySelector("#clear-output").addEventListener("click", () => {
        committedOutput = [];
        pendingWord = [];
        selectedComboIndex = 0;
        renderOutput();
    });
    randomGlyphButton.addEventListener("click", showNextRandomGlyph);
    chooseComboTargetButton.addEventListener("click", openComboTargetPicker);
    leaveComboModeButton.addEventListener("click", leaveComboMode);
    saveComboButton.addEventListener("click", saveRandomGlyphComposition);
    downloadCombosButton.addEventListener("click", downloadComboConfig);
    importCombosButton.addEventListener("click", () => comboImportFile.click());
    comboImportFile.addEventListener("change", async () => {
        const file = comboImportFile.files?.[0];
        if (!file) return;

        try {
            const importedConfig = JSON.parse(await file.text());
            const merged = mergeComboConfigs(comboState, importedConfig);
            const previousResultCount = comboState.rules.reduce(
                (count, rule) => count + rule.outputs.length,
                0
            );
            const mergedResultCount = merged.rules.reduce(
                (count, rule) => count + rule.outputs.length,
                0
            );
            const addedRules = merged.rules.length - comboState.rules.length;
            const addedResults = mergedResultCount - previousResultCount;
            const addedBaseGlyphs = merged.baseGlyphs.length - comboState.baseGlyphs.length;

            if (!addedRules && !addedResults && !addedBaseGlyphs) {
                comboImportStatus.textContent =
                    `No new combos in ${file.name}; your existing combos were left unchanged.`;
                return;
            }

            comboState = merged;
            rebuildComboIndex();
            const saved = persistComboState();
            renderOutput();
            renderComboManager();
            const comboLabel = addedRules === 1 ? "combo" : "combos";
            const resultLabel = addedResults === 1 ? "result" : "results";
            const baseLabel = addedBaseGlyphs === 1 ? "base composition" : "base compositions";
            const summary =
                `Merged ${file.name}: added ${addedRules} ${comboLabel}, ${addedResults} ${resultLabel}, ` +
                `and ${addedBaseGlyphs} ${baseLabel}. Existing combos were preserved.`;
            comboImportStatus.textContent = saved
                ? summary
                : `${summary} The merge is available this session but could not be saved to browser storage.`;
        } catch (error) {
            comboImportStatus.textContent = `Could not merge ${file.name}: ${error.message}`;
            console.error("Could not import combo file.", error);
        } finally {
            comboImportFile.value = "";
        }
    });
    exportKeyLayoutButton.addEventListener("click", downloadKeyLayout);
    comboManagerButton.addEventListener("click", () => {
        comboManager.hidden = !comboManager.hidden;
        comboManagerButton.setAttribute("aria-expanded", String(!comboManager.hidden));
        if (!comboManager.hidden) renderComboManager();
    });
    document.querySelector("#reset-key-mappings").addEventListener("click", () => {
        const saved = persistAssignments(new Map());
        showKeyLabels();
        if (saved) pickerStatus.textContent = "Custom key mappings reset.";
    });
    glyphSearch.addEventListener("input", filterGlyphs);
    showSaveTranslations.addEventListener("change", () => showKeyLabels());
    definitionFile.addEventListener("change", importDefinitionFile);
    definitionSearchScope.addEventListener("change", filterGlyphs);
    clearImportedDefinitionsButton.addEventListener("click", () => {
        importedDefinitions = {};
        importedDefinitionFileName = "";
        updateDefinitionControls();
        showKeyLabels();
        filterGlyphs();
        try {
            localStorage.removeItem(definitionStorageKey);
            definitionImportStatus.textContent = "Imported definitions cleared.";
        } catch (error) {
            definitionImportStatus.textContent = `Cleared for this session, but browser storage could not be updated: ${error.message}`;
            console.error("Could not clear imported definitions from local storage.", error);
        }
    });

    document.addEventListener("keydown", event => {
        if (picker.open) return;
        if (comboManager.contains(event.target)) return;

        if (event.key === "Enter") {
            const target = event.target instanceof Element
                ? event.target.closest("button, input, select, textarea")
                : null;
            if (target && !keyboard.contains(target) &&
                !(target === randomGlyphButton && comboBuilderActive)) return;
        }

        if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
            showKeyLabels(true);
            return;
        }

        if (event.key === "Tab" && getCurrentComboCandidates().length > 1) {
            event.preventDefault();
            if (!event.repeat) cycleCombo(event.shiftKey ? -1 : 1);
            return;
        }

        const key = keys.find(candidate => candidate.dataset.code === event.code);
        if (!key) return;

        const assignedIndex = getAssignedGlyphIndex(key);
        if (assignedIndex === undefined && event.code === "CapsLock" && !event.repeat) {
            capsLock = !capsLock;
        }
        for (const matchedKey of keys) {
            if (matchedKey.dataset.code === event.code) matchedKey.classList.add("is-pressed");
        }
        showKeyLabels(event.shiftKey);

        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (comboBuilderActive) {
            if (key.dataset.code === "Enter") {
                event.preventDefault();
                if (saveRandomGlyphComposition()) showNextRandomGlyph();
            } else if (key.dataset.code === "Backspace") {
                event.preventDefault();
                removeLastComboInputGlyph();
            } else if (key.dataset.code === "Space") {
                event.preventDefault();
            } else if (assignedIndex !== undefined) {
                event.preventDefault();
                appendKeyOutput(key);
            } else if (event.key.length === 1 && key.dataset.code !== "Shift") {
                event.preventDefault();
                addGlyphToComboInput(getEntryForTarget(keyGlyphNames[event.key]), event.key);
            }
            return;
        }

        if (key.dataset.code === "Space") {
            event.preventDefault();
            commitWord(true);
        } else if (key.dataset.code === "Backspace") {
            event.preventDefault();
            handleBackspace();
        } else if (key.dataset.code === "Enter") {
            event.preventDefault();
            commitWord();
            if (committedOutput[committedOutput.length - 1]?.space) committedOutput.pop();
            committedOutput.push({ fallback: "\n" });
            renderOutput();
        } else if (assignedIndex !== undefined) {
            event.preventDefault();
            appendKeyOutput(key);
        } else if (event.key.length === 1 && key.dataset.code !== "Shift") {
            event.preventDefault();
            addGlyphToWord(getEntryForTarget(keyGlyphNames[event.key]), event.key);
        } else if (key.dataset.code === "CapsLock") {
            event.preventDefault();
        }
    });

    document.addEventListener("keyup", event => {
        if (picker.open) return;
        for (const key of keys) {
            if (key.dataset.code === event.code) key.classList.remove("is-pressed");
        }
        showKeyLabels(event.shiftKey);
    });

    window.addEventListener("blur", () => {
        virtualShift = false;
        for (const key of keys) key.classList.remove("is-pressed");
        showKeyLabels();
    });

    showKeyLabels();
})();
