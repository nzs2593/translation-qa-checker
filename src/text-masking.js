const LINK_RE = /(?:https?:\/\/|file:\/\/\/|www\.)[^\s<>"'«»]+/giu;
const LINK_ONLY_RE = /^(?:https?:\/\/|file:\/\/\/|www\.)[^\s<>"'«»]+$/iu;

export function maskLinks(text) {
  return String(text).replace(LINK_RE, (value) => " ".repeat(value.length));
}

export function isLinkOnly(text) {
  return LINK_ONLY_RE.test(String(text).trim());
}
