// Zero-dependency Astro 7 Sätteri HAST plugin ensuring every Markdown table header cell (<th>)
// emits an explicit WCAG scope attribute ("col" in <thead>/default, "row" in <tbody>).
// Handles both parsed GFM pipe tables (element nodes) and embedded raw HTML <table> blocks.

const RAW_TAG_RE = /<(\/?)(thead|tbody|th)\b([^>]*)>/gi;

/**
 * Adds scope="col" (or scope="row" inside <tbody>) to raw HTML <th> tags lacking a scope attribute.
 * @param {string} html
 * @param {{ inTbody: boolean }} [state]
 */
export function addScopeToRawTableHtml(html, state = { inTbody: false }) {
  if (typeof html !== 'string' || !/<(?:\/?(?:thead|tbody)|th)\b/i.test(html)) {
    return html;
  }
  return html.replace(RAW_TAG_RE, (full, slash, tag, attrs) => {
    const name = tag.toLowerCase();
    if (name === 'tbody') {
      state.inTbody = !slash;
      return full;
    }
    if (name === 'thead') {
      if (!slash) state.inTbody = false;
      return full;
    }
    if (slash) return full;
    if (/\bscope\s*=/i.test(attrs)) return full;
    const scope = state.inTbody ? 'row' : 'col';
    return `<th scope="${scope}"${attrs}>`;
  });
}

/**
 * Sätteri HAST plugin factory (per-document state) adding WCAG scope attributes to <th> headers.
 */
export function satteriTableScopePlugin() {
  const rawState = { inTbody: false };
  return {
    name: 'table-scope',
    element: {
      filter: ['th'],
      /** @param {any} node @param {any} ctx */
      visit(node, ctx) {
        const existing = node.properties?.scope;
        if (existing !== undefined && existing !== null && existing !== '') return;
        let parent = ctx.parent(node);
        let inTbody = false;
        while (parent) {
          const tag = typeof parent.tagName === 'string' ? parent.tagName.toLowerCase() : '';
          if (tag === 'tbody') {
            inTbody = true;
            break;
          }
          if (tag === 'thead' || tag === 'table') break;
          parent = ctx.parent(parent);
        }
        ctx.setProperty(node, 'scope', inTbody ? 'row' : 'col');
      },
    },
    /** @param {any} node @param {any} ctx */
    raw(node, ctx) {
      if (typeof node.value !== 'string') return;
      const next = addScopeToRawTableHtml(node.value, rawState);
      if (next !== node.value) ctx.setField(node, 'value', next);
    },
  };
}
