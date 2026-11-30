import { useLayoutEffect, useMemo, useRef, useState } from "react";
import "./RichText.css";

/*
  A product description written in the product editor (headings, bold, italic, underline, lists),
  shown as formatted text, never as raw tags. Only simple tags are kept; everything
  else (scripts, links, styles, attributes) is dropped. Plain text keeps its line breaks.
    html        the saved description
    collapsedHeight  px shown before "Read more" (0 = always full)
  Prefix: slrt__
*/

const KEEP = {
  P: "p",
  BR: "br",
  STRONG: "strong",
  B: "strong",
  EM: "em",
  I: "em",
  U: "u",
  S: "s",
  UL: "ul",
  OL: "ol",
  LI: "li",
  H1: "h3",
  H2: "h3",
  H3: "h3",
  H4: "h4",
  H5: "h4",
  H6: "h4",
  DIV: "p",
  SPAN: null,
  A: null,
};

const toNodes = (nodes, keyPrefix = "") =>
  Array.from(nodes).map((node, i) => {
    const key = `${keyPrefix}${i}`;
    if (node.nodeType === 3) return node.textContent;
    if (node.nodeType !== 1) return null;
    const tag = node.tagName;
    if (!(tag in KEEP)) return null; // script, style, img, iframe…
    let out = KEEP[tag];
    /* Quill 2 writes bullet lists as <ol><li data-list="bullet"> */
    if (tag === "OL" && Array.from(node.children).every((li) => li.getAttribute("data-list") === "bullet")) out = "ul";
    const children = toNodes(node.childNodes, `${key}.`);
    if (!out) return <span key={key}>{children}</span>; // keep the text, drop the tag
    if (out === "br") return <br key={key} />;
    const Tag = out;
    return <Tag key={key}>{children}</Tag>;
  });

const isEmptyParagraph = (el) => el.tagName === "P" && !el.textContent.trim() && !el.querySelector("br ~ *");

export default function RichText({ html = "", collapsedHeight = 0, className = "" }) {
  const content = useMemo(() => {
    const raw = String(html || "").trim();
    if (!raw) return null;
    if (!/<[a-z][\s\S]*>/i.test(raw)) {
      /* plain text: one paragraph per line break */
      return raw
        .split(/\n{1,}/)
        .filter((line) => line.trim())
        .map((line, i) => <p key={i}>{line}</p>);
    }
    if (typeof DOMParser === "undefined") return <p>{raw.replace(/<[^>]+>/g, " ")}</p>;
    const doc = new DOMParser().parseFromString(`<div>${raw}</div>`, "text/html");
    const root = doc.body.firstChild;
    Array.from(root.children).forEach((el) => isEmptyParagraph(el) && el.remove()); // Quill's empty <p><br></p>
    return toNodes(root.childNodes);
  }, [html]);

  const boxRef = useRef(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || !collapsedHeight) return;
    setLong(el.scrollHeight > collapsedHeight + 24);
  }, [content, collapsedHeight]);

  if (!content) return null;
  const clipped = collapsedHeight > 0 && long && !open;

  return (
    <div className={`slrt ${className}`}>
      <div ref={boxRef} className={`slrt__body${clipped ? " slrt__body--clipped" : ""}`} style={clipped ? { maxHeight: collapsedHeight } : undefined}>
        {content}
      </div>
      {long && (
        <button type='button' className='slrt__more' onClick={() => setOpen((v) => !v)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}
