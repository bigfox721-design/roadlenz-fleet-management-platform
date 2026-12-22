import { translateEnglishToTamil } from "@/i18n/translations";

type TextSnapshot = { original: string; tamil: string };
type AttributeSnapshot = { original: string; tamil: string };
const textSnapshots = new Map<Text, TextSnapshot>();
const attributeSnapshots = new Map<Element, Map<string, AttributeSnapshot>>();
const translatedAttributes = ["aria-label", "aria-description", "aria-valuetext", "placeholder", "title", "alt"];

function translateTextNode(node: Text, tamil: boolean) {
  const value = node.data;
  const saved = textSnapshots.get(node);
  const original = saved && value === saved.tamil ? saved.original : value;
  if (!original.trim()) return;
  if (!tamil) {
    if (saved && value === saved.tamil) node.data = saved.original;
    textSnapshots.delete(node);
    return;
  }
  const translated = translateEnglishToTamil(original);
  if (!translated) {
    if (saved && value === saved.tamil) node.data = saved.original;
    textSnapshots.delete(node);
    return;
  }
  const leading = original.match(/^\s*/)?.[0] ?? "";
  const trailing = original.match(/\s*$/)?.[0] ?? "";
  const localized = `${leading}${translated}${trailing}`;
  textSnapshots.set(node, { original, tamil: localized });
  if (value !== localized) node.data = localized;
}

function translateElementAttributes(element: Element, tamil: boolean) {
  let snapshots = attributeSnapshots.get(element);
  if (!snapshots) {
    snapshots = new Map();
    attributeSnapshots.set(element, snapshots);
  }
  for (const attribute of translatedAttributes) {
    if (!element.hasAttribute(attribute)) continue;
    const value = element.getAttribute(attribute) ?? "";
    const saved = snapshots.get(attribute);
    const original = saved && value === saved.tamil ? saved.original : value;
    if (!tamil) {
      if (saved && value === saved.tamil) element.setAttribute(attribute, saved.original);
      snapshots.delete(attribute);
      continue;
    }
    const translated = translateEnglishToTamil(original);
    if (!translated) {
      if (saved && value === saved.tamil) element.setAttribute(attribute, saved.original);
      snapshots.delete(attribute);
      continue;
    }
    snapshots.set(attribute, { original, tamil: translated });
    if (value !== translated) element.setAttribute(attribute, translated);
  }
}

function visit(root: Node, tamil: boolean) {
  if (root.nodeType === Node.TEXT_NODE) {
    const parent = root.parentElement;
    // Keep form values, code samples, identifiers and entered user text untouched.
    if (parent && !parent.closest("script,style,textarea,[contenteditable='true'],code,pre")) {
      const option = parent.tagName === "OPTION" ? parent as HTMLOptionElement : null;
      if (tamil && option && !option.hasAttribute("value")) option.setAttribute("value", option.textContent ?? "");
      translateTextNode(root as Text, tamil);
    } else if (!tamil) {
      translateTextNode(root as Text, false);
    }
    return;
  }
  if (root.nodeType === Node.ELEMENT_NODE) translateElementAttributes(root as Element, tamil);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text: Node | null;
  while ((text = walker.nextNode())) {
    const parent = text.parentElement;
    if (!parent?.closest("script,style,textarea,[contenteditable='true'],code,pre")) {
      const option = parent?.tagName === "OPTION" ? parent as HTMLOptionElement : null;
      if (tamil && option && !option.hasAttribute("value")) option.setAttribute("value", option.textContent ?? "");
      translateTextNode(text as Text, tamil);
    }
  }
  if (root.nodeType === Node.ELEMENT_NODE) {
    const element = root as Element;
    for (const descendant of element.querySelectorAll("*") ) translateElementAttributes(descendant, tamil);
  }
}

/** Keeps legacy feature components localized from one dictionary as they mount or update. */
export function localizeApplicationDocument(language: string) {
  const tamil = language === "தமிழ்";
  const root = document.documentElement;
  root.lang = tamil ? "ta" : "en";
  visit(document.body, tamil);
  if (!tamil) return () => undefined;

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData" && record.target.nodeType === Node.TEXT_NODE) {
        translateTextNode(record.target as Text, true);
      } else if (record.type === "attributes" && record.target.nodeType === Node.ELEMENT_NODE) {
        translateElementAttributes(record.target as Element, true);
      } else {
        for (const node of record.addedNodes) visit(node, true);
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: translatedAttributes });
  return () => {
    observer.disconnect();
    visit(document.body, false);
    root.lang = "en";
  };
}
